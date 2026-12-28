import React, { useRef, useEffect } from 'react';
import { Animated, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { MOTION_DURATION, MOTION_EASING } from '../../theme/motion';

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
  const fadeAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (reduceMotion) {
      fadeAnim.setValue(1);
      return;
    }

    fadeAnim.setValue(0.82);

    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: MOTION_DURATION.tabFade,
      easing: MOTION_EASING.out,
      useNativeDriver: true,
    }).start();
  }, [tabKey, reduceMotion, fadeAnim]);

  return (
    <Animated.View
      style={[
        styles.container,
        style,
        {
          opacity: fadeAnim,
        },
      ]}
    >
      {children}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
