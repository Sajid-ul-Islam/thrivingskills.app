import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useReducedMotion } from '../../hooks/useReducedMotion';

export interface StaggeredFadeInProps {
  index: number;
  children: React.ReactNode;
  delayStep?: number;
  maxDelay?: number;
  distance?: number;
  duration?: number;
  style?: StyleProp<ViewStyle>;
}

const MAX_ANIMATED_INDEX = 6;
const ENTRANCE_EASING = Easing.bezier(0.16, 1, 0.3, 1);

/**
 * Choreographed staggered entrance for above-the-fold list/grid items.
 * Shares a single app-wide reduced-motion listener and skips animation allocation
 * for off-screen recycled cards (index > 6) to keep 60fps scrolling overhead minimal.
 */
export const StaggeredFadeIn: React.FC<StaggeredFadeInProps> = ({
  index,
  children,
  delayStep = 35,
  maxDelay = 260,
  distance = 16,
  duration = 240,
  style,
}) => {
  const reduceMotion = useReducedMotion();
  const shouldAnimate = index <= MAX_ANIMATED_INDEX;

  const opacity = useSharedValue(shouldAnimate ? 0 : 1);
  const translateY = useSharedValue(shouldAnimate ? distance : 0);
  const hasAnimatedRef = useRef(!shouldAnimate);

  useEffect(() => {
    if (!shouldAnimate || hasAnimatedRef.current) {
      return;
    }
    hasAnimatedRef.current = true;
    const delay = Math.min(index * delayStep, maxDelay);

    if (reduceMotion) {
      translateY.set(0);
      opacity.set(
        withDelay(
          delay,
          withTiming(1, {
            duration: Math.min(duration, 140),
            easing: Easing.out(Easing.cubic),
          })
        )
      );
      return;
    }

    opacity.set(
      withDelay(
        delay,
        withTiming(1, {
          duration,
          easing: Easing.out(Easing.cubic),
        })
      )
    );
    translateY.set(
      withDelay(
        delay,
        withTiming(0, {
          duration: duration + 40,
          easing: ENTRANCE_EASING,
        })
      )
    );
  }, [shouldAnimate, index, delayStep, maxDelay, duration, reduceMotion, opacity, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: reduceMotion ? [] : [{ translateY: translateY.get() }],
  }));

  if (!shouldAnimate) {
    return <View style={[styles.container, style]}>{children}</View>;
  }

  return (
    <Animated.View style={[styles.container, style, animatedStyle]}>
      {children}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    // Keeps layout intrinsic to child
  },
});
