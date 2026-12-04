# Privacy, account deletion and Data Safety preparation

**Worksheet, not a published or approved privacy policy.** No privacy/deletion URL currently exists. Do not enter an invented URL in EAS or Play Console. Local markdown is not a public policy page. Owner/legal review and a genuinely working request process are required.

## Facts the operator must confirm before drafting the final policy

- Legal operator name/entity/address, country/service area, privacy contact and monitored support channel.
- Hosting/database/email/map/notification processors, actual server/storage regions, subprocessors, access controls and processor arrangements.
- Retention periods separately for accounts, bookings, clinical reports, location pins, email/reset tokens, access/audit logs and backups.
- Any legally required clinical-record retention and the associated reason/duration. Do not promise automatic erasure of medical records without that decision.
- Who can access records and how staff/admin permissions are granted/revoked; breach/incident contact procedure.
- Whether analytics/crash/advertising SDKs are used in the final binary and their exact data behavior. Business revenue analytics alone does not imply a third-party tracking SDK.
- Intended age group, handling of minors/guardian accounts, and geographical availability. These are not decided by the code.

## App-specific disclosure map

| Data/flow found in source | Purpose | Policy/Data Safety work needed |
| --- | --- | --- |
| Name, email, phone, address, account ID | Account management, scheduling and lab contact | Declare personal-info/account collection and required/optional fields accurately |
| Selected tests, bookings, status and report contents | Clinical service workflow and patient report access | Health information and uploaded files/documents require sensitive-data disclosure and access restrictions |
| Patient-triggered precise GPS/map pin | Home sample-collection location | Describe purpose before permission; location is required for the current home-collection flow but not a lab visit; no background tracking configured |
| Encrypted token and cart test IDs on phone | Session and cart continuity | Explain local storage, sign-out, cart retention and device-backup restrictions; test IDs can reveal health interests |
| Cached report copies; user export/share | Report viewing and user-requested saving/sharing | Explain cache cleanup versus copies retained in Downloads/other apps; exported copies cannot be recalled remotely |
| Reset email and token-bearing URL | Password recovery | Disclose email provider and token handling; never claim reset email delivery from a generic success message |
| Telegram area/PIN/date/time and nearby context | Staff home-visit alerts when enabled | Evaluate third-party sharing/processing and identifiability, not merely absence of patient names; confirm consent/limited-data scope |
| Map tiles, coordinates in directions links, network metadata | Maps and navigation | Review Esri/OpenStreetMap/Google Maps and external app/provider flows, service-provider exemptions and user-initiated sharing definitions |
| Backend access/error logs and any later crash SDK | Security/support/operations | Decide what is actually logged and retained; remove sensitive values rather than describing unimplemented redaction |

For each relevant Data Safety category, record collection, sharing, purpose, required/optional status, processing/retention and deletion behavior. Confirm HTTPS transport in the final artifact and infrastructure. Do not assert verified encryption at rest or “no data shared” without the actual evidence. The publisher is responsible for accurate app/server/SDK declarations. [Google Data Safety guidance](https://support.google.com/googleplay/android-developer/answer/10787469).

## Final policy content to publish after facts are confirmed

Use the real app/operator name; effective date; scope; data collected; purpose; legal/consent basis as applicable; processors/sharing; security practices without absolute guarantees; location details; retention/backups; access/correction/deletion requests; contact; minors/geographies; changes. Describe actual exported-report behavior and operational deletion exceptions. Include health/privacy disclosures at the relevant in-app points, not only a link buried in a legal page.

Publish as readable HTML at a stable public HTTPS resource: no login, no PDF-only document, no geofencing or editable shared draft. Test on the phone and unauthenticated browser. Supply its real URL through EXPO_PUBLIC_PRIVACY_POLICY_URL; the prepared AppInfo links then make it available in patient/visitor Account and admin More. This configuration is not marked complete until the resource exists and contents match the product. [Health privacy policy requirements](https://support.google.com/googleplay/android-developer/answer/16679511).

## Account-deletion workflow: proposed next implementation, not completed

1. Obtain approval for the data-retention/deletion design. Determine what must be erased, retained, de-identified and purged from backups, with deadlines and legal exceptions disclosed.
2. Add a discoverable in-app request action and a public HTML resource identifying Yadav Health Diagnostics, explaining the steps, affected data/retention, identity verification and expected response process. A page must actually let patients initiate a request; explanatory text with no functional path is insufficient.
3. Prefer an authenticated, re-verified server request for signed-in patients, with rate limiting, audit trail and operator processing/status. Provide an accessible external request path for people who uninstalled the app. Never request the patient's account password through an email/form.
4. Prevent access by another patient/admin mistake; revoke sessions on deletion; apply the approved account/booking/report/cart/location retention rules; remove or correct exported identifiers where possible. Do not implement a blind cascade that destroys clinical records contrary to an approved retention obligation.
5. Test request submission, identity verification, duplicate/unauthorized requests, completion, retained-data explanation, backup expiry and ability to sign in after deletion (must be refused for a deleted account).
6. Publish the actual working external resource, set EXPO_PUBLIC_ACCOUNT_DELETION_URL, enter the same applicable resource in Play Console, and verify the in-app link. The current source has a configurable link, **not** this backend workflow.

Google requires both in-app and outside-app initiation for apps with account creation, and associated-data deletion subject to disclosed legitimate retention. Freezing an account does not suffice. [Account-deletion guidance](https://support.google.com/googleplay/android-developer/answer/13327111), [User Data policy](https://support.google.com/googleplay/android-developer/answer/10144311).
