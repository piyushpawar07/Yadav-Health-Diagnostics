# Independent website/mobile integration and feature-parity audit

Audit date: 14 November 2026 (Asia/Kolkata).

## Verdict

**Substantial shared-backend functionality is implemented, but full feature parity and production readiness are not established.** There are reproduced security/business-rule defects, missing admin capabilities, inconsistent financial definitions, and unperformed native/browser acceptance tests. Passing existing automated tests is not a substitute for those checks.

This report supersedes the earlier admin completion report where that report overstated coverage. In particular, nearby home-visit assistance, slot occupancy presentation, and exact analytics parity were not delivered by that phase.

No application fixes were applied during this audit. New files under `mobile/audit/` are audit artifacts only. Builds regenerated output; clean tracked website build artifacts were restored after validation. Existing uncommitted source changes were preserved.

## Method and evidence limits

- No separately maintained original inventory/audit document was found. The inventory below was reconstructed from the current website `frontend/src/App.tsx`, its components/helpers, backend routes/controllers, and corresponding mobile modules. It is not a comparison against an unavailable historical website revision.
- **API tested** means an actual HTTP request against this repository's Express server with its real JSON database implementation and disposable local records. MongoDB, email and Telegram were disabled. It does not mean a browser or mobile screen was operated.
- **Unit tested** means Jest executed JavaScript with native-module stand-ins. It does not establish Android native-module behavior.
- **Source reviewed** means inspected implementation only. A source finding is not labeled a reproduced runtime failure.
- No connected Android device/ADB or installed Playwright test package was available through the inspected workspace tools. No physical-device, emulator, browser-interaction, screenshot, screen-reader, memory-profile, or staging-MongoDB test was performed.
- No production endpoint or production patient data was used. No real reset email or Telegram delivery was tested. No external penetration test or registry CVE audit was performed.

## Executed checks

| Check run during this audit | Actual result | Scope |
| --- | --- | --- |
| `node node_modules/jest/bin/jest.js --runInBand` in mobile | 24 suites / 165 tests passed | Existing tests, including mocked admin/native UI tests |
| `npm run check-admin-api` | 114 HTTP assertions passed, plus schema/value checks | Actual backend, isolated JSON database |
| `npm run check-patient-api` | 45/45 passed | Actual backend plus mobile booking/schedule/cart/schema modules |
| `node --import ../node_modules/tsx/dist/loader.mjs audit/integration-audit.mjs` | Five shared-API synchronization sequences passed; six targeted defect/divergence observations reproduced | Audit-specific probes; details in `integration-results.json` |
| Repository `npm run lint` | Passed | TypeScript compilation |
| Repository `npm run build` | Passed; large frontend chunk warning | Vite frontend and bundled backend; ~716 kB minified frontend JS |
| Mobile `npm run lint` | Passed | ESLint |
| Mobile `npm run check:bundle` | Passed | Android Hermes/JS export, 3,388 modules, ~6.2 MB bundle |
| `npx expo-doctor` | 19/20 checks passed | Nine Expo patch-version mismatches listed below |

The audit-specific probes intentionally expect the observed vulnerable behavior so they can document it. Their successful exit is **not** a security pass; the JSON evidence explicitly marks those observations FAIL.

## Website-to-mobile feature inventory

For all implemented rows, screens obtain data through the centralized mobile Axios client and shared backend; this was source-reviewed. API tests use actual local database records, not mock API responses. Normal role/owner permissions are covered by the shared middleware and integration tests; the security exceptions below remain applicable. External/native outcomes are explicitly unverified.

Status **Implemented** means source/API completeness within the stated boundary, not device acceptance. **Partial** means a capability or rule differs; **Missing** means no corresponding mobile capability was found; **Broken** denotes a reproduced defect.

