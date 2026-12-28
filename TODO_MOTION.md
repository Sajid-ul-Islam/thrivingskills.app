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

## Deferred to Next Native Build
- [ ] **ProMotion 120fps iOS flag:** Add `ios.infoPlist.CADisableMinimumFrameDurationOnPhone: true` in `app.json` and verify on a 120Hz device.
- [ ] **Migrate `PanResponder` + core `Animated` to UI-thread `react-native-reanimated` + `react-native-gesture-handler`** (requires native rebuild + `GestureHandlerRootView` wrapper):
  - `src/hooks/useBottomSheetDismiss.ts`
  - `src/components/common/ActionToast.tsx`
  - `src/components/common/ModernSnackbar.tsx`
  - `src/components/common/IosActionNotificationPanel.tsx`
  - `src/components/common/FloatingCrmWidget.tsx`
  - `src/components/player/VideoPlayerGestureOverlay.tsx`
