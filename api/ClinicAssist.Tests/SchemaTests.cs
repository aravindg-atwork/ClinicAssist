using System.Runtime.CompilerServices;
using System.Text;
using ClinicAssist.Api.Shared;
using Npgsql;

namespace ClinicAssist.Tests;

public static class Repo
{
    public static string Root { get; } = Find();
    static string Find([CallerFilePath] string here = "") => Path.GetFullPath(Path.Combine(Path.GetDirectoryName(here)!, "../.."));
}

public class SchemaTests(Server server)
{
    [Fact]
    public async Task The_database_keeps_its_own_promises()
    {
        await server.Postgres.ExecScriptAsync("create database promises");
        await Migrate.Run(new NpgsqlConnectionStringBuilder(server.Postgres.GetConnectionString()) { Database = "promises" }.ToString(), "it's-a-test");
        var script = await File.ReadAllTextAsync(Path.Combine(Repo.Root, "api/ClinicAssist.Tests/schema.test.sql"));
        await server.Postgres.CopyAsync(Encoding.UTF8.GetBytes(script), "/tmp/test.sql");
        var r = await server.Postgres.ExecAsync(["psql", "-X", "-q", "-U", "postgres", "-d", "promises", "-v", "ON_ERROR_STOP=1", "-f", "/tmp/test.sql"]);
        Assert.True(r.ExitCode == 0, r.Stderr);
        Assert.Equal(script.Split("select pg_temp.").Length - 1, r.Stderr.Split("ok   ").Length - 1);
    }

    [Fact]
    public async Task Every_table_with_clinic_data_is_separated()
    {
        await using var db = new NpgsqlConnection(server.Postgres.GetConnectionString());
        await db.OpenAsync();
        await using var c = new NpgsqlCommand("select string_agg(relname, ',' order by relname) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not (relrowsecurity and relforcerowsecurity)", db);
        Assert.Equal("email_codes,plans,sessions,users", await c.ExecuteScalarAsync());
    }

    [Fact]
    public async Task The_api_wont_start_as_the_database_owner() =>
        await Assert.ThrowsAsync<InvalidOperationException>(() => Migrate.RequireLimitedLogin(server.Postgres.GetConnectionString()));

    /// <summary>The website and phone are typed from this file. To refresh it after changing the API: UPDATE_CLIENT=1 dotnet test</summary>
    [Fact]
    public async Task The_saved_api_description_is_up_to_date()
    {
        var file = Path.Combine(Repo.Root, "packages/client/openapi.json");
        var now = (await server.CreateClient().GetStringAsync("/openapi/v1.json")).ReplaceLineEndings("\n") + "\n";
        if (Environment.GetEnvironmentVariable("UPDATE_CLIENT") == "1") { Directory.CreateDirectory(Path.GetDirectoryName(file)!); await File.WriteAllTextAsync(file, now); }
        Assert.Equal(await File.ReadAllTextAsync(file), now);
    }
}
