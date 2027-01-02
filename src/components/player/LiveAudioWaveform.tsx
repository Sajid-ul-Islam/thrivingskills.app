import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useReducedMotion } from '../../hooks/useReducedMotion';

interface LiveAudioWaveformProps {
  isPlaying: boolean;
  barCount?: number;
  primaryColor?: string;
  accentColor?: string;
}

interface WaveformBarProps {
  index: number;
  isPlaying: boolean;
  reduceMotion: boolean;
  color: string;
}

const WaveformBar: React.FC<WaveformBarProps> = React.memo(
  ({ index, isPlaying, reduceMotion, color }) => {
    const scaleY = useSharedValue(0.2);

    useEffect(() => {
      if (reduceMotion) {
        cancelAnimation(scaleY);
        scaleY.set(isPlaying ? 0.35 + (index % 4) * 0.14 : 0.18);
        return;
      }

      if (!isPlaying) {
        cancelAnimation(scaleY);
        scaleY.set(withTiming(0.18, { duration: 180 }));
        return;
      }

      const duration = 380 + ((index * 67) % 400);
      const delay = (index * 28) % 200;
      const peakScale = 0.35 + (index % 6) * 0.12;

      scaleY.set(
        withDelay(
          delay,
          withRepeat(
            withSequence(
              withTiming(peakScale, {
                duration,
                easing: Easing.inOut(Easing.sin),
              }),
              withTiming(0.18, {
                duration,
                easing: Easing.inOut(Easing.sin),
              })
            ),
            -1,
            false
          )
        )
      );

      return () => {
        cancelAnimation(scaleY);
      };
    }, [index, isPlaying, reduceMotion, scaleY]);

    const animatedStyle = useAnimatedStyle(() => ({
      transform: [{ scaleY: scaleY.get() }],
    }));

    return <Animated.View style={[styles.bar, { backgroundColor: color }, animatedStyle]} />;
  }
);

export const LiveAudioWaveform: React.FC<LiveAudioWaveformProps> = ({
  isPlaying,
  barCount = 20,
  primaryColor = '#102F53',
  accentColor = '#E34234',
}) => {
  const reduceMotion = useReducedMotion();

  return (
    <View style={styles.container}>
      {Array.from({ length: barCount }, (_, i) => (
        <WaveformBar
          key={i}
          index={i}
          isPlaying={isPlaying}
          reduceMotion={reduceMotion}
          color={i % 2 === 0 ? primaryColor : accentColor}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 64,
    paddingHorizontal: 16,
  },
  bar: {
    width: 4.5,
    height: 60,
    borderRadius: 3,
  },
});
