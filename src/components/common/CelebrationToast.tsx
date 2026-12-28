import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, TouchableOpacity } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { MOTION_DURATION, MOTION_EASING, MOTION_SPRING } from '../../theme/motion';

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
  const scaleAnim = useRef(new Animated.Value(0.92)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const translateYAnim = useRef(new Animated.Value(-24)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!data) return;

    opacityAnim.setValue(0);
    if (reduceMotion) {
      scaleAnim.setValue(1);
      translateYAnim.setValue(0);
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: MOTION_DURATION.micro,
        easing: MOTION_EASING.out,
        useNativeDriver: true,
      }).start();
    } else {
      scaleAnim.setValue(0.92);
      translateYAnim.setValue(-24);

      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          ...MOTION_SPRING.snappy,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: MOTION_DURATION.sheetExit,
          easing: MOTION_EASING.out,
          useNativeDriver: true,
        }),
        Animated.spring(translateYAnim, {
          toValue: 0,
          ...MOTION_SPRING.snappy,
        }),
      ]).start();
    }

    // Auto hide
    timerRef.current = setTimeout(() => {
      if (reduceMotion) {
        Animated.timing(opacityAnim, {
          toValue: 0,
          duration: MOTION_DURATION.micro,
          easing: MOTION_EASING.out,
          useNativeDriver: true,
        }).start(() => {
          onDismiss();
        });
      } else {
        Animated.parallel([
          Animated.timing(opacityAnim, {
            toValue: 0,
            duration: MOTION_DURATION.sheetExit,
            easing: MOTION_EASING.out,
            useNativeDriver: true,
          }),
          Animated.timing(translateYAnim, {
            toValue: -24,
            duration: MOTION_DURATION.sheetExit,
            easing: MOTION_EASING.out,
            useNativeDriver: true,
          }),
        ]).start(() => {
          onDismiss();
        });
      }
    }, autoHideDurationMs);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [data, autoHideDurationMs, reduceMotion, onDismiss, opacityAnim, scaleAnim, translateYAnim]);

  if (!data) return null;

  return (
    <Animated.View
      style={[
        styles.container,
        {
          top: Math.max(insets.top, 16) + 12,
          opacity: opacityAnim,
          transform: [{ translateY: translateYAnim }, { scale: scaleAnim }],
        },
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

        <TouchableOpacity
          onPress={onDismiss}
          style={styles.closeBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Dismiss notification"
        >
          <Ionicons name="close" size={16} color="rgba(255,255,255,0.7)" />
        </TouchableOpacity>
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
