# Admin implementation and verification

This phase extends the existing Expo Android app, its existing theme and components, and the shared Express backend. It does not replace the website, patient app, authentication system, pricing service, or persistence layer. No production services or patient records were used for verification.

## Capability coverage

| Area | Mobile implementation |
| --- | --- |
| Authentication | Existing staff sign-in, backend portal/role checks, SecureStore token storage, session restoration/expiration, role-specific navigation, and logout retained. Backend now resolves the current account role for authenticated requests. |
| Dashboard | Actual booking/patient counts, pending/completed counts, searchable bookings, appointment-date and status filters, and booking details. |
| Catalogue | List all active and inactive tests; search and category filters; add/edit all specification fields; activate/deactivate; permanently delete with confirmation. |
| Pricing | Separate internal base and customer selling prices, editable by admin; current server-priced final amounts and discount percentages. Test price input is validated on the backend. |
| Festival offers | Common discount, individual test overrides, IST start/end scheduling, offer status, removal, poster upload/replacement, authenticated saved-poster preview, and poster removal. All price calculations remain in the existing backend offer service. |
| Bookings | All bookings, patient identity, charged test prices and internal recorded costs, home address/contact/pin directions, all six existing status choices with confirmation. Patient booking polling/refresh continues to read the same backend records. |
| Reports | Native PDF/JPEG/PNG/WebP selection, pre-read size/type checks, filename review/editing, explicit publishing to the selected booking, server-derived patient association, upload errors/retry, viewing/saving/sharing using existing report actions. Backend validates file signatures and size. |
| Report availability | New protected report deletion with confirmation. Removing the last report rolls a `report_uploaded` booking back to `sample_collected`. Other statuses remain unchanged. Previously exported copies cannot be recalled. |
| Patients | Permitted profile/contact/registration information, search, patient-specific booking list, navigation to booking/report management. Password/reset fields are not returned. |
| Lab settings | Name, address, phone, email, hours, map link, latitude/longitude editing. |
| Slot controls | Recurring or date-specific freezing/unfreezing, capacities from 1–50, reset capacity overrides; respects recurring freezes and date-specific capacity precedence. |
| Analytics | Server-generated current-year monthly figures, annual totals, and completed-booking ledger with revenue, recorded cost, and profit. Missing historical costs are marked provisional rather than replaced with the website's estimated 60% fallback. |

Categories are fields on tests in the existing system; there is no independent category-management API. Mobile supports creating/changing categories through test forms. The existing patient-management API provides read access only; no unsupported patient-edit/delete operation was invented. No original audit-report file was found in the workspace; the website source and backend routes were the available references.

## Architecture and security

- `src/api/admin.js` centralizes protected queries and writes, using the existing HTTP client, endpoint registry, Zod schemas and Query cache. Admin reads are gated by role, screen focus and refresh/polling. Successful writes invalidate cached data.
- `src/screens/admin/` contains separate feature screens plus reusable loading/error/empty states, search/filter helpers, incremental list rendering, form action locking and destructive confirmation.
- Admin booking details have their own protected stack route. Existing patient navigation and parsers remain separate; patient schemas still strip internal prices.
- `GET /api/admin/tests` includes inactive tests. `GET /api/admin/analytics` computes financial summaries on the server. `DELETE /api/admin/reports/:id` withdraws a report. Existing report listing accepts an optional booking ID to avoid transferring every patient's report to a booking screen.
- All admin routes use authentication and current-role authorization. Deleted/demoted accounts cannot retain admin privileges through an old role claim. Public catalogue/detail responses also check the current account before including internal prices.
- Test and lab writes use field allowlists and server validation. Immutable IDs, timestamps, and computed pricing cannot be overwritten through test updates.
- Admin and patient-report responses carry `Cache-Control: private, no-store`. Tokens remain in SecureStore; opened report copies use the existing sign-out cleanup. No credentials or report content are added to logging or plain-text local storage.
- Publishing derives patient identity from the booking, ignoring a supplied patient ID. The existing patient report endpoint returns only the authenticated patient's files. Limits remain 7 MB for reports and 2 MB for posters, within the existing JSON transport.

## Verification

Run commands from `mobile/` unless otherwise indicated:

| Check | Result |
| --- | --- |
| Jest (`node node_modules/jest/bin/jest.js --runInBand`) | 24 suites passed; 165 tests passed. Covers existing patient/auth/navigation behavior plus new admin rendering, search, edits, confirmation, errors, report staging/publishing and file-selection handling. |
| `npm run check-admin-api` | 114 successful HTTP assertions against the actual repository backend, plus schema and value assertions. |
| `npm run check-patient-api` | 45/45 existing patient integration checks passed. |
| `npm run lint` | Mobile lint passed; the pre-existing unnamed WebView test mock was fixed. |
| Repository-root `npm run lint` | TypeScript check passed. |
| `npm run check:bundle` | Android production JavaScript/Hermes bundle export passed. This is not a signed APK/AAB build. |
| `npx expo-doctor` | 19/20 checks passed. Nine installed Expo package patch versions are behind the currently recommended versions; no dependency upgrades were included in this admin feature change. |

The admin integration script starts the actual Express server on port 3997 with an isolated temporary JSON database and actual test accounts. It disables MongoDB, outbound email and Telegram, and removes its test database when finished. It exercises catalogue CRUD/activation, invalid prices, common/individual discounts, pricing visible through patient and public website APIs, scheduled offer payloads, poster operations, lab/slot writes, status propagation, patient-data sanitization, report upload/list/removal/ownership, invalid and oversized files, financial totals, expired/invalid tokens, account demotion, and patient/anonymous rejection across all 18 admin method/path combinations. Test fixtures are used only to exercise real API operations; application screens use backend responses.

## Release limits and deployment notes

- Backend changes must be deployed with the mobile update: the full catalogue, analytics, and report-removal endpoints are new. Existing website routes remain available.
- No Android device/emulator was available in this session. Native file picking, PDF viewing, sharing, poster rendering and maps still require a physical-device smoke test; JavaScript tests substitute native modules.
- Website compatibility was checked through shared API responses and repository TypeScript validation, not through a browser interaction test.
- Integration checks exercised the real backend using its isolated JSON persistence mode, not a staging MongoDB instance. The existing persistence layer writes local JSON and queues MongoDB synchronization in the background; this phase does not change or validate production database durability/multi-instance behavior.
- EAS linking, signing, store submission and dependency patch maintenance remain release work. Expo Doctor's version mismatch is recorded rather than hidden.
- No next development phase or deployment has been started. This phase is ready for review and device/staging acceptance; production release readiness is not claimed from automated checks alone.
