import React, { useEffect } from 'react';
import { View, StyleSheet, ViewStyle, DimensionValue } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';
import { useReducedMotion } from '../../hooks/useReducedMotion';

interface SkeletonBoxProps {
  width?: DimensionValue;
  height?: DimensionValue;
  aspectRatio?: number;
  borderRadius?: number;
  style?: ViewStyle;
}

export const SkeletonBox: React.FC<SkeletonBoxProps> = ({
  width = '100%',
  height = 16,
  aspectRatio,
  borderRadius = 8,
  style,
}) => {
  const { isDark } = useTheme();
  const reduceMotion = useReducedMotion();
  const shimmer = useSharedValue(-1);

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(shimmer);
      shimmer.set(0);
      return;
    }
    shimmer.set(-1);
    shimmer.set(
      withRepeat(
        withTiming(1, {
          duration: 1300,
          easing: Easing.linear,
        }),
        -1,
        false
      )
    );
    return () => cancelAnimation(shimmer);
  }, [reduceMotion, shimmer]);

  const baseColor = isDark ? '#1E293B' : '#E2E8F0';
  const highlightColor = isDark ? '#334155' : '#F8FAFC';

  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(shimmer.get(), [-1, 1], [-250, 250]) }],
  }));

  return (
    <View
      style={[
        {
          width,
          height: aspectRatio !== undefined ? undefined : height,
          aspectRatio,
          borderRadius,
          borderCurve: 'continuous',
          backgroundColor: baseColor,
          overflow: 'hidden',
          position: 'relative',
        },
        style,
      ]}
    >
      <Animated.View style={[StyleSheet.absoluteFill, shimmerStyle]}>
        <View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundImage: `linear-gradient(90deg, ${baseColor}, ${highlightColor}, ${baseColor})`,
            },
          ]}
        />
      </Animated.View>
    </View>
  );
};

export const CourseCardSkeleton: React.FC<{ horizontal?: boolean }> = ({ horizontal = false }) => {
  const { colors } = useTheme();

  if (horizontal) {
    return (
      <View
        style={[
          styles.horizontalCard,
          { backgroundColor: colors.surfaceCard, borderColor: colors.border },
        ]}
      >
        <SkeletonBox width={104} height={78} borderRadius={12} />
        <View style={styles.horizontalInfo}>
          <SkeletonBox width={60} height={14} borderRadius={4} style={{ marginBottom: 6 }} />
          <SkeletonBox width="90%" height={16} borderRadius={4} style={{ marginBottom: 6 }} />
          <SkeletonBox width="60%" height={14} borderRadius={4} style={{ marginBottom: 8 }} />
          <View style={styles.row}>
            <SkeletonBox width={45} height={14} borderRadius={4} />
            <SkeletonBox width={70} height={18} borderRadius={6} />
          </View>
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.verticalCard,
        { backgroundColor: colors.surfaceCard, borderColor: colors.border },
      ]}
    >
      <SkeletonBox
        width="100%"
        aspectRatio={4 / 3}
        borderRadius={12}
        style={{ marginBottom: 12 }}
      />
      <View style={{ paddingHorizontal: 4 }}>
        <SkeletonBox width="100%" height={18} borderRadius={4} style={{ marginBottom: 6 }} />
        <SkeletonBox width="70%" height={18} borderRadius={4} style={{ marginBottom: 12 }} />
        <View style={[styles.row, { justifyContent: 'space-between' }]}>
          <SkeletonBox width={80} height={14} borderRadius={4} />
          <SkeletonBox width={60} height={20} borderRadius={6} />
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  verticalCard: {
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    marginBottom: 14,
  },
  horizontalCard: {
    flexDirection: 'row',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    gap: 12,
    marginBottom: 12,
  },
  horizontalInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
