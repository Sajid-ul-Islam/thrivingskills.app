import { useEffect, useState } from 'react';
import { AccessibilityInfo, LayoutAnimation, LayoutAnimationConfig } from 'react-native';

/**
 * Shared singleton cache for OS reduce-motion preference.
 * Avoids firing dozens of simultaneous AccessibilityInfo native bridge calls
 * and registering one global listener per animated card.
 */
let cachedReduceMotion = false;
let initialized = false;
let nativeSubscription: { remove?: () => void } | null = null;
const listeners = new Set<(enabled: boolean) => void>();

function ensureInitialized(): void {
  if (initialized) return;
  initialized = true;

  AccessibilityInfo.isReduceMotionEnabled()
    .then((enabled) => {
      const next = Boolean(enabled);
      if (next !== cachedReduceMotion) {
        cachedReduceMotion = next;
        listeners.forEach((cb) => cb(next));
      }
    })
    .catch(() => {});

  if (typeof AccessibilityInfo.addEventListener === 'function') {
    nativeSubscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      const next = Boolean(enabled);
      cachedReduceMotion = next;
      listeners.forEach((cb) => cb(next));
    });
  }
}

export function useReducedMotion(): boolean {
  const [reduceMotion, setReduceMotion] = useState<boolean>(cachedReduceMotion);

  useEffect(() => {
    ensureInitialized();
    setReduceMotion(cachedReduceMotion);
    listeners.add(setReduceMotion);
    return () => {
      listeners.delete(setReduceMotion);
      if (listeners.size === 0 && nativeSubscription) {
        nativeSubscription.remove?.();
        nativeSubscription = null;
        initialized = false;
      }
    };
  }, []);

  return reduceMotion;
}

/**
 * Triggers LayoutAnimation only when OS Reduce Motion is disabled.
 */
export function configureLayoutAnimationIfAllowed(
  config: LayoutAnimationConfig = LayoutAnimation.Presets.easeInEaseOut
): void {
  ensureInitialized();
  if (!cachedReduceMotion) {
    LayoutAnimation.configureNext(config);
  }
}
