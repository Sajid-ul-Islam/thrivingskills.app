import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Easing,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  ImageSourcePropType,
  useWindowDimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLanguage } from '../../context/LanguageContext';
import { APP_VERSION } from '../../config/appVersion';
import { Env } from '../../config/env';
import { triggerHaptic } from '../../utils/haptics';
import { DeveloperOptionsModal } from '../modals/DeveloperOptionsModal';
import {
  CachedSplashCampaign,
  DEFAULT_SPLASH_BG_COLOR,
  getCachedSplashSync,
  subscribeSplashCache,
} from '../../services/splash/splashCacheService';

export interface BrandSplashScreenProps {
  onGetStarted?: () => void;
  onSignIn?: () => void;
  onDismiss?: () => void;
  onExitComplete?: () => void;
  isLoading?: boolean;
}

// Metro automatically resolves @1x / @2x / @3x variants (splash-poster.jpg, @2x.jpg, @3x.jpg)
// per device pixel ratio across Android, iOS, and Web.
const SPLASH_POSTER_IMAGE = require('../../../assets/splash-poster.jpg');

export const BrandSplashScreen: React.FC<BrandSplashScreenProps> = ({
  onGetStarted,
  onSignIn,
  onDismiss,
  onExitComplete,
  isLoading = false,
}) => {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const { isBangla } = useLanguage();
  const isExitingRef = useRef(false);
  const [isExiting, setIsExiting] = useState(false);

  // Exit transition animators (smooth cinematic dissolve)
  const exitFadeAnim = useRef(new Animated.Value(1)).current;
  const exitScaleAnim = useRef(new Animated.Value(1)).current;

  // Choreographed entrance animators
  const heroFadeAnim = useRef(new Animated.Value(0)).current;
  const heroScaleAnim = useRef(new Animated.Value(0.96)).current;
  const bottomDockAnim = useRef(new Animated.Value(0)).current;

  const [devModalVisible, setDevModalVisible] = useState(false);
  const [cachedSplash, setCachedSplash] = useState<CachedSplashCampaign | null>(() =>
    getCachedSplashSync()
  );
  const [imageLoadFailed, setImageLoadFailed] = useState(false);

  // Startup splash cache hydration is owned exclusively by App.tsx.
  // BrandSplashScreen reads synchronously from memory and subscribes for updates without re-reading AsyncStorage.
  useEffect(() => {
    const syncCurrent = getCachedSplashSync();
    setCachedSplash(syncCurrent);
    const unsubscribe = subscribeSplashCache((next) => {
      setImageLoadFailed(false);
      setCachedSplash(next);
    });
    return unsubscribe;
  }, []);

  const useRemotePoster = Boolean(cachedSplash && cachedSplash.prefetched && !imageLoadFailed);
  const activeBgColor =
    useRemotePoster && cachedSplash?.backgroundColor
      ? cachedSplash.backgroundColor
      : DEFAULT_SPLASH_BG_COLOR;
  const posterSource: ImageSourcePropType =
    useRemotePoster && cachedSplash
      ? Platform.OS === 'web'
        ? { uri: cachedSplash.imageUrl }
        : { uri: cachedSplash.imageUrl, cache: 'force-cache' }
      : SPLASH_POSTER_IMAGE;

  const primaryCtaLabel =
    isBangla && cachedSplash?.ctaTextBn && useRemotePoster
      ? cachedSplash.ctaTextBn
      : !isBangla && cachedSplash?.ctaText && useRemotePoster
        ? cachedSplash.ctaText
        : isBangla
          ? 'এখনই শুরু করুন'
          : 'Get Started';

  useEffect(() => {
    // Choreographed Entrance Animation
    Animated.parallel([
      // Poster hero: gentle scale and fade in
      Animated.timing(heroFadeAnim, {
        toValue: 1,
        duration: 700,
        easing: Easing.bezier(0.16, 1, 0.3, 1),
        useNativeDriver: true,
      }),
      Animated.timing(heroScaleAnim, {
        toValue: 1,
        duration: 850,
        easing: Easing.bezier(0.16, 1, 0.3, 1),
        useNativeDriver: true,
      }),
      // Bottom action dock: springs up smoothly
      Animated.sequence([
        Animated.delay(200),
        Animated.spring(bottomDockAnim, {
          toValue: 1,
          friction: 8,
          tension: 65,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [heroFadeAnim, heroScaleAnim, bottomDockAnim]);

  const triggerSmoothExit = (callback?: () => void) => {
    if (isExitingRef.current || isLoading) return;
    isExitingRef.current = true;
    setIsExiting(true);

    callback?.();

    Animated.parallel([
      Animated.timing(exitFadeAnim, {
        toValue: 0,
        duration: 380,
        easing: Easing.bezier(0.25, 0.1, 0.25, 1),
        useNativeDriver: true,
      }),
      Animated.timing(exitScaleAnim, {
        toValue: 1.025,
        duration: 380,
        easing: Easing.bezier(0.25, 0.1, 0.25, 1),
        useNativeDriver: true,
      }),
    ]).start(() => {
      onExitComplete?.();
    });
  };

  const handleGetStarted = () => {
    triggerHaptic('medium');
    triggerSmoothExit(onGetStarted);
  };

  const handleSignIn = () => {
    triggerHaptic('light');
    triggerSmoothExit(onSignIn);
  };

  const versionTapCountRef = useRef(0);
  const versionTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (versionTapTimerRef.current) {
        clearTimeout(versionTapTimerRef.current);
        versionTapTimerRef.current = null;
      }
    };
  }, []);

  const handleVersionTap = () => {
    if (__DEV__ || Env.isDeveloperModeUnlocked) {
      triggerHaptic('selection');
      setDevModalVisible(true);
      return;
    }

    versionTapCountRef.current += 1;
    if (versionTapTimerRef.current) {
      clearTimeout(versionTapTimerRef.current);
    }
    versionTapTimerRef.current = setTimeout(() => {
      versionTapCountRef.current = 0;
      versionTapTimerRef.current = null;
    }, 2000);

    if (versionTapCountRef.current >= 7) {
      versionTapCountRef.current = 0;
      if (versionTapTimerRef.current) {
        clearTimeout(versionTapTimerRef.current);
        versionTapTimerRef.current = null;
      }
      Env.unlockDeveloperMode();
      triggerHaptic('success');
      setDevModalVisible(true);
    } else {
      triggerHaptic('light');
    }
  };

  return (
    <Animated.View
      pointerEvents={isExiting ? 'none' : 'auto'}
      style={[
        styles.outerContainer,
        {
          backgroundColor: activeBgColor,
          opacity: exitFadeAnim,
          transform: [{ scale: exitScaleAnim }],
        },
      ]}
    >
      <StatusBar style="light" />

      {/* Main Responsive Mobile Frame */}
      <View
        testID="brand-splash-frame"
        style={[
          styles.mobileFrame,
          { backgroundColor: activeBgColor },
          isLandscape && [
            styles.mobileFrameLandscape,
            {
              paddingTop: insets.top,
              paddingBottom: Math.max(insets.bottom, 16),
              paddingLeft: Math.max(insets.left, 24),
              paddingRight: Math.max(insets.right, 24),
            },
          ],
        ]}
      >
        {/* Poster Image Container - Padded below system status bar / notch so brand logo is 100% visible */}
        <View
          style={[
            isLandscape ? styles.imageContainerLandscape : styles.imageContainer,
            !isLandscape && { paddingTop: insets.top },
          ]}
        >
          <Animated.Image
            testID="brand-splash-poster"
            source={posterSource}
            fadeDuration={0}
            onError={() => {
              if (useRemotePoster) {
                setImageLoadFailed(true);
              }
            }}
            style={[
              styles.posterImage,
              {
                opacity: heroFadeAnim,
                transform: [{ scale: heroScaleAnim }],
              },
            ]}
            resizeMode="contain"
          />
        </View>

        {/* Foreground Content Overlay (Portrait) / Right Action Column (Landscape) */}
        <View
          style={[
            isLandscape ? styles.contentColumnLandscape : styles.contentOverlay,
            !isLandscape && {
              paddingTop: insets.top,
              paddingBottom: Math.max(insets.bottom, 16),
            },
          ]}
        >
          {/* Top spacer allowing full poster graphics, trio & text to remain 100% visible in portrait */}
          {!isLandscape && <View style={styles.topSpacer} />}

          {/* Interactive Floating Action Dock */}
          <Animated.View
            style={[
              styles.bottomDock,
              {
                opacity: bottomDockAnim,
                transform: [
                  {
                    translateY: bottomDockAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [24, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            {/* Primary CTA: Get Started - 1:1 Match with Create Account Button */}
            <TouchableOpacity
              onPress={handleGetStarted}
              disabled={isLoading || isExiting}
              style={[
                styles.primaryCtaBtn,
                { backgroundColor: '#E34234', opacity: isLoading ? 0.78 : 1 },
              ]}
              activeOpacity={0.88}
              accessibilityRole="button"
              accessibilityLabel={primaryCtaLabel}
              accessibilityState={{ disabled: isLoading || isExiting, busy: isLoading }}
            >
              <Text style={[styles.primaryCtaText, { color: '#FFFFFF' }]}>{primaryCtaLabel}</Text>
              {isLoading ? (
                <ActivityIndicator size="small" color="#FFFFFF" style={{ marginLeft: 8 }} />
              ) : (
                <Ionicons
                  name="arrow-forward"
                  size={18}
                  color="#FFFFFF"
                  style={{ marginLeft: 8 }}
                />
              )}
            </TouchableOpacity>

            {/* Secondary CTA: Sign In */}
            <TouchableOpacity
              onPress={handleSignIn}
              disabled={isLoading || isExiting}
              activeOpacity={0.8}
              style={[styles.secondaryCtaBtn, isLoading && { opacity: 0.6 }]}
              accessibilityRole="button"
              accessibilityLabel={
                isBangla ? 'ইতিমধ্যেই অ্যাকাউন্ট আছে? সাইন ইন করুন' : 'Already have an account? Sign In'
              }
              accessibilityState={{ disabled: isLoading || isExiting }}
            >
              <Text style={styles.secondaryCtaText}>
                {isBangla
                  ? 'ইতিমধ্যেই অ্যাকাউন্ট আছে? সাইন ইন করুন'
                  : 'Already have an account? Sign In'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleVersionTap}
              activeOpacity={0.75}
              style={styles.versionTouch}
              accessibilityRole="button"
              accessibilityLabel="App Version"
              hitSlop={{ top: 12, bottom: 14, left: 24, right: 24 }}
            >
              <Text style={styles.versionText}>
                v{APP_VERSION} {__DEV__ ? '• [DEV]' : ''}
              </Text>
            </TouchableOpacity>
          </Animated.View>
        </View>
      </View>

      {/* Developer Options Modal (Dev builds or 7-tap unlocked) */}
      {(__DEV__ || Env.isDeveloperModeUnlocked) && (
        <DeveloperOptionsModal
          visible={devModalVisible}
          onClose={() => setDevModalVisible(false)}
          onDirectBypass={() => triggerSmoothExit(onDismiss || onGetStarted)}
          onResetToStandardMode={() => {
            setDevModalVisible(false);
          }}
        />
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  outerContainer: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#012B55',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
  },
  mobileFrame: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    height: '100%',
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#012B55',
  },
  mobileFrameLandscape: {
    maxWidth: 920,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
  },
  imageContainer: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  imageContainerLandscape: {
    flex: 1,
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  posterImage: {
    width: '100%',
    height: '100%',
  },
  contentOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    zIndex: 20,
  },
  contentColumnLandscape: {
    flex: 1,
    maxWidth: 360,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 20,
  },
  topSpacer: {
    flex: 1,
  },
  bottomDock: {
    width: '100%',
    alignItems: 'center',
    gap: 8,
    paddingBottom: 4,
  },
  primaryCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    height: 50,
    borderRadius: 14,
    backgroundColor: '#E34234',
    shadowColor: '#E34234',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 3,
  },
  primaryCtaText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryCtaBtn: {
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  secondaryCtaText: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: 13,
    fontWeight: '600',
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  versionTouch: {
    paddingVertical: 6,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  versionText: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.65)',
    letterSpacing: 0.4,
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
});