| Feature | Intended role | Backend/data route | Status and evidence | Errors / remaining verification |
| --- | --- | --- | --- | --- |
| Home branding and navigation | Visitor/patient | Native theme/components | Implemented, source reviewed | Render/layout acceptance untested |
| Home search, wellness guide and catalogue links | Visitor/patient | `GET /api/tests` | Implemented; catalogue/filter unit tests and catalogue API tests | Full content-by-content copy review not claimed |
| Home-collection explanation and lab details | Visitor/patient | `GET /api/lab-info` | Implemented, source reviewed | Device presentation untested |
| Test catalogue and details | Visitor/patient/admin | `GET /api/tests`, `/api/tests/:id` | Implemented; API schemas and pricing/isolation tested | Loading/error states present; live UI navigation untested |
| Catalogue search/category filtering | Visitor/patient | Local filtering of server catalogue | Implemented, unit tested | No standalone category entity/API exists |
| Test sorting | Visitor/patient | Local name/price sorting | Implemented, unit tested; mobile addition | Android long-list behavior unprofiled |
| Festival banner/poster | Visitor/patient | Catalogue offer summary, `/api/offers/poster` | Implemented; offer/poster HTTP tests | Actual image loading/device presentation untested |
| Server-priced discounts and totals | Patient/admin | Existing offer service, catalogue, booking POST | Implemented; general/per-test discount and tampered-price tests pass | Catalogue display can remain stale; see SYN-01 |
| Register patient | Visitor | `POST /api/auth/register` | Broken at server validation boundary; normal mobile form has stronger checks | Weak/invalid values accepted by direct API; SEC-01 |
| Patient login by email/phone | Patient | `POST /api/auth/login` | Implemented; real API sign-ins and auth tests | Rate-limit behavior inspected, not saturation-tested |
| Staff entrance and admin login | Admin | Staff gate then login with `portal: admin` | Implemented; patient portal rejection/API authorization tests | Public gate code is obscurity, not an authorization secret |
| Session restoration/expiry/role routing | Patient/admin | SecureStore, `GET /api/auth/me` | Implemented; unit tests and invalid/expired/demoted token API tests | Native Keystore behavior untested; reset revocation broken |
| Logout/cache cleanup | Patient/admin | Local session/cache/report cleanup | Implemented, unit/source reviewed | SecureStore deletion failure is logged but still signs out UI; successful durable deletion not guaranteed on that failure path |
| Request password reset | Visitor/patient/admin | `POST /api/auth/forgot-password` | Partial; request screen present | Delivery not tested; native flow requires external website |
| Choose new password/reset link | Reset-token holder | Website `/api/auth/validate-token`, `/reset-password` | Partial: no native reset/deep-link route; website handoff | Actual website email-link completion untested; old JWT survives reset |
| Visitor cart, merge at login, patient cart | Visitor/patient | SecureStore IDs + live catalogue | Implemented; cart/unit/integration pricing tests | Cart is device-local and does not synchronize with web localStorage; no shared cart API exists |
| Remove unavailable tests | Patient | Current catalogue IDs | Implemented; existing tests cover unavailable-test exclusion/booking guard | Device persistence failure only logs warning |
| Date/slot selection | Patient | `GET /api/slots/availability` | Implemented; date/IST/slot/full/past tests | Native date picker untested; slot data is not continuously polled |
| Lab visit booking | Patient | `POST /api/bookings`, test IDs only | Implemented; actual create and price validation tested | Timeout outcome warns user to check bookings; no idempotency key |
| Home collection/address/contact validation | Patient | Same booking POST | Implemented; rules/messages/pin validation tested | Actual permission and GPS acquisition untested |
| Satellite/street pin confirmation | Patient | Local Leaflet WebView + location API | Implemented; HTML/map helper unit tests | Device tile load, drag, bridge and GPS untested |
| Booking confirmation and history | Patient | Booking POST, `/api/bookings/my-bookings` | Implemented; actual ownership/status tests | Native back behavior untested |
| Booking details/status refresh | Patient | Same bookings API | Implemented; source has 60-second polling while subscribed | Not push; exact screen update timing not measured |
| Report list and booking association | Patient | `GET /api/reports/my-reports` | Implemented; correct/other-patient HTTP tests | No periodic report polling; details error handling gap ERR-01 |
| Open/download/save report | Patient/admin | Authorized report data URL → native file/preview/folder APIs | Implemented in source; helpers unit tested | Native PDF viewer/save/download outcome untested; integrity issue SEC-04 |
| Share report | Patient/admin | Native share sheet | Implemented; helper tests | External app transfer untested; exported copies cannot be revoked |
| Lab address/phone/email/hours/map/directions | Visitor/patient | `/api/lab-info`, native links/Leaflet | Implemented; map URL/helper tests | Actual calls/mail/maps untested; external map differs from browser iframe by design |
| Admin counts/dashboard | Admin | `/api/admin/analytics`, `/bookings` | Implemented; API and render tests | Some website financial KPIs/graphs are not reproduced |
| All tests/add/edit/delete/activation | Admin | `/api/admin/tests`, `/tests/:id` | Implemented; actual CRUD/invalid-price/inactive tests | Confirmation/form errors present; Android form UX untested |
| Base vs selling price protection | Admin only for base | Admin catalogue; public catalogue strips base price | Implemented; visitor/patient/demoted-token tests pass | No internal-price exposure reproduced in tested endpoints |
| Common/per-test discounts and schedule | Admin | `/api/admin/offer` | Implemented; actual save/validation/pricing tests | Manual ISO-like IST text input; UX issue UX-02 |
| Poster upload/replace/preview/remove, offer removal | Admin | `/api/admin/offer/poster`, `/offer` | Implemented; HTTP tests | Picker/authenticated native image preview untested |
| Booking search/date/status filters and details | Admin | `/api/admin/bookings` | Implemented; source/render/API tests | Unit tests cover search/navigation, not full Android workflow |
| Status updates and patient visibility | Admin → patient | `/api/admin/bookings/:id/status` | Implemented; all six status values and propagation tested | No transition policy; cancelled-report regression reproduced |
| Nearby home-visit assistance | Admin | Website `findNearbyVisit` over real bookings | Missing | Website shows nearest active same-date visit within 5 km/PIN fallback; mobile has no equivalent |
| Slot occupancy/fullness in booking rows | Admin | Website counts non-cancelled bookings per date/slot | Missing | Mobile lab settings edit capacity but do not show website's occupancy context |
| Home-visit map preview/contact actions in admin | Admin | Website `VisitDetailsPanel`, booking/profile data | Partial | Mobile shows home details/directions; lacks embedded admin map preview and website's one-tap call/profile-contact fallback |
| Patient directory and permitted information | Admin | `/api/admin/patients` | Implemented; sanitization/API tests and search render test | No website/backend patient edit/delete capability exists to reproduce |
| Report choose/name/publish/list/preview | Admin | `/api/admin/reports/upload`, `/reports?bookingId=...` | Partial/Broken for booking eligibility | Type/size/ownership tested; cancelled/completed selection rule not enforced in mobile/backend |
| Withdraw report availability | Admin | `DELETE /api/admin/reports/:id` | Implemented; deletion/owner-list tests | Mobile extension; website has no matching removal UI |
| Lab metadata and coordinates editing | Admin | `PUT /api/admin/lab-info` | Implemented, actual update tests | Phone validation broken; mobile lacks website's live lab-map preview |
| Freeze/unfreeze recurring/dated slots and capacity | Admin | Lab settings PUT + availability GET | Implemented; real freeze/capacity tests | Concurrent whole-map edits risk lost updates; source risk, not reproduced |
| Revenue/profit/margin/annual/monthly analytics/ledger | Admin | Website local formulas vs new mobile analytics API | Partial / reproduced mismatch | Different status populations, absent KPI/graph presentation, different missing/zero cost rules; PAR-01 |

