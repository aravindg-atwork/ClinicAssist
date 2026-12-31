using System.Net;
using Microsoft.EntityFrameworkCore;

namespace ClinicAssist.Api.Shared;

/// <summary>Who is making this request, and in which clinic.</summary>
public sealed class Who
{
    public Guid UserId { get; set; }
    public Guid SessionId { get; set; }
    public Guid? OrgId { get; set; }
    public Member? Member { get; set; }
    public Role? Role { get; set; }
    public IPAddress? Ip { get; set; }

    public bool Can(string perm) => Role is not null && (Role.Locked || Role.Perms.Contains(perm));
    /// <summary>True when this person already holds everything in the list, so they can't hand out more than they have.</summary>
    public bool Holds(Role other) => Role is { Locked: true } || (!other.Locked && other.Perms.All(Can));
}

/// <summary>What a clinic address needs. Null means anyone who works at the clinic.</summary>
public sealed record Needs(string? Perm);

public static class Gate
{
    /// <summary>For addresses that need a login but no clinic.</summary>
    public static RouteGroupBuilder SignedIn(this RouteGroupBuilder g) => g.Guard(inClinic: false);
    /// <summary>For addresses inside one clinic. Each must also say what it needs, or it refuses everyone.</summary>
    public static RouteGroupBuilder InClinic(this RouteGroupBuilder g) => g.Guard(inClinic: true);
    public static TBuilder Needs<TBuilder>(this TBuilder b, string perm) where TBuilder : IEndpointConventionBuilder => b.WithMetadata(new Needs(perm));
    public static TBuilder AnyMember<TBuilder>(this TBuilder b) where TBuilder : IEndpointConventionBuilder => b.WithMetadata(new Needs(null));

    static RouteGroupBuilder Guard(this RouteGroupBuilder g, bool inClinic) => g.RequireAuthorization().AddEndpointFilter(async (call, next) =>
    {
        var http = call.HttpContext;
        var who = http.RequestServices.GetRequiredService<Who>();
        var db = http.RequestServices.GetRequiredService<Db>();
        who.UserId = Guid.Parse(http.User.FindFirst("sub")!.Value);
        who.SessionId = Guid.Parse(http.User.FindFirst("sid")!.Value);
        who.Ip = http.Connection.RemoteIpAddress;

        // One transaction per request: it carries who is asking, and any refusal undoes everything.
        await using var tx = await db.Database.BeginTransactionAsync();
        var now = DateTimeOffset.UtcNow;
        if (!await db.Sessions.AnyAsync(s => s.Id == who.SessionId && s.UserId == who.UserId && s.RevokedAt == null && s.ExpiresAt > now)
            || !await db.Users.AnyAsync(u => u.Id == who.UserId && u.DisabledAt == null))
            throw new Refused(401, "signed_out", "You've been signed out. Please sign in again.");

        if (!inClinic) await db.Identify(null, who.UserId);
        else
        {
            var needs = http.GetEndpoint()?.Metadata.GetMetadata<Needs>() ?? throw new InvalidOperationException("This address doesn't say who may use it");
            await db.Identify(Guid.Parse((string)http.GetRouteValue("clinicId")!), who.UserId);
            who.Member = await db.Members.AsNoTracking().SingleOrDefaultAsync(m => m.UserId == who.UserId && m.Active);
            if (who.Member is null || !await db.Orgs.AnyAsync(o => o.ClosedAt == null)) throw Refused.NotFound("clinic");
            who.Role = await db.Roles.AsNoTracking().SingleAsync(r => r.Id == who.Member.RoleId);
            if (needs.Perm is not null && !who.Can(needs.Perm)) throw Refused.NotAllowed();
        }
        var result = await next(call);
        await tx.CommitAsync();
        return result;
    });
}
