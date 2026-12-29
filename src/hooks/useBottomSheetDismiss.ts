import { useRef, useEffect, useCallback, useMemo } from 'react';
import { BackHandler } from 'react-native';
import {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Gesture } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import { triggerHaptic } from '../utils/haptics';
import { REANIMATED_SPRING } from '../theme/motion';

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

interface UseBottomSheetDismissOptions {
  visible: boolean;
  onDismiss: () => void;
  /** Optional step-back / undo handler (e.g. multi-step wizard or sub-view). */
  onBack?: () => void;
  /** Whether a step-back action is currently available before closing. */
  canGoBack?: boolean;
  /** Whether the sheet itself can be dismissed (defaults to true). */
  dismissible?: boolean;
  /** Register an explicit BackHandler listener (for non-<Modal> overlays). */
  registerBackHandler?: boolean;
  /** Downward drag threshold in dp before triggering dismiss/back (defaults to 76). */
  threshold?: number;
}

/**
 * Shared UI-thread gesture, hardware-back, and animated dismissal hook for bottom drawers.
 * Enables smooth 60/120fps drag-down to minimize/close, safe step-back undo handling,
 * and consistent tactile haptic feedback across all sheets.
 */
export function useBottomSheetDismiss({
  visible,
  onDismiss,
  onBack,
  canGoBack = false,
  dismissible = true,
  registerBackHandler = false,
  threshold = 76,
}: UseBottomSheetDismissOptions) {
  const panTranslateY = useSharedValue(0);
  const isAnimatingOutRef = useRef(false);

  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;
  const canGoBackRef = useRef(canGoBack);
  canGoBackRef.current = canGoBack;
  const dismissibleRef = useRef(dismissible);
  dismissibleRef.current = dismissible;

  useEffect(() => {
    if (visible) {
      isAnimatingOutRef.current = false;
      cancelAnimation(panTranslateY);
      panTranslateY.value = 0;
    }
    return () => {
      cancelAnimation(panTranslateY);
    };
  }, [visible, panTranslateY]);

  const handleBackOrDismiss = useCallback(() => {
    if (canGoBackRef.current && onBackRef.current) {
      triggerHaptic('selection');
      onBackRef.current();
      return true;
    }
    if (!dismissibleRef.current) {
      return false;
    }
    triggerHaptic('light');
    onDismissRef.current();
    return true;
  }, []);

  const finishSwipeDismiss = useCallback(() => {
    isAnimatingOutRef.current = false;
    panTranslateY.value = 0;
    onDismissRef.current();
  }, [panTranslateY]);

  const animateSwipeDismiss = useCallback(() => {
    if (isAnimatingOutRef.current) return;

    // If sheet isn't dismissible at root level, step back when possible.
    if (!dismissibleRef.current) {
      if (canGoBackRef.current && onBackRef.current) {
        triggerHaptic('selection');
        panTranslateY.value = 0;
        onBackRef.current();
      } else {
        panTranslateY.value = withSpring(0, REANIMATED_SPRING.sheet);
      }
      return;
    }

    isAnimatingOutRef.current = true;
    triggerHaptic('selection');

    if (typeof process !== 'undefined' && process.env?.NODE_ENV === 'test') {
      finishSwipeDismiss();
      return;
    }

    panTranslateY.value = withTiming(420, { duration: 160, easing: EASE_OUT }, (finished) => {
      if (finished) {
        scheduleOnRN(finishSwipeDismiss);
      }
    });
  }, [panTranslateY, finishSwipeDismiss]);

  useEffect(() => {
    if (!visible || !registerBackHandler) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleBackOrDismiss();
      return true;
    });
    return () => sub.remove();
  }, [visible, registerBackHandler, handleBackOrDismiss]);

  const canGestureActivate = dismissible || canGoBack;

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(canGestureActivate)
        .activeOffsetY(6)
        .onUpdate((event) => {
          const dampedY = event.translationY < 0 ? event.translationY * 0.12 : event.translationY;
          panTranslateY.value = dampedY;
        })
        .onEnd((event) => {
          if (event.translationY > threshold || event.velocityY > 650) {
            scheduleOnRN(animateSwipeDismiss);
          } else {
            panTranslateY.value = withSpring(0, REANIMATED_SPRING.sheet);
          }
        })
        .onFinalize(() => {
          if (!isAnimatingOutRef.current && panTranslateY.value !== 0) {
            panTranslateY.value = withSpring(0, REANIMATED_SPRING.sheet);
          }
        }),
    [canGestureActivate, threshold, panTranslateY, animateSwipeDismiss]
  );

  const sheetAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: panTranslateY.value }],
  }));

  return {
    panTranslateY,
    sheetAnimatedStyle,
    panGesture,
    handleBackOrDismiss,
    animateSwipeDismiss,
  };
}