No payment gateway, push notification system, independent category CRUD, or patient-profile editing capability was found in the website inventory. These are not counted as missing parity features. Actual email/Telegram integrations are shared-backend capabilities whose delivery still needs a staging acceptance test.

## Requested data synchronization scenarios

All ten steps were tested in five sequences against the shared backend. The HTTP payloads match the corresponding website/mobile operations. Mobile read results were parsed using actual mobile Zod schemas where applicable. Client UIs were not driven; this distinction prevents overstating end-to-end results.

| Steps | Action and observed result | Result |
| --- | --- | --- |
| 1–2 | Website-compatible admin POST creates a test; a separate patient's GET returns it and the mobile catalogue schema accepts it | API PASS; mobile screen visibility unverified |
| 3–4 | Mobile-compatible admin PUT changes selling price to ₹500; a separate public website catalogue GET returns final price ₹500 | API PASS; already-open website refresh unverified |
| 5–6 | Patient booking POST persists a booking; a separate website-compatible admin GET includes its ID | API PASS; admin dashboard rendering unverified |
| 7–8 | Admin status PUT sets confirmed; a separate patient GET/mobile schema returns confirmed | API PASS; actual polling latency not measured |
| 9–10 | Report POST derives correct patient from booking despite forged patientId; correct patient's GET contains the report, another patient's GET does not | API PASS; native file opening unverified |

