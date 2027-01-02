import { Easing } from 'react-native';
import { Easing as ReanimatedEasing } from 'react-native-reanimated';

/**
 * Shared motion design tokens aligned with Emil Kowalski's animation guidelines.
 * Uses strong ease-out curves for UI transitions so elements feel immediate and crisp.
 * Avoid Easing.in() on interactive UI elements.
 */
export const MOTION_EASING = {
  /** Strong ease-out curve for entrances, exits, and state transitions */
  out: Easing.bezier(0.23, 1, 0.32, 1),
  /** Balanced ease-in-out curve for on-screen movement / morphing */
  inOut: Easing.bezier(0.77, 0, 0.175, 1),
  /** iOS-style deceleration curve for sheets and drawers */
  sheet: Easing.bezier(0.32, 0.72, 0, 1),
} as const;

export const REANIMATED_EASING = {
  /** Strong ease-out curve for entrances, exits, and state transitions (UI thread) */
  out: ReanimatedEasing.bezier(0.23, 1, 0.32, 1),
  /** Balanced ease-in-out curve for on-screen movement / morphing (UI thread) */
  inOut: ReanimatedEasing.bezier(0.77, 0, 0.175, 1),
  /** iOS-style deceleration curve for sheets and drawers (UI thread) */
  sheet: ReanimatedEasing.bezier(0.32, 0.72, 0, 1),
} as const;

export const MOTION_DURATION = {
  /** Peer tab opacity crossfade (keep fast & subtle for high-frequency switches) */
  tabFade: 90,
  /** Press-in opacity response */
  pressIn: 90,
  /** Press-out opacity response */
  pressOut: 120,
  /** Small state change, icon toggle, popup exit */
  micro: 140,
  /** Toast/snackbar dismissal and quick transitions */
  toastExit: 150,
  /** Modal / sheet fade and exit */
  sheetExit: 180,
} as const;

export const MOTION_SPRING = {
  /** Tactile press feedback */
  press: {
    friction: 7,
    tension: 320,
    useNativeDriver: true,
  },
  /** Bottom sheet / drawer settle */
  sheet: {
    damping: 24,
    stiffness: 280,
    useNativeDriver: true,
  },
  /** Popup / toast entrance */
  snappy: {
    friction: 9,
    tension: 150,
    useNativeDriver: true,
  },
} as const;

export const REANIMATED_SPRING = {
  /** Bottom sheet / drawer settle (UI thread) */
  sheet: {
    damping: 24,
    stiffness: 280,
    mass: 0.9,
  },
  /** Toast / snackbar / FAB snappy settle (UI thread) */
  snappy: {
    damping: 18,
    stiffness: 260,
    mass: 0.8,
  },
  /** Floating widget edge snap (UI thread) */
  fabSnap: {
    damping: 20,
    stiffness: 240,
    mass: 0.85,
  },
} as const;

export const PRESS_RETENTION_OFFSET = {
  top: 12,
  bottom: 12,
  left: 12,
  right: 12,
} as const;
