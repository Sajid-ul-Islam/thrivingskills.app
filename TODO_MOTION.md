# Motion & Animation TODO (Native Build Required)

Tracks items from the `emilkowalski/skills` (`animate-expo` + `improve-animations`) audit that require a **new native binary build** (deferred to preserve OTA compatibility with currently installed builds).

## Completed (OTA-safe)
- [x] Created centralized motion tokens in `src/theme/motion.ts` (`MOTION_EASING`, `MOTION_DURATION`, `MOTION_SPRING`, `PRESS_RETENTION_OFFSET`).
- [x] Replaced `Easing.in(Easing.cubic)` exit curves with `MOTION_EASING.out` in `Header.tsx` and `QuickNoteBottomSheet.tsx`.
- [x] Removed vertical `translateY` slide on peer tab switches in `AnimatedTabContent.tsx` (now uses a crisp `90ms` opacity fade).
- [x] Added velocity-based swipe dismissal (`|vy| > 0.5`) to `ActionToast.tsx` and `ModernSnackbar.tsx`.
- [x] Added `useReducedMotion()` support to `SpringPressable.tsx`, `ModernPopup.tsx`, `CelebrationToast.tsx`, `QuickNoteBottomSheet.tsx`, `AuthModal.tsx`, `ActionToast.tsx`, and `ModernSnackbar.tsx`.
- [x] Added `pressRetentionOffset` on `SpringPressable.tsx`.
- [x] Tightened entrance scales: `ModernPopup.tsx` (`0.88 → 0.94`), `CelebrationToast.tsx` (`0.75 → 0.92`), `ActionToast.tsx` (`0.92 → 0.94`).
- [x] Added gentle upward rubber-band drag resistance (`dy * 0.12`) in `useBottomSheetDismiss.ts`.
- [x] Unified `SlidingTabBarIndicator.tsx` onto the shared `useReducedMotion()` hook.

## Installed & Configured (Next Native Build Required)
- [x] **ProMotion 120fps iOS flag:** Added `ios.infoPlist.CADisableMinimumFrameDurationOnPhone: true` in `app.json`.
- [x] **Installed `react-native-reanimated` (`4.7.1`) + `react-native-gesture-handler` (`~3.3.0`)** via `npx expo install` (`react-native-worklets` `0.13.4` present) and wrapped root `App.tsx` in `<GestureHandlerRootView>`.
- [x] **Added `REANIMATED_SPRING` tokens** in `src/theme/motion.ts` and Jest mocks in `jest.setup.ts`.
- [x] **Migrated standalone `PanResponder` + core `Animated` overlays to UI-thread `react-native-reanimated` + `react-native-gesture-handler`** (using `scheduleOnRN` from `react-native-worklets`):
  - [x] `src/components/common/ActionToast.tsx`
  - [x] `src/components/common/ModernSnackbar.tsx`
  - [x] `src/components/common/IosActionNotificationPanel.tsx`
  - [x] `src/components/common/FloatingCrmWidget.tsx`
  - [x] `src/components/player/VideoPlayerGestureOverlay.tsx`

## Deferred (Requires Android `<Modal>` Device Testing)
- [ ] `src/hooks/useBottomSheetDismiss.ts` (26 `<Modal>` callers): On Android, React Native `<Modal>` renders in a separate native root window outside `<App>`'s `<GestureHandlerRootView>`. Migrate only alongside wrapping each modal root in `<GestureHandlerRootView>` and testing swipe-to-dismiss on a physical Android device.
