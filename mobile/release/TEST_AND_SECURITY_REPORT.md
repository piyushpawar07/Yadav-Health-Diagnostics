# Test and security report — 15 November 2026

## Executed in this preparation

| Check | Result | Boundary |
| --- | --- | --- |
| Jest | 171/171 tests; 25 suites passed | JS tests; native components mocked |
| Admin integration | 114 HTTP assertions passed plus value/schema assertions | Actual Express server, disposable JSON records |
| Patient integration | 45/45 passed | Actual Express plus mobile rule/schema modules |
| Reset-limit integration | 38 checks passed | Fresh-account access, quota/refund/normalization/flood protection; no outgoing email |
| Release configuration | 19 assertions passed | HTTPS origin/metadata/logging/project-ID guards, identity and EAS profile; fixture metadata is test-only |
| Production native config introspection | Correct package/version, backup false, cleartext false; planned permissions recorded | Expo manifest/config introspection; not signed artifact inspection |
| Mobile lint | Passed | No new native/device validation inferred |
| Android JS/Hermes export | Passed; 3,388 modules, ~6.2 MB | Local bundle-compile check, not a production-profile signed/native build; the local .env remains localhost |
| Expo Doctor | 19/20 passed | Nine existing patch-version mismatches remain; no dependency upgrade applied |

The read-only deployed backend check requested by the owner returned:

| GET route | HTTP/result |
| --- | --- |
| `/api/test` | 200 JSON |
| `/api/tests` | 200 JSON, six tests; no `basePrice` in response |
| `/api/lab-info` | 200 JSON with labInfo |
| `/api/admin/tests` | 401 JSON without token |
| `/api/admin/analytics` | 401 JSON without token |
| `/api/bookings/my-bookings` | 401 JSON without token |
| `/api/reports/my-reports` | 401 JSON without token |

These requests do not prove private handler versions, successful admin mutations, production ownership isolation, report integrity, notification delivery, uptime/SLA, or the full deployed release revision. A prefix auth guard can reject even an unknown protected subroute. No authenticated production testing or data mutation was performed.

## Native testing status

ADB and emulator executables are installed at the standard local Android SDK path. Platforms android-33/34/35/36 and Android 36 Google APIs / Play Store system images exist. No connected devices or configured AVDs were listed. Command-line AVD-manager discovery did not find a usable path in the checked SDK directory. Device setup is pending approval; no device tests or screenshot captures were performed.

| Required native acceptance case | Status |
| --- | --- |
| Patient registration/login; email/phone validation | Not device-tested; normal API/auth tests pass; registration negative-validation issue remains |
| Admin login/role routing and patient rejection | Unit/API tested; native acceptance pending |
| Search/category filters/pricing/discounts/cart | Unit/API tested; visible native behavior pending |
| Booking, capacity, history and status refresh | Isolated API/rule tests pass; native and MongoDB concurrency tests pending |
| Admin test/pricing/booking/patient management | API/render tests pass; full native operation sequence pending |
| PDF select/upload/open/save/share/download | API restrictions/helper tests only; native picker/viewer/URI permissions unverified |
| Maps/location/directions | Map/helper tests only; native permission/GPS/WebView/tile/app-link behavior unverified |
| Logout/restart/secure session persistence | Mocked storage/auth tests; physical Keystore and reboot behavior unverified |
| Backgrounding/slow/offline/reconnect/expired sessions | Code/unit coverage only; device execution pending |
| Small/large screens, large fonts, accessibility, Android back | Not executed on a device |
| Signed production build install/update | Blocked: no EAS account/project, upload key, AAB or signed APK |

## Security review and release blockers

The app is not accepted as feature-complete/security-complete merely because screens exist. See the earlier audit in `../audit/FEATURE_PARITY_AUDIT.md` for reproduction/source references. Current source still has these concerns:

1. **High — registration validation:** backend registration still lacks full string/length/email/phone/strong-password enforcement. Mobile validation can be bypassed by direct API requests.
2. **High — reset/session revocation:** changing a password does not invalidate earlier seven-day JWTs. SecureStore and expiry checks do not resolve stolen-token revocation.
3. **High — data persistence:** whole-database snapshot synchronization and swallowed asynchronous MongoDB errors are not sufficient evidence of durable, atomic multi-request/multi-instance booking behavior. Recent booking-queue code must be tested against MongoDB; a per-process queue does not by itself establish cross-instance safety.
4. **Policy blocker — account deletion:** no actual deletion/request-processing API or external published resource exists. A configured link alone will not satisfy deletion obligations unless its workflow and associated-data handling genuinely work.
5. **Policy blocker — privacy/retention:** no published privacy policy, confirmed retention periods, processors/regions, or deletion exceptions yet. Do not enter invented URLs or claim compliance.
6. **Medium — reports/status:** inspect and correct terminal-status publishing rules and PDF structure validation. Header/MIME/size tests do not prove full PDF validity or malware safety.
7. **Medium — reset origin/provider errors:** APP_URL must be a trusted deployed HTTPS reset origin; do not rely on arbitrary request Origin/Host. Provider exception text should not reach end users or sensitive client logs.
8. **Medium — caching/performance:** reports are base64 in JSON lists; database reads are broad. Profile realistic record/file volumes and report freshness; mounted catalogue/report screens are not push-synchronized.
9. **Medium — logs:** logger redacts named secret fields but arbitrary Error.message/server strings can still contain sensitive information. Release profile now fixes logging at warn; inspect actual logcat/server logs before acceptance.
10. **Pending — dependencies:** prior Doctor result was 19/20 with nine Expo patch mismatches. The install/check attempt in this preparation was blocked by local cache permissions before an upgrade. No upgrade was applied; the owner now requests approval before major changes. Registry CVE auditing and native library checks remain pending.
11. **Pending — actual integrations:** Gmail OAuth refresh returned Bad Request in manual testing; no successful inbox delivery has been confirmed. Telegram is configured only on a backend that explicitly enables it; automated test helpers disable delivery. Booking success is not proof of Telegram delivery.

Positive controls verified in the available scope: SecureStore integration; role-separated navigation; backend current-account admin checks; patient/anonymous refusal across admin methods; internal-price stripping; booking-derived report ownership; report MIME/size/header restrictions; HTTPS release guards; disabled backup; limited location permission use; no credentials added to the bundle configuration.

## Sensitive-data and transport inventory

- Name, email, phone, address and user/account ID: sent to the lab backend.
- Selected tests, appointments, home-visit information and report contents: health-related sensitive information accessible to the owning patient and authorized staff.
- Precise location: patient-triggered home-collection capture and pin confirmation; no background tracking in app config.
- Cart test IDs: encrypted local storage, still health-sensitive. Define retention/sign-out expectations rather than calling them harmless IDs.
- Reports: private cache for viewing, removal on sign-out best effort; user-exported/shared files persist outside app control. Disclosure must distinguish those copies.
- Email provider: reset email and reset URL; hosting/database providers process server data. Telegram home-visit alerts include area/PIN/date/time and nearby-visit context; it is incorrect to declare zero third-party data flows without evaluating these.
- Map providers/directions apps receive tile/network requests and, for directions, coordinates. Evaluate processors and Play sharing definitions rather than assuming exemptions.

## Release decision

**NO-GO for production submission now.** Configuration and instructions are prepared; no signed artifact or native acceptance exists. Required policy resources, account setup, backend corrections, dependency maintenance and real device/staging tests must be completed. No approval or publication claim is made.
