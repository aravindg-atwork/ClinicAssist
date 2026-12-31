using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace ClinicAssist.Api.Shared;

public static class Health
{
    public static void AddDbContextCheckLite(this IHealthChecksBuilder b) => b.AddCheck<DbCheck>("database");
    sealed class DbCheck(Db db) : IHealthCheck
    {
        public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext _, CancellationToken ct) => await db.Database.CanConnectAsync(ct) ? HealthCheckResult.Healthy() : HealthCheckResult.Unhealthy();
    }
}
