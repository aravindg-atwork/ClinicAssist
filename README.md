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
