import React, { useCallback, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Pressable, Platform } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../../context/ThemeContext';
import { useYouTube } from '../../context/YouTubeContext';
import { SpringPressable } from '../common/SpringPressable';
import { REANIMATED_EASING, REANIMATED_SPRING } from '../../theme/motion';
import { shape } from '../../theme/shapes';
import { MIN_TOUCH_TARGET } from '../../theme/typography';
import { getSafeImageSource } from '../../utils/imageUtils';

interface YouTubeMiniPlayerProps {
  bottomOffset?: number;
}

export const YouTubeMiniPlayer: React.FC<YouTubeMiniPlayerProps> = ({ bottomOffset = 64 }) => {
  const { colors, isDark } = useTheme();
  const { activeVideo, playerMode, maximizePlayer, closePlayer } = useYouTube();

  const translateY = useSharedValue(70);
  const opacity = useSharedValue(0);
  const isClosingRef = useRef(false);

  const finishClose = useCallback(
    (finished?: boolean) => {
      isClosingRef.current = false;
      if (finished) closePlayer();
    },
    [closePlayer]
  );

  useEffect(() => {
    if (playerMode === 'mini' && activeVideo) {
      isClosingRef.current = false;
      translateY.set(70);
      opacity.set(0);

      translateY.set(withSpring(0, REANIMATED_SPRING.snappy));
      opacity.set(withTiming(1, { duration: 180, easing: REANIMATED_EASING.out }));
    }
  }, [playerMode, activeVideo, translateY, opacity]);

  const handleDismiss = () => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;

    translateY.set(withTiming(70, { duration: 160, easing: REANIMATED_EASING.out }));
    opacity.set(
      withTiming(0, { duration: 160, easing: REANIMATED_EASING.out }, (finished) => {
        'worklet';
        scheduleOnRN(finishClose, finished);
      })
    );
  };

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateY: translateY.get() }],
  }));

  if (playerMode !== 'mini' || !activeVideo) {
    return null;
  }

  return (
    <Animated.View
      style={[
        styles.container,
        {
          bottom: bottomOffset,
          backgroundColor: isDark ? '#1C1C1E' : '#FFFFFF',
          borderColor: colors.border,
          shadowColor: '#000',
        },
        animatedStyle,
      ]}
    >
      {/* Tap anywhere on main area to restore full player */}
      <Pressable
        style={({ pressed }) => [styles.mainContent, { opacity: pressed ? 0.85 : 1 }]}
        onPress={maximizePlayer}
        accessibilityRole="button"
        accessibilityLabel={`Resume watching ${activeVideo.title}`}
      >
        <View style={styles.thumbnailWrapper}>
          <Image
            accessible={false}
            source={getSafeImageSource(activeVideo.thumbnail)}
            style={styles.thumbnail}
            {...(Platform.OS === 'web' ? { referrerPolicy: 'no-referrer' } : {})}
          />
          <View style={styles.playDot}>
            <Ionicons name="play" size={10} color="#FFFFFF" />
          </View>
        </View>

        <View style={styles.infoContainer}>
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
            {activeVideo.title}
          </Text>
          <View style={styles.subRow}>
            <View style={styles.liveIndicator} />
            <Text style={[styles.subtitle, { color: colors.textMuted }]}>
              Playing in background • Tap to expand
            </Text>
          </View>
        </View>
      </Pressable>

      {/* Control Buttons */}
      <View style={styles.controlsRow}>
        <SpringPressable
          style={[styles.controlBtn, { backgroundColor: isDark ? '#2C2C2E' : '#F3F4F6' }]}
          onPress={maximizePlayer}
          activeScale={0.88}
          accessibilityLabel="Expand video"
        >
          <Ionicons name="expand-outline" size={18} color={colors.text} />
        </SpringPressable>

        <SpringPressable
          style={[styles.controlBtn, { backgroundColor: isDark ? '#2C2C2E' : '#F3F4F6' }]}
          onPress={handleDismiss}
          activeScale={0.88}
          accessibilityLabel="Close player"
        >
          <Ionicons name="close" size={18} color={colors.text} />
        </SpringPressable>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 12,
    right: 12,
    minHeight: 60,
    borderRadius: shape.large,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 6,
    zIndex: 9999,
    elevation: 8,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  mainContent: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  thumbnailWrapper: {
    width: 64,
    height: 40,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#0F192C',
    position: 'relative',
  },
  thumbnail: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  playDot: {
    position: 'absolute',
    bottom: 3,
    right: 3,
    backgroundColor: '#FF0000',
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoContainer: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  liveIndicator: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FF0000',
  },
  subtitle: {
    fontSize: 10,
    fontWeight: '500',
  },
  controlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 6,
    marginLeft: 6,
  },
  controlBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: shape.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
