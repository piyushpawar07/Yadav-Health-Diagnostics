// Expo app configuration. APP_VARIANT comes from the build profile in eas.json:
//   development (default, Expo Go and local runs), preview (test APK), production (Google Play).
// Each variant gets its own Android package, so all three can be installed on one phone.

const VARIANT = process.env.APP_VARIANT || 'development';
// The Expo project this folder is linked to (eas init). Public, not a secret; EAS_PROJECT_ID can override it.
const PROJECT_ID = process.env.EAS_PROJECT_ID || '6427407d-cc19-4de6-9eb7-52824c4fb0e2';
const VERSION = require('./package.json').version;

// Permanent once the app is published on Google Play: confirm it before the first upload
const PACKAGE = 'com.yadavhealth.diagnostics';

const VARIANTS = {
  development: { name: 'Yadav Health (Dev)', package: `${PACKAGE}.dev` },
  preview: { name: 'Yadav Health (Preview)', package: `${PACKAGE}.preview` },
  production: { name: 'Yadav Health Diagnostics', package: PACKAGE },
};

const BACKGROUND = '#020617'; // the website's page background

// Cloud builds stop early with a clear message instead of producing an app that cannot reach its backend
function checkCloudBuildSettings() {
  if (!VARIANTS[VARIANT]) throw new Error(`Unknown APP_VARIANT "${VARIANT}".`);
  if (PROJECT_ID && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(PROJECT_ID)) throw new Error('EAS_PROJECT_ID must be the public project UUID from Expo.');
  if (process.env.EAS_BUILD !== 'true') return;
  if (!process.env.EXPO_PUBLIC_API_URL) {
    throw new Error(`EXPO_PUBLIC_API_URL is not set for the "${VARIANT}" build. See mobile/README.md.`);
  }
  if (!process.env.EXPO_PUBLIC_STAFF_GATE_CODE) {
    throw new Error(`EXPO_PUBLIC_STAFF_GATE_CODE is not set for the "${VARIANT}" build. See mobile/README.md.`);
  }
  if (!PROJECT_ID) throw new Error('EAS_PROJECT_ID is missing. Link the actual Expo project before building.');
  const apiUrl = process.env.EXPO_PUBLIC_API_URL;
  if (VARIANT !== 'development') {
    let parsed;
    try { parsed = new URL(apiUrl); } catch { throw new Error('Release API URL is invalid.'); }
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.search || parsed.hash || parsed.pathname !== '/') throw new Error('Release API URL must be an HTTPS origin without credentials, query, or path.');
    if (['localhost', '127.0.0.1', '0.0.0.0', '[::1]'].includes(parsed.hostname)) throw new Error('Release API URL cannot point to this phone or a local test server.');
  }
  if (VARIANT !== 'development' && !['warn', 'error', 'silent'].includes(process.env.EXPO_PUBLIC_LOG_LEVEL)) throw new Error('Release logging must be warn, error or silent.');
  if (VARIANT === 'production') {
    for (const key of ['EXPO_PUBLIC_PRIVACY_POLICY_URL', 'EXPO_PUBLIC_ACCOUNT_DELETION_URL']) {
      let policyUrl;
      try { policyUrl = new URL(process.env[key] || ''); } catch { /* Report the missing public resource below. */ }
      if (!policyUrl || policyUrl.protocol !== 'https:' || policyUrl.username || policyUrl.password || ['localhost', '127.0.0.1'].includes(policyUrl.hostname)) throw new Error(`${key} must point to the actual published HTTPS resource before a production build.`);
    }
  }
}

module.exports = () => {
  checkCloudBuildSettings();
  const variant = VARIANTS[VARIANT] ?? VARIANTS.development;

  return {
    name: variant.name,
    slug: 'yadav-health-diagnostics',
    version: VERSION,
    orientation: 'portrait',
    icon: './assets/icon.png',
    // The website has a dark theme only
    userInterfaceStyle: 'dark',
    backgroundColor: BACKGROUND,
    android: {
      package: variant.package,
      versionCode: 1, // Initial local fallback; EAS remote versioning owns release increments.
      adaptiveIcon: {
        foregroundImage: './assets/android-icon-foreground.png',
        backgroundImage: './assets/android-icon-background.png',
        monochromeImage: './assets/android-icon-monochrome.png',
        backgroundColor: BACKGROUND,
      },
      // Keeps app data (the sign-in token, cached health data) out of phone backups
      allowBackup: false,
      // Never requested, even if a library asks for them. Storage permissions are not needed: reports
      // are saved through Android's folder picker and opened with one-file temporary access.
      blockedPermissions: [
        'android.permission.ACCESS_BACKGROUND_LOCATION',
        'android.permission.RECORD_AUDIO',
        'android.permission.READ_EXTERNAL_STORAGE',
        'android.permission.WRITE_EXTERNAL_STORAGE',
        'android.permission.READ_MEDIA_IMAGES',
        'android.permission.READ_MEDIA_VIDEO',
        'android.permission.READ_MEDIA_AUDIO',
        'com.google.android.gms.permission.AD_ID',
        ...(VARIANT !== 'development' ? ['android.permission.SYSTEM_ALERT_WINDOW', 'android.permission.VIBRATE'] : []),
      ],
    },
    plugins: [
      './plugins/withReleaseSecurity',
      'expo-secure-store',
      'expo-font',
      ['expo-splash-screen', { image: './assets/splash-icon.png', imageWidth: 96, resizeMode: 'contain', backgroundColor: BACKGROUND }],
      // Location only while the app is open, when the patient taps "Share my current location" for a
      // home visit. It is never tracked in the background.
      [
        'expo-location',
        {
          locationWhenInUsePermission: 'Allow Yadav Health Diagnostics to use your location so our technician can find your home for sample collection.',
          isAndroidBackgroundLocationEnabled: false,
          isAndroidForegroundServiceEnabled: false,
          isAndroidMotionActivityEnabled: false,
        },
      ],
      'expo-sharing',
      '@react-native-community/datetimepicker',
    ],
    extra: { appVariant: VARIANT, eas: { projectId: PROJECT_ID } },
  };
};
