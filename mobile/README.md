# Yadav Health Diagnostics: Android app

Admin management is implemented in the native app. See [the admin implementation and test report](ADMIN_IMPLEMENTATION_REPORT.md) for capabilities, security changes, verification and release limits. Run `npm run check-admin-api` to verify admin operations against an isolated instance of the real backend.

The Android app for the Yadav Health Diagnostics lab. It is a separate React Native (Expo) app that uses
the same backend, database and accounts as the website. It does not change the website or the backend.

| | |
|---|---|
| Stack | Expo SDK 58, React Native 0.88, React 19.3, JavaScript |
| Navigation | React Navigation 7 (native stack + bottom tabs) |
| Server data | Axios, checked with Zod, cached with TanStack Query |
| Sign-in token | Expo SecureStore (encrypted with Android Keystore) |
| Maps | Leaflet 1.9.4 in a WebView (bundled in the app), with the website's satellite and street tiles; directions open in Google Maps |
| Builds | EAS Build |

## Patient features

Everything the website offers patients, using the existing backend:

- **Home:** festival offer and poster, search, how home collection works, the wellness guide (with real
  catalogue tests and live prices), and the lab's details.
- **Tests:** search by name or category, category filters, sorting by price or name, test details.
- **Prices:** always the server's (`pricing` on each test, festival discounts included). The app only adds
  them up and never sees internal base prices. Admin price and offer changes show without an app update.
- **Cart:** each test once (the lab books tests, not quantities), saved per patient (encrypted). A visitor's
  cart is kept when they sign in. Tests the lab stops offering are flagged and left out of the total.
- **Booking:** the next seven days or any later date, live slot availability, home or lab visit, home-visit
  details with the phone's location and a map pin the patient confirms. The server sets the final price;
  if it differs from the cart, the confirmation says so.
- **My bookings:** list and details, with the lab's status. Checked again every minute while open, when
  the app returns to the front, and on pull-to-refresh.
- **Reports:** open in the phone's PDF or image viewer, save to a chosen folder, or share. Copies opened
  on the phone are deleted at sign-out.
