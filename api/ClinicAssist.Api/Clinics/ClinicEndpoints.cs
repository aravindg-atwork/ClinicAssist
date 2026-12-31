using ClinicAssist.Api.Accounts;
using ClinicAssist.Api.Shared;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.EntityFrameworkCore;

namespace ClinicAssist.Api.Clinics;

public sealed record NewClinic(string Name, string ClinicType, string BranchName, string Phone, bool IAmADoctor);
public sealed record ClinicEdit(string Name, string ClinicType, string Timezone);
public sealed record MyPlace(Guid MemberId, string Name, string RoleName, string[] Perms);
public sealed record Plan(string Name, string Status, DateTimeOffset EndsAt);
public sealed record ClinicView(Guid Id, string Name, string ClinicType, string Timezone, MyPlace Me, Plan? Plan);
public sealed record BranchEdit(string Name, string Address, string Phone, string ReceiptPrefix, bool Active);
public sealed record BranchView(Guid Id, string Name, string Address, string Phone, string ReceiptPrefix, bool Active);
public sealed record RoleEdit(string Name, string Note, string[] Perms);
public sealed record RoleView(Guid Id, string Name, string Note, string[] Perms, bool Locked, int People, bool CanGive);
/// <param name="Login">none, invited, expired or joined</param>
public sealed record StaffView(Guid Id, string Name, string Phone, string JobTitle, bool IsDoctor, decimal? Fee, decimal DiscountLimit, Guid RoleId, string RoleName, Guid[] BranchIds, bool Active, string Login, string? InvitedEmail, bool Me);
public sealed record StaffEdit(string Name, string Phone, string JobTitle, bool IsDoctor, decimal? Fee, decimal DiscountLimit, Guid RoleId, Guid[] BranchIds, bool Active);
public sealed record InviteTo(string Email);
public sealed record InviteToken(string Token);
public sealed record InviteView(string ClinicName, string Name, string Email);
public sealed record HistoryRow(Guid Id, DateTimeOffset At, string Who, string Action, string Entity, string Detail);

public sealed record Site(string Url);

public static class ClinicEndpoints
{
    const int TrialDays = 30, InviteDays = 7;

