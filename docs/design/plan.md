# ClinicAssist as a SaaS: server plan

Step 1 is built, apart from the items listed under it. The database is in [0001_start.sql](../../api/ClinicAssist.Api/Migrations/0001_start.sql), and [schema.test.sql](../../api/ClinicAssist.Tests/schema.test.sql) proves its main promises.

## Decisions

| Decision | Choice |
| --- | --- |
| One login, several clinics | Yes. A person picks a clinic after signing in |
| One clinic, several branches | Yes in the database from day one. Screens come later |
| Patients across branches | Shared inside one clinic, never between clinics |
| Token numbers | Per branch, per day |
| Who has the final say | The server. The phone repeats the rules only to give quick answers |

## Stack

| Part | Choice | Note |
| --- | --- | --- |
| API | .NET 10, ASP.NET Core, C# | Long-term support until November 2028 |
| Database access | EF Core 10 with Npgsql 10 | Version 11 is newer, but we stay on the one that matches .NET 10 |
| Database | PostgreSQL 18 | |
| Phone app | React Native, Expo, TypeScript | The app we have |
| Web app | React, TypeScript, Vite | Front desk on a computer, clinic settings, and our own admin panel |
| Web data and pages | TanStack Query, React Router | |
| Code checks | ESLint and Prettier, `dotnet format` | |
| Containers | Docker for the web app, API and local database | In production, use a managed Postgres, not a container |

### What the list was missing

| Need | Choice | When |
| --- | --- | --- |
| Offline storage on the phone | SQLite (`expo-sqlite`) in place of the single file | Step 4 |
| Typed client for web and phone | Generated from the API's OpenAPI description | Step 1 |
| Live queue | SignalR | Step 2 |
| Background jobs (reminders, renewals) | Hangfire, stored in Postgres | Step 2 |
| Alerts on other phones | Expo push notifications | Step 2 |
| Email (sign-up, reset codes) | One provider, behind an interface so it can be swapped | Step 1 |
| Photos | Private S3-compatible storage, opened by short-lived links | Step 3 |
| Payments for plans | NTT DATA Payment Services (atom), AIPAY | Step 5 |
| Tests | xUnit against a real Postgres, Vitest, and Playwright | Step 1 |
| Automatic checks | GitHub Actions on every push | Step 1 |
| Errors and logs | OpenTelemetry and an error tracker, with patient details removed | Step 1 |
| Secrets | The host's secret store, never in the repository | Step 1 |
| HTTPS | Caddy or the host's load balancer | Step 1 |

Redis, Kubernetes and microservices are left out on purpose. They add upkeep, and nothing here needs them yet.

## Repository

```
apps/mobile      the phone app (still in src/ for now)
apps/web         React and Vite
packages/client  API client, generated
api/             ASP.NET Core
docs/design/     this plan
```

The API is one application, split into modules: Accounts, Clinics, Patients, Visits, Billing, Products, Files, Sync, Subscriptions. A module uses another through its public interface, not its tables.

## How the main risks are handled

**One clinic seeing another's data.** There are three layers: the API checks membership and permission, EF Core filters every query, and Postgres row-level security refuses rows from other clinics. Foreign keys include the clinic too, so a visit can't point at another clinic's patient. The API's database user can't switch these rules off.

**Money.** Amounts are exact decimals. Payments are never edited or deleted. A mistake gets a second, negative entry that names the first one and gives a reason. The API locks the bill while taking a payment, so two people can't collect the same balance.

**Plan payments through NTT DATA (atom).**

1. Our API makes an invoice, then creates an order with the gateway using our own reference.
2. The clinic pays on the gateway's page or in a UPI app. Card details never touch our servers.
3. The gateway sends an encrypted result to our API. Only that, or a status check made by our server, can mark an invoice paid. What the browser or phone says is never trusted.
4. The result must have the exact success code, a reference we know, and the same amount. The same result arriving twice changes nothing. A second payment for one invoice is flagged for a refund.
5. A background job asks the gateway about payments still open after 15 minutes, for people who paid and closed the page.
6. The gateway's code sits behind one interface, with a fake version for tests. Keys live in the secret store, and test and live keys are separate.

We write this part ourselves instead of copying the gateway's samples. One sample accepts any message containing "SUCCESS", and the C# one switches off certificate checks.

The three samples we read show one-off payments only. Until NTT DATA confirms UPI AutoPay or e-mandates for our account, each renewal is an invoice with a payment link, sent before the plan ends, followed by a few days' grace.

Plans are sold on the website, not inside the phone app, because Apple and Google have their own rules for subscriptions bought in an app.

**Two people pressing at once.** Tokens and receipt numbers come from one counter row in the database. Twenty sessions asking together got twenty different numbers in the test.

**No internet.**

1. The phone writes to SQLite first and puts the change in an outbox.
2. Every record gets its ID on the phone, and every request has its own ID, so sending it twice does no harm.
3. A token made offline uses that phone's own series, such as `B-3`. It never changes later, so what the patient was told stays true. Receipts work the same way.
4. When two people edit the same patient, the later save is told that it is out of date and shows both versions. Payments and stock only ever add rows, so they can't clash.
5. Phones ask "what changed since last time" and get only complete changes.

**Sign-in.**

- Email and password, with a code by email for resets. Access lasts 15 minutes and renews from the device. A lost phone can be signed out from another.
- PINs stay, for switching people quickly on a shared phone that is already signed in.
- Two-step sign-in is required for our own admin panel.

**Patient privacy.** Consent is recorded with a time. Viewing and changing patient records is logged. A clinic can export its data. How long records must be kept, and what may be deleted, needs a lawyer's check against the DPDP Act and medical record rules before launch.

**Losing data.** Point-in-time recovery plus daily copies in a second location. A restore is rehearsed every month, because an untested backup is only a hope.

## Build order

| Step | What works at the end |
| --- | --- |
| 1. Foundation | Docker, automatic checks, sign-up, sign-in, clinics, branches, staff and roles |
| 2. Patients and queue | The doctor and front desk share a live queue on two phones, with alerts |
| 3. Money and stock | Bills, payments, receipts, products, sales, reports and photos on the server |
| 4. Offline and moving in | Full offline use, and existing phone data copied to the server |
| 5. Selling it | Plans, trials, invoices paid through NTT DATA, the admin panel, and store releases |

The current app keeps working on the phone until step 4 moves its data.

Left over from step 1, each done when it is first needed:

- Moving the phone app to `apps/mobile`: when it first talks to the server.
- PINs for switching people on a shared phone: step 2, with the phone's sign-in.
- Error tracker: when hosting is chosen. The API can already send traces and measurements to any OpenTelemetry service.
- Playwright in the automatic checks: step 2, when there are more screens to protect.

## Still to decide

1. **Offline receipt series.** Ask your accountant whether a separate series for each phone is fine for your GST filing.
2. **Hosting.** Any provider with a Mumbai region and managed Postgres 18 will do.
3. **Plans.** What is charged for: branches, staff or doctors?
4. **Questions for NTT DATA.** Which version is our account on? Their samples show two, with different encryption. Do we get UPI AutoPay or e-mandates, a status check, refunds by API, and a server-to-server result as well as the browser one?
5. **Patients paying clinics online.** This is separate from plan payments. Each clinic would need its own account with the gateway, or a split-settlement arrangement, so the money never passes through us.
6. **WhatsApp.** Staff press send today. Sending automatically needs the paid WhatsApp Business API.
