# TODO: MERN Stack Migration & Native In-App Payment

## 1. Backend Migration (WordPress/LearnPress/WooCommerce → MERN)
- [ ] **Auth & User Management (`/api/v1/auth/*`, `/api/v1/users/*`)**
  - JWT login, registration, OTP verification, password reset, token revocation, and profile update/avatar upload.
  - Preserve user roles (`subscriber`, `administrator`, etc.) and map existing WordPress user IDs/emails cleanly.
- [ ] **Courses, Curriculum & Progress (`/api/v1/courses/*`, `/api/v1/learning/*`)**
  - Migrate LearnPress courses, sections, lessons, quizzes, video URLs, and user enrollment/progress state into MongoDB.
  - Update [`src/services/api/endpoints.ts`](src/services/api/endpoints.ts) and response mappers in [`src/services/api/`](src/services/api/) while keeping [`src/types/`](src/types/) unchanged.
- [ ] **Push Notifications & Sync**
  - Migrate device push-token registration and offline learning-state sync endpoints.
- [ ] **Checkout & Order Verification (`/api/v1/checkout/*`)**
  - Replace WordPress `?tsmb_handoff=` + WooCommerce checkout with Express SSLCommerz Session API + IPN webhook + `verifyServerEnrollment`.
- [ ] **OTA Cutover**
  - Point `Env.SITE_URL` / `endpoints.ts` to the MERN API and ship via `eas update` (no native rebuild required for API-only migration).

## 2. Native In-App Payment (No WebView)
- [ ] **Choose Payment Architecture**
  - **Direct Payment Gateway (SSLCommerz / bKash / Nagad):**
    - Note: Google Play / Apple App Store policies require **Google Play Billing / Apple IAP** for digital courses sold inside store-distributed apps unless distributed outside stores or using approved alternatives.
    - If using **SSLCommerz Native SDK** (or bKash/Nagad tokenized checkout): wrap the Android/iOS native SDK in a custom Expo native module (`modules/`) and trigger a **new EAS native build** (not OTA-only).
    - If using **Google Play Billing / Apple IAP**: integrate `react-native-iap` or `expo-iap` + server-side receipt verification in Express + new EAS native build.
- [ ] **Backend & Webhook Flow**
  - Create order/payment intent endpoint → native SDK payment sheet → server-side IPN/receipt verification → unlock course enrollment in MongoDB.
