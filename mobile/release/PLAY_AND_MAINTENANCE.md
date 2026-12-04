# Play Console submission and maintenance runbook

Prepared 15 November 2026 using current official sources. These are instructions, not a claim that a console account, listing, upload or release already exists. No submission/publishing command was executed.

## Developer account: resolve type first

The owner plans a new personal account. However, Google's account guidance explicitly lists health/medical apps among services that should use an **organization** account. This lab booking/report product handles medical information; treat organization suitability as a pending decision, not as an optional way to bypass testing. Organization verification normally requires accurate legal/Payments information and a D-U-N-S number, with stated exceptions handled by Google. [Account/contact requirements](https://support.google.com/googleplay/android-developer/answer/10840893).

Create the appropriate account through Play Console, accept the developer agreement, pay the current one-time US$25 registration fee, and complete identity/contact/payment verification requested for that account. Owner, legal entity and recovery access must remain with the lab. Do not upload identity documents or payment details to this repository/chat. [Official registration guide](https://support.google.com/googleplay/android-developer/answer/6112435).

**Conditional personal-account requirement:** if Google accepts the intended account/product combination and the owner creates a personal account now, the post-13-November-2023 rule applies: at least 12 testers continuously opted into a closed test for at least 14 days before applying for production access. Completing the minimum does not guarantee access approval. This is different from internal testing, and should not be asserted as a universal organization-account requirement. Follow the actual account's Dashboard, verification and testing notices. [Personal-account testing requirements](https://support.google.com/googleplay/android-developer/answer/14151465).

## App/listing setup

1. After account verification and approval, choose Create app. Use confirmed package `com.yadavhealth.diagnostics`, app name Yadav Health Diagnostics, appropriate default language, App (not Game), and the owner's actual free/paid decision. Diagnostic service charges are separate from the app's store price.
2. Enter verified support contact and website. Use only real published privacy/deletion resources when ready.
3. Prepare the listing from `store/LISTING.md`; review every health claim and service promise. Medical is the likely category; owner must confirm final classification.
4. Upload the final Play icon (512×512), at least the required genuine phone screenshots, and feature graphic (1024×500 JPEG or opaque 24-bit PNG). The provided SVG is a draft design source and is **not** an upload-ready PNG. Export/review it after approval; no screenshots have been fabricated. The existing launcher PNG is 1024×1024 and needs a separate reviewed Play-size export. Keep sensitive accounts/data out of all imagery. [Asset requirements](https://support.google.com/googleplay/android-developer/answer/9866151).
5. Complete content rating questionnaire truthfully; do not choose a rating without the form's result. Complete target audience, ads, countries/service area, app access, Data Safety and health declarations. Do not claim the app is for children without child-specific legal/product review.
6. Register/use Play App Signing and preserve the lab's upload key management as described in the AAB runbook. [App setup](https://support.google.com/googleplay/android-developer/answer/9859152).

## Privacy/health forms

The app accesses reports and other health-related data, so it is in scope of health-app policies. Complete the Health apps declaration accurately; do not mark “no health features.” Confirm whether “Healthcare Services and Management” or another currently presented category describes the actual booking/report workflow. Do not claim a medical-device classification or regulatory approval without evidence. [Health declaration](https://support.google.com/googleplay/android-developer/answer/14738291).

Health-app policy requires an accessible privacy policy both in Play Console and in the app, sensitive-data disclosures/consent and necessary permissions only. A policy URL must be active, public, non-geofenced and not a PDF. For a non-regulated medical/health app, include the required non-medical-device disclaimer in the store description; if the product is a regulated medical device, supply the required evidence instead. This software does not itself measure blood biomarkers. Avoid misleading diagnostic/prevention promises. [Health Content and Services policy](https://support.google.com/googleplay/android-developer/answer/16679511).

Because patients can create accounts, implement a readily discoverable in-app deletion-request path and a public external request resource. Delete associated data except legitimate, disclosed retention requirements; deactivation alone is insufficient. URLs and process are still pending. [Account-deletion requirements](https://support.google.com/googleplay/android-developer/answer/13327111), [User Data policy](https://support.google.com/googleplay/android-developer/answer/10144311).

Data Safety must reflect actual app/server/SDK collection and sharing, including health data, files, contacts/identity and home-visit location. Do not mark encryption-at-rest/deletion/third-party sharing answers solely from assumed architecture. Use the companion worksheet and the operator's confirmed practices. [Data Safety guidance](https://support.google.com/googleplay/android-developer/answer/10787469).

## App access for Google review

Create dedicated, least-data reviewer patient and admin accounts in the approved review environment. Supply those credentials and any staff-entry code in Play Console's private App access instructions, never source/store description. Explain: open Account/login for patient; sign out; triple-tap “Yadav Diagnostics” header; enter staff gate; use staff credentials; open Orders/Tests/Offers/Analytics/More. Include an authorized synthetic booking and a genuine non-sensitive sample PDF so every protected feature is reviewable. Credentials must not expire or depend on an unavailable OTP/location restriction during review. Verify backend availability and permissions first. Do not give reviewers access to real patients.

## Testing, submission and rollout

1. Obtain owner approval to upload the verified AAB to the **internal testing** track. Internal delivery is still an external action; it has not happened here.
2. Install from the test opt-in link. Complete device matrix, Play pre-launch report, Android Vitals checks where available, policy warnings, crash/ANR tests and split/signing validation. Record results.
3. If applicable to the actual account, run the required closed test, keep genuine tester engagement/evidence, then apply for production access. Do not treat elapsed calendar time or internal installs as closed-test compliance.
4. Complete every Console dashboard item, read the final declarations, and review release notes/country availability. Obtain approval before sending changes for review.
5. After review, verify Console's actual approval status and release controls. Obtain approval before production rollout. Use staged rollout where available for the release type; first-release controls may differ. A successful EAS upload is not Google approval and Google approval is not necessarily public rollout.

## Post-release maintenance

- Keep package and registered signing identity stable. Change package.json version (for example a patch version for a patch), preserve EAS remote monotonic versionCode, build a new AAB, and repeat validation/internal testing before approved upload/review/rollout. Never reuse a versionCode or overwrite a published artifact.
- EAS OTA updates are **not configured** here. Do not assume `eas update` works or use it for native permission/dependency changes; those require a new binary and store review as applicable.
- Monitor Play Android Vitals (crashes/ANRs), pre-launch reports, user feedback, backend error/latency/availability and email/Telegram delivery logs. No crash-reporting SDK was silently added. If adding one later, assess data collection/consent, redact health data and update disclosures first. Avoid tokens, reports, addresses and contact details in diagnostics.
- For an incident, triage severity, protect patient data, halt an update rollout where supported, fix in source and ship a tested higher-code build. Existing installs do not automatically downgrade when a release is halted; backend hotfixes need compatibility review. For an irreversible data incident, follow the lab's incident-response process rather than assuming app rollback repairs data.
- Preserve website/backend compatibility: additive API changes, server-owned prices and validation, stable response shapes, explicit migrations/defaults, feature gating if needed, and tests for current website plus older installed app versions. Do not require every patient to update immediately for the backend to work. Plan deprecation and minimum-version messaging before removing endpoints.
- Recheck policy/API-target/dependency requirements before each release. Maintain signing/account recovery, verified domains, OAuth refresh/token health, backups/restores, processor inventory and retention/deletion operations. Expired mail credentials are an operational failure even if app code is unchanged.
