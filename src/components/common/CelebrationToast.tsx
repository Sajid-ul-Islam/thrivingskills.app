import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { MOTION_DURATION, REANIMATED_EASING, REANIMATED_SPRING } from '../../theme/motion';

import { SpringPressable } from './SpringPressable';

export interface MilestoneCelebrationData {
  title: string;
  subtitle: string;
  xpAwarded?: number;
  icon?: string;
}

interface CelebrationToastProps {
  data: MilestoneCelebrationData | null;
  onDismiss: () => void;
  autoHideDurationMs?: number;
}

export const CelebrationToast: React.FC<CelebrationToastProps> = ({
  data,
  onDismiss,
  autoHideDurationMs = 3800,
}) => {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(0.92);
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(-24);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!data) return;

    opacity.set(0);
    if (reduceMotion) {
      scale.set(1);
      translateY.set(0);
      opacity.set(
        withTiming(1, {
          duration: MOTION_DURATION.micro,
          easing: REANIMATED_EASING.out,
        })
      );
    } else {
      scale.set(0.92);
      translateY.set(-24);

      scale.set(withSpring(1, REANIMATED_SPRING.snappy));
      opacity.set(
        withTiming(1, {
          duration: MOTION_DURATION.sheetExit,
          easing: REANIMATED_EASING.out,
        })
      );
      translateY.set(withSpring(0, REANIMATED_SPRING.snappy));
    }

    // Auto hide
    timerRef.current = setTimeout(() => {
      if (reduceMotion) {
        opacity.set(
          withTiming(
            0,
            {
              duration: MOTION_DURATION.micro,
              easing: REANIMATED_EASING.out,
            },
            () => {
              'worklet';
              scheduleOnRN(onDismiss);
            }
          )
        );
      } else {
        translateY.set(
          withTiming(-24, {
            duration: MOTION_DURATION.sheetExit,
            easing: REANIMATED_EASING.out,
          })
        );
        opacity.set(
          withTiming(
            0,
            {
              duration: MOTION_DURATION.sheetExit,
              easing: REANIMATED_EASING.out,
            },
            () => {
              'worklet';
              scheduleOnRN(onDismiss);
            }
          )
        );
      }
    }, autoHideDurationMs);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [data, autoHideDurationMs, reduceMotion, onDismiss, opacity, scale, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateY: translateY.get() }, { scale: scale.get() }],
  }));

  if (!data) return null;

  return (
    <Animated.View
      style={[
        styles.container,
        { top: Math.max(insets.top, 16) + 12 },
        animatedStyle,
      ]}
      pointerEvents="box-none"
    >
      <SpringPressable
        style={styles.card}
        activeOpacity={0.9}
        onPress={onDismiss}
        accessibilityRole="alert"
        accessibilityLabel={`${data.title}: ${data.subtitle}`}
      >
        <View style={styles.iconCircle}>
          <Ionicons name={(data.icon as any) || 'trophy'} size={20} color="#E34234" />
        </View>

        <View style={styles.textCol}>
          <View style={styles.titleRow}>
            <Text style={styles.title} numberOfLines={1}>
              {data.title}
            </Text>
            {data.xpAwarded ? (
              <View style={styles.xpBadge}>
                <Ionicons name="star" size={10} color="#102F53" />
                <Text style={styles.xpText}>+{data.xpAwarded} XP</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.subtitle} numberOfLines={1}>
            {data.subtitle}
          </Text>
        </View>

        <Pressable
          onPress={onDismiss}
          style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? 0.65 : 1 }]}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Dismiss notification"
        >
          <Ionicons name="close" size={16} color="rgba(255,255,255,0.7)" />
        </Pressable>
      </SpringPressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 9999,
    alignItems: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 420,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#102F53',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1.5,
    borderColor: '#E34234',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 12,
    gap: 12,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(227, 66, 52, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    flex: 1,
  },
  xpBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E34234',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
    gap: 3,
  },
  xpText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
  },
  subtitle: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 12,
    fontWeight: '500',
  },
  closeBtn: {
    padding: 2,
  },
});
