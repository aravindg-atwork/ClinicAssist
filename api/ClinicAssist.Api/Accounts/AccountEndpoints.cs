using System.Security.Cryptography;
using ClinicAssist.Api.Shared;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace ClinicAssist.Api.Accounts;

public sealed record SignUp(string Name, string Email, string Password);
public sealed record Verify(string Email, string Password, string Code, Device Device);
public sealed record SignIn(string Email, string Password, Device Device);
public sealed record Renew(string? RefreshToken);
public sealed record Forgot(string Email);
public sealed record Reset(string Email, string Code, string Password, Device Device);
public sealed record ChangePassword(string Current, string Next);
public sealed record MyClinic(Guid Id, string Name);
public sealed record Me(Guid Id, string Name, string Email, List<MyClinic> Clinics);
public sealed record DeviceRow(Guid Id, string Name, DateTimeOffset SignedInAt, DateTimeOffset LastUsedAt, bool ThisOne);

public static class AccountEndpoints
{
    const int CodeMinutes = 15, MaxTries = 5, MaxWrongPasswords = 10;
    static readonly TimeSpan LockFor = TimeSpan.FromMinutes(15);

    public static void MapAccounts(this IEndpointRouteBuilder app)
    {
        var auth = app.MapGroup("/api/auth").WithTags("Accounts").RequireRateLimiting("auth");
        auth.MapPost("/sign-up", async Task<Accepted> (SignUp r, Db db, Keys keys, IMail mail) =>
        {
            new Check().Text(r.Name, "name", "Enter your name.").Email(r.Email).Password(r.Password, r.Email).Done();
            var email = Tidy(r.Email);
            var hash = Passwords.Hash(r.Password); // always done, so both answers take as long
            var user = await db.Users.SingleOrDefaultAsync(u => u.Email == email);
            if (user?.EmailVerifiedAt is not null)
                mail.Send(email, "You already have a ClinicAssist account", $"Hello {user.Name},\n\nSomeone tried to sign up with this email address, which already has an account. If it was you, sign in instead. If you've forgotten your password, choose \"Forgot password\".\n\nIf it wasn't you, there's nothing to do.");
            else
            {
                if (user is null) db.Users.Add(user = new() { Email = email, Name = r.Name.Trim(), PasswordHash = hash });
                else (user.Name, user.PasswordHash) = (r.Name.Trim(), hash); // never proven, so the latest attempt wins
                await db.SaveChangesAsync();
                await SendCode(db, keys, mail, user, "verify");
            }
            return TypedResults.Accepted((string?)null);
        });

        // Asks for the password again so that someone who signed up first with another person's address can't have it proven for them.
        auth.MapPost("/verify", async (Verify r, HttpContext http, Db db, Keys keys, Tokens tokens) =>
        {
            var user = await FindByCode(db, keys, r.Email, r.Code, "verify");
            if (!Passwords.Matches(user.PasswordHash, r.Password)) throw Refused.Field("code", "This code is for a different sign-up. Please sign up again.");
            user.EmailVerifiedAt ??= DateTimeOffset.UtcNow;
            await db.SaveChangesAsync();
            return await tokens.Start(http, user.Id, r.Device);
        });

        auth.MapPost("/sign-in", async (SignIn r, HttpContext http, Db db, Keys keys, IMail mail, Tokens tokens) =>
        {
            var email = Tidy(r.Email);
            var now = DateTimeOffset.UtcNow;
            var user = await db.Users.AsNoTracking().SingleOrDefaultAsync(u => u.Email == email);
            var ok = Passwords.Matches(user?.PasswordHash, r.Password);
            var me = db.Users.Where(u => u.Email == email);
            if (user?.LockedUntil > now) throw new Refused(429, "wait", "Too many wrong passwords. Wait 15 minutes, or choose \"Forgot password\".");
            if (!ok || user!.DisabledAt is not null)
            {
                await me.ExecuteUpdateAsync(u => u.SetProperty(x => x.FailedCount, x => x.FailedCount + 1));
                await me.Where(x => x.FailedCount >= MaxWrongPasswords).ExecuteUpdateAsync(u => u.SetProperty(x => x.FailedCount, 0).SetProperty(x => x.LockedUntil, now + LockFor));
                throw new Refused(401, "wrong_sign_in", "That email and password don't match.");
            }
            if (user.FailedCount > 0) await me.ExecuteUpdateAsync(u => u.SetProperty(x => x.FailedCount, 0));
            if (user.EmailVerifiedAt is null)
            {
                await SendCode(db, keys, mail, user, "verify");
                throw new Refused(403, "verify_email", "First enter the code we've sent to your email.");
            }
            return await tokens.Start(http, user.Id, r.Device);
        });

        auth.MapPost("/forgot", async Task<Accepted> (Forgot r, Db db, Keys keys, IMail mail) =>
        {
            new Check().Email(r.Email).Done();
            var email = Tidy(r.Email);
            if (await db.Users.AsNoTracking().SingleOrDefaultAsync(u => u.Email == email && u.DisabledAt == null) is { } user) await SendCode(db, keys, mail, user, "reset");
            return TypedResults.Accepted((string?)null);
        });

        auth.MapPost("/reset", async (Reset r, HttpContext http, Db db, Keys keys, Tokens tokens) =>
        {
            new Check().Password(r.Password, r.Email).Done();
            var user = await FindByCode(db, keys, r.Email, r.Code, "reset");
            user.PasswordHash = Passwords.Hash(r.Password);
            user.EmailVerifiedAt ??= DateTimeOffset.UtcNow; // the code reached this inbox
            (user.FailedCount, user.LockedUntil) = (0, null);
            await db.SaveChangesAsync();
            await tokens.SignOutAll(user.Id);
            return await tokens.Start(http, user.Id, r.Device);
        });

        app.MapPost("/api/auth/renew", (Renew r, HttpContext http, Tokens tokens) => tokens.Renew(http, r.RefreshToken)).WithTags("Accounts").RequireRateLimiting("renew");

        app.MapGroup("/api/auth").WithTags("Accounts").SignedIn().MapPost("/sign-out", async Task<NoContent> (HttpContext http, Db db, Who who, Tokens tokens) =>
        {
            await db.Sessions.Where(s => s.Id == who.SessionId).ExecuteUpdateAsync(u => u.SetProperty(s => s.RevokedAt, DateTimeOffset.UtcNow));
            tokens.ForgetCookie(http);
            return TypedResults.NoContent();
        });

        var me = app.MapGroup("/api/me").WithTags("Accounts").SignedIn();
        me.MapGet("/", async (Db db, Who who) =>
        {
            var u = await db.Users.AsNoTracking().SingleAsync(x => x.Id == who.UserId);
            // No clinic is chosen here, so the usual filter is off. Postgres still shows only this person's own clinics.
            var clinics = await (from m in db.Members.IgnoreQueryFilters()
                                 join o in db.Orgs.IgnoreQueryFilters() on m.OrgId equals o.Id
                                 where m.UserId == who.UserId && m.Active && o.ClosedAt == null
                                 orderby o.Name
                                 select new MyClinic(o.Id, o.Name)).ToListAsync();
            return new Me(u.Id, u.Name, u.Email, clinics);
        });
        me.MapPost("/password", async Task<NoContent> (ChangePassword r, Db db, Who who, Tokens tokens) =>
        {
            var u = await db.Users.SingleAsync(x => x.Id == who.UserId);
            new Check().Password(r.Next, u.Email, "next").That(Passwords.Matches(u.PasswordHash, r.Current), "current", "This isn't your current password.").Done();
            u.PasswordHash = Passwords.Hash(r.Next);
            await db.SaveChangesAsync();
            await tokens.SignOutAll(u.Id, except: who.SessionId);
            return TypedResults.NoContent();
        }).RequireRateLimiting("auth");
        me.MapGet("/devices", (Db db, Who who) => db.Sessions.Where(s => s.UserId == who.UserId && s.RevokedAt == null && s.ExpiresAt > DateTimeOffset.UtcNow)
            .OrderByDescending(s => s.RotatedAt).Select(s => new DeviceRow(s.Id, s.DeviceName, s.CreatedAt, s.RotatedAt, s.Id == who.SessionId)).ToListAsync());
        me.MapDelete("/devices/{id:guid}", async Task<NoContent> (Guid id, Db db, Who who) =>
        {
            if (await db.Sessions.Where(s => s.Id == id && s.UserId == who.UserId).ExecuteUpdateAsync(u => u.SetProperty(s => s.RevokedAt, DateTimeOffset.UtcNow)) == 0) throw Refused.NotFound("device");
            return TypedResults.NoContent();
        });
    }

