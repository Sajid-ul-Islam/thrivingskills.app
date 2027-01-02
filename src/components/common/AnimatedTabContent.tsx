import React, { useEffect } from 'react';
import { StyleSheet, StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { MOTION_DURATION, REANIMATED_EASING } from '../../theme/motion';

interface AnimatedTabContentProps {
  tabKey: string;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export const AnimatedTabContent: React.FC<AnimatedTabContentProps> = ({
  tabKey,
  children,
  style,
}) => {
  const reduceMotion = useReducedMotion();
  const fade = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      fade.set(1);
      return;
    }

    fade.set(0.82);
    fade.set(
      withTiming(1, {
        duration: MOTION_DURATION.tabFade,
        easing: REANIMATED_EASING.out,
      })
    );
  }, [tabKey, reduceMotion, fade]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: fade.get(),
  }));

  return (
    <Animated.View style={[styles.container, style, animatedStyle]}>
      {children}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
