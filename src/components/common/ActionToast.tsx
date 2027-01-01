import React, { useEffect, useMemo, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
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
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ToastPayload, ToastType } from '../../context/FeedbackContext';
import { shape } from '../../theme/shapes';
import { typography } from '../../theme/typography';
import { triggerHaptic } from '../../utils/haptics';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { MOTION_DURATION, REANIMATED_SPRING } from '../../theme/motion';

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

interface ActionToastProps {
  toast: ToastPayload | null;
  onDismiss: () => void;
  bottomOffset?: number;
}

const TOAST_THEME: Record<
  ToastType,
  {
    bg: string;
    border: string;
    icon: string;
    iconColor: string;
    iconBg: string;
    actionBg: string;
    actionText: string;
    accentGlow: string;
  }
> = {
  success: {
    bg: '#FFFFFF',
    border: '#A7F3D0',
    icon: 'checkmark-circle',
    iconColor: '#047857',
    iconBg: '#ECFDF5',
    actionBg: '#047857',
    actionText: '#FFFFFF',
    accentGlow: 'rgba(16, 47, 83, 0.14)',
  },
  info: {
    bg: '#FFFFFF',
    border: '#E2E8F0',
    icon: 'information-circle',
    iconColor: '#102F53',
    iconBg: '#EFF6FF',
    actionBg: '#102F53',
    actionText: '#FFFFFF',
    accentGlow: 'rgba(16, 47, 83, 0.14)',
  },
  warning: {
    bg: '#FFFFFF',
    border: '#FDE68A',
    icon: 'alert-circle',
    iconColor: '#B45309',
    iconBg: '#FFFBEB',
    actionBg: '#B45309',
    actionText: '#FFFFFF',
    accentGlow: 'rgba(16, 47, 83, 0.14)',
  },
  error: {
    bg: '#FFFFFF',
    border: '#FECACA',
    icon: 'warning',
    iconColor: '#DC2626',
    iconBg: '#FEF2F2',
    actionBg: '#E34234',
    actionText: '#FFFFFF',
    accentGlow: 'rgba(16, 47, 83, 0.14)',
  },
};

