# Setup: Google sign-in, Redis logout blacklist, English/Marathi

Every value in angle brackets (`<WEB_CLIENT_ID>`, `<password>` …) is a placeholder. Never commit real values.

## 1. Environment variables

| Variable | Where | Secret? | Purpose |
|---|---|---|---|
| `REDIS_URL` | backend (`.env` at the project root, or Render env) | **Yes** (has password) | Stores logged-out tokens until they expire |
| `GOOGLE_SIGNIN_CLIENT_IDS` | backend | No | Comma-separated OAuth client IDs whose Google ID tokens are accepted (Web, later Android/iOS) |
| `VITE_GOOGLE_SIGNIN_CLIENT_ID` | frontend (`frontend/.env.*`, or Netlify env) | No | Web client ID used to draw the Google button |
| `JWT_SECRET` | backend | **Yes** | Required: the server refuses to start without a random value of at least 32 characters (the old public default is rejected) |

`GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `GOOGLE_REFRESH_TOKEN` are **not** used for sign-in. They belong to the Gmail email sender and stay as they are.

No client secret is needed for "Continue with Google". The backend only verifies the ID token's signature, audience, issuer and expiry with `google-auth-library`.

## 2. Google Cloud Console (needs your Google account)

1. Open <https://console.cloud.google.com/> and pick (or create) the project.
2. **APIs & Services → OAuth consent screen**
   - User type: **External**. App name: Yadav Health Diagnostics. Support email and developer contact: your address.
   - Scopes: only `openid`, `email` and `profile` (the defaults). No sensitive scopes are needed.
   - While the app is in **Testing**, only the listed test users can sign in. Click **Publish app** for public use. Basic scopes don't need Google verification.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID → Web application**
   - **Authorized JavaScript origins:** add every origin that serves the website (scheme + host + port, no path):
     - `http://localhost:3000` (backend serving the built site / `npm run dev`)
     - `http://localhost:5173` (if you run Vite on its own)
     - `https://<your-netlify-site>.netlify.app` and/or your custom domain
     - `https://yadav-health-diagnostics.onrender.com` (if Render serves the site too)
   - **Authorized redirect URIs:** none are needed for the web. The button uses popup mode and returns an ID token straight to the page.
   - Copy the client ID (`<WEB_CLIENT_ID>.apps.googleusercontent.com`).
4. Set it in **both** places:
   - backend: `GOOGLE_SIGNIN_CLIENT_IDS=` followed by the full client ID (it already ends in `.apps.googleusercontent.com`)
   - frontend: `VITE_GOOGLE_SIGNIN_CLIENT_ID=` followed by the same full client ID
   Then rebuild the frontend (`npm run build`). Vite bakes `VITE_*` values in at build time.
5. **Mobile, when the app source is restored** (see section 5):
   - **Android client:** package name from `app.json` (`android.package`), plus the SHA-1 of the signing key. For EAS builds, run `eas credentials` and use that SHA-1. For Play Store releases, also add the Play App Signing SHA-1 from Play Console. Create one Android client per SHA-1.
   - **iOS client:** the bundle ID from `app.json` (`ios.bundleIdentifier`).
   - Add those client IDs to `GOOGLE_SIGNIN_CLIENT_IDS` (comma-separated). The Web client ID still has to be there too.

If the button shows an "origin is not allowed" error, the current origin is missing from step 3. Changes can take a few minutes to apply.

## 3. Redis (logout blacklist)

- **Render:** create a **Key Value** instance in the same region as the backend. Copy its **Internal** URL into the backend's `REDIS_URL`.
- **Upstash / Redis Cloud:** create a database and use the TLS URL: `rediss://default:<password>@<host>:<port>`.
- **Local:** `docker run -p 6379:6379 redis:7` and `REDIS_URL=redis://localhost:6379`, or leave it empty (in-memory, development only).

How it behaves:
- On logout, the token's unique id is stored as `yhd:bl:<jti>`, with a TTL equal to the token's remaining lifetime (at most 7 days). Redis cleans the keys up on its own.
- Every authenticated request checks the key. A revoked token gets `401 TOKEN_REVOKED`.
- If `REDIS_URL` is set but Redis is down, authenticated requests get `503 SESSION_STORE_UNAVAILABLE`. This is fail closed: a logged-out token is never trusted. Public pages, such as the test catalogue, keep working.
- With `REDIS_URL` empty, the server logs a warning and keeps the blacklist in memory. That is fine for one local process, but it is lost on restart and not shared between instances.

