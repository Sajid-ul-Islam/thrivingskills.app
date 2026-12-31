const {
  withAndroidManifest,
  withAppBuildGradle,
  createRunOncePlugin,
} = require('expo/config-plugins');

/**
 * Guards Sentry Android Gradle source-map auto-upload so EAS builds succeed cleanly
 * even before SENTRY_AUTH_TOKEN is provisioned, while staying automatic once configured.
 */
const withSentryGradleUploadGuard = (config) =>
  withAppBuildGradle(config, (mod) => {
    let contents = mod.modResults.contents;
    if (
      contents.includes('sentry.gradle.kts') &&
      !contents.includes('shouldSentryAutoUploadGeneral')
    ) {
      contents = contents.replace(
        /^(apply from:.*sentry\.gradle\.kts.*)$/m,
        `$1\nproject.ext.shouldSentryAutoUploadGeneral = { ->\n    def token = System.getenv("SENTRY_AUTH_TOKEN")\n    def disabled = System.getenv("SENTRY_DISABLE_AUTO_UPLOAD") == "true"\n    return !disabled && token != null && !token.trim().isEmpty()\n}`
      );
    }

    mod.modResults.contents = contents;
    return mod;
  });

/**
 * Allows `com.google.ai.edge.aicore` (which declares minSdk 31 in its AAR manifest,
 * linked via local Expo module `modules/on-device-ai`) to merge when the app builds
 * with minSdkVersion 24. GeminiNanoExpoModule checks `Build.VERSION.SDK_INT >= 31`
 * at runtime before initializing AICore.
 */
const withAiCoreManifestOverride = (config) =>
  withAndroidManifest(config, (mod) => {
    const manifest = mod.modResults.manifest;
    manifest.$ = manifest.$ || {};
    if (!manifest.$['xmlns:tools']) {
      manifest.$['xmlns:tools'] = 'http://schemas.android.com/tools';
    }

    const usesSdk = Array.isArray(manifest['uses-sdk']) ? manifest['uses-sdk'] : [];
    const existing = usesSdk.find((entry) => entry?.$);
    if (existing) {
      const prevOverride = existing.$['tools:overrideLibrary'] || '';
      const libs = prevOverride
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (!libs.includes('com.google.ai.edge.aicore')) {
        libs.push('com.google.ai.edge.aicore');
      }
      existing.$['tools:overrideLibrary'] = libs.join(',');
    } else {
      usesSdk.push({
        $: {
          'tools:overrideLibrary': 'com.google.ai.edge.aicore',
        },
      });
    }
    manifest['uses-sdk'] = usesSdk;
    return mod;
  });

const withOnDeviceAi = (config) => {
  let next = withSentryGradleUploadGuard(config);
  next = withAiCoreManifestOverride(next);
  return next;
};

module.exports = createRunOncePlugin(withOnDeviceAi, 'with-on-device-ai', '2.0.0');