    public static void MapClinics(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/permissions", () => Permissions.Groups).WithTags("Clinics");

        app.MapGroup("/api/clinics").WithTags("Clinics").SignedIn().MapPost("/", async (NewClinic r, Db db, Who who) =>
        {
            new Check().Text(r.Name, "name", "Enter the clinic's name.").Text(r.ClinicType, "clinicType", "Choose the kind of clinic.", 60).Text(r.BranchName, "branchName", "Enter the branch's name or area.").Text(r.Phone, "phone", "Enter a phone number.", 20).Done();
            var me = await db.Users.AsNoTracking().SingleAsync(u => u.Id == who.UserId);
            var org = new Org { Name = r.Name.Trim(), ClinicType = r.ClinicType.Trim() };
            await db.Identify(org.Id, who.UserId);
            db.Orgs.Add(org);
            await db.SaveChangesAsync();
            var branch = new Branch { OrgId = org.Id, Name = r.BranchName.Trim(), Phone = r.Phone.Trim(), ReceiptPrefix = "A" };
            var admin = new Role { OrgId = org.Id, Name = "Admin", Note = "Runs the clinic. Can do everything.", Perms = Permissions.All, Locked = true };
            db.AddRange(branch, admin,
                new Role { OrgId = org.Id, Name = "Doctor", Note = "Sees patients and writes prescriptions", Perms = Permissions.Doctor },
                new Role { OrgId = org.Id, Name = "Receptionist", Note = "Front desk, queue and payments", Perms = Permissions.Receptionist });
            await db.SaveChangesAsync();
            who.Member = new() { OrgId = org.Id, UserId = who.UserId, RoleId = admin.Id, Name = me.Name, Phone = r.Phone.Trim(), IsDoctor = r.IAmADoctor };
            db.Members.Add(who.Member);
            await db.SaveChangesAsync();
            db.MemberBranches.Add(new() { OrgId = org.Id, MemberId = who.Member.Id, BranchId = branch.Id });
            db.Note("created", "clinic", org.Id);
            await db.SaveChangesAsync();
            await db.Database.ExecuteSqlAsync($"select app.start_trial({TrialDays})");
            return new MyClinic(org.Id, org.Name);
        });

        var c = app.MapGroup("/api/clinics/{clinicId:guid}").WithTags("Clinics").InClinic();
        c.MapGet("/", async (Guid clinicId, Db db, Who who) => await View(db, who)).AnyMember();
        c.MapPut("/", async (Guid clinicId, ClinicEdit r, Db db, Who who) =>
        {
            new Check().Text(r.Name, "name", "Enter the clinic's name.").Text(r.ClinicType, "clinicType", "Choose the kind of clinic.", 60).That(TimeZoneInfo.TryFindSystemTimeZoneById(r.Timezone, out _), "timezone", "Choose a time zone from the list.").Done();
            var o = await db.Orgs.SingleAsync();
            (o.Name, o.ClinicType, o.Timezone) = (r.Name.Trim(), r.ClinicType.Trim(), r.Timezone);
            await SaveWithHistory(db, o, "clinic", o.Id);
            return await View(db, who);
        }).Needs("clinic.edit");
        c.MapGet("/history", (Guid clinicId, Db db) => (from a in db.AuditLog
                                                        join m in db.Members on a.MemberId equals m.Id into ms
                                                        from m in ms.DefaultIfEmpty()
                                                        orderby EF.Property<DateTimeOffset>(a, "At") descending, a.Id descending
                                                        select new HistoryRow(a.Id, EF.Property<DateTimeOffset>(a, "At"), m == null ? "" : m.Name, a.Action, a.Entity, a.Detail)).Take(100).ToListAsync()).Needs("clinic.edit");

        // ---- branches ----
        c.MapGet("/branches", (Guid clinicId, Db db) => db.Branches.OrderByDescending(b => b.Active).ThenBy(b => b.Name).Select(b => new BranchView(b.Id, b.Name, b.Address, b.Phone, b.ReceiptPrefix, b.Active)).ToListAsync()).AnyMember();
        c.MapPost("/branches", async (Guid clinicId, BranchEdit r, Db db) =>
        {
            CheckBranch(r);
            var b = new Branch { OrgId = clinicId, Name = "", ReceiptPrefix = "" };
            db.Branches.Add(b);
            return await SaveBranch(db, b, r, isNew: true);
        }).Needs("clinic.edit");
        c.MapPut("/branches/{id:guid}", async (Guid clinicId, Guid id, BranchEdit r, Db db) =>
        {
            CheckBranch(r);
            await db.LockClinic();
            var b = await db.Branches.SingleOrDefaultAsync(x => x.Id == id) ?? throw Refused.NotFound("branch");
            if (!r.Active && !await db.Branches.AnyAsync(x => x.Id != id && x.Active)) throw Refused.Field("active", "A clinic needs at least one open branch.");
            return await SaveBranch(db, b, r, isNew: false);
        }).Needs("clinic.edit");

        // ---- roles ----
        c.MapGet("/roles", async (Guid clinicId, Db db, Who who) =>
        {
            var people = await db.Members.Where(m => m.Active).GroupBy(m => m.RoleId).ToDictionaryAsync(g => g.Key, g => g.Count());
            return (await db.Roles.AsNoTracking().OrderByDescending(r => r.Locked).ThenBy(r => r.Name).ToListAsync()).Select(r => Show(r, who, people.GetValueOrDefault(r.Id))).ToList();
        }).Needs("staff.view");
        c.MapPost("/roles", async (Guid clinicId, RoleEdit r, Db db, Who who) =>
        {
            CheckRole(r);
            var role = new Role { OrgId = clinicId, Name = r.Name.Trim(), Note = r.Note.Trim(), Perms = Clean(r.Perms) };
            if (!who.Holds(role)) throw Refused.Field("perms", "You can only give permissions that you have yourself.");
            db.Roles.Add(role);
            db.Note("added", "role", role.Id, new { role.Name });
            await db.SaveChangesAsync();
            return Show(role, who, 0);
        }).Needs("roles.edit");
        c.MapPut("/roles/{id:guid}", async (Guid clinicId, Guid id, RoleEdit r, Db db, Who who) =>
        {
            CheckRole(r);
            await db.LockClinic();
            var role = await db.Roles.SingleOrDefaultAsync(x => x.Id == id) ?? throw Refused.NotFound("role");
            if (role.Locked) throw Refused.NotAllowed("The Admin role always has every permission and can't be changed.");
            if (!who.Holds(role)) throw Refused.NotAllowed("This role can do more than you can, so you can't change it.");
            (role.Name, role.Note, role.Perms) = (r.Name.Trim(), r.Note.Trim(), Clean(r.Perms));
            if (!who.Holds(role)) throw Refused.Field("perms", "You can only give permissions that you have yourself.");
            await SaveWithHistory(db, role, "role", role.Id, role.Name);
            return Show(role, who, await db.Members.CountAsync(m => m.RoleId == id && m.Active));
        }).Needs("roles.edit");

        // ---- staff ----
        c.MapGet("/staff", (Guid clinicId, Db db, Who who) => Staff(db, who)).Needs("staff.view");
        c.MapGet("/staff/{id:guid}", async (Guid clinicId, Guid id, Db db, Who who) => (await Staff(db, who, id)).SingleOrDefault() ?? throw Refused.NotFound("person")).Needs("staff.view");
        c.MapPost("/staff", async (Guid clinicId, StaffEdit r, Db db, Who who) =>
        {
            await db.LockClinic();
            await CheckStaff(db, who, r);
            var m = new Member { OrgId = clinicId, Name = "", Phone = "", RoleId = r.RoleId };
            Fill(m, r);
            db.Members.Add(m);
            db.Note("added", "staff", m.Id, new { m.Name });
            await db.SaveChangesAsync();
            await SetBranches(db, m, r.BranchIds);
            return (await Staff(db, who, m.Id)).Single();
        }).Needs("staff.edit");
        c.MapPut("/staff/{id:guid}", async (Guid clinicId, Guid id, StaffEdit r, Db db, Who who) =>
        {
            await db.LockClinic();
            var m = await Reachable(db, who, id);
            await CheckStaff(db, who, r);
            if (id == who.Member!.Id && !r.Active) throw Refused.Field("active", "You can't switch off your own access. Ask another admin.");
            var wasAdmin = await db.Roles.AnyAsync(x => x.Id == m.RoleId && x.Locked);
            Fill(m, r);
            await SaveWithHistory(db, m, "staff", m.Id, m.Name);
            await SetBranches(db, m, r.BranchIds);
            if (wasAdmin && !await (from x in db.Members join role in db.Roles on x.RoleId equals role.Id where role.Locked && x.Active && x.UserId != null select x).AnyAsync())
                throw Refused.Field("roleId", "The clinic needs at least one admin who can sign in. Make someone else an admin first.");
            if (!m.Active) await CancelInvites(db, m.Id);
            return (await Staff(db, who, m.Id)).Single();
        }).Needs("staff.edit");
        c.MapPost("/staff/{id:guid}/invite", async (Guid clinicId, Guid id, InviteTo r, Db db, Who who, IMail mail, Site site) =>
        {
            new Check().Email(r.Email).Done();
            await db.LockClinic();
            var m = await Reachable(db, who, id);
            if (m.UserId is not null) throw new Refused(409, "already_joined", $"{m.Name} can already sign in.");
            if (!m.Active) throw new Refused(409, "not_active", "Turn this person's access on first.");
            await CancelInvites(db, id);
            var token = $"{clinicId:N}.{Keys.Random()}";
            var email = AccountEndpoints.Tidy(r.Email);
            db.Invites.Add(new() { OrgId = clinicId, MemberId = id, Email = email, TokenHash = Keys.Hash(token), ExpiresAt = DateTimeOffset.UtcNow.AddDays(InviteDays) });
            db.Note("invited", "staff", id, new { m.Name });
            await db.SaveChangesAsync();
            var clinic = (await db.Orgs.AsNoTracking().SingleAsync()).Name;
            // The secret sits after the #, which browsers never send, so it stays out of server logs.
            mail.Send(email, $"Join {clinic} on ClinicAssist", $"Hello {m.Name},\n\n{who.Member!.Name} has added you to {clinic} on ClinicAssist. Open this link to join:\n\n{site.Url}/join#{token}\n\nThe link works for {InviteDays} days. If you weren't expecting this, you can ignore it.");
            return (await Staff(db, who, id)).Single();
        }).Needs("staff.edit");

        // ---- joining from an invite ----
        app.MapPost("/api/invites/look", async (InviteToken r, Db db) =>
        {
            await using var tx = await db.Database.BeginTransactionAsync();
            var (_, m, i) = await Open(db, r.Token, null);
            return new InviteView((await db.Orgs.AsNoTracking().SingleAsync()).Name, m.Name, i.Email);
        }).WithTags("Clinics").RequireRateLimiting("auth");
        app.MapGroup("/api/invites").WithTags("Clinics").SignedIn().MapPost("/accept", async (InviteToken r, Db db, Who who) =>
        {
            var email = (await db.Users.AsNoTracking().SingleAsync(u => u.Id == who.UserId)).Email;
            var (org, m, i) = await Open(db, r.Token, who.UserId);
            if (i.Email != email) throw new Refused(403, "other_email", $"This invite was sent to {i.Email}. Sign in with that address to use it.");
            if (await db.Members.AnyAsync(x => x.UserId == who.UserId)) throw new Refused(409, "already_joined", "You already belong to this clinic.");
            m.UserId = who.UserId;
            i.AcceptedAt = DateTimeOffset.UtcNow;
            who.Member = m;
            db.Note("joined", "staff", m.Id, new { m.Name });
            await db.SaveChangesAsync();
            return new MyClinic(org, (await db.Orgs.AsNoTracking().SingleAsync()).Name);
        });
    }

