using System.Reflection;
using Npgsql;

namespace ClinicAssist.Api.Shared;

/// <summary>Applies the numbered SQL files, each once and in order. Run as the database owner: ClinicAssist.Api migrate</summary>
public static class Migrate
{
    public static async Task Run(string owner, string apiPassword)
    {
        await using var db = new NpgsqlConnection(owner);
        await db.OpenAsync();
        await Do("select pg_advisory_lock(727274)"); // two servers starting together take turns
        await Do("create schema if not exists upkeep; create table if not exists upkeep.migrations (name text primary key, at timestamptz not null default now())");
        var code = Assembly.GetExecutingAssembly();
        foreach (var name in code.GetManifestResourceNames().Where(n => char.IsDigit(n[0])).Order(StringComparer.Ordinal))
        {
            await using var tx = await db.BeginTransactionAsync();
            await using var seen = new NpgsqlCommand("select 1 from upkeep.migrations where name = $1", db, tx) { Parameters = { new() { Value = name } } };
            if (await seen.ExecuteScalarAsync() is not null) continue;
            using var file = new StreamReader(code.GetManifestResourceStream(name)!);
            await Do(await file.ReadToEndAsync());
            await using var add = new NpgsqlCommand("insert into upkeep.migrations (name) values ($1)", db, tx) { Parameters = { new() { Value = name } } };
            await add.ExecuteNonQueryAsync();
            await tx.CommitAsync();
            Console.WriteLine($"Applied {name}");
        }
        // The login the API uses. It holds only what the clinic_api role was given. Its password follows the settings.
        await using var quote = new NpgsqlCommand("select quote_literal($1)", db) { Parameters = { new() { Value = apiPassword } } };
        var password = (string)(await quote.ExecuteScalarAsync())!;
        await Do("do $$ begin if not exists (select 1 from pg_roles where rolname = 'clinic_app') then create role clinic_app; end if; end $$");
        await Do($"alter role clinic_app login nosuperuser nobypassrls password {password}");
        await Do("grant clinic_api to clinic_app");

        async Task Do(string sql) { await using var c = new NpgsqlCommand(sql, db); await c.ExecuteNonQueryAsync(); }
    }

    /// <summary>Refuses to start on a login that could see past the clinic separation rules.</summary>
    public static async Task RequireLimitedLogin(string api)
    {
        await using var db = new NpgsqlConnection(api);
        await db.OpenAsync();
        await using var c = new NpgsqlCommand("select rolsuper or rolbypassrls or exists (select 1 from pg_tables where schemaname = 'public' and tableowner = current_user) from pg_roles where rolname = current_user", db);
        if ((bool)(await c.ExecuteScalarAsync())!) throw new InvalidOperationException("ConnectionStrings:Api must use the limited clinic_app login, not the database owner.");
    }
}