### Refresh semantics: not real-time

- Mobile bookings: `staleTime` 15 seconds; 60-second `refetchInterval` while subscribed; app foreground and query lifecycle can also refresh.
- Mobile admin: 10-second stale time, 60-second polling, pull-to-refresh; writes invalidate the current app's cache. This does not invalidate another phone/browser's cache.
- Mobile catalogue: 60-second stale time, **no periodic refetch**. Stale time marks cached data eligible for a future fetch; it does not trigger a fetch when it expires. A mounted catalogue can remain unchanged until pull-to-refresh, remount/appropriate lifecycle event or invalidation.
- Mobile reports: 60-second stale time, **no periodic refetch**. Refresh is manual/query-lifecycle-driven. Booking polling does not itself invalidate the report query.
- Mobile slots: 10-second stale time, no periodic refetch. Backend validation remains authoritative at booking submission.
- Mobile lab info: five-minute stale time, no periodic refetch.
- Website: initial/token-triggered catalogue/lab reads; authenticated booking/report/admin reads on view changes and explicit refresh/local writes. No continuous polling, socket subscription or push update was found.

**Conclusion:** fresh requests synchronize through a shared database; continuously visible client state is eventually refreshed by specific triggers, not guaranteed real-time. SYN-01 is a freshness/expectation issue, not a failed shared-API write.

## Findings and proposed corrections — approval required

### High priority

**SEC-01 — Insufficient server-side registration validation (reproduced).** `backend/controllers/authController.ts:16` checks field presence, then hashes and stores inputs. HTTP 201 accepted `invalid-email`, phone `x`, and password `a`. Mobile validation is stronger but can be bypassed by direct requests. A requested `role: admin` was correctly forced to patient; no privilege escalation was reproduced. Proposed: shared server schemas for string types/lengths, normalized unique email/phone and the same strong password policy as reset/mobile; safe 400 replies for malformed fields. Add negative integration tests.

**SEC-02 — Password reset does not revoke existing JWTs (reproduced).** Reset succeeded, but an access token issued before the reset still returned 200 from `/api/auth/me`. Tokens expire after seven days; reset only clears the reset token. Proposed: server-side session/token version or password-change timestamp checked by middleware, invalidate existing sessions on reset, test both roles. Consider server-side logout revocation according to the desired session policy. Sources: `authController.ts:104,188,216`; `middlewares/authMiddleware.ts`.