    public static string Tidy(string email) => email.Trim().ToLowerInvariant();

    static async Task SendCode(Db db, Keys keys, IMail mail, User user, string purpose)
    {
        var now = DateTimeOffset.UtcNow;
        var recent = now.AddMinutes(-1);
        if (await db.EmailCodes.AnyAsync(c => c.UserId == user.Id && c.Purpose == purpose && c.UsedAt == null && c.CreatedAt > recent)) return; // one a minute is plenty
        var code = RandomNumberGenerator.GetInt32(1_000_000).ToString("D6");
        db.EmailCodes.Add(new() { UserId = user.Id, Purpose = purpose, CodeHash = keys.HashCode(user.Id, code), ExpiresAt = now.AddMinutes(CodeMinutes) });
        await db.SaveChangesAsync();
        mail.Send(user.Email, $"{code} is your ClinicAssist code", $"Hello {user.Name},\n\nYour code to {(purpose == "verify" ? "finish signing up" : "choose a new password")} is {code}\n\nIt works for {CodeMinutes} minutes. We will never ask you for it by phone or message.\n\nIf you didn't ask for this, you can ignore this email.");
    }

    static async Task<User> FindByCode(Db db, Keys keys, string address, string code, string purpose)
    {
        var no = Refused.Field("code", "This code is wrong or too old. Check it, or ask for a new one.");
        var email = Tidy(address);
        var now = DateTimeOffset.UtcNow;
        var user = await db.Users.SingleOrDefaultAsync(u => u.Email == email && u.DisabledAt == null) ?? throw no;
        var latest = await db.EmailCodes.AsNoTracking().Where(c => c.UserId == user.Id && c.Purpose == purpose).OrderByDescending(c => c.CreatedAt).FirstOrDefaultAsync();
        if (latest is null) throw no;
        // Counts the try before looking at the code, so many guesses at once still get only five.
        var row = db.EmailCodes.Where(c => c.Id == latest.Id && c.UsedAt == null && c.ExpiresAt > now);
        if (await row.Where(c => c.Attempts < MaxTries).ExecuteUpdateAsync(u => u.SetProperty(c => c.Attempts, c => c.Attempts + 1)) == 0) throw no;
        if (latest.CodeHash != keys.HashCode(user.Id, code.Trim()) || await row.ExecuteUpdateAsync(u => u.SetProperty(c => c.UsedAt, now)) == 0) throw no;
        return user;
    }
}
