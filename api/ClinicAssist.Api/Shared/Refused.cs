using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace ClinicAssist.Api.Shared;

/// <summary>Stops a request with a message the person can act on. Throwing it also undoes the request's database work.</summary>
public sealed class Refused(int status, string code, string message, Dictionary<string, string[]>? errors = null) : Exception(message)
{
    public int Status => status;
    public string Code => code;
    public Dictionary<string, string[]>? Errors => errors;

    public static Refused NotFound(string what) => new(404, "not_found", $"We couldn't find that {what}.");
    public static Refused Field(string field, string message) => new(400, "check_fields", message, new() { [field] = [message] });
    public static Refused NotAllowed(string message = "Your role doesn't allow this. Ask your clinic's admin.") => new(403, "not_allowed", message);
}

/// <summary>Collects every problem in a form, so the person sees them all at once beside the right boxes.</summary>
public sealed class Check
{
    readonly Dictionary<string, string[]> _errors = [];

    public Check That(bool ok, string field, string message) { if (!ok) _errors.TryAdd(field, [message]); return this; }
    public Check Text(string? value, string field, string missing, int max = 120) =>
        That(!string.IsNullOrWhiteSpace(value), field, missing).That((value?.Length ?? 0) <= max, field, $"Keep this under {max} letters.");
    public Check Email(string? value, string field = "email") =>
        That(value is { Length: <= 254 } && System.Net.Mail.MailAddress.TryCreate(value.Trim(), out var a) && a.Address == value.Trim() && a.Host.Contains('.'), field, "Enter a full email address, like name@example.com.");
    public Check Password(string? value, string? email, string field = "password") =>
        That(value is { Length: >= 10 and <= 200 }, field, "Use at least 10 letters or numbers.")
        .That(!string.Equals(value, email, StringComparison.OrdinalIgnoreCase) && value?.Distinct().Count() >= 5, field, "This password is too easy to guess.");
    public void Done() { if (_errors.Count > 0) throw new Refused(400, "check_fields", "Please check the marked boxes.", _errors); }
}

public sealed class RefusedHandler(IProblemDetailsService problems) : IExceptionHandler
{
    static readonly Dictionary<string, (string Field, string Message)> Taken = new()
    {
        ["branches_org_id_receipt_prefix_key"] = ("receiptPrefix", "Another branch already uses these letters."),
        ["roles_name"] = ("name", "There is already a role with this name."),
    };

    public async ValueTask<bool> TryHandleAsync(HttpContext http, Exception e, CancellationToken ct)
    {
        var no = e switch
        {
            Refused r => r,
            BadHttpRequestException => new Refused(400, "bad_request", "Something in this request was missing or in the wrong form."),
            DbUpdateException { InnerException: PostgresException { SqlState: PostgresErrorCodes.UniqueViolation } p } =>
                Taken.TryGetValue(p.ConstraintName ?? "", out var t) ? Refused.Field(t.Field, t.Message) : new Refused(409, "already_exists", "This is already saved."),
            _ => null,
        };
        if (no is null) return false;
        http.Response.StatusCode = no.Status;
        var details = new ProblemDetails { Status = no.Status, Title = no.Message, Extensions = { ["code"] = no.Code } };
        if (no.Errors is not null) details.Extensions["errors"] = no.Errors;
        return await problems.TryWriteAsync(new() { HttpContext = http, ProblemDetails = details });
    }
}
