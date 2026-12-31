using System.Text.Json;
using System.Text.RegularExpressions;
using ClinicAssist.Api.Clinics;
using ClinicAssist.Api.Shared;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using static System.Net.Http.HttpMethod;

namespace ClinicAssist.Tests;

public class ClinicTests(Server server)
{
    static string Id(JsonElement e) => e.GetProperty("id").GetString()!;

    [Fact]
    public async Task A_new_clinic_starts_with_a_branch_three_roles_an_admin_and_a_trial()
    {
        var (admin, clinic) = await server.Clinic();
        var c = await admin.Get(clinic);
        Assert.Equal("Admin", c.GetProperty("me").GetProperty("roleName").GetString());
        Assert.Equal("trial", c.GetProperty("plan").GetProperty("status").GetString());
        Assert.Equal(["Admin", "Doctor", "Receptionist"], (await admin.Get($"{clinic}/roles")).EnumerateArray().Select(r => r.GetProperty("name").GetString()));
        Assert.Single((await admin.Get($"{clinic}/branches")).EnumerateArray());
        Assert.Equal("Lotus Clinic", Assert.Single((await admin.Get("/api/me")).GetProperty("clinics").EnumerateArray()).GetProperty("name").GetString());
    }

    [Fact]
    public async Task One_clinic_cant_see_or_touch_another()
    {
        var (_, a) = await server.Clinic("A");
        var (b, bClinic) = await server.Clinic("B");
        await b.No(404, "not_found", Get, a);
        await b.No(404, "not_found", Get, $"{a}/staff");
        await b.No(404, "not_found", Post, $"{a}/roles", new { name = "x", note = "", perms = Array.Empty<string>() });
        // Another clinic's branch and role can't be used in my own clinic either.
        var (owner, a2) = await server.Clinic("A2");
        var theirs = await owner.Staff(a2, "Doctor");
        var no = await b.No(400, "check_fields", Post, $"{bClinic}/staff", theirs);
        Assert.Equal(["branchIds", "roleId"], no.GetProperty("errors").EnumerateObject().Select(e => e.Name).Order());
        await b.No(404, "not_found", Put, $"{bClinic}/branches/{((string[])theirs["branchIds"]!)[0]}", new { name = "x", address = "", phone = "", receiptPrefix = "Z", active = true });
    }

    [Fact]
    public async Task A_visiting_doctor_has_one_login_and_each_clinic_sees_only_its_own_record()
    {
        var doctor = await server.Join("Dr Visiting");
        var (a, aClinic) = await server.Clinic("A");
        var (b, bClinic) = await server.Clinic("B");
        await server.Hire(a, aClinic, "Doctor", doctor);
        await server.Hire(b, bClinic, "Receptionist", doctor);
        Assert.Equal(["A", "B"], (await doctor.Get("/api/me")).GetProperty("clinics").EnumerateArray().Select(c => c.GetProperty("name").GetString()));
        Assert.Equal("Doctor", (await doctor.Get(aClinic)).GetProperty("me").GetProperty("roleName").GetString());
        Assert.Equal("Receptionist", (await doctor.Get(bClinic)).GetProperty("me").GetProperty("roleName").GetString());
        Assert.Equal(2, (await a.Get($"{aClinic}/staff")).GetArrayLength());
    }

    [Fact]
    public async Task Staff_can_only_do_what_their_role_allows()
    {
        var (admin, clinic) = await server.Clinic();
        var (desk, _) = await server.Hire(admin, clinic, "Receptionist");
        await desk.Get(clinic);
        await desk.No(403, "not_allowed", Get, $"{clinic}/staff");
        await desk.No(403, "not_allowed", Put, clinic, new { name = "Mine now", clinicType = "x", timezone = "Asia/Kolkata" });
        await desk.No(403, "not_allowed", Get, $"{clinic}/history");
    }

    [Fact]
    public async Task Someone_who_manages_staff_cant_make_themselves_more_powerful()
    {
        var (admin, clinic) = await server.Clinic();
        await admin.Ok(Post, $"{clinic}/roles", new { name = "Manager", note = "", perms = new[] { "staff.view", "staff.edit", "roles.edit", "queue.view" } });
        var (manager, me) = await server.Hire(admin, clinic, "Manager");
        var adminId = (await admin.Get(clinic)).GetProperty("me").GetProperty("memberId").GetString();
        await manager.No(400, "check_fields", Put, $"{clinic}/staff/{me}", await admin.Staff(clinic, "Admin"));
        await manager.No(400, "check_fields", Post, $"{clinic}/staff", await admin.Staff(clinic, "Doctor"));
        await manager.No(403, "not_allowed", Put, $"{clinic}/staff/{adminId}", await admin.Staff(clinic, "Manager"));
        await manager.No(400, "check_fields", Post, $"{clinic}/roles", new { name = "Sneaky", note = "", perms = new[] { "reports.view" } });
        await manager.No(400, "check_fields", Put, $"{clinic}/roles/{await admin.RoleId(clinic, "Manager")}", new { name = "Manager", note = "", perms = Permissions.All });
        await manager.No(403, "not_allowed", Put, $"{clinic}/roles/{await admin.RoleId(clinic, "Doctor")}", new { name = "Doctor", note = "", perms = Array.Empty<string>() });
        await manager.Ok(Post, $"{clinic}/roles", new { name = "Helper", note = "", perms = new[] { "queue.view" } });
        await admin.No(403, "not_allowed", Put, $"{clinic}/roles/{await admin.RoleId(clinic, "Admin")}", new { name = "Admin", note = "", perms = Array.Empty<string>() });
    }

