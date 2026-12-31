using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.RegularExpressions;
using ClinicAssist.Api.Shared;
using ClinicAssist.Tests;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Npgsql;
using Testcontainers.PostgreSql;

[assembly: AssemblyFixture(typeof(Server))]

namespace ClinicAssist.Tests;

public sealed class Inbox : IMail
{
    public ConcurrentQueue<(string To, string Subject, string Text)> All { get; } = new();
    public void Send(string to, string subject, string text) => All.Enqueue((to, subject, text));
    public string Code(string to) => Regex.Match(All.Last(m => m.To == to && m.Subject.EndsWith("ClinicAssist code")).Subject, @"^\d{6}").Value;
    public string Invite(string to) => All.Last(m => m.To == to && m.Text.Contains("/join#")).Text.Split("/join#")[1].Split('\n')[0];
}

/// <summary>The real API on a real, throwaway Postgres. Only the mailbox is pretend.</summary>
public sealed class Server : WebApplicationFactory<Program>, IAsyncLifetime
{
    public PostgreSqlContainer Postgres { get; } = new PostgreSqlBuilder("postgres:18-alpine").WithCommand("-c", "fsync=off").Build();
    public Inbox Inbox { get; } = new();
    public string ApiDb { get; private set; } = "";

    public async ValueTask InitializeAsync()
    {
        await Postgres.StartAsync();
        var owner = Postgres.GetConnectionString();
        await Migrate.Run(owner, "it's-a-test");
        await Migrate.Run(owner, "it's-a-test"); // running it again must do no harm
        ApiDb = new NpgsqlConnectionStringBuilder(owner) { Username = "clinic_app", Password = "it's-a-test" }.ToString();
        _ = Services; // start once, before the tests run side by side
    }

    protected override void ConfigureWebHost(IWebHostBuilder b)
    {
        b.UseEnvironment("Development");
        foreach (var (k, v) in new Dictionary<string, string>
        {
            ["ConnectionStrings:Api"] = ApiDb,
            ["Auth:Secret"] = "only-for-tests-only-for-tests-only",
            ["Site:Url"] = "https://clinic.test",
            ["Mail:Host"] = "unused",
            ["Mail:From"] = "test@clinic.test",
            ["Limits:Auth"] = "100000",
            ["Limits:Renew"] = "100000",
        }) b.UseSetting(k, v);
        b.ConfigureServices(s => { s.RemoveAll<IMail>(); s.AddSingleton<IMail>(Inbox); });
    }

    public override async ValueTask DisposeAsync() { await base.DisposeAsync(); await Postgres.DisposeAsync(); }

    public Person NewPerson(string? token = null)
    {
        var http = CreateClient(new() { HandleCookies = true });
        if (token is not null) http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return new(http);
    }

    public static string Email() => $"p{Guid.NewGuid():N}@example.test";
    public const string Password = "correct horse 42";

    /// <summary>Signs up, proves the email and signs in.</summary>
    public async Task<Person> Join(string name = "Dr Meena", string? email = null)
    {
        email ??= Email();
        var p = NewPerson();
        await p.Ok(HttpMethod.Post, "/api/auth/sign-up", new { name, email, password = Password });
        return SignedIn(await p.Ok(HttpMethod.Post, "/api/auth/verify", new { email, password = Password, code = Inbox.Code(email), device = new { name = "Phone", web = false } }), email);
    }

    public Person SignedIn(JsonElement tokens, string email) => NewPerson(tokens.GetProperty("accessToken").GetString()) with { Email = email, Refresh = tokens.GetProperty("refreshToken").GetString() };

    public async Task<(Person Admin, string Clinic)> Clinic(string name = "Lotus Clinic", Person? by = null)
    {
        by ??= await Join();
        var c = await by.Ok(HttpMethod.Post, "/api/clinics", new { name, clinicType = "Naturopathy", branchName = "Main", phone = "9876543210", iAmADoctor = true });
        return (by, $"/api/clinics/{c.GetProperty("id").GetString()}");
    }

    /// <summary>Adds someone to a clinic with a role and has them accept the invite.</summary>
    public async Task<(Person Person, string Id)> Hire(Person admin, string clinic, string role, Person? person = null)
    {
        person ??= await Join("Ravi");
        var id = (await admin.Ok(HttpMethod.Post, $"{clinic}/staff", await admin.Staff(clinic, role))).GetProperty("id").GetString()!;
        await admin.Ok(HttpMethod.Post, $"{clinic}/staff/{id}/invite", new { email = person.Email });
        await person.Ok(HttpMethod.Post, "/api/invites/accept", new { token = Inbox.Invite(person.Email) });
        return (person, id);
    }
}

public sealed record Person(HttpClient Http)
{
    public string Email { get; init; } = "";
    public string? Refresh { get; init; }

    public async Task<(HttpStatusCode Status, JsonElement Body)> Send(HttpMethod method, string path, object? body = null)
    {
        using var m = new HttpRequestMessage(method, path) { Content = body is null ? null : JsonContent.Create(body) };
        using var r = await Http.SendAsync(m);
        var text = await r.Content.ReadAsStringAsync();
        return (r.StatusCode, text == "" ? default : JsonDocument.Parse(text).RootElement);
    }
    public async Task<JsonElement> Ok(HttpMethod method, string path, object? body = null)
    {
        var (status, answer) = await Send(method, path, body);
        Assert.True((int)status < 300, $"{method} {path} gave {(int)status}: {answer}");
        return answer;
    }
    public Task<JsonElement> Get(string path) => Ok(HttpMethod.Get, path);
    public async Task<JsonElement> No(int status, string code, HttpMethod method, string path, object? body = null)
    {
        var (got, answer) = await Send(method, path, body);
        Assert.True((int)got == status, $"{method} {path} gave {(int)got}, wanted {status}: {answer}");
        Assert.Equal(code, answer.GetProperty("code").GetString());
        return answer;
    }

    public async Task<string> RoleId(string clinic, string role) => (await Get($"{clinic}/roles")).EnumerateArray().Single(r => r.GetProperty("name").GetString() == role).GetProperty("id").GetString()!;
    public async Task<Dictionary<string, object?>> Staff(string clinic, string role) => new()
    {
        ["name"] = "Ravi",
        ["phone"] = "9000000000",
        ["jobTitle"] = "",
        ["isDoctor"] = false,
        ["fee"] = null,
        ["discountLimit"] = 0,
        ["active"] = true,
        ["roleId"] = await RoleId(clinic, role),
        ["branchIds"] = (await Get($"{clinic}/branches")).EnumerateArray().Select(b => b.GetProperty("id").GetString()).ToArray(),
    };
}
