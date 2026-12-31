# ClinicAssist

A phone app for running a small clinic: queue and tokens, patients and case sheets, consultations and prescriptions, bills and receipts, product stock and sales, staff roles, and reports.

All clinic data stays on the phone. There is no server and no backup yet.

## Tech stack

| Part | Used |
| --- | --- |
| App | Expo SDK 58, React Native 0.88, React 19 |
| Language | TypeScript |
| Screens and navigation | Expo Router (`src/app`) |
| Storage | One JSON file on the phone (`expo-file-system`), with photos as separate files |
| PDFs and sharing | `expo-print`, `expo-sharing`, WhatsApp links |
| Phone features | Camera and gallery, contacts, notifications, sound, vibration |
| Sign-in | A PIN per person, stored as a salted SHA-256 hash |
| Checks | Node test runner with `tsx`, ESLint, TypeScript |

## Run it

```bash
npm install
npx expo start            # same Wi-Fi as the phone
npx expo start --tunnel   # any network
```

Open the link with Expo Go.

## Check it

```bash
npm test
npm run typecheck
npm run lint
```

## Where things are

- `src/app`: one file per screen
- `src/lib/logic.ts`: the clinic's rules (tokens, bills, stock, permissions), covered by `tests/`
- `src/lib/ui.tsx`: shared buttons, fields and cards
- `src/lib/support.ts`: the support phone and email shown under Help

## Server and website

The phone app above still keeps everything on the phone. The server and website are being built beside it, step by step, following [the plan](docs/design/plan.md). Working today: accounts, clinics, branches, staff, roles and invites.

| Folder | What it is |
| --- | --- |
| `api/` | The server: .NET 10 and PostgreSQL 18. Database changes are the numbered files in `Migrations/` |
| `apps/web/` | The website: React, TypeScript and Vite |
| `packages/client/` | The API's description, and the types the website uses. Both are generated |
| `src/` | The phone app. It moves to `apps/mobile` when it starts using the server |

Run all of it on your computer with Docker:

```bash
./dev-setup.sh
docker compose up --build
```

- Website: http://localhost:5180
- Emails it "sends" (sign-up codes, invites): http://localhost:8035

Working on the website, with changes showing at once: stop the `web` container, then run `npm install && npm run dev` in `apps/web`.

Checks:

```bash
cd api && dotnet test                                   # uses its own throwaway database, needs Docker
cd apps/web && npm run lint && npm test && npm run build
```

After changing the API, refresh the client: `UPDATE_CLIENT=1 dotnet test` in `api`, then `npm run client` in `apps/web`.