**DATA-01 — Database durability and concurrency are not production-safe by construction (source risk; MongoDB failure/concurrency not exercised).** `backend/models/db.ts:192,208,248,470` reads whole collections, writes local JSON, queues snapshot synchronization and uses collection-wide `deleteMany` for IDs absent from a snapshot. Sync exceptions are logged/swallowed; HTTP success can precede durable remote commit. Concurrent/multi-instance snapshots can overwrite changes/delete records; booking-capacity validation is not atomic across MongoDB requests. Proposed: scoped repository operations, awaited durable writes, atomic capacity/duplicate guards and transaction/optimistic-concurrency strategy; fail safely instead of silently acknowledging an undurable write. Requires backend design and staging MongoDB failure/load tests; do not infer safety from isolated JSON tests.

### Medium priority

**PAR-01 — Financial semantics and presentation differ (reproduced + source).** For the same ₹500 pending booking, the website KPI formula returns ₹500 revenue but mobile completed-only annual aggregates return ₹0. Website top KPIs/ledger use non-cancelled bookings; website monthly/annual charts use completed bookings. Mobile supplies completed-only aggregates/ledger, no equivalent charts/margin/current-month KPI presentation. Website substitutes `basePrice || round(sellingPrice * 0.6)`, including when real base price is zero; mobile uses recorded cost and flags missing values. Proposed: explicitly define booked versus recognized revenue/cost/profit, put shared calculations on the backend, update both clients to identical labeled measures, retain explicit unknown-cost reporting, reproduce the required chart/KPI coverage. Sources: `frontend/src/App.tsx:704,3387,3388,3522,3552`; `backend/controllers/adminController.ts:173`.

**PAR-02 — Nearby-visit and occupancy context missing (source).** Website `frontend/src/lib/nearby.ts`, `App.tsx:2939,2955` implement these operations; no corresponding mobile module/rendering was found. Proposed: port the deterministic nearby-visit rules and occupancy display using authorized booking data; add GPS-radius/PIN/date/status exclusion tests. No new data access privilege is required.

**BUG-03 — Publishing can reactivate cancelled bookings (reproduced).** Upload to a cancelled booking returned 201 and changed it to `report_uploaded`. Website selector excludes completed/cancelled bookings (`App.tsx:3088`), while the mobile detail view permits publishing and the backend unconditionally sets status (`adminController.ts:98,132`). Proposed: define allowed publishing/correction states on the backend, reject disallowed transitions and apply the same eligibility in mobile/website. Do not silently reset a terminal booking merely because a corrected file was uploaded.

**SEC-04 — File validation proves only a signature, not a valid PDF (reproduced).** The backend accepts `%PDF-not a PDF document` when base64-wrapped as PDF. Existing tests with short PDF-looking bytes cannot establish real document integrity. MIME allowlisting, size enforcement, filename cleanup, owner isolation and admin authorization did pass their tests. Proposed: validate complete documents with a suitable parser/decoder, reject corrupt/truncated files, and test genuine multi-page PDFs and malformed files; evaluate content scanning against the actual deployment threat model. No file-execution exploit was tested or established. Source: `backend/utils/reportFile.ts`.

**SYN-01 — Freshness claims exceed cache behavior (source).** Catalogue comments imply updates within a minute, but `src/api/catalog.js:17` supplies only `staleTime`; reports similarly have no polling. Proposed: choose and document freshness requirements, then add focus-aware refresh/polling or deliberate refresh controls to both clients. Test a mounted catalogue/report screen across a remote update. Do not describe polling as real-time.

**ERR-01 — Booking-details report error can masquerade as processing (source).** `src/screens/patient/BookingDetailsScreen.js` ReportSection checks pending/data then falls through to “Report is being processed” without displaying `reports.isError`. Its pull-to-refresh handler refetches bookings only. Proposed: explicit report error/retry UI and combined refresh of relevant queries. Reproduce with a failing report endpoint before marking the fix tested.

