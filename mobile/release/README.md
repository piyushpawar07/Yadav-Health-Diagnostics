# Android production-release preparation

Status on 15 November 2026: **PREPARATION COMPLETE FOR REVIEW; RELEASE BLOCKED. No signed AAB generated, no app uploaded, no Google approval or publication.**

The existing Expo SDK 58 / React Native 0.88 / React Navigation / CNG architecture is suitable for EAS Build. No project recreation is needed. Native directories remain generated. The owner has no Expo/EAS project or Play developer account yet and requested approval before major setup changes.

Read these artifacts in order:

1. [Readiness checklist](READINESS.md)
2. [Executed test and security report](TEST_AND_SECURITY_REPORT.md)
3. [Expo/EAS, signing and AAB runbook](EAS_AND_AAB.md)
4. [Play Console submission and maintenance](PLAY_AND_MAINTENANCE.md)
5. [Privacy, deletion and Data Safety worksheet](PRIVACY_AND_DATA_SAFETY.md)
6. [Store listing draft](store/LISTING.md) and [feature graphic source](store/feature-graphic.svg)

## Configuration prepared

- Confirmed permanent package: `com.yadavhealth.diagnostics`.
- Confirmed intended API: `https://yadav-health-diagnostics.onrender.com`.
- App name: Yadav Health Diagnostics; initial app version 1.0.0 comes from package.json.
- Initial local Android versionCode fallback: 1. EAS remote versioning and autoIncrement remain configured; no remote number has been initialized.
- Existing launcher/adaptive/splash PNGs are retained, all 1024×1024. Actual device appearance remains untested.
- Release native config plugin disables cleartext traffic and backup. Development keeps local HTTP available.
- Unused broad media/storage, background location, microphone, advertising-ID, overlay and vibration permissions are blocked for release where applicable. System file/folder pickers do not require broad storage access.
- Public privacy/deletion URL configuration exposes links in the existing account/admin AppInfo area only when actual URLs are supplied. No placeholder URL or fake deletion workflow is present.
- Cloud production config fails if project ID, HTTPS API origin, permitted log level, staff-entry setting or actual privacy/deletion URL settings are missing. This is a configuration guard, **not** proof that linked policies or deletion operations work.
- `.easignore` and credential ignores added. Inspect the actual monorepo upload archive before a cloud build; an ignore file alone is not a certified secret scan.
- No credentials, private API keys, signing material or personal reviewer passwords were added.

## Pending owner decisions and approvals

- Resolve organization versus personal Play account before registration. Google currently says health/medical apps should choose an organization account; do not assume a personal account is suitable for this lab app.
- Approve Expo account creation/project linking, emulator setup and SDK-matched dependency patch upgrades as separate setup steps.
- Supply lab legal identity, privacy contact, actual provider/hosting information, retention policy and a working deletion process before publishing policies.
- Approve and implement the outstanding backend security/data-integrity corrections described in the report. A production request does not erase their earlier audit results.
- Build/sign only after the real EAS project/environment and required policy resources exist. Publish/submit only after a separate explicit approval.

No production data was changed during preparation. Deployed verification was limited to unauthenticated read-only requests explicitly requested by the owner.
