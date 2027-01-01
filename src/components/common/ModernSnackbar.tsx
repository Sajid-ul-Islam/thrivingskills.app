import React, { useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, Platform } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SnackbarPayload } from '../../context/FeedbackContext';
import { shape } from '../../theme/shapes';
import { typography } from '../../theme/typography';
import { triggerHaptic } from '../../utils/haptics';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { MOTION_DURATION, REANIMATED_SPRING } from '../../theme/motion';
import { SpringPressable } from './SpringPressable';

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

interface ModernSnackbarProps {
  snackbar: SnackbarPayload | null;
  onDismiss: () => void;
  bottomOffset?: number;
}

export const ModernSnackbar: React.FC<ModernSnackbarProps> = ({
  snackbar,
  onDismiss,
  bottomOffset,
}) => {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const translateY = useSharedValue(48);
  const opacity = useSharedValue(0);
  const progress = useSharedValue(1);

  const handleSwipeDismissComplete = () => {
    triggerHaptic('light');
    onDismiss();
  };

  // Swipe-down to dismiss gesture (UI thread via Gesture Handler + Reanimated)
  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY([-1000, 8])
        .onUpdate((event) => {
          if (event.translationY > 0) {
            translateY.set(event.translationY);
          }
        })
        .onEnd((event) => {
          if (event.translationY > 30 || event.velocityY > 500) {
            translateY.set(
              withTiming(
                120,
                { duration: MOTION_DURATION.toastExit, easing: EASE_OUT },
                (finished) => {
                  if (finished) {
                    scheduleOnRN(handleSwipeDismissComplete);
                  }
                }
              )
            );
          } else {
            translateY.set(withSpring(0, REANIMATED_SPRING.snappy));
          }
        }),
    // Shared values are stable references; onDismiss is invoked on completion
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onDismiss]
  );

  const snackbarId = snackbar?.id;
  const snackbarDurationMs = snackbar?.durationMs ?? 5000;
  const snackbarShowProgress = snackbar?.showProgress !== false;

  useEffect(() => {
    if (!snackbarId) return;

    cancelAnimation(translateY);
    cancelAnimation(opacity);
    cancelAnimation(progress);

    opacity.set(0);
    progress.set(1);

    if (reduceMotion) {
      translateY.set(0);
      opacity.set(
        withTiming(1, {
          duration: MOTION_DURATION.micro,
          easing: EASE_OUT,
        })
      );
    } else {
      translateY.set(48);
      translateY.set(withSpring(0, REANIMATED_SPRING.snappy));
      opacity.set(
        withTiming(1, {
          duration: MOTION_DURATION.sheetExit,
          easing: EASE_OUT,
        })
      );
    }

    // Countdown progress indicator
    if (snackbarShowProgress) {
      progress.set(withTiming(0, { duration: snackbarDurationMs, easing: Easing.linear }));
    }

    return () => {
      cancelAnimation(translateY);
      cancelAnimation(opacity);
      cancelAnimation(progress);
    };
  }, [
    snackbarId,
    snackbarDurationMs,
    snackbarShowProgress,
    reduceMotion,
    translateY,
    opacity,
    progress,
  ]);

  const wrapperAnimatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateY: translateY.get() }],
  }));

  const progressAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: progress.get() }],
  }));

  if (!snackbar) return null;

  const resolvedBottom =
    bottomOffset ?? Math.max(insets.bottom, Platform.OS === 'ios' ? 24 : 16) + 72;

  const handleAction = () => {
    triggerHaptic('medium');
    const cb = snackbar.onAction;
    onDismiss();
    if (cb) cb();
  };

  return (
    <GestureDetector gesture={panGesture}>
      <Animated.View
        style={[styles.wrapper, { bottom: resolvedBottom }, wrapperAnimatedStyle]}
        pointerEvents="box-none"
      >
        <View style={styles.container} accessibilityRole="alert" accessibilityLiveRegion="polite">
          <View style={styles.contentRow}>
            <Text style={[typography.bodyMedium, styles.message]} numberOfLines={2}>
              {snackbar.message}
            </Text>

            <SpringPressable
              style={styles.actionBtn}
              onPress={handleAction}
              accessibilityRole="button"
              accessibilityLabel={snackbar.actionLabel}
            >
              <Text style={styles.actionText}>{snackbar.actionLabel}</Text>
            </SpringPressable>
          </View>

          {/* Animated Countdown Progress Bar */}
          {snackbar.showProgress !== false && (
            <View style={styles.progressBarTrack}>
              <Animated.View
                style={[
                  styles.progressBarFill,
                  {
                    width: '100%',
                    transformOrigin: 'left',
                  },
                  progressAnimatedStyle,
                ]}
              />
            </View>
          )}
        </View>
      </Animated.View>
    </GestureDetector>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 9999,
    alignItems: 'center',
  },
  container: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: '#0F192C',
    borderRadius: shape.large,
    borderWidth: 1.5,
    borderColor: '#334155',
    overflow: 'hidden',
    elevation: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 14,
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 16,
    minHeight: 52,
  },
  message: {
    color: '#F8FAFC',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
    flex: 1,
    marginRight: 12,
  },
  actionBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: shape.full,
    backgroundColor: '#E34234',
    minHeight: 44,
    minWidth: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
    letterSpacing: 0.3,
  },
  progressBarTrack: {
    height: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    width: '100%',
  },
  progressBarFill: {
    height: 3,
    backgroundColor: '#E34234',
  },
});
