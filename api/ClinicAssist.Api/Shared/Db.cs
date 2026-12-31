using System.Net;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;

namespace ClinicAssist.Api.Shared;

public class User
{
    public Guid Id { get; init; } = Guid.CreateVersion7();
    public required string Email { get; init; }
    public required string Name { get; set; }
    public required string PasswordHash { get; set; }
    public DateTimeOffset? EmailVerifiedAt { get; set; }
    public int FailedCount { get; set; }
    public DateTimeOffset? LockedUntil { get; set; }
    public DateTimeOffset? DisabledAt { get; set; }
}

public class Session
{
    public Guid Id { get; init; } = Guid.CreateVersion7();
    public Guid UserId { get; init; }
    public required string DeviceName { get; init; }
    public required string RefreshHash { get; set; }
    public string? PreviousHash { get; set; }
    public DateTimeOffset RotatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset ExpiresAt { get; set; }
    public DateTimeOffset? RevokedAt { get; set; }
    public DateTimeOffset CreatedAt { get; init; } = DateTimeOffset.UtcNow;
}

public class EmailCode
{
    public Guid Id { get; init; } = Guid.CreateVersion7();
    public Guid UserId { get; init; }
    public required string Purpose { get; init; }
    public required string CodeHash { get; init; }
    public int Attempts { get; set; }
    public DateTimeOffset ExpiresAt { get; init; }
    public DateTimeOffset? UsedAt { get; set; }
    public DateTimeOffset CreatedAt { get; init; } = DateTimeOffset.UtcNow;
}

public class Org
{
    public Guid Id { get; init; } = Guid.CreateVersion7();
    public required string Name { get; set; }
    public required string ClinicType { get; set; }
    public string Timezone { get; set; } = "Asia/Kolkata";
    public DateTimeOffset? ClosedAt { get; set; }
}

public class Subscription
{
    public Guid OrgId { get; init; }
    public string PlanId { get; init; } = "";
    public string Status { get; init; } = "";
    public DateTimeOffset PeriodEndsAt { get; init; }
}

/// <summary>Anything that belongs to one clinic. The database key is always the clinic and the record together.</summary>
public abstract class ClinicRecord
{
    public Guid OrgId { get; init; }
    public Guid Id { get; init; } = Guid.CreateVersion7();
}

public class Branch : ClinicRecord
{
    public required string Name { get; set; }
    public string Address { get; set; } = "";
    public string Phone { get; set; } = "";
    public required string ReceiptPrefix { get; set; }
    public bool Active { get; set; } = true;
}

public class Role : ClinicRecord
{
    public required string Name { get; set; }
    public string Note { get; set; } = "";
    public string[] Perms { get; set; } = [];
    public bool Locked { get; init; }
}

public class Member : ClinicRecord
{
    public Guid? UserId { get; set; }
    public Guid RoleId { get; set; }
    public required string Name { get; set; }
    public required string Phone { get; set; }
    public string JobTitle { get; set; } = "";
    public bool IsDoctor { get; set; }
    public decimal? Fee { get; set; }
    public decimal DiscountLimit { get; set; }
    public bool Active { get; set; } = true;
}

public class MemberBranch
{
    public Guid OrgId { get; init; }
    public Guid MemberId { get; init; }
    public Guid BranchId { get; init; }
}

public class Invite : ClinicRecord
{
    public Guid MemberId { get; init; }
    public required string Email { get; init; }
    public required string TokenHash { get; init; }
    public DateTimeOffset ExpiresAt { get; init; }
    public DateTimeOffset? AcceptedAt { get; set; }
    public DateTimeOffset? CancelledAt { get; set; }
    public DateTimeOffset CreatedAt { get; init; } = DateTimeOffset.UtcNow;
}

public class AuditEntry : ClinicRecord
{
    public Guid? MemberId { get; init; }
    public Guid? UserId { get; init; }
    public required string Action { get; init; }
    public required string Entity { get; init; }
    public Guid? EntityId { get; init; }
    public string Detail { get; init; } = "{}";
    public IPAddress? Ip { get; init; }
}

public class Db(DbContextOptions<Db> options, Who who) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Session> Sessions => Set<Session>();
    public DbSet<EmailCode> EmailCodes => Set<EmailCode>();
    public DbSet<Org> Orgs => Set<Org>();
    public DbSet<Subscription> Subscriptions => Set<Subscription>();
    public DbSet<Branch> Branches => Set<Branch>();
    public DbSet<Role> Roles => Set<Role>();
    public DbSet<Member> Members => Set<Member>();
    public DbSet<MemberBranch> MemberBranches => Set<MemberBranch>();
    public DbSet<Invite> Invites => Set<Invite>();
    public DbSet<AuditEntry> AuditLog => Set<AuditEntry>();

    protected override void OnModelCreating(ModelBuilder m)
    {
        m.Entity<Org>().HasQueryFilter(x => x.Id == who.OrgId);
        m.Entity<Subscription>().HasKey(x => x.OrgId);
        m.Entity<Subscription>().HasQueryFilter(x => x.OrgId == who.OrgId);
        m.Entity<MemberBranch>().HasKey(x => new { x.OrgId, x.MemberId, x.BranchId });
        m.Entity<MemberBranch>().HasQueryFilter(x => x.OrgId == who.OrgId);
        Own<Branch>(); Own<Role>(); Own<Member>(); Own<Invite>(); Own<AuditEntry>();
        m.Entity<AuditEntry>().Property(x => x.Detail).HasColumnType("jsonb");
        m.Entity<AuditEntry>().Property<DateTimeOffset>("At").HasDefaultValueSql("now()");

        void Own<T>() where T : ClinicRecord
        {
            m.Entity<T>().HasKey(x => new { x.OrgId, x.Id });
            m.Entity<T>().Property(x => x.Id).ValueGeneratedNever();
            m.Entity<T>().HasQueryFilter(x => x.OrgId == who.OrgId);
        }
    }

    /// <summary>Tells Postgres who is asking, for this transaction only. Its row rules depend on this.</summary>
    public Task Identify(Guid? org, Guid? user)
    {
        who.OrgId = org;
        return Database.ExecuteSqlAsync($"select set_config('app.org_id', {org?.ToString() ?? ""}, true), set_config('app.user_id', {user?.ToString() ?? ""}, true)");
    }

    /// <summary>Makes changes to staff and roles in one clinic wait for each other, so two people can't remove the last admin at once.</summary>
    public Task LockClinic() => Database.ExecuteSqlAsync($"select 1 from orgs where id = {who.OrgId} for update");

    /// <summary>Adds a line to the clinic's history. Put names of what changed in the detail, never patient details.</summary>
    public void Note(string action, string entity, Guid? id, object? detail = null) => AuditLog.Add(new()
    {
        OrgId = who.OrgId ?? throw new InvalidOperationException("No clinic chosen"),
        MemberId = who.Member?.Id,
        UserId = who.UserId,
        Action = action,
        Entity = entity,
        EntityId = id,
        Ip = who.Ip,
        Detail = JsonSerializer.Serialize(detail ?? new { }),
    });
}
