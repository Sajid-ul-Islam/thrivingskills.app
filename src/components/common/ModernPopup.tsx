import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, Pressable, BackHandler } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../../context/ThemeContext';
import { PopupPayload, PopupType } from '../../context/FeedbackContext';
import { shape } from '../../theme/shapes';
import { typography } from '../../theme/typography';
import { triggerHaptic } from '../../utils/haptics';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { MOTION_DURATION, REANIMATED_EASING, REANIMATED_SPRING } from '../../theme/motion';
import { SpringPressable } from './SpringPressable';

interface ModernPopupProps {
  popup: PopupPayload | null;
  onDismiss: () => void;
}

interface PopupThemeConfig {
  icon: string;
  iconColor: string;
  iconBg: string;
  primaryBg: string;
  primaryText: string;
}

const getPopupTheme = (type: PopupType, colors: any, isDark: boolean): PopupThemeConfig => {
  switch (type) {
    case 'confirm':
      return {
        icon: 'help-circle-outline',
        iconColor: isDark ? colors.primary : colors.brandNavy,
        iconBg: isDark ? colors.primaryLight : 'rgba(16, 47, 83, 0.08)',
        primaryBg: colors.primary,
        primaryText: colors.onPrimary,
      };
    case 'info':
      return {
        icon: 'information-circle-outline',
        iconColor: isDark ? colors.primary : colors.brandNavy,
        iconBg: isDark ? colors.primaryLight : 'rgba(16, 47, 83, 0.08)',
        primaryBg: colors.primary,
        primaryText: colors.onPrimary,
      };
    case 'warning':
      return {
        icon: 'alert-circle-outline',
        iconColor: isDark ? '#FBBF24' : '#D97706',
        iconBg: isDark ? 'rgba(245, 158, 11, 0.18)' : 'rgba(217, 119, 6, 0.12)',
        primaryBg: '#F59E0B',
        primaryText: isDark ? '#102F53' : '#FFFFFF',
      };
    case 'destructive':
      return {
        icon: 'trash-outline',
        iconColor: isDark ? '#F87171' : colors.accent,
        iconBg: isDark ? 'rgba(227, 66, 52, 0.18)' : 'rgba(227, 66, 52, 0.12)',
        primaryBg: colors.accent,
        primaryText: '#FFFFFF',
      };
    case 'success':
      return {
        icon: 'checkmark-circle-outline',
        iconColor: isDark ? '#34D399' : colors.success,
        iconBg: isDark ? 'rgba(52, 211, 153, 0.18)' : 'rgba(16, 185, 129, 0.12)',
        primaryBg: colors.success,
        primaryText: isDark ? '#0B1420' : '#FFFFFF',
      };
  }
};