**PERF-01 — Unbounded data transfers and whole-database reads (source; no load profile).** Reports are base64 inside JSON lists; all patient reports are returned together, and MongoDB reads fetch every collection, including reports/password hashes, for many requests. Admin lists render incremental slices inside ScrollView rather than virtualizing; the offer form renders a field per test. Proposed: paginated metadata APIs, authorized on-demand binary report retrieval, scoped indexed database reads and virtualized lists. Benchmark realistic catalogue/report sizes before setting capacity claims.

**API-01 — Malformed-input/async error handling gaps (source; crash not reproduced).** Auth controllers call string functions without robust type validation; Express 4 async handlers do not have a centralized promise-error wrapper in the inspected server. A database error or unexpected field type may escape normal error responses. Proposed: validate request shapes and use centralized async/error handling with safe JSON replies; test malformed JSON, unexpected field types, database failures, oversized requests and service restart behavior.

**DEP-01 — Expo health check mismatch (executed).** Installed → recommended: Expo 58.0.23 → ~58.0.25; constants 58.0.15 → ~58.0.16; font 58.0.11 → ~58.0.12; linear-gradient 58.0.3 → ~58.0.4; location 58.0.20 → ~58.0.22; secure-store 58.0.2 → ~58.0.3; sharing 58.0.22 → ~58.0.23; splash-screen 58.0.13 → ~58.0.14; status-bar 58.0.4 → ~58.0.5. Proposed: SDK-matched patch upgrades, lockfile update, native compatibility checks and regression/device tests. Version mismatch is not evidence of a known CVE.

### Lower priority / conditional findings

**VAL-05 — Lab phone validation (reproduced).** HTTP 200 accepts `not-a-phone`; `backend/utils/adminValidation.ts` validates presence/length but not phone format. Proposed: normalized telephone validation, aligned UI hints and API tests.

**AUTH-03 — Conditional reset-link origin and error disclosure risks (source).** When APP_URL is absent, reset links use caller-controlled Origin/Host (`authController.ts:153`); email failures expose provider exception text (`:161`). CORS does not make a supplied Origin trustworthy for building an emailed URL. Proposed: mandatory trusted public reset origin with startup validation, generic user-facing errors and private server diagnostics. Production APP_URL configuration was not inspected, so exploitability there is unverified.

**UX-01 — Admin map/contact parity partial (source).** Mobile does not reproduce admin map previews or one-tap contact/profile fallback. Proposed: reuse native map/link components and permitted patient contact data.

**UX-02 — Native admin forms need usability acceptance (source).** Offer scheduling requires manual `YYYY-MM-DDTHH:mm` text, test/lab labels expose camelCase names, and editing a test mounts its form above the current list position without explicit navigation/scroll focus. Proposed: native date/time controls with explicit IST, readable labels and a focused editor route/modal, preserving unsaved changes on Android back where required.

**A11Y-01 — Accessibility acceptance incomplete (source).** Buttons/text inputs have many labels and roles; native text uses scalable sizes. Chips use a 36-point visual minimum with hit slop, while the project convention is 48. Some status/patient/capacity strings can be dense. These facts do not establish a standards violation without measurement. Proposed: TalkBack traversal, large fonts, target-size and contrast checks on devices, then correct measured failures.

**ENV-01 — Release/native acceptance outstanding (source).** `app.config.js` has no EAS projectId; signing/build linkage and installed Expo Go/native APIs have not been device-verified. Release HTTPS is checked by mobile config. EAS environment values and a signed APK/AAB were not verified. Proposed: staging release setup and Android test matrix after code fixes are approved.

**MAINT-01 — Dependency/code duplication review (source).** Website/App monolith and mobile booking/slot rule copies require ongoing parity checks. Source search found no imports for some declared root dependencies such as `@google/genai`, `@vis.gl/react-google-maps`, and `adm-zip`; this is a candidate-unused finding, not proof they can safely be removed. Proposed: dependency/config/build usage analysis, then approved removals; keep the existing booking-rule parity tests. Registry vulnerability status remains unknown.

