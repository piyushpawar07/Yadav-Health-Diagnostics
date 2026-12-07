# Release-readiness checklist

Legend: [x] done within stated scope; [ ] pending, unverified, or blocked.

## Identity/configuration

- [x] Preserve existing architecture and patient/admin navigation.
- [x] Confirm API origin and permanent package with owner.
- [x] Preserve app name/icons/splash and initial version; centralize version in package.json.
- [x] Configure AAB production and separate-package APK preview profiles.
- [x] Add release HTTPS/no-backup native configuration plugin and permission removals.
- [x] Require release metadata/settings before cloud build; keep local development on isolated backend.
- [x] Add initial ignores for local databases, environment files and signing credentials.
- [ ] Link actual Expo account/project and set EAS_PROJECT_ID; check ownership before creation to avoid duplicates.
- [ ] Inspect actual EAS archive for root `.env`, local databases, private keys, account/service JSON and patient files.
- [ ] Upgrade the nine known Expo patch mismatches with approval; rerun doctor/native checks.
- [ ] Verify final merged AAB manifest, target SDK, permissions, signing cert and 16 KB native compatibility.

## Services/security

- [x] Read-only deployed health/catalogue/lab-info smoke succeeded over HTTPS.
- [x] Public catalogue smoke returned no basePrice.
- [x] Protected unauthenticated requests returned 401.
- [ ] Test every authenticated feature against staging with a production-like MongoDB deployment.
- [ ] Fix registration validation and revoke old sessions after password change/reset.
- [ ] Enforce allowed report/status transitions and stronger PDF document validation.
- [ ] Verify durable/atomic MongoDB writes, concurrent slot capacity, backups and restoration.
- [ ] Verify email OAuth/SMTP credentials and actual inbox delivery; Google refresh currently failed in manual testing.
- [ ] Verify Telegram delivery for home visits in an approved test chat; default automated tests intentionally disable outbound delivery.
- [ ] Confirm reset-link trusted HTTPS origin and sanitize server/provider errors.
- [ ] Complete retention/deletion workflow and operational audit/access controls.
- [ ] Review real release logs/logcat and report cache behavior, including logout/storage failures.

## Android acceptance

- [x] Discover installed ADB/emulator binaries and API 33–36 platform SDKs.
- [x] Discover installed Android 36 system images.
- [ ] Create/configure an AVD or connect an authorized physical phone. Current `adb devices -l` and `emulator -list-avds` returned no devices/AVDs.
- [ ] Install a staging preview/native build; test all rows in the test report.
- [ ] Install a release from Play internal track and repeat core regression; Expo Go is insufficient release evidence.
- [ ] Test small/large phones, supported minimum Android, API 36, 16 KB environment, large fonts/TalkBack, slow/offline/reconnect, background/restart/expiry and unauthorized access.

## Play policy/listing

- [ ] Create and verify the appropriate Play developer account; organization guidance applies to medical/health app services.
- [ ] Publish actual accessible privacy policy and account-deletion web resource; implement in-app deletion request path and associated-data handling.
- [ ] Review health claims, medical disclaimer/regulated-device classification, location disclosure and third-party sharing.
- [ ] Complete accurate Data Safety, Health apps declaration, content rating, app access, target audience and ads declarations.
- [ ] Export final 512×512 Play icon and 1024×500 feature graphic; take genuine app screenshots using synthetic patient records.
- [ ] Provide reviewer patient/admin credentials and triple-tap/staff-gate instructions in Play Console only; no real patient access.
- [ ] Complete internal testing and any account-specific closed-testing/production-access requirement.
- [ ] Owner explicitly approves submission, then approves production rollout after review/testing.

## Artifact/release

- [ ] Generate signed AAB with real EAS project and managed upload key.
- [ ] Record build ID, source revision, version/versionCode, SHA-256, upload certificate and validation evidence.
- [ ] Validate AAB; install Play-generated APKs or Play internal-track delivery.
- [ ] Confirm Play review/approval and release state in Console. Nothing is published based on these files alone.

## Known temporary limitation: package bookings in the installed app

Health packages (website and backend first, Android app in Phase 5) add a `package` snapshot to package
bookings. The app source now supports packages (Phase 5): the Home posters row, packages in the Tests tab,
package booking, and package bookings in My Bookings, booking details, the confirmation and admin orders.
App builds made before Phase 5, including the current preview APK, do not know this field:

- [ ] Build and install an app version with package support, and check it on a phone.
- [ ] Remove this section once every user has an app build with package support.

What those older builds show for a package booking (checked by `npm run check-package-booking-api`, which
runs the older builds' own parsing code from git on real backend replies):

- The booking still appears in My Bookings, and the total shown is the package price (`totalAmount`), the
  authoritative amount. The app never adds up test lines to make a total.
- Each test line shows the test's **regular** price, with no discount markings and no savings line. There is
  no "Package" label, so the lines add up to the regular total (for example ₹1,269) while the total shows the
  package price (for example ₹999). Nothing shown is wrong, but the package is not explained.
- Per-test package shares are never shown: they exist only in the `package` snapshot, which older builds ignore.
- Older builds cannot book packages; they have no package screens.
