using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using ClinicAssist.Api.Accounts;
using ClinicAssist.Api.Clinics;
using ClinicAssist.Api.Shared;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using OpenTelemetry.Metrics;
using OpenTelemetry.Trace;

var builder = WebApplication.CreateBuilder(args);
var config = builder.Configuration;
string Setting(string key) => config[key] is { Length: > 0 } v ? v : throw new InvalidOperationException($"The setting {key} is missing. See compose.yaml for every setting.");

if (args is ["migrate", ..])
{
    await Migrate.Run(Setting("ConnectionStrings:Owner"), Setting("Database:ApiPassword"));
    return;
}

var services = builder.Services;
var apiDb = Setting("ConnectionStrings:Api");
services.AddDbContext<Db>(o => o.UseNpgsql(apiDb).UseSnakeCaseNamingConvention());
services.AddScoped<Who>().AddScoped<Tokens>();
services.AddSingleton(new Keys(Setting("Auth:Secret"))).AddSingleton(new Site(Setting("Site:Url").TrimEnd('/')));
services.AddSingleton(config.GetSection("Mail").Get<MailSettings>() is { Host: not "", From: not "" } mail ? mail : throw new InvalidOperationException("The settings Mail:Host and Mail:From are missing. See compose.yaml for every setting."));
services.AddSingleton<SmtpMail>().AddSingleton<IMail>(s => s.GetRequiredService<SmtpMail>()).AddHostedService(s => s.GetRequiredService<SmtpMail>());

services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer();
services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme).Configure<Keys>((o, keys) =>
{
    o.MapInboundClaims = false;
    o.TokenValidationParameters = new() { ValidIssuer = Keys.Issuer, ValidAudience = Keys.Issuer, IssuerSigningKey = keys.Signing, ValidAlgorithms = ["HS256"], ClockSkew = TimeSpan.FromSeconds(30) };
});
services.AddAuthorization();

services.ConfigureHttpJsonOptions(o =>
{
    o.SerializerOptions.RespectNullableAnnotations = true;
    o.SerializerOptions.RespectRequiredConstructorParameters = true;
    o.SerializerOptions.NumberHandling = JsonNumberHandling.Strict;
});
services.AddProblemDetails().AddExceptionHandler<RefusedHandler>();
services.AddOpenApi(o => o.AddDocumentTransformer((d, _, _) => { d.Info = new() { Title = "ClinicAssist", Version = "1" }; d.Servers = []; return Task.CompletedTask; }));
services.AddHealthChecks().AddDbContextCheckLite();

services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = 429;
    o.OnRejected = async (c, ct) => await Results.Problem(statusCode: 429, title: "Too many tries. Wait a minute, then try again.", extensions: new Dictionary<string, object?> { ["code"] = "wait" }).ExecuteAsync(c.HttpContext);
    foreach (var (name, perMinute) in new[] { ("auth", config.GetValue("Limits:Auth", 30)), ("renew", config.GetValue("Limits:Renew", 120)) })
        o.AddPolicy(name, http => RateLimitPartition.GetFixedWindowLimiter(http.Connection.RemoteIpAddress?.ToString() ?? "", _ => new() { PermitLimit = perMinute, Window = TimeSpan.FromMinutes(1) }));
});
// Only the proxy in front of us may say what the visitor's address is.
services.Configure<ForwardedHeadersOptions>(o =>
{
    o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    foreach (var net in (config["Proxy:Networks"] ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)) o.KnownIPNetworks.Add(System.Net.IPNetwork.Parse(net));
});

if (config["OTEL_EXPORTER_OTLP_ENDPOINT"] is { Length: > 0 })
    services.AddOpenTelemetry()
        .WithTracing(t => t.AddAspNetCoreInstrumentation().AddNpgsql().AddOtlpExporter())
        .WithMetrics(m => m.AddAspNetCoreInstrumentation().AddOtlpExporter());

var app = builder.Build();
await Migrate.RequireLimitedLogin(apiDb);

app.UseForwardedHeaders();
app.UseExceptionHandler();
app.UseStatusCodePages();
app.Use((http, next) => { http.Response.Headers.CacheControl = "no-store"; http.Response.Headers.XContentTypeOptions = "nosniff"; return next(); });
app.UseAuthentication();
app.UseRateLimiter();
app.UseAuthorization();

app.MapHealthChecks("/health/ready");
app.MapGet("/health", () => "ok").ExcludeFromDescription();
if (app.Environment.IsDevelopment()) app.MapOpenApi();
app.MapAccounts();
app.MapClinics();
app.Run();

public partial class Program;
