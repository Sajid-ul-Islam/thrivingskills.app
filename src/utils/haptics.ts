import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

export type HapticKind =
  'selection' | 'light' | 'medium' | 'success' | 'warning' | 'error' | 'none';

/**
 * Triggers crisp native haptic feedback via `expo-haptics` (Taptic Engine on iOS,
 * system HapticFeedbackConstants on Android) with safe no-op fallback on Web.
 */
export function triggerHaptic(kind: HapticKind = 'selection'): void {
  if (kind === 'none' || Platform.OS === 'web') {
    return;
  }

  try {
    switch (kind) {
      case 'selection':
        void Haptics.selectionAsync();
        break;
      case 'light':
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        break;
      case 'medium':
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        break;
      case 'success':
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        break;
      case 'warning':
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        break;
      case 'error':
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        break;
    }
  } catch {
    // Gracefully ignore on unsupported environments
  }
}