## Security controls that passed within tested scope

- Patient and anonymous callers are refused across all 18 current admin method/path combinations in the admin integration suite.
- Invalid/expired tokens are rejected; a demoted account's old admin claim cannot recover internal catalogue prices or admin access.
- Public/patient catalogue and booking responses exclude internal base prices in tested flows.
- A patient's booking/report list does not include another patient's records; publishing uses booking ownership, not a caller-supplied patient ID.
- Invalid MIME/data-URL signatures and oversized files are rejected by existing tests; full file integrity remains SEC-04.
- Test negative/non-finite prices and invalid discount/coordinate/capacity values are refused by tested server routes.
- Patient-only registration ignores requested admin role; no direct role escalation was reproduced.

SecureStore, no-backup Android config, log redaction and cache/report cleanup are present in source and covered partly by mocks/helpers; physical Keystore storage and logcat confidentiality were not independently verified. The website uses localStorage for JWTs, unlike mobile SecureStore; this increases the consequence of any future website XSS, but no XSS was demonstrated in this audit. Server login rate limiting exists in memory and assumes a single trusted proxy; multi-instance behavior was not tested.

## Branding, Android UX and technical acceptance

| Area | What was actually checked | Result / acceptance still needed |
| --- | --- | --- |
| Logo | Website pulse/emerald-indigo logo and mobile LogoTile/Wordmark source | Same visual vocabulary, adapted header; no screenshot comparison |
| Colors/theme | Website slate #020617 background and emerald/indigo accents versus mobile theme modules | Source-aligned dark theme; no measured contrast audit |
| Typography | Website CSS imports Outfit/JetBrains Mono; mobile bundles those families | Source match; font loading fallback exists; native rendering untested |
| Navigation | Protected RootNavigator/admin routes and existing navigation Jest tests | Unit tests pass; Android gestures/back not executed |
| Back behavior | `TAB_BACK_BEHAVIOR = 'firstRoute'`; stack navigation; confirmation disables gesture/back header | Source reviewed; tab back returns to first tab, not browsing history; device acceptance needed |
| Spacing/layout | Shared spacing/theme, SafeAreaView, keyboard handling, FlatLists on patient lists | Source structured; small-screen/tablet/large-font/keyboard overlap untested |
| Empty/error states | Existing components and admin unit tests, API error paths | Normal states present; ERR-01 and partial secondary-query retry gaps remain |
| Crashes/console | Compilation, bundling and unit/integration commands | No crash observed in executed checks; not a native crash-free certification; build warnings recorded |
| Memory/render performance | Source lists, queries and report transport | PERF-01 risks; no profiler or measured render counts |
| Android APIs | Installed file-system/datetimepicker signatures inspected and JS exported | Does not prove Expo Go/device support for picking, preview, save, GPS or WebViews |

## Recommended approval sequence

1. **Security and backend correctness:** SEC-01/02, BUG-03, API-01, trusted reset origin, input validation, and an agreed DATA-01 persistence/concurrency design. Add negative tests that expect rejection/revocation rather than reproducing the insecure outcomes.
2. **Parity and synchronization:** PAR-01/02, admin map/contact context, agreed password-reset handoff/native behavior, explicit freshness behavior and report error handling. Agree on financial definitions before changing displayed numbers.
3. **Release acceptance:** compatible dependency patches, scoped performance improvements, browser-to-device workflows, genuine report files, staging MongoDB failures/concurrency, accessibility/back/rotation/font/network tests, then a signed Android build.

Approval is required before applying any of these corrections. This report does not authorize deployment or mark the application fully complete. Final status: **audit completed within the documented source/automated/API scope; product acceptance incomplete and release blocked by the high-priority findings and unperformed acceptance tests.**
