import { useRef, useEffect, useCallback } from 'react';
import { Animated, PanResponder, BackHandler } from 'react-native';
import { triggerHaptic } from '../utils/haptics';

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
 * Shared gesture, hardware-back, and animated dismissal hook for bottom drawers.
 * Enables intuitive drag-down to minimize/close, safe step-back undo handling,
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
  const panTranslateY = useRef(new Animated.Value(0)).current;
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
      panTranslateY.setValue(0);
    }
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

  const animateSwipeDismiss = useCallback(() => {
    if (isAnimatingOutRef.current) return;

    // If sheet isn't dismissible at root level, step back when possible.
    if (!dismissibleRef.current) {
      if (canGoBackRef.current && onBackRef.current) {
        triggerHaptic('selection');
        panTranslateY.setValue(0);
        onBackRef.current();
      } else {
        Animated.spring(panTranslateY, {
          toValue: 0,
          damping: 22,
          stiffness: 260,
          useNativeDriver: true,
        }).start();
      }
      return;
    }

    isAnimatingOutRef.current = true;
    triggerHaptic('selection');

    if (typeof process !== 'undefined' && process.env?.NODE_ENV === 'test') {
      isAnimatingOutRef.current = false;
      panTranslateY.setValue(0);
      onDismissRef.current();
      return;
    }

    Animated.timing(panTranslateY, {
      toValue: 420,
      duration: 160,
      useNativeDriver: true,
    }).start(() => {
      isAnimatingOutRef.current = false;
      panTranslateY.setValue(0);
      onDismissRef.current();
    });
  }, [panTranslateY]);

  useEffect(() => {
    if (!visible || !registerBackHandler) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleBackOrDismiss();
      return true;
    });
    return () => sub.remove();
  }, [visible, registerBackHandler, handleBackOrDismiss]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gestureState) => {
        if (!dismissibleRef.current && !canGoBackRef.current) return false;
        return gestureState.dy > 6 && Math.abs(gestureState.dy) > Math.abs(gestureState.dx) * 1.15;
      },
      onPanResponderMove: (_, gestureState) => {
        const dampedY =
          gestureState.dy < 0 ? gestureState.dy * 0.12 : gestureState.dy;
        panTranslateY.setValue(dampedY);
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dy > threshold || gestureState.vy > 0.65) {
          animateSwipeDismiss();
        } else {
          Animated.spring(panTranslateY, {
            toValue: 0,
            damping: 22,
            stiffness: 280,
            useNativeDriver: true,
          }).start();
        }
      },
      onPanResponderTerminate: () => {
        Animated.spring(panTranslateY, {
          toValue: 0,
          damping: 22,
          stiffness: 280,
          useNativeDriver: true,
        }).start();
      },
    })
  ).current;

  return {
    panTranslateY,
    panHandlers: panResponder.panHandlers,
    handleBackOrDismiss,
    animateSwipeDismiss,
  };
}
