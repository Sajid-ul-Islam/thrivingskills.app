import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TextStyle, StyleProp, StyleSheet } from 'react-native';
import Reanimated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

interface MarqueeTextProps {
  text: string;
  style?: StyleProp<TextStyle>;
  accessibilityRole?: 'header' | 'text';
}

/**
 * Single-line text that smoothly scrolls horizontally (marquee) only when
 * its natural unconstrained width overflows the available container width.
 * Uses a non-interactive horizontal ScrollView so Android Yoga measures and
 * renders the full single-line width without clamping to containerWidth.
 */
export const MarqueeText: React.FC<MarqueeTextProps> = ({
  text,
  style,
  accessibilityRole = 'text',
}) => {
  const reduceMotion = useReducedMotion();
  const [containerWidth, setContainerWidth] = useState(0);
  const [textWidth, setTextWidth] = useState(0);
  const translateX = useSharedValue(0);

  const overflow = Math.max(0, textWidth - containerWidth);
  const shouldScroll = !reduceMotion && containerWidth > 0 && overflow > 4;

  useEffect(() => {
    cancelAnimation(translateX);
    translateX.set(0);

    if (!shouldScroll) {
      return;
    }

    const durationMs = Math.min(9000, Math.max(2200, Math.round(overflow * 28)));
    translateX.set(
      withRepeat(
        withSequence(
          withDelay(1200, withTiming(-overflow, { duration: durationMs, easing: Easing.linear })),
          withDelay(
            1000,
            withTiming(0, {
              duration: Math.round(durationMs * 0.45),
              easing: Easing.out(Easing.quad),
            })
          )
        ),
        -1,
        false
      )
    );

    return () => {
      cancelAnimation(translateX);
    };
  }, [shouldScroll, overflow, text, translateX]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.get() }],
  }));

  if (reduceMotion) {
    return (
      <View style={styles.clipContainer}>
        <Text
          style={style}
          numberOfLines={1}
          ellipsizeMode="tail"
          accessibilityRole={accessibilityRole}
        >
          {text}
        </Text>
      </View>
    );
  }

  return (
    <View
      style={styles.clipContainer}
      onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
    >
      <ScrollView
        horizontal
        scrollEnabled={false}
        showsHorizontalScrollIndicator={false}
        bounces={false}
        overScrollMode="never"
        contentContainerStyle={styles.scrollContent}
      >
        <Reanimated.View style={[styles.animatedRow, animatedStyle]}>
          <Text
            style={style}
            numberOfLines={1}
            onLayout={(e) => setTextWidth(e.nativeEvent.layout.width)}
            accessibilityRole={accessibilityRole}
          >
            {text}
          </Text>
        </Reanimated.View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  clipContainer: {
    width: '100%',
    overflow: 'hidden',
  },
  scrollContent: {
    flexGrow: 0,
    alignItems: 'center',
  },
  animatedRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