## 4. How Google sign-in works (for whoever maintains it)

`POST /api/auth/google` with `{ "credential": "<Google ID token>" }`. The backend verifies the token and never reads email, role or id from the client. It then answers:

| Case | Response |
|---|---|
| Google account already connected | `200 { status: "signed_in", token, user }` (the normal 7-day JWT) |
| No account with that email | `200 { status: "signup_required", signupToken, profile }` → the app asks for phone and address, then `POST /api/auth/google/complete { signupToken, phone, address }` → `201 signed_in` |
| An email/password account already uses that email | `409 { status: "link_required", code: "GOOGLE_LINK_REQUIRED", linkToken, email }` → the user enters that account's password once, then `POST /api/auth/google/link { linkToken, password }` → `200 signed_in`. Accounts are never joined silently by email. A user who forgot the password uses "Forgot password" first |
| Google email not verified | `403 GOOGLE_EMAIL_UNVERIFIED` |
| Account is an admin | `403 GOOGLE_ADMIN_NOT_ALLOWED`. Staff must use the staff login. Google never creates or signs in an admin |

`signupToken` lasts 15 minutes and `linkToken` 10 minutes. Neither works as a session token.

Logout is the same for both sign-in methods: `POST /api/auth/logout` with `Authorization: Bearer <token>`. The website also calls `google.accounts.id.disableAutoSelect()`.

Known limitation: Google's button gives the page no event when the user closes the popup. Nothing is left half-done, because no request is sent until Google returns a credential. "Cancel" on our own phone/password steps returns to the start.

## 5. Mobile app (blocked: source folder missing)

`mobile/` currently holds only `.env`, `.expo`, `.test-backend`, `dist` and `node_modules`. `app.json`, `package.json`, `App.tsx` and the screens are gone. Restore them (git on another machine, a backup, OneDrive version history) before this part can be done.

Do **not** clear `%TEMP%` until then: `%LOCALAPPDATA%\Temp\metro-cache` still holds compiled copies of the old source.

Planned implementation, using the same backend endpoints as the website:
- **Language:** `i18next` + `react-i18next`, with the same `en`/`mr` resource keys as `frontend/src/i18n/locales`. The choice is saved in AsyncStorage/SecureStore under `yadav_diagnostics_language`. The switcher goes on the login screen and in settings/profile.
- **Google:** `@react-native-google-signin/google-signin` with its Expo config plugin. It needs a development build (`eas build` / `npx expo run:android`); it does not work in Expo Go.
  - Configure it with `webClientId: <WEB_CLIENT_ID>` (so the ID token's audience is the Web client) and `iosClientId: <IOS_CLIENT_ID>`.
  - Send `idToken` to `POST /api/auth/google` and handle the three statuses above.
  - User cancellation shows up as the `SIGN_IN_CANCELLED` status code. Show nothing, or a short "cancelled" note.
- **Logout:** `POST /api/auth/logout`, then delete the token from SecureStore and call `GoogleSignin.signOut()`.
- **Mobile `.env`:** only public values (`EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`). Everything prefixed `EXPO_PUBLIC_` ships inside the app.
  - The existing `EXPO_PUBLIC_STAFF_GATE_CODE` is therefore visible to anyone who unpacks the APK. Treat it as a UI convenience, not security. The backend's admin role check is what protects admin data.

## 6. Language switcher (website)

- English/मराठी toggle in the navbar (desktop) and in the menu (phones and tablets under 1024px).
- The choice is saved in `localStorage` under `yadav_diagnostics_language`, and `<html lang>` follows it.
- Translations live in `frontend/src/i18n/locales/en.ts` and `mr.ts`. `mr.ts` is type-checked against `en.ts`, so a missing Marathi key fails `npx tsc --noEmit`.
- API errors carry a stable `code`. The client translates it (`errors.<CODE>`) and falls back to the server's English message.
- Test names, patient data, offers and uploaded reports are shown as stored, not translated.
