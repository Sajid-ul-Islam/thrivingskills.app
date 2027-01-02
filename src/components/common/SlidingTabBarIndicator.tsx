import React, { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useReducedMotion } from '../../hooks/useReducedMotion';

export interface SlidingTabBarIndicatorProps {
  activeIndex: number;
  tabCount: number;
  containerWidth: number;
  isDark: boolean;
  accentColor?: string;
}

const SLIDE_SPRING = { damping: 18, stiffness: 260, mass: 0.8 };
const REBOUND_SPRING = { damping: 14, stiffness: 300, mass: 0.75 };

/**
 * High-performance fluid morphing indicator for bottom tab navigation.
 * Renders:
 * 1. An animated top accent bar that glides smoothly above the active tab.
 * 2. An active capsule glow pill behind the active tab icon with spring physics
 *    and horizontal squash-and-stretch during flight.
 * 100% offloaded to the UI thread via Reanimated 4.
 */
export const SlidingTabBarIndicator: React.FC<SlidingTabBarIndicatorProps> = ({
  activeIndex,
  tabCount,
  containerWidth,
  isDark,
  accentColor = '#E34234',
}) => {
  const reduceMotion = useReducedMotion();

  const tabWidth = containerWidth > 0 && tabCount > 0 ? containerWidth / tabCount : 0;
  const pillWidth = 58;
  const topBarWidth = tabWidth > 0 ? Math.min(Math.round(tabWidth * 0.44), 36) : 32;

  const pillTranslateX = useSharedValue(0);
  const pillScaleX = useSharedValue(1);
  const topBarTranslateX = useSharedValue(0);

  const isFirstRender = useRef(true);

  useEffect(() => {
    if (tabWidth <= 0) return;

    const targetPillX = activeIndex * tabWidth + (tabWidth - pillWidth) / 2;
    const targetTopBarX = activeIndex * tabWidth + (tabWidth - topBarWidth) / 2;

    if (isFirstRender.current) {
      isFirstRender.current = false;
      pillTranslateX.set(targetPillX);
      topBarTranslateX.set(targetTopBarX);
      return;
    }

    if (reduceMotion) {
      pillTranslateX.set(withTiming(targetPillX, { duration: 120 }));
      topBarTranslateX.set(withTiming(targetTopBarX, { duration: 120 }));
      pillScaleX.set(1);
      return;
    }

    // Coordinated physics: spring slide with subtle horizontal stretch
    pillTranslateX.set(withSpring(targetPillX, SLIDE_SPRING));
    topBarTranslateX.set(withSpring(targetTopBarX, SLIDE_SPRING));
    pillScaleX.set(
      withSequence(
        withTiming(1.14, { duration: 70 }),
        withSpring(1.0, REBOUND_SPRING)
      )
    );
  }, [
    activeIndex,
    tabWidth,
    pillWidth,
    topBarWidth,
    reduceMotion,
    pillTranslateX,
    topBarTranslateX,
    pillScaleX,
  ]);

  const topBarAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: topBarTranslateX.get() }],
  }));

  const capsuleAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: pillTranslateX.get() }, { scaleX: pillScaleX.get() }],
  }));

  if (containerWidth <= 0 || tabWidth <= 0) {
    return null;
  }

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* 1. Top Accent Indicator Bar */}
      <Animated.View
        style={[
          styles.topBar,
          {
            width: topBarWidth,
            backgroundColor: accentColor,
          },
          topBarAnimatedStyle,
        ]}
      />

      {/* 2. Active Tab Pill Capsule Glow */}
      <Animated.View
        style={[
          styles.capsulePill,
          {
            width: pillWidth,
            backgroundColor: isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(16, 47, 83, 0.08)',
            borderColor: isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(227, 66, 52, 0.20)',
          },
          capsuleAnimatedStyle,
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  topBar: {
    position: 'absolute',
    top: -8, // Sits exactly on the top border line of the tab bar
    left: 0,
    height: 2.5,
    borderRadius: 1.5,
  },
  capsulePill: {
    position: 'absolute',
    top: 2, // Centered vertically over the tab icon indicator
    left: 0,
    height: 32,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
