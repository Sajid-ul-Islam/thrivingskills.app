# Backend WordPress Companion Plugin Codemap (`ts-mobile-bridge`)

> Plugin Version: **1.4.2** | Entry File: `backend-plugin/ts-mobile-bridge/ts-mobile-bridge.php`

## Responsibilities
1. **Authentication & Registration**: Email-unique registration with 6-digit OTP verification (`/register`, `/verify-registration`, `/resend-registration`, `/auth/reset-password/confirm`), session-scoped `/revoke-token`, and single-use `/auth/webview-handoff` for authenticated WebView checkout.
2. **Course Feed & Paywall**: Lean paginated `/feed` (`medium_large` thumbnails, bounded `limit` 1..50), enrollment/order-verified `/lessons/{id}` paywall, `/enrollments`, `/learning-state`, and monotonic `/engagement-sync`.
3. **Profile Media**: Authenticated `POST` & `DELETE /profile/media` (`avatar` / `cover`) stored in WordPress Media Library with usermeta cleanup on uninstall.
4. **Checkout & SSLCommerz**: `/checkout/sslcommerz-init` and server-to-server `/checkout/sslcommerz-ipn` (IP rate-limited at 60 req/5 min, explicit `'sslverify' => true`, amount/currency/tran_id verification, immediate cache invalidation).
5. **App Config, Deep Links & Support**: `/config` (version gates, flash sale, banners, support channels), iOS Universal Links (`/.well-known/apple-app-site-association`), `/corporate-inquiry`, `/support-tickets`, `/courses/{id}/submit-review`, `/certificates/verify`, and `/register-push-token` (custom `tsmb_push_tokens` table + Expo receipt pruning).
6. **Zero-SSH Auto-Updater (`TSMB_Updater`)**: Pulls signed release manifest from GitHub Releases (`ts-mobile-bridge-latest`), pins `ALLOWED_PACKAGE_PREFIX`, and **fails closed** (`tsmb_checksum_missing` / `tsmb_checksum_mismatch`) if SHA-256 verification cannot succeed.

## Testing & Release Pipelines
- **Unit Tests:** `backend-plugin/tests/Unit/TsMobileBridgeTest.php`
- **Real WordPress + WooCommerce + LearnPress Integration Tests:** `backend-plugin/tests/Integration/WordPressIntegrationTest.php`
- **CI Workflows:**
  - `.github/workflows/ci.yml` (`Production Quality Gate (CI)` — PHP syntax, PHPCS, PHPUnit unit + real WP integration tests, plus all mobile checks)
  - `.github/workflows/publish-plugin-release.yml` (auto-packages ZIP + SHA-256 manifest on push to `master` when `backend-plugin/ts-mobile-bridge/**` changes)