    static async Task<(Guid Org, Member Member, Invite Invite)> Open(Db db, string token, Guid? user)
    {
        var no = new Refused(404, "invite_over", "This invite has been used, cancelled or has run out. Ask the clinic to send a new one.");
        if (!Guid.TryParseExact(token.Split('.')[0], "N", out var org)) throw no;
        await db.Identify(org, user);
        await db.LockClinic();
        var hash = Keys.Hash(token);
        var now = DateTimeOffset.UtcNow;
        var i = await db.Invites.SingleOrDefaultAsync(x => x.TokenHash == hash && x.AcceptedAt == null && x.CancelledAt == null && x.ExpiresAt > now) ?? throw no;
        var m = await db.Members.SingleOrDefaultAsync(x => x.Id == i.MemberId && x.Active && x.UserId == null) ?? throw no;
        return (org, m, i);
    }

    static async Task<ClinicView> View(Db db, Who who)
    {
        var o = await db.Orgs.AsNoTracking().SingleAsync();
        var plan = await db.Subscriptions.Select(s => new Plan(s.PlanId, s.Status, s.PeriodEndsAt)).SingleOrDefaultAsync();
        return new(o.Id, o.Name, o.ClinicType, o.Timezone, new(who.Member!.Id, who.Member.Name, who.Role!.Name, who.Role.Locked ? Permissions.All : who.Role.Perms), plan);
    }

