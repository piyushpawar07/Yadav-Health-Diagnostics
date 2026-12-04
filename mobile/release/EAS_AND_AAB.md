# Expo account, EAS linking, signing and AAB runbook

These are future operator steps, not actions already performed. Approval is required before account/project creation, dependency changes, signing-key provisioning or a cloud build. A separate approval is required before any Play upload/submission/rollout. Do not use `--auto-submit`.

## 1. Create/login to Expo without duplicating projects

1. Open [Expo signup](https://expo.dev/signup), create the lab's intended owner account, verify email, protect access and record recovery ownership. Do not send credentials in chat.
2. Review the account's project dashboard for any existing Yadav Health Diagnostics project before creating one. Owner confirmed none exists, but recheck at setup time.
3. In PowerShell:

```powershell
cd "E:\yadav health diagnostics\Application\yadav-health-diagnostics\mobile"
npx eas-cli@latest login
npx eas-cli@latest whoami
```

`login` authenticates the CLI locally; `whoami` verifies the account. It does not build or publish. EAS is suitable for this app's Expo CNG setup; Windows native Gradle builds are not needed for cloud builds. See [Expo build setup](https://docs.expo.dev/build/setup/).

4. With approval, run `npx eas-cli@latest init`. Link the identified existing project if present; create only if none exists. Preserve the dynamic config and `com.yadavhealth.diagnostics`. Record the actual printed public UUID:

```powershell
$env:EAS_PROJECT_ID = Read-Host 'Paste the actual Expo project UUID'
```

The config reads this public ID into `extra.eas.projectId`. Keep it in local ignored settings and the relevant EAS environment. Do not replace it with a fabricated UUID. EAS may offer to rewrite configuration; inspect the proposed change before accepting because app.config.js is dynamic.

## 2. Environment separation and archive review

Production profile already supplies the confirmed API origin, APP_VARIANT=production, warning-level logs and EXPO_NO_DOTENV=1. The local `.env` remains a localhost development setup. Do not point development tests at the production database.

After real policy/deletion resources are published, gather their actual URLs; no placeholders are provided here:

```powershell
$privacyUrl = Read-Host 'Actual published HTTPS privacy policy URL'
$deletionUrl = Read-Host 'Actual working HTTPS account-deletion request URL'
npx eas-cli@latest env:create --environment production --name EAS_PROJECT_ID --value $env:EAS_PROJECT_ID --visibility plaintext
npx eas-cli@latest env:create --environment production --name EXPO_PUBLIC_PRIVACY_POLICY_URL --value $privacyUrl --visibility plaintext
npx eas-cli@latest env:create --environment production --name EXPO_PUBLIC_ACCOUNT_DELETION_URL --value $deletionUrl --visibility plaintext
```

Set EXPO_PUBLIC_STAFF_GATE_CODE through EAS environment management. It is a readable app entry code, not a secret or an authorization control. Never use it as the admin password. All EXPO_PUBLIC values are bundled and publicly recoverable.

For preview, configure its EAS_PROJECT_ID, a real HTTPS **staging** EXPO_PUBLIC_API_URL and the staff entry code in the preview environment. It builds package `com.yadavhealth.diagnostics.preview`, installs beside production and must use isolated staging data. Do not silently let preview fall back to production.

Email OAuth/SMTP/Resend credentials, MongoDB URI, JWT signing secret, Telegram token, service-account JSON, upload keystores and passwords belong only in their server/signing environments. Never add them to app config, EXPO_PUBLIC variables, JS source, screenshots or store-review notes.

Run EAS archive inspection before uploading source (after CLI setup/approval):

```powershell
npx eas-cli@latest build:inspect --platform android --profile production --stage archive --output .release-tools\archive
```

Inspect the emitted archive for the entire monorepo, not only mobile/. The new `.easignore` is a starting filter; verify no root/backend `.env`, patient database, test credentials, report files or signing material is included. Retain mobile package files, app.config.js, plugins, assets, index/App and src. Do not proceed on an unsafe archive. [Expo ignore rules](https://docs.expo.dev/build-reference/easignore/), [monorepo guidance](https://docs.expo.dev/build-reference/build-with-monorepos/).

## 3. Signing and versions

With approval, let EAS manage/generate the Android **upload key** for the new app. Store access belongs to the lab, not an individual's disposable account. Google Play App Signing manages the app-signing key used for distributed installs; these keys have different roles. Back up recovery materials through approved encrypted storage, limit credential access and keep keystores/passwords out of Git.

Use `npx eas-cli@latest credentials --platform android` only after project linking and the signing-management decision. It may expose/export sensitive artifacts; do not paste output or commit credentials.json. Do not replace a registered signing key casually. [Expo credentials](https://docs.expo.dev/app-signing/app-credentials/), [Android signing](https://developer.android.com/studio/publish/app-signing).

App display version is package.json `version`, currently 1.0.0. `android.versionCode: 1` is an initial local fallback. EAS `appVersionSource: remote` and production `autoIncrement: true` own release build numbers. Inspect/init the remote Android number after linking; it must exceed every code already uploaded. Do not reset it for a patch release. [Expo version management](https://docs.expo.dev/build-reference/app-versions/).

## 4. Checks before building

```powershell
node scripts/check-release-config.cjs
node node_modules/jest/bin/jest.js --runInBand
npm run lint
npx expo-doctor
npm run check-admin-api
npm run check-patient-api
```

The release-config checker uses fixtures to validate guards; it is not approval to build with invented URLs. With approval, use `npx expo install --fix` to resolve SDK-compatible patch updates, review package/lockfile changes, and rerun checks. Do not hide Doctor findings with exclusions. Native tests, policy resources and backend corrections must also pass.

## 5. Generate native artifacts

For staging/device acceptance (after environment and signing setup approval):

```powershell
npx eas-cli@latest build --platform android --profile preview
```

For the signed production AAB (after readiness review/build approval):

```powershell
npx eas-cli@latest build --platform android --profile production
```

Download the AAB from the actual completed EAS build. Record build ID, source revision, dependency lockfile, version/code and certificate. A running/failed build is not an artifact. No AAB currently exists from this preparation.

## 6. Verify AAB and installation

For the actual downloaded file saved as `release\artifacts\app.aab`:

```powershell
Get-FileHash -Algorithm SHA256 release\artifacts\app.aab
jarsigner -verify -verbose -certs release\artifacts\app.aab
java -jar bundletool-all.jar validate --bundle=release\artifacts\app.aab
java -jar bundletool-all.jar dump manifest --bundle=release\artifacts\app.aab --module=base
```

Obtain [bundletool from its official releases](https://github.com/google/bundletool/releases); do not use an untrusted signing utility. Record verification results rather than assuming success from an EAS label. Verify permanent package, increasing versionCode, debuggable=false, backup=false, cleartext=false, permitted components/permissions, supported ABIs and absence of credentials. Check DEX/resources/assets for accidental secrets; never dump secret matches into public logs.

Current Play guidance requires new mobile apps/updates to target API 36 or higher as of the release-preparation date. Installed RN defaults indicate API 36, but verify the compiled merged manifest. Validate 16 KB native-library compatibility on the artifact and emulator; SDK compatibility claims alone are insufficient. [Target API policy](https://support.google.com/googleplay/android-developer/answer/11926878), [16 KB guidance](https://developer.android.com/guide/practices/page-sizes).

An AAB cannot be installed with `adb install`. Use Play internal-track delivery (after upload approval) or bundletool to generate/install APK sets with appropriate controlled signing. A separately generated preview APK tests staging native behavior but not Google Play signing/splits or the exact production artifact. Test both fresh install and upgrade, including SecureStore persistence and schema/backward compatibility.

## 7. Android environment setup — pending

The machine has ADB/emulator binaries and API 36 system images, but no configured AVD/device. Use Android Studio Device Manager → Create Virtual Device, choose a phone and installed Android 36 Google APIs/Play Store image, then boot it. Install Android SDK Command-line Tools if the CLI AVD manager is absent. Also test the app's actual minimum supported Android version and a physical device. Do not infer minSdk from Play targetSdk.

Alternatively enable Developer options/USB debugging on a physical phone, connect it and accept its authorization prompt. Verify:

```powershell
& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" devices -l
& "$env:LOCALAPPDATA\Android\Sdk\emulator\emulator.exe" -list-avds
```

After native installation, point preview at staging. For local development only, use the existing isolated backend and adb reverse when needed. Capture real screenshots with synthetic accounts; never display real patient records. Complete every acceptance case in TEST_AND_SECURITY_REPORT.md before release approval.