- **Lab:** address, phone, email, hours, a map pinned at the lab's coordinates, and Google Maps directions to
  the same point. (Google's embedded map refuses to load outside a browser iframe and stayed blank in
  Android's browser engine, so the app's map uses Leaflet, like the website's home-visit map.)

Android permissions: location while the app is open (only when the patient taps "Share my current
location") and internet. Background location, microphone and storage permissions are blocked.

## Run it on your computer

You need a current LTS version of Node.js (tested with 22.17), the website's packages (`npm install` in the
repository root), and an Android emulator or an Android phone with USB debugging.

```powershell
cd "E:\yadav health diagnostics\Application\yadav-health-diagnostics\mobile"
npm install                     # first time only
copy .env.example .env          # first time only, then set EXPO_PUBLIC_STAFF_GATE_CODE in .env

# Terminal 1: the real backend with a throwaway database of made-up accounts (never production)
npm run test-backend

# Terminal 2: start the app, then scan the QR code with Expo Go on a phone on the same Wi-Fi
npx expo start --clear          # add --offline if Expo cannot reach its own servers (ECONNRESET)
```

`npm run test-backend` prints the made-up patient and admin sign-in details. Its data is kept in
`mobile/.test-backend/`; delete that folder to start again. The test backend uses the real lab's public
details (address, map location, phone), so "Call the lab" in a test rings the real lab.

Keep `EXPO_PUBLIC_API_URL=http://localhost:3999`. In development builds the app replaces `localhost` with
the address of the computer running Expo, so the phone reaches the test backend over Wi-Fi without
editing `.env`, even when the network gives the computer a new address. The Account tab shows the address
in use. For a phone connected only by USB, run `adb reverse tcp:3999 tcp:3999` and `adb reverse tcp:8081 tcp:8081`,
then start with `npx expo start --localhost`.

**Never point development or testing at the production backend.** It uses the production database, which
holds real patient data. Once a separate development database exists, the local backend can use it instead.

### Testing real password reset emails

The default `npm run test-backend` deliberately disables outgoing email. To test delivery manually, stop
that command and run `npm run test-backend:email` instead. It reads **only email-provider settings** from
the repository root `.env` (Gmail API, Resend or SMTP), keeps the same isolated `.test-backend` accounts,
and continues to disable MongoDB and Telegram. Never put provider credentials in `mobile/.env`.

This mode also serves the existing website's reset form on the local backend, with its API pointing to
the same test database. It prints the computer's LAN address. Open that address on the phone first, then
request the email in the mobile app, open its link, change the password, and return to mobile to sign in.
Keep the backend running and both devices on the same network. If it picks the wrong network adapter,
set `$env:TEST_BACKEND_APP_URL='http://<computer-WiFi-IP>:3999'` before starting the command. This must be a
local address, not the production website (whose database does not contain the local reset token).

Mail credentials are checked for presence at startup; provider authentication/delivery can still fail.
Automated integration checks always keep outgoing email disabled.

## Settings (`.env`)

| Variable | What it is |
|---|---|
| `EXPO_PUBLIC_API_URL` | Backend address without `/api`. Release builds must use `https://`. |
| `EXPO_PUBLIC_STAFF_GATE_CODE` | Code for the hidden staff entrance (three quick taps on the lab name). Not security: it can be read from the app. |
| `EXPO_PUBLIC_LOG_LEVEL` | `debug`, `info`, `warn`, `error` or `silent`. Default: `debug` while developing, `warn` in release builds. |
| `EXPO_PUBLIC_GOOGLE_SIGNIN_WEB_CLIENT_ID` | The website's Google OAuth **Web** client ID (same value as `VITE_GOOGLE_SIGNIN_CLIENT_ID`). Public, not a secret. Empty hides the Google button. See [Google sign-in](#google-sign-in). |

Everything in `.env` is built into the app. Never put passwords, keys or other secrets there.

## Checks

```powershell
npm test                    # unit and screen tests
npm run lint                # code style and common mistakes
npx expo-doctor             # Expo project health
npm run check:bundle        # builds the production JavaScript bundle (to dist/)
npm run check-patient-api   # patient flows and security rules against the real backend code (see below)
npm run check-test-catalog  # test categories and specimen types: names, rules and the real backend (port 3996)
```

Test categories and sample specimen types have one list, `../frontend/src/lib/testCatalog.ts`. The website
imports it, and the app receives it with `GET /api/admin/tests` (`catalogOptions`), so the app keeps no copy.
Only the names are translated in `src/i18n/locales`; `check-test-catalog` checks that the English names match.

`npm run check-patient-api` starts its own throwaway backend on port 3998 (never MongoDB, email or
Telegram), then checks with the app's own modules: no base prices reach patients, festival prices and
totals match the server, booking and home-visit rules give the server's own messages, past and full
slots are refused, patients see only their own bookings and reports, and every admin route refuses a patient.

After changing the `leaflet` version in `package.json`, run `npm run leaflet-bundle`.

## Builds (EAS)

Cloud builds need an Expo account. One-time set-up:

```powershell
npx eas-cli@latest login
npx eas-cli@latest init          # links the project; add the printed projectId to app.config.js (extra.eas.projectId)
npx eas-cli@latest env:create --environment production --name EXPO_PUBLIC_STAFF_GATE_CODE --value <code> --visibility plaintext
```

| Profile | Output | Backend |
|---|---|---|
| `preview` | APK for testers | A staging backend (set `EXPO_PUBLIC_API_URL` for the preview environment first). Never production. |
| `production` | App bundle (AAB) for Google Play | `https://yadav-health-diagnostics.onrender.com` |

```powershell
npx eas-cli@latest build --platform android --profile production
```

Builds stop early with a clear message if `EXPO_PUBLIC_API_URL` or `EXPO_PUBLIC_STAFF_GATE_CODE` is missing.

## Google sign-in

The app asks Android for a Google account, sends only Google's ID token to `POST /api/auth/google`, and the
backend checks it and answers with the app's own session. The steps match the website: a new patient adds a
mobile number; an email that already has an account confirms its password once. Staff accounts are refused.

It needs the native module, so it works in EAS builds (`preview`, `production`) and **not in Expo Go**, where
the button is hidden.

1. Google Cloud Console → Credentials → create an **Android** OAuth client for each package you install, with the
   SHA-1 of the certificate that signs it (`npx eas-cli@latest credentials -p android` shows it):
   `com.yadavhealth.diagnostics.preview` and `com.yadavhealth.diagnostics`. Once the app is on Google Play, add
   the **App signing key** SHA-1 too (Play Console → Test and release → App integrity). Google only uses these
   clients to check the app; the app never uses their IDs.
2. Give the app the website's **Web** client ID in each EAS environment:
   `npx eas-cli@latest env:create --environment preview --name EXPO_PUBLIC_GOOGLE_SIGNIN_WEB_CLIENT_ID --value YOUR_WEB_CLIENT_ID --visibility plaintext`
   and the same with `--environment production`.
3. The backend's `GOOGLE_SIGNIN_CLIENT_IDS` must contain that Web client ID (it already does for the website).

"Google sign-in failed" with `code: '10'` (DEVELOPER_ERROR) in the log means step 1 is missing or has the wrong SHA-1.
Local native builds (`npx expo run:android`) may fail because this folder's path contains spaces; use EAS Build.

## Folders

| Path | What it holds |
|---|---|
| `App.js` | Start-up: fonts, splash screen, error boundary, data cache, session, navigation |
| `src/config` | Settings from `.env`, checked at start-up |
| `src/api` | The HTTP client, the list of backend routes, reply checks (Zod), data hooks (`catalog`, `bookings`, `reports`, `lab`) and error handling |
| `src/auth` | The signed-in session and secure token storage |
| `src/cart` | The cart: provider, encrypted per-patient storage, and totals from server prices |
| `src/booking` | Booking rules copied from the backend (Indian-time slots, home-visit checks), the booking form state and status labels |
| `src/catalog` | Test search, filters, sorting and the wellness guide |
| `src/reports` | Report file checks and open, save and share |
| `src/location`, `src/maps` | The phone's location for home visits; the pin map page, bundled Leaflet and Google Maps links |
| `src/navigation` | Which screens each role gets: visitor and patient tabs, admin tabs, sign-in and booking screens |
| `src/screens` | Screens, grouped as `auth`, `patient`, `admin` and `system` |
| `src/components` | Building blocks: `ui`, `feedback`, `brand`, and feature parts (`tests`, `cart`, `booking`, `bookings`, `reports`, `maps`, `home`) |
| `src/hooks`, `src/validation`, `src/utils`, `src/lib` | Small helpers, form rules, formatting, logging, the data cache |
| `src/theme` | The website's colours, fonts, spacing and corner sizes |
| `src/test-utils` | Made-up data for screen tests |
| `scripts` | `test-backend.mjs` (local backend with made-up data), `check-patient-api.mjs` (checks against the real backend), `generate-brand-assets.mjs` (icons), `generate-leaflet-bundle.mjs` (map library) |