    static void CheckBranch(BranchEdit r) => new Check().Text(r.Name, "name", "Enter the branch's name or area.").That(r.Address.Length <= 400, "address", "Keep this under 400 letters.").That(r.Phone.Length <= 20, "phone", "Keep this under 20 letters.")
        .That(r.ReceiptPrefix.Trim() is { Length: >= 1 and <= 4 } p && p.All(char.IsAsciiLetterOrDigit), "receiptPrefix", "Use 1 to 4 letters or numbers.").Done();

    static async Task<BranchView> SaveBranch(Db db, Branch b, BranchEdit r, bool isNew)
    {
        (b.Name, b.Address, b.Phone, b.ReceiptPrefix, b.Active) = (r.Name.Trim(), r.Address.Trim(), r.Phone.Trim(), r.ReceiptPrefix.Trim().ToUpperInvariant(), r.Active);
        if (isNew) { db.Note("added", "branch", b.Id, new { b.Name }); await db.SaveChangesAsync(); }
        else await SaveWithHistory(db, b, "branch", b.Id, b.Name);
        return new(b.Id, b.Name, b.Address, b.Phone, b.ReceiptPrefix, b.Active);
    }

    static void CheckRole(RoleEdit r) => new Check().Text(r.Name, "name", "Enter a name for this role.", 40).That(r.Note.Length <= 200, "note", "Keep this under 200 letters.").That(r.Perms.All(Permissions.All.Contains), "perms", "One of these permissions doesn't exist.").Done();
    static string[] Clean(string[] perms) => [.. Permissions.All.Where(perms.Contains)];
    static RoleView Show(Role r, Who who, int people) => new(r.Id, r.Name, r.Note, r.Perms, r.Locked, people, who.Holds(r));

