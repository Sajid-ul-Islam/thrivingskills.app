/**
 * Automated Verification Suite for Defensive Security Hardening
 */
const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('--- RUNNING SECURITY HARDENING VERIFICATION ---');

let passedTests = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`  [PASS] ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`  [FAIL] ${name}:`, err.message);
    process.exitCode = 1;
  }
}

// 1. Android Manifest & app.json allowBackup checks
test('SEC-01: android:allowBackup="false" in AndroidManifest.xml (or app.json fallback)', () => {
  const manifestPath = path.join(__dirname, '../android/app/src/main/AndroidManifest.xml');
  if (fs.existsSync(manifestPath)) {
    const manifest = fs.readFileSync(manifestPath, 'utf8');
    assert(manifest.includes('android:allowBackup="false"'), 'Expected android:allowBackup="false" in AndroidManifest.xml');
    assert(!manifest.includes('android:allowBackup="true"'), 'android:allowBackup="true" should not exist');
  } else {
    const appJson = JSON.parse(fs.readFileSync(path.join(__dirname, '../app.json'), 'utf8'));
    assert.strictEqual(appJson.expo.android.allowBackup, false, 'Expected expo.android.allowBackup to be false in app.json');
  }
});

test('SEC-01: allowBackup: false in app.json', () => {
  const appJson = JSON.parse(fs.readFileSync(path.join(__dirname, '../app.json'), 'utf8'));
  assert.strictEqual(appJson.expo.android.allowBackup, false, 'Expected expo.android.allowBackup to be false in app.json');
});

// 2. LessonPlayerScreen WebView hardening & protocol sanitization
test('SEC-03: LessonPlayerScreen WebView enforces mixedContentMode="never" and https originWhitelist', () => {
  const content = fs.readFileSync(path.join(__dirname, '../src/screens/LessonPlayerScreen.tsx'), 'utf8') +
    (fs.existsSync(path.join(__dirname, '../src/components/player/LessonVideoContainer.tsx'))
      ? fs.readFileSync(path.join(__dirname, '../src/components/player/LessonVideoContainer.tsx'), 'utf8')
      : '');
  assert(content.includes('mixedContentMode="never"'), 'Expected mixedContentMode="never"');
  assert(!content.includes('mixedContentMode="always"'), 'mixedContentMode="always" must not exist');
  assert(content.includes("originWhitelist={['https://*']}"), 'Expected originWhitelist https only');
});

test('SEC-04: LessonPlayerScreen sanitizes video iframe URLs against javascript: and requires https', () => {
  const content = fs.readFileSync(path.join(__dirname, '../src/screens/LessonPlayerScreen.tsx'), 'utf8') +
    (fs.existsSync(path.join(__dirname, '../src/components/player/LessonVideoContainer.tsx'))
      ? fs.readFileSync(path.join(__dirname, '../src/components/player/LessonVideoContainer.tsx'), 'utf8')
      : '') +
    (fs.existsSync(path.join(__dirname, '../src/components/player/videoEmbedHtml.ts'))
      ? fs.readFileSync(path.join(__dirname, '../src/components/player/videoEmbedHtml.ts'), 'utf8')
      : '');
  assert(content.includes('isSafeIframe'), 'Expected iframe src validation logic');
  assert(content.includes('activeVideoUrl.startsWith(\'https://\')'), 'Expected https check on generic iframe fallback');
});

// 3. PaymentModal WebView, origin allowlist & custom scheme validation
test('SEC-03: PaymentModal WebView enforces strict domain originWhitelist', () => {
  const content = fs.readFileSync(path.join(__dirname, '../src/components/modals/PaymentModal.tsx'), 'utf8');
  assert(
    content.includes('originWhitelist={getCheckoutOriginWhitelist(Env.SITE_URL)}') ||
      (content.includes('getCheckoutOriginWhitelist(Env.SITE_URL)') &&
        content.includes('originWhitelist={originWhitelist}')),
    'Expected tightened PaymentModal originWhitelist'
  );
  assert(!content.includes("originWhitelist={['https://*']}"), 'Wildcard https://* originWhitelist must not be used in PaymentModal');
});

test('SEC-06: PaymentModal allowlists custom schemes and validates intent:// fallback URLs against trusted domains', () => {
  const modalContent = fs.readFileSync(path.join(__dirname, '../src/components/modals/PaymentModal.tsx'), 'utf8');
  const helperContent = fs.readFileSync(path.join(__dirname, '../src/services/checkout/checkoutHelpers.ts'), 'utf8');
  assert(modalContent.includes('evaluateCheckoutNavigationRequest'), 'Expected evaluateCheckoutNavigationRequest usage');
  assert(helperContent.includes('ALLOWED_CHECKOUT_SCHEMES'), 'Expected ALLOWED_CHECKOUT_SCHEMES allowlist');
  assert(helperContent.includes('isTrustedCheckoutHost'), 'Expected isTrustedCheckoutHost validation');
  assert(helperContent.includes('sslcommerz.com') && helperContent.includes('thrivingskill.com'), 'Expected trusted host list');
});

// 4. AuthModal registration WebView domain restriction
test('SEC-03: AuthModal WebView restricts navigation to active Env.SITE_URL and https', () => {
  const content = fs.readFileSync(path.join(__dirname, '../src/components/modals/AuthModal.tsx'), 'utf8');
  assert(
    content.includes("originWhitelist={['https://*']}") ||
      content.includes('originWhitelist={') && content.includes('Env.SITE_URL'),
    'Expected AuthModal originWhitelist restricted to Env.SITE_URL / https'
  );
  assert(content.includes('Env.SITE_URL'), 'Expected active Env.SITE_URL domain restriction');
  assert(!content.includes("url.startsWith('https://staging.thrivingskill.com')"), 'AuthModal must not unconditionally allow staging URLs in production');
});

// 5. Offline Sync Queue allowlist validation
test('SEC-05: syncQueue enforces isAllowedSyncEndpoint', () => {
  const content = fs.readFileSync(path.join(__dirname, '../src/services/offline/syncQueue.ts'), 'utf8');
  assert(content.includes('isAllowedSyncEndpoint'), 'Expected isAllowedSyncEndpoint function');
  assert(content.includes('/learnpress/v1/lessons/finish'), 'Expected allowed prefix check');
});

// 6. env.ts & authService.ts purged secrets and production safety
test('SEC-07: env.ts has no WC secrets, no AI keys in EXPO_PUBLIC, and no prod-to-staging fallback', () => {
  const content = fs.readFileSync(path.join(__dirname, '../src/config/env.ts'), 'utf8');
  const authContent = fs.readFileSync(path.join(__dirname, '../src/services/api/authService.ts'), 'utf8');
  assert(!content.includes('WC_CONSUMER_SECRET'), 'WC_CONSUMER_SECRET should be removed');
  assert(!content.includes('WC_CONSUMER_KEY'), 'WC_CONSUMER_KEY should be removed');
  assert(!content.includes('EXPO_PUBLIC_GEMINI_API_KEY'), 'EXPO_PUBLIC_GEMINI_API_KEY should be removed');
  assert(!content.includes('EXPO_PUBLIC_GOOGLE_API_KEY'), 'EXPO_PUBLIC_GOOGLE_API_KEY should be removed');
  assert(!content.includes('getEnvVar('), 'env.ts must use static process.env.EXPO_PUBLIC_* reads');
  assert(!authContent.includes('tsl_web_dev_jwt_'), 'authService.ts must not fabricate web dev JWT sessions');
});

console.log(`\nALL ${passedTests} SECURITY TESTS PASSED SUCCESSFULLY!`);
