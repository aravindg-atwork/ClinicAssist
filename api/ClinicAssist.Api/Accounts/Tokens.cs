using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using ClinicAssist.Api.Shared;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace ClinicAssist.Api.Accounts;

public sealed class Keys
{
    public const string Issuer = "clinicassist";
    public SymmetricSecurityKey Signing { get; }
    readonly byte[] _codes;

    public Keys(string secret)
    {
        if (secret.Length < 32) throw new InvalidOperationException("Auth:Secret must be set, with at least 32 random letters.");
        var root = Encoding.UTF8.GetBytes(secret);
        Signing = new(HKDF.DeriveKey(HashAlgorithmName.SHA256, root, 32, info: "access tokens"u8.ToArray()));
        _codes = HKDF.DeriveKey(HashAlgorithmName.SHA256, root, 32, info: "email codes"u8.ToArray());
    }

    public static string Random() => Base64UrlEncoder.Encode(RandomNumberGenerator.GetBytes(32));
    public static string Hash(string token) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
    /// <summary>Six digits are easy to guess from a plain hash, so this one also needs the server's secret.</summary>
    public string HashCode(Guid user, string code) => Convert.ToHexString(HMACSHA256.HashData(_codes, Encoding.UTF8.GetBytes($"{user}:{code}")));
}

public static class Passwords
{
    static readonly PasswordHasher<string> Hasher = new(Options.Create(new PasswordHasherOptions { IterationCount = 210_000 }));
    static readonly string Nobody = Hasher.HashPassword("", Keys.Random());
    public static string Hash(string password) => Hasher.HashPassword("", password);
    /// <summary>With no account it still does the same work, so the time taken gives nothing away.</summary>
    public static bool Matches(string? hash, string password) => Hasher.VerifyHashedPassword("", hash ?? Nobody, password) != PasswordVerificationResult.Failed && hash is not null;
}

/// <param name="RefreshToken">Null for the website, where it travels in a cookie that page code can't read.</param>
public sealed record SignedInResult(string AccessToken, int ExpiresInSeconds, string? RefreshToken);

/// <param name="Name">Shown in the person's list of signed-in devices.</param>
/// <param name="Web">True for the website.</param>
public sealed record Device(string Name, bool Web);

public sealed class Tokens(Db db, Keys keys, IWebHostEnvironment env)
{
    const string Cookie = "ca_refresh";
    static readonly TimeSpan Access = TimeSpan.FromMinutes(15), Stay = TimeSpan.FromDays(60), Overlap = TimeSpan.FromMinutes(10);
    static readonly JsonWebTokenHandler Jwt = new();

    public async Task<SignedInResult> Start(HttpContext http, Guid user, Device device)
    {
        var refresh = Keys.Random();
        var name = string.IsNullOrWhiteSpace(device.Name) ? "Unnamed device" : device.Name.Trim();
        var s = new Session { UserId = user, DeviceName = name[..Math.Min(name.Length, 80)], RefreshHash = Keys.Hash(refresh), ExpiresAt = DateTimeOffset.UtcNow + Stay };
        db.Sessions.Add(s);
        await db.SaveChangesAsync();
        return Give(http, s.Id, user, refresh, device.Web);
    }

    /// <summary>Swaps a refresh token for a new one. The old one keeps working for ten minutes, in case the reply was lost on a bad connection.
    /// If it turns up after that, someone else may have copied it, so the device is signed out.</summary>
    public async Task<SignedInResult> Renew(HttpContext http, string? sent)
    {
        var web = sent is null;
        sent ??= http.Request.Cookies[Cookie];
        var no = new Refused(401, "signed_out", "Please sign in again.");
        if (string.IsNullOrEmpty(sent)) throw no;
        var hash = Keys.Hash(sent);
        var refresh = Keys.Random();
        var now = DateTimeOffset.UtcNow;
        var live = db.Sessions.Where(s => s.RevokedAt == null && s.ExpiresAt > now);
        var overlap = now - Overlap;

        // Two requests at once can't both swap the current token: the second falls through to the overlap rule.
        var done = await Swap(live.Where(s => s.RefreshHash == hash));
        if (done == 0) done = await Swap(live.Where(s => s.PreviousHash == hash && s.RotatedAt > overlap));
        if (done == 0)
        {
            await live.Where(s => s.PreviousHash == hash).ExecuteUpdateAsync(u => u.SetProperty(s => s.RevokedAt, now));
            throw no;
        }
        var newHash = Keys.Hash(refresh);
        var mine = await db.Sessions.AsNoTracking().SingleOrDefaultAsync(s => s.RefreshHash == newHash || s.PreviousHash == newHash) ?? throw no;
        if (!await db.Users.AnyAsync(u => u.Id == mine.UserId && u.DisabledAt == null)) throw no;
        return Give(http, mine.Id, mine.UserId, refresh, web);

        Task<int> Swap(IQueryable<Session> which)
        {
            var next = Keys.Hash(refresh);
            return which.ExecuteUpdateAsync(u => u.SetProperty(s => s.PreviousHash, s => s.RefreshHash).SetProperty(s => s.RefreshHash, next).SetProperty(s => s.RotatedAt, now).SetProperty(s => s.ExpiresAt, now + Stay));
        }
    }

    public Task SignOutAll(Guid user, Guid? except = null) =>
        db.Sessions.Where(s => s.UserId == user && s.RevokedAt == null && s.Id != except).ExecuteUpdateAsync(u => u.SetProperty(s => s.RevokedAt, DateTimeOffset.UtcNow));

    public void ForgetCookie(HttpContext http) => http.Response.Cookies.Delete(Cookie, Options());

    SignedInResult Give(HttpContext http, Guid session, Guid user, string refresh, bool web)
    {
        if (web) http.Response.Cookies.Append(Cookie, refresh, Options(Stay));
        var access = Jwt.CreateToken(new SecurityTokenDescriptor
        {
            Issuer = Keys.Issuer,
            Audience = Keys.Issuer,
            Expires = DateTime.UtcNow + Access,
            Subject = new ClaimsIdentity([new("sub", user.ToString()), new("sid", session.ToString())]),
            SigningCredentials = new(keys.Signing, SecurityAlgorithms.HmacSha256),
        });
        return new(access, (int)Access.TotalSeconds, web ? null : refresh);
    }

    CookieOptions Options(TimeSpan? age = null) => new() { HttpOnly = true, Secure = !env.IsDevelopment(), SameSite = SameSiteMode.Strict, Path = "/api/auth", MaxAge = age };
}
