import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, StyleSheet, View } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { REANIMATED_EASING, REANIMATED_SPRING } from '../../theme/motion';
import { triggerHaptic } from '../../utils/haptics';

export interface ScrollToTopPillProps {
  visible: boolean;
  onPress: () => void;
  bottomOffset?: number;
  label?: string;
  alignment?: 'center' | 'right';
}

export const ScrollToTopPill: React.FC<ScrollToTopPillProps> = ({
  visible,
  onPress,
  bottomOffset = 16,
  label,
}) => {
  const { colors, isDark } = useTheme();
  const { isBangla } = useLanguage();
  const [mounted, setMounted] = useState(visible);

  const progress = useSharedValue(visible ? 1 : 0);

  const handleUnmount = useCallback(() => {
    setMounted(false);
  }, []);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      progress.set(withSpring(1, REANIMATED_SPRING.snappy));
    } else {
      progress.set(
        withTiming(0, { duration: 180, easing: REANIMATED_EASING.out }, (finished) => {
          'worklet';
          if (finished) {
            scheduleOnRN(handleUnmount);
          }
        })
      );
    }
  }, [visible, progress, handleUnmount]);

  const animatedStyle = useAnimatedStyle(() => {
    const value = progress.get();
    return {
      opacity: value,
      transform: [
        { translateY: interpolate(value, [0, 1], [24, 0]) },
        { scale: interpolate(value, [0, 1], [0.85, 1]) },
      ],
    };
  });

  if (!mounted) return null;

  const displayLabel = label || (isBangla ? 'উপরে যান' : 'Back to Top');

  return (
    <Animated.View
      pointerEvents={visible ? 'auto' : 'none'}
      style={[
        styles.container,
        { bottom: bottomOffset },
        animatedStyle,
      ]}
    >
      <Pressable
        style={({ pressed }) => [
          styles.pill,
          {
            backgroundColor: isDark ? colors.surfaceCard : '#FFFFFF',
            borderColor: colors.border,
            shadowColor: '#000000',
            opacity: pressed ? 0.85 : 1,
          },
        ]}
        onPress={() => {
          triggerHaptic('light');
          onPress();
        }}
        accessibilityRole="button"
        accessibilityLabel={isBangla ? 'পৃষ্ঠার শুরুতে যান' : 'Scroll to top'}
      >
        <View style={[styles.iconCircle, { backgroundColor: colors.primaryLight }]}>
          <Ionicons name="arrow-up" size={13} color={colors.primary} />
        </View>
        <Text style={[styles.label, { color: colors.text }]}>{displayLabel}</Text>
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 90,
    elevation: 8,
  },
  pill: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 20,
    borderCurve: 'continuous',
    borderWidth: 1,
    gap: 6,
    elevation: 4,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
  },
  iconCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