export const ModernPopup: React.FC<ModernPopupProps> = ({ popup, onDismiss }) => {
  const { colors, isDark } = useTheme();
  const [modalVisible, setModalVisible] = useState(false);
  const reduceMotion = useReducedMotion();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const scale = useSharedValue(0.94);
  const opacity = useSharedValue(0);
  const popupRef = useRef<PopupPayload | null>(popup);
  popupRef.current = popup;
  const isMountedRef = useRef<boolean>(true);
  const confirmTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const finishClose = useCallback(() => {
    if (!popupRef.current && isMountedRef.current) {
      setModalVisible(false);
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (confirmTimerRef.current) {
        clearTimeout(confirmTimerRef.current);
        confirmTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (popup) {
      setModalVisible(true);
      setIsSubmitting(false);
      opacity.set(0);

      if (reduceMotion) {
        scale.set(1);
        opacity.set(
          withTiming(1, {
            duration: MOTION_DURATION.micro,
            easing: REANIMATED_EASING.out,
          })
        );
      } else {
        scale.set(0.94);
        scale.set(withSpring(1, REANIMATED_SPRING.snappy));
        opacity.set(
          withTiming(1, {
            duration: MOTION_DURATION.sheetExit,
            easing: REANIMATED_EASING.out,
          })
        );
      }
    } else if (reduceMotion) {
      opacity.set(
        withTiming(
          0,
          {
            duration: MOTION_DURATION.micro,
            easing: REANIMATED_EASING.out,
          },
          () => {
            'worklet';
            scheduleOnRN(finishClose);
          }
        )
      );
    } else {
      scale.set(
        withTiming(0.96, {
          duration: MOTION_DURATION.micro,
          easing: REANIMATED_EASING.out,
        })
      );
      opacity.set(
        withTiming(
          0,
          {
            duration: MOTION_DURATION.micro,
            easing: REANIMATED_EASING.out,
          },
          () => {
            'worklet';
            scheduleOnRN(finishClose);
          }
        )
      );
    }
  }, [popup, reduceMotion, scale, opacity, finishClose]);

  const backdropAnimatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
  }));

  const dialogAnimatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ scale: scale.get() }],
  }));

  const handleCancel = () => {
    triggerHaptic('light');
    if (popup?.onCancel) popup.onCancel();
    onDismiss();
  };
  const handleCancelRef = useRef(handleCancel);
  handleCancelRef.current = handleCancel;

  // Android Back Handler
  useEffect(() => {
    if (!modalVisible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      handleCancelRef.current();
      return true;
    });
    return () => sub.remove();
  }, [modalVisible]);

  if (!modalVisible && !popup) return null;

  const type: PopupType = popup?.type || (popup?.isDestructive ? 'destructive' : 'confirm');
  const theme = getPopupTheme(type, colors, isDark);

  const handleConfirm = async () => {
    if (isSubmitting) return;
    if (!popup?.onConfirm) {
      setModalVisible(false);
      onDismiss();
      return;
    }
    triggerHaptic(type === 'destructive' ? 'error' : 'medium');
    setIsSubmitting(true);
    const confirmFn = popup.onConfirm;
    // Immediately unmount the native Android Dialog before running destructive/auth state transitions
    // so Fabric never tears down an active ComponentDialog mid-navigation/logout.
    setModalVisible(false);
    onDismiss();
    await new Promise<void>((resolve) => {
      if (confirmTimerRef.current) {
        clearTimeout(confirmTimerRef.current);
      }
      // Give Android WindowManager/Fabric enough time to finish dismissing the native
      // ComponentDialog before auth/navigation state transitions mount overlays or switch tabs.
      confirmTimerRef.current = setTimeout(() => {
        confirmTimerRef.current = null;
        resolve();
      }, 160);
    });
    try {
      await confirmFn();
    } catch (err) {
      console.warn('[ModernPopup] Confirm handler error:', err);
    } finally {
      if (isMountedRef.current) {
        setIsSubmitting(false);
      }
    }
  };

  return (
    <View testID="modern-popup-overlay" style={styles.overlayRoot} accessibilityViewIsModal={true}>
      <Animated.View style={[styles.backdrop, backdropAnimatedStyle]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={handleCancel}
          accessibilityRole="button"
          accessibilityLabel="Dismiss dialog"
        />

        <Animated.View
          style={[
            styles.dialogContainer,
            {
              backgroundColor: isDark ? colors.surfaceCard : '#FFFFFF',
              borderColor: isDark ? colors.border : 'rgba(16, 47, 83, 0.08)',
              borderWidth: 1,
              shadowColor: isDark ? '#000000' : colors.primary,
              shadowOpacity: isDark ? 0.45 : 0.12,
            },
            dialogAnimatedStyle,
          ]}
          accessibilityRole="alert"
          accessibilityViewIsModal={true}
        >
          {/* Top-Right Dismiss Button */}
          <Pressable
            style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? 0.65 : 1 }]}
            onPress={handleCancel}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityRole="button"
            accessibilityLabel="Close popup"
          >
            <Ionicons name="close" size={20} color={colors.textMuted} />
          </Pressable>

          {/* Header Icon Badge */}
          <View style={[styles.iconWrap, { backgroundColor: theme.iconBg }]}>
            <Ionicons name={(popup?.icon || theme.icon) as any} size={32} color={theme.iconColor} />
          </View>

          {/* Title & Description */}
          <Text
            style={[
              typography.h3,
              styles.title,
              { color: isDark ? colors.text : colors.brandNavy },
            ]}
          >
            {popup?.title}
          </Text>
          <Text style={[typography.bodyMedium, styles.message, { color: colors.textMuted }]}>
            {popup?.message}
          </Text>

          {/* Button Actions */}
          <View style={styles.actionsRow}>
            {popup?.secondaryLabel && (
              <SpringPressable
                style={[
                  styles.cancelBtn,
                  {
                    backgroundColor: isDark ? colors.surfaceSubtle : '#F8FAFC',
                    borderColor: colors.border,
                  },
                ]}
                onPress={handleCancel}
                accessibilityRole="button"
                accessibilityLabel={popup.secondaryLabel}
              >
                <Text
                  style={[styles.cancelText, { color: isDark ? colors.text : colors.textMuted }]}
                >
                  {popup.secondaryLabel}
                </Text>
              </SpringPressable>
            )}

            <SpringPressable
              style={[
                styles.confirmBtn,
                { backgroundColor: theme.primaryBg },
                !popup?.secondaryLabel && styles.fullWidthBtn,
              ]}
              onPress={handleConfirm}
              accessibilityRole="button"
              accessibilityLabel={popup?.primaryLabel || 'Confirm'}
            >
              <Text style={[styles.confirmText, { color: theme.primaryText }]}>
                {isSubmitting ? '...' : popup?.primaryLabel || 'Confirm'}
              </Text>
            </SpringPressable>
          </View>
        </Animated.View>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlayRoot: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10000,
    elevation: 10000,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  dialogContainer: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: shape.extraLarge,
    padding: 24,
    alignItems: 'center',
    elevation: 20,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 24,
    position: 'relative',
  },
  closeBtn: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    textAlign: 'center',
    fontWeight: '800',
    marginBottom: 8,
    fontSize: 18.5,
    letterSpacing: -0.3,
  },
  message: {
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
    fontSize: 14,
    maxWidth: '92%',
  },
  actionsRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 12,
  },
  cancelBtn: {
    flex: 1,
    height: 48,
    borderRadius: shape.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  cancelText: {
    fontWeight: '700',
    fontSize: 14.5,
  },
  confirmBtn: {
    flex: 1,
    height: 48,
    borderRadius: shape.full,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  fullWidthBtn: {
    flex: 1,
    width: '100%',
  },
  confirmText: {
    fontWeight: '800',
    fontSize: 14.5,
  },
});
