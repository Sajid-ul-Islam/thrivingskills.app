import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  TouchableOpacity,
  PanResponder,
  Platform,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ToastPayload, ToastType } from '../../context/FeedbackContext';
import { shape } from '../../theme/shapes';
import { typography } from '../../theme/typography';
import { triggerHaptic } from '../../utils/haptics';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { MOTION_DURATION, MOTION_EASING, MOTION_SPRING } from '../../theme/motion';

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
  const isTopRef = useRef(isTop);
  isTopRef.current = isTop;
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  const translateYAnim = useRef(new Animated.Value(isTop ? -40 : 40)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.94)).current;

  // Swipe-to-dismiss gesture handling
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gestureState) => {
        return Math.abs(gestureState.dy) > 8;
      },
      onPanResponderMove: (_, gestureState) => {
        // Drag in the dismissal direction
        if (isTopRef.current && gestureState.dy < 0) {
          translateYAnim.setValue(gestureState.dy);
        } else if (!isTopRef.current && gestureState.dy > 0) {
          translateYAnim.setValue(gestureState.dy);
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        const threshold = 35;
        const top = isTopRef.current;
        const shouldDismiss = top
          ? gestureState.dy < -threshold || gestureState.vy < -0.5
          : gestureState.dy > threshold || gestureState.vy > 0.5;

        if (shouldDismiss) {
          triggerHaptic('light');
          Animated.timing(translateYAnim, {
            toValue: top ? -100 : 100,
            duration: MOTION_DURATION.toastExit,
            easing: MOTION_EASING.out,
            useNativeDriver: true,
          }).start(({ finished }) => {
            if (finished) onDismissRef.current();
          });
        } else {
          // Snap back
          Animated.spring(translateYAnim, {
            toValue: 0,
            ...MOTION_SPRING.snappy,
          }).start();
        }
      },
    })
  ).current;

  const toastId = toast?.id;
  useEffect(() => {
    if (!toastId) return;

    opacityAnim.setValue(0);
    if (reduceMotion) {
      translateYAnim.setValue(0);
      scaleAnim.setValue(1);
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: MOTION_DURATION.micro,
        easing: MOTION_EASING.out,
        useNativeDriver: true,
      }).start();
      return;
    }

    translateYAnim.setValue(isTop ? -32 : 32);
    scaleAnim.setValue(0.94);

    Animated.parallel([
      Animated.spring(translateYAnim, {
        toValue: 0,
        ...MOTION_SPRING.snappy,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: MOTION_DURATION.sheetExit,
        easing: MOTION_EASING.out,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        ...MOTION_SPRING.snappy,
      }),
    ]).start();
  }, [toastId, isTop, reduceMotion, opacityAnim, scaleAnim, translateYAnim]);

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

  const handleDismiss = () => {
    triggerHaptic('light');
    Animated.timing(opacityAnim, {
      toValue: 0,
      duration: MOTION_DURATION.toastExit,
      easing: MOTION_EASING.out,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) onDismissRef.current();
    });
  };

  return (
    <Animated.View
      style={[
        styles.wrapper,
        isTop ? { top: resolvedTop } : { bottom: resolvedBottom },
        {
          opacity: opacityAnim,
          transform: [{ translateY: translateYAnim }, { scale: scaleAnim }],
        },
      ]}
      pointerEvents="box-none"
      {...panResponder.panHandlers}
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
