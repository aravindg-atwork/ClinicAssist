using System.Net;
using Npgsql;
using static System.Net.Http.HttpMethod;

namespace ClinicAssist.Tests;

public class AccountTests(Server server)
{
    static readonly object Phone = new { name = "Phone", web = false };

    [Fact]
    public async Task Signing_up_needs_the_code_from_the_email()
    {
        var email = Server.Email();
        var p = server.NewPerson();
        await p.Ok(Post, "/api/auth/sign-up", new { name = "Meena", email = email.ToUpperInvariant(), password = Server.Password });
        await p.No(403, "verify_email", Post, "/api/auth/sign-in", new { email, password = Server.Password, device = Phone });
        var wrong = server.Inbox.Code(email) == "000000" ? "000001" : "000000";
        await p.No(400, "check_fields", Post, "/api/auth/verify", new { email, password = Server.Password, code = wrong, device = Phone });
        await p.Ok(Post, "/api/auth/verify", new { email, password = Server.Password, code = server.Inbox.Code(email), device = Phone });
        await p.No(400, "check_fields", Post, "/api/auth/verify", new { email, password = Server.Password, code = server.Inbox.Code(email), device = Phone }); // works once
        await p.Ok(Post, "/api/auth/sign-in", new { email, password = Server.Password, device = Phone });
    }

    [Fact]
    public async Task Five_guesses_at_a_code_and_it_stops_working_even_all_at_once()
    {
        var email = Server.Email();
        var p = server.NewPerson();
        await p.Ok(Post, "/api/auth/sign-up", new { name = "Meena", email, password = Server.Password });
        var code = server.Inbox.Code(email);
        var wrong = code == "000000" ? "000001" : "000000";
        await Task.WhenAll(Enumerable.Range(0, 8).Select(_ => p.No(400, "check_fields", Post, "/api/auth/verify", new { email, password = Server.Password, code = wrong, device = Phone })));
        await p.No(400, "check_fields", Post, "/api/auth/verify", new { email, password = Server.Password, code, device = Phone });
    }

    [Fact]
    public async Task Signing_up_with_a_taken_email_looks_the_same_and_changes_nothing()
    {
        var p = await server.Join();
        var (status, body) = await server.NewPerson().Send(Post, "/api/auth/sign-up", new { name = "Thief", email = p.Email, password = "another password 1" });
        Assert.Equal(HttpStatusCode.Accepted, status);
        Assert.Equal(default, body);
        Assert.Contains(server.Inbox.All, m => m.To == p.Email && m.Subject.Contains("already have"));
        await p.No(401, "wrong_sign_in", Post, "/api/auth/sign-in", new { email = p.Email, password = "another password 1", device = Phone });
    }

    [Fact]
    public async Task Someone_elses_sign_up_with_my_email_cant_be_proven_by_me()
    {
        var email = Server.Email();
        var p = server.NewPerson();
        await p.Ok(Post, "/api/auth/sign-up", new { name = "Thief", email, password = "the thief's password" });
        await p.No(400, "check_fields", Post, "/api/auth/verify", new { email, password = Server.Password, code = server.Inbox.Code(email), device = Phone });
    }

    [Fact]
    public async Task Ten_wrong_passwords_lock_the_account_until_a_reset()
    {
        var p = await server.Join();
        for (var i = 0; i < 10; i++) await p.No(401, "wrong_sign_in", Post, "/api/auth/sign-in", new { email = p.Email, password = "wrong", device = Phone });
        await p.No(429, "wait", Post, "/api/auth/sign-in", new { email = p.Email, password = Server.Password, device = Phone });
        await p.Ok(Post, "/api/auth/forgot", new { email = p.Email });
        await p.Ok(Post, "/api/auth/reset", new { email = p.Email, code = server.Inbox.Code(p.Email), password = "a brand new one 9", device = Phone });
        await p.No(401, "signed_out", Get, "/api/me"); // a reset signs every device out
        await p.No(401, "wrong_sign_in", Post, "/api/auth/sign-in", new { email = p.Email, password = Server.Password, device = Phone });
        await p.Ok(Post, "/api/auth/sign-in", new { email = p.Email, password = "a brand new one 9", device = Phone });
    }

