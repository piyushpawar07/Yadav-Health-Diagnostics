const { withAndroidManifest, AndroidConfig } = require('@expo/config-plugins');

// CNG owns android/. Enforce transport policy through its manifest mod, never handwritten native files.
module.exports = config => withAndroidManifest(config, result => {
  const application = AndroidConfig.Manifest.getMainApplicationOrThrow(result.modResults);
  application.$['android:usesCleartextTraffic'] = config.extra?.appVariant === 'development' ? 'true' : 'false';
  application.$['android:allowBackup'] = 'false';
  return result;
});