    static async Task CheckStaff(Db db, Who who, StaffEdit r)
    {
        var branches = r.BranchIds.Distinct().ToArray();
        var role = await db.Roles.AsNoTracking().SingleOrDefaultAsync(x => x.Id == r.RoleId);
        new Check().Text(r.Name, "name", "Enter their name.").Text(r.Phone, "phone", "Enter a phone number.", 20).That(r.JobTitle.Length <= 60, "jobTitle", "Keep this under 60 letters.")
            .That(r.Fee is null or (>= 0 and < 1_000_000), "fee", "Enter an amount from 0 upwards.").That(r.DiscountLimit is >= 0 and < 1_000_000, "discountLimit", "Enter an amount from 0 upwards.")
            .That(role is not null, "roleId", "Choose a role.").That(role is null || who.Holds(role), "roleId", "This role can do more than you can, so you can't give it to anyone.")
            .That(branches.Length > 0 && await db.Branches.CountAsync(b => branches.Contains(b.Id)) == branches.Length, "branchIds", "Choose at least one branch.").Done();
    }

    /// <summary>Finds someone this person may manage: nobody can change the account of a person who can do more than they can.</summary>
    static async Task<Member> Reachable(Db db, Who who, Guid id)
    {
        var m = await db.Members.SingleOrDefaultAsync(x => x.Id == id) ?? throw Refused.NotFound("person");
        if (!who.Holds(await db.Roles.AsNoTracking().SingleAsync(x => x.Id == m.RoleId))) throw Refused.NotAllowed($"{m.Name} can do more than you can, so only an admin can change this.");
        return m;
    }

    static void Fill(Member m, StaffEdit r) => (m.Name, m.Phone, m.JobTitle, m.IsDoctor, m.Fee, m.DiscountLimit, m.RoleId, m.Active) =
        (r.Name.Trim(), r.Phone.Trim(), r.JobTitle.Trim(), r.IsDoctor, r.IsDoctor ? r.Fee : null, r.DiscountLimit, r.RoleId, r.Active);

    static async Task SetBranches(Db db, Member m, Guid[] ids)
    {
        await db.MemberBranches.Where(x => x.MemberId == m.Id && !ids.Contains(x.BranchId)).ExecuteDeleteAsync();
        var have = await db.MemberBranches.Where(x => x.MemberId == m.Id).Select(x => x.BranchId).ToListAsync();
        db.MemberBranches.AddRange(ids.Distinct().Except(have).Select(b => new MemberBranch { OrgId = m.OrgId, MemberId = m.Id, BranchId = b }));
        await db.SaveChangesAsync();
    }

    static Task CancelInvites(Db db, Guid member) =>
        db.Invites.Where(i => i.MemberId == member && i.AcceptedAt == null && i.CancelledAt == null).ExecuteUpdateAsync(u => u.SetProperty(i => i.CancelledAt, DateTimeOffset.UtcNow));

    static async Task<List<StaffView>> Staff(Db db, Who who, Guid? only = null)
    {
        var people = await (from m in db.Members.AsNoTracking() join r in db.Roles on m.RoleId equals r.Id where only == null || m.Id == only orderby m.Active descending, m.Name select new { m, r.Name }).ToListAsync();
        var branches = (await db.MemberBranches.AsNoTracking().Where(b => only == null || b.MemberId == only).ToListAsync()).ToLookup(b => b.MemberId, b => b.BranchId);
        var invites = (await db.Invites.AsNoTracking().Where(i => i.AcceptedAt == null && i.CancelledAt == null && (only == null || i.MemberId == only)).ToListAsync()).ToDictionary(i => i.MemberId);
        return [.. people.Select(p =>
        {
            var i = invites.GetValueOrDefault(p.m.Id);
            var login = p.m.UserId is not null ? "joined" : i is null ? "none" : i.ExpiresAt > DateTimeOffset.UtcNow ? "invited" : "expired";
            return new StaffView(p.m.Id, p.m.Name, p.m.Phone, p.m.JobTitle, p.m.IsDoctor, p.m.Fee, p.m.DiscountLimit, p.m.RoleId, p.Name, [.. branches[p.m.Id]], p.m.Active, login, i?.Email, p.m.Id == who.Member!.Id);
        })];
    }

    /// <summary>Saves, and records which parts changed. Only the names of the parts are kept, not their contents.</summary>
    static async Task SaveWithHistory(Db db, object record, string entity, Guid id, string? name = null)
    {
        db.ChangeTracker.DetectChanges();
        var changed = db.Entry(record).Properties.Where(p => p.IsModified).Select(p => p.Metadata.Name).ToArray();
        if (changed.Length > 0) db.Note("changed", entity, id, new { Name = name, changed });
        await db.SaveChangesAsync();
    }
}