    [Fact]
    public async Task Asking_to_reset_an_unknown_email_says_nothing()
    {
        var email = Server.Email();
        Assert.Equal(HttpStatusCode.Accepted, (await server.NewPerson().Send(Post, "/api/auth/forgot", new { email })).Status);
        Assert.DoesNotContain(server.Inbox.All, m => m.To == email);
    }

    [Fact]
    public async Task A_lost_reply_can_be_retried_but_an_old_copy_signs_the_device_out()
    {
        var p = await server.Join();
        await p.Ok(Post, "/api/auth/renew", new { refreshToken = p.Refresh });
        var again = await p.Ok(Post, "/api/auth/renew", new { refreshToken = p.Refresh }); // the first reply never arrived
        var second = again.GetProperty("refreshToken").GetString();
        var third = (await p.Ok(Post, "/api/auth/renew", new { refreshToken = second })).GetProperty("refreshToken").GetString();
        await using (var db = new NpgsqlConnection(server.Postgres.GetConnectionString()))
        {
            await db.OpenAsync();
            await using var c = new NpgsqlCommand("update sessions s set rotated_at = now() - interval '11 minutes' from users u where u.id = s.user_id and u.email = $1", db) { Parameters = { new() { Value = p.Email } } };
            await c.ExecuteNonQueryAsync();
        }
        await p.No(401, "signed_out", Post, "/api/auth/renew", new { refreshToken = second });
        await p.No(401, "signed_out", Post, "/api/auth/renew", new { refreshToken = third });
        await p.No(401, "signed_out", Get, "/api/me");
    }

    [Fact]
    public async Task The_website_keeps_its_token_in_a_cookie_that_page_code_cant_read()
    {
        var p = await server.Join();
        var web = server.NewPerson();
        using var r = await web.Http.PostAsync("/api/auth/sign-in", System.Net.Http.Json.JsonContent.Create(new { email = p.Email, password = Server.Password, device = new { name = "Chrome", web = true } }));
        var cookie = Assert.Single(r.Headers.GetValues("Set-Cookie"));
        Assert.Contains("httponly", cookie); Assert.Contains("samesite=strict", cookie); Assert.Contains("path=/api/auth", cookie);
        Assert.Contains("\"refreshToken\":null", await r.Content.ReadAsStringAsync());
        await web.Ok(Post, "/api/auth/renew", new { refreshToken = (string?)null });
    }

    [Fact]
    public async Task A_lost_phone_can_be_signed_out_from_another_device_at_once()
    {
        var phone = await server.Join();
        var laptop = server.SignedIn(await phone.Ok(Post, "/api/auth/sign-in", new { email = phone.Email, password = Server.Password, device = new { name = "Laptop", web = false } }), phone.Email);
        var lost = (await laptop.Get("/api/me/devices")).EnumerateArray().Single(d => !d.GetProperty("thisOne").GetBoolean()).GetProperty("id").GetString();
        await (await server.Join()).No(404, "not_found", Delete, $"/api/me/devices/{lost}"); // a stranger can't
        await laptop.Ok(Delete, $"/api/me/devices/{lost}");
        await phone.No(401, "signed_out", Get, "/api/me");
        await phone.No(401, "signed_out", Post, "/api/auth/renew", new { refreshToken = phone.Refresh });
        await laptop.Get("/api/me");
    }

    [Fact]
    public async Task Weak_passwords_and_bad_emails_are_refused_beside_the_right_box()
    {
        var no = await server.NewPerson().No(400, "check_fields", Post, "/api/auth/sign-up", new { name = " ", email = "nope", password = "short" });
        Assert.Equal(["email", "name", "password"], no.GetProperty("errors").EnumerateObject().Select(e => e.Name).Order());
        Assert.Equal(HttpStatusCode.BadRequest, (await server.NewPerson().Send(Post, "/api/auth/sign-up", new { name = "x" })).Status);
    }

    [Fact]
    public async Task Without_a_login_nothing_opens() => Assert.Equal(HttpStatusCode.Unauthorized, (await server.NewPerson().Send(Get, "/api/me")).Status);
}
