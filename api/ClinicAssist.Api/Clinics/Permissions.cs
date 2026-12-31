namespace ClinicAssist.Api.Clinics;

public sealed record Permission(string Id, string Label);
public sealed record PermissionGroup(string Group, Permission[] Items);

/// <summary>The same list as src/lib/logic.ts in the phone app. A test fails if they drift apart.</summary>
public static class Permissions
{
    public static readonly PermissionGroup[] Groups =
    [
        new("Patients", [new("patients.view", "See patients"), new("patients.add", "Add patients"), new("patients.edit", "Change patient details"), new("patients.delete", "Delete patients"), new("patients.history", "See past visits"), new("photos.view", "See bill photos"), new("photos.add", "Add bill photos")]),
        new("Queue", [new("queue.view", "See the queue"), new("queue.change", "Call, move or cancel tokens")]),
        new("Consultation", [new("consult.write", "Consult and write prescriptions"), new("follow.view", "See follow-ups"), new("follow.change", "Set or move follow-ups")]),
        new("Money", [new("pay.view", "See bills and receipts"), new("pay.collect", "Collect payments"), new("pay.discount", "Give discounts"), new("pay.edit", "Change a bill after payment"), new("pay.today", "See today's collection"), new("reports.view", "See reports")]),
        new("Products", [new("stock.view", "See products and stock"), new("stock.edit", "Add products and restock"), new("sales.view", "See product sales"), new("sales.create", "Sell products")]),
        new("Clinic", [new("staff.view", "See staff"), new("staff.edit", "Add and change staff"), new("roles.edit", "Change roles"), new("clinic.edit", "Change clinic details and settings"), new("fees.edit", "Change fees and treatments")]),
    ];
    public static readonly string[] All = [.. Groups.SelectMany(g => g.Items).Select(i => i.Id)];

    public static readonly string[] Doctor = ["patients.view", "patients.add", "patients.edit", "patients.history", "queue.view", "queue.change", "consult.write", "follow.view", "follow.change", "pay.view"];
    public static readonly string[] Receptionist = ["patients.view", "patients.add", "patients.edit", "queue.view", "queue.change", "follow.view", "follow.change", "pay.view", "pay.collect", "pay.discount", "pay.today", "photos.view", "photos.add", "stock.view", "sales.view", "sales.create"];
}
