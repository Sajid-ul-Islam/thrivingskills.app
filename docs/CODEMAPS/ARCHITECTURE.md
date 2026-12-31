# Architecture Codemap — Thriving Skills Mobile App

> Canonical App Version: **1.4.3** (Android `versionCode: 10403`) | Expo SDK **58** | React Native **0.88.2** (New Arch + Hermes + React Compiler)

## High-Level System Overview

```mermaid
flowchart LR
  Mobile["Thriving Skills App (Expo SDK 58 / RN 0.88)"]
  WP["WordPress + LearnPress + WooCommerce (thrivingskill.com)"]
  Bridge["ts-mobile-bridge v1.4.2 (REST API + Auto-Updater)"]
  AI["BYOK AI Providers (13 Providers) + On-Device AI"]

  Mobile -->|"HTTPS REST / JWT Bearer"| Bridge
  Bridge --> WP
  Mobile -->|"Multi-key auto-fallback"| AI
```

## Directory Layout

| Path | Responsibility |
| :--- | :--- |
| `App.tsx` | Root provider composition, custom bottom tab bar (`AppBottomTabBar`), global toasts/banners/splash, and `AppModalHost`. |
| `src/navigation/` | React Navigation v7 native stack + lazy/frozen bottom tabs (`AppNavigator.tsx`, `deepLinking.ts`). |
| `src/screens/` | Top-level screens (`HomeScreen`, `CoursesScreen`, `MyLearningScreen`, `WorkshopsScreen`, `ProfileScreen`, `CourseDetailScreen`, `LessonPlayerScreen`, `YouTubeVideosScreen`) + screen-private hooks/styles. |
| `src/components/common/` | Shared UI primitives (`ThemedText`, `NativeSwitch`, `StateView`, `SpringPressable`, `Header`, `AppModalHost`, `BrandDrawer`, `HeroCarousel`, `CategoryIllustrationIcon`). |
| `src/components/cards/` | `CourseCard`, `LiveWorkshopCard`, `YouTubeCard`. |
| `src/components/player/` | Video player (`LessonVideoContainer`), `@expo/ui` `DownloadQualityModal`, `LessonAiTutorModal`, playlist/notes/Q&A tabs. |
| `src/components/profile/` | `ProfileHeaderCard`, `ProfilePreferencesSection`, `ProfileSettingsModal`, `FullProfileModal`, `ProfileOrdersModal`, `ProfileSupportHub`. |
| `src/components/modals/` | Global & feature modals (`AuthModal`, `PaymentModal`, `NotificationModal`, `UniversalSearchModal`, `SkillAssessmentModal`, `CorporateInquiryModal`, `SupportContactModal`, etc.). |
| `src/context/` | App state providers (`Auth`, `Learning`, `Gamification`, `SaaS`, `Theme`, `Language`, `Network`, `Feedback`, `Modal`, `YouTube`). |
| `src/services/` | API clients (`httpClient.ts`, `coursesService.ts`, `authService.ts`, `companionService.ts`, `userService.ts`), AI (`byokAiService.ts`, `aiTutorService.ts`, `geminiNanoService.ts`, `liteRtService.ts`), offline `syncQueue.ts`, push notifications, telemetry. |
| `src/theme/` | Single source of truth for design tokens: `colors.ts` (`#102F53` Navy, `#E34234` Crimson, `#FFB606` rating stars only), `typography.ts`, `spacing.ts`, `shapes.ts`, `shadows.ts`, `motion.ts`, `responsive.ts`. |
| `modules/on-device-ai/` | Autolinked local Expo Module (`LiteRtExpoModule.kt`, `GeminiNanoExpoModule.kt`) using `expo-modules-core` JSI. |
| `modules/sslcommerz-native/` | Local Expo Module stub for native SSLCommerz SDK integration (falls back to WebView checkout when `.aar`/SDK is absent). |
| `plugins/withOnDeviceAi.js` | Expo Config Plugin for Android `tools:overrideLibrary="com.google.ai.edge.aicore"` and Sentry Gradle upload guard. |
| `backend-plugin/ts-mobile-bridge/` | Hardened WordPress companion plugin (`v1.4.2`) + PHPUnit unit & WordPress integration test suites. |
| `scripts/` | Offline structural/security/UX quality-gate scripts (`run_all_tests.js`, `audit_app.js`, `sync_version.js`, `package_plugin.py`). |

## Key Engineering Standards
- **Path alias:** `@/*` maps to `./src/*` in `tsconfig.json`.
- **Native UI Controls:** Prefer `@expo/ui` (`NativeSwitch`, `BottomSheet`) for settings switches and short sheets; keep `FlatList` for virtualized catalogs.
- **Performance Guardrails:** `enableFreeze(true)` + `freezeOnBlur: true` on all tabs/stack screens, React Compiler enabled (`app.json`), `fallbackToCacheTimeout: 0` for instant cold boot, `expo-haptics` for tactile feedback, and lightweight `Pressable` inside `CourseCard`.
- **Quality Gate:** Run `npm run typecheck`, `npm run lint`, `npm run format:check`, `node scripts/audit_app.js`, `node scripts/run_all_tests.js`, and `npm test` before every release.