    [Fact]
    public async Task A_clinic_always_keeps_an_admin_even_when_two_step_down_at_once()
    {
        var (a, clinic) = await server.Clinic();
        var aId = (await a.Get(clinic)).GetProperty("me").GetProperty("memberId").GetString();
        var doctor = await a.Staff(clinic, "Doctor");
        await a.No(400, "check_fields", Put, $"{clinic}/staff/{aId}", doctor);
        var (b, bId) = await server.Hire(a, clinic, "Admin");
        var both = await Task.WhenAll(a.Send(Put, $"{clinic}/staff/{aId}", doctor), b.Send(Put, $"{clinic}/staff/{bId}", doctor));
        Assert.Equal([200, 400], both.Select(r => (int)r.Status).Order());
    }

    [Fact]
    public async Task Switching_someone_off_takes_effect_at_once()
    {
        var (admin, clinic) = await server.Clinic();
        var (ravi, id) = await server.Hire(admin, clinic, "Doctor");
        await ravi.Get(clinic);
        var off = await admin.Staff(clinic, "Doctor");
        off["active"] = false;
        await admin.Ok(Put, $"{clinic}/staff/{id}", off);
        await ravi.No(404, "not_found", Get, clinic);
        Assert.Empty((await ravi.Get("/api/me")).GetProperty("clinics").EnumerateArray());
    }

    [Fact]
    public async Task An_invite_works_once_only_for_its_email_and_a_new_one_replaces_it()
    {
        var (admin, clinic) = await server.Clinic();
        var ravi = await server.Join("Ravi");
        var other = await server.Join("Other");
        var id = Id(await admin.Ok(Post, $"{clinic}/staff", await admin.Staff(clinic, "Doctor")));
        await admin.Ok(Post, $"{clinic}/staff/{id}/invite", new { email = ravi.Email });
        var old = server.Inbox.Invite(ravi.Email);
        Assert.Equal("invited", (await admin.Ok(Post, $"{clinic}/staff/{id}/invite", new { email = ravi.Email })).GetProperty("login").GetString());
        var token = server.Inbox.Invite(ravi.Email);
        await server.NewPerson().No(404, "invite_over", Post, "/api/invites/look", new { token = old });
        Assert.Equal("Lotus Clinic", (await server.NewPerson().Ok(Post, "/api/invites/look", new { token })).GetProperty("clinicName").GetString());
        await other.No(403, "other_email", Post, "/api/invites/accept", new { token });
        await ravi.Ok(Post, "/api/invites/accept", new { token });
        await ravi.No(404, "invite_over", Post, "/api/invites/accept", new { token });
        await other.No(404, "invite_over", Post, "/api/invites/accept", new { token = "rubbish" });
        Assert.Equal("joined", (await admin.Get($"{clinic}/staff/{id}")).GetProperty("login").GetString());
    }

    [Fact]
    public async Task Two_branches_cant_share_receipt_letters_and_one_must_stay_open()
    {
        var (admin, clinic) = await server.Clinic();
        var no = await admin.No(400, "check_fields", Post, $"{clinic}/branches", new { name = "Anna Nagar", address = "", phone = "", receiptPrefix = "a", active = true });
        Assert.True(no.GetProperty("errors").TryGetProperty("receiptPrefix", out _));
        await admin.Ok(Post, $"{clinic}/branches", new { name = "Anna Nagar", address = "", phone = "", receiptPrefix = "an", active = false });
        var main = Id((await admin.Get($"{clinic}/branches"))[0]);
        await admin.No(400, "check_fields", Put, $"{clinic}/branches/{main}", new { name = "Main", address = "", phone = "", receiptPrefix = "A", active = false });
    }

    [Fact]
    public async Task Changes_are_kept_in_the_clinics_history_without_the_values()
    {
        var (admin, clinic) = await server.Clinic();
        await admin.Ok(Put, clinic, new { name = "Lotus Care", clinicType = "Naturopathy", timezone = "Asia/Kolkata" });
        var top = (await admin.Get($"{clinic}/history"))[0];
        Assert.Equal("changed", top.GetProperty("action").GetString());
        Assert.Contains("\"Name\"", top.GetProperty("detail").GetString());
        Assert.DoesNotContain("Lotus Care", top.GetProperty("detail").GetString());
    }

    [Fact]
    public void Every_address_inside_a_clinic_says_who_may_use_it()
    {
        var open = server.Services.GetRequiredService<EndpointDataSource>().Endpoints.OfType<RouteEndpoint>()
            .Where(e => e.RoutePattern.RawText!.StartsWith("/api/clinics/{") && e.Metadata.GetMetadata<Needs>() is null).Select(e => e.DisplayName);
        Assert.Empty(open);
    }

    [Fact]
    public void Permissions_match_the_phone_app()
    {
        var phone = File.ReadAllText(Path.Combine(Repo.Root, "src/lib/logic.ts"));
        string[] Ids(string from, string to) => [.. Regex.Matches(phone.Split(from)[1].Split(to)[0], @"'([a-z]+\.[a-z]+)'").Select(m => m.Groups[1].Value)];
        Assert.Equal(Ids("export const PERMS", "export const ALL_PERMS"), Permissions.All);
        Assert.Equal(Ids("id: 'doctor'", "}"), Permissions.Doctor);
        Assert.Equal(Ids("id: 'reception'", "}"), Permissions.Receptionist);
    }
}