export const ActionToast: React.FC<ActionToastProps> = ({ toast, onDismiss, bottomOffset }) => {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const isTop = toast?.position === 'top';
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  const translateY = useSharedValue(isTop ? -40 : 40);
  const opacity = useSharedValue(0);
  const scale = useSharedValue(0.94);

  const dismissWithHaptic = () => {
    triggerHaptic('light');
    onDismissRef.current();
  };

  // Swipe-to-dismiss gesture handling (UI thread via Gesture Handler + Reanimated)
  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY(isTop ? [-8, 1000] : [-1000, 8])
        .onUpdate((event) => {
          if (isTop && event.translationY < 0) {
            translateY.set(event.translationY);
          } else if (!isTop && event.translationY > 0) {
            translateY.set(event.translationY);
          }
        })
        .onEnd((event) => {
          const threshold = 35;
          const shouldDismiss = isTop
            ? event.translationY < -threshold || event.velocityY < -500
            : event.translationY > threshold || event.velocityY > 500;

          if (shouldDismiss) {
            translateY.set(
              withTiming(
                isTop ? -100 : 100,
                { duration: MOTION_DURATION.toastExit, easing: EASE_OUT },
                (finished) => {
                  if (finished) {
                    scheduleOnRN(dismissWithHaptic);
                  }
                }
              )
            );
          } else {
            translateY.set(withSpring(0, REANIMATED_SPRING.snappy));
          }
        }),
    // Shared values are stable references
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isTop]
  );

  const toastId = toast?.id;
  useEffect(() => {
    if (!toastId) return;

    cancelAnimation(translateY);
    cancelAnimation(opacity);
    cancelAnimation(scale);

    opacity.set(0);
    if (reduceMotion) {
      translateY.set(0);
      scale.set(1);
      opacity.set(
        withTiming(1, {
          duration: MOTION_DURATION.micro,
          easing: EASE_OUT,
        })
      );
      return;
    }

    translateY.set(isTop ? -32 : 32);
    scale.set(0.94);

    translateY.set(withSpring(0, REANIMATED_SPRING.snappy));
    opacity.set(
      withTiming(1, {
        duration: MOTION_DURATION.sheetExit,
        easing: EASE_OUT,
      })
    );
    scale.set(withSpring(1, REANIMATED_SPRING.snappy));

    return () => {
      cancelAnimation(translateY);
      cancelAnimation(opacity);
      cancelAnimation(scale);
    };
  }, [toastId, isTop, reduceMotion, opacity, scale, translateY]);

  const wrapperAnimatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateY: translateY.get() }, { scale: scale.get() }],
  }));

  if (!toast) return null;

  const theme = TOAST_THEME[toast.type];
  const resolvedTop = isTop ? Math.max(insets.top, Platform.OS === 'ios' ? 44 : 24) + 8 : undefined;
  const resolvedBottom = !isTop ? (bottomOffset ?? Math.max(insets.bottom, 16) + 74) : undefined;

  const handleActionPress = () => {
    triggerHaptic('medium');
    const callback = toast.onAction;
    onDismiss();
    if (callback) callback();
  };

  const dismissQuietly = () => {
    onDismissRef.current();
  };

  const handleDismiss = () => {
    triggerHaptic('light');
    opacity.set(
      withTiming(
        0,
        { duration: MOTION_DURATION.toastExit, easing: EASE_OUT },
        (finished) => {
          if (finished) {
            scheduleOnRN(dismissQuietly);
          }
        }
      )
    );
  };

  return (
    <GestureDetector gesture={panGesture}>
      <Animated.View
        style={[
          styles.wrapper,
          isTop ? { top: resolvedTop } : { bottom: resolvedBottom },
          wrapperAnimatedStyle,
        ]}
        pointerEvents="box-none"
      >
        <View
          style={[
            styles.card,
            {
              backgroundColor: theme.bg,
              borderColor: theme.border,
            },
          ]}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
        >
          {/* Left Icon Pill */}
          <View style={[styles.iconWrap, { backgroundColor: theme.iconBg }]}>
            <Ionicons name={(toast.icon || theme.icon) as any} size={18} color={theme.iconColor} />
          </View>

          {/* Message / Title Container */}
          <View style={styles.contentWrap}>
            {toast.title ? (
              <Text style={[typography.h6, styles.titleText]} numberOfLines={1}>
                {toast.title}
              </Text>
            ) : null}
            <Text style={[typography.bodyMedium, styles.message]} numberOfLines={2}>
              {toast.message}
            </Text>
          </View>

          {/* Action Button */}
          {toast.actionLabel && toast.onAction ? (
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: theme.actionBg }]}
              onPress={handleActionPress}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={toast.actionLabel}
            >
              <Text style={[typography.h6, { color: theme.actionText }]}>{toast.actionLabel}</Text>
            </TouchableOpacity>
          ) : null}

          {/* Dismiss Button */}
          <TouchableOpacity
            style={styles.dismissBtn}
            onPress={handleDismiss}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Dismiss notification"
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Ionicons name="close" size={18} color="#475569" />
          </TouchableOpacity>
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
    zIndex: 9998,
    alignItems: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 440,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: shape.largeIncreased,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    boxShadow: '0 6px 16px rgba(16, 47, 83, 0.14)',
  },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: shape.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  contentWrap: {
    flex: 1,
    justifyContent: 'center',
    marginRight: 8,
  },
  titleText: {
    color: '#102F53',
    fontWeight: '700',
    marginBottom: 2,
    fontSize: 13,
  },
  message: {
    color: '#102F53',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  actionBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: shape.full,
    marginRight: 8,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dismissBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: shape.full,
    backgroundColor: '#F1F5F9',
  },
});
