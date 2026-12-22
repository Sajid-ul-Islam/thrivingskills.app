import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  StyleSheet,
  Text,
  Platform,
  Pressable,
  UIManager,
  Animated,
  Easing,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import Ionicons from '@expo/vector-icons/Ionicons';
import { shape } from './src/theme/shapes';

import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { LearningProvider, useLearning } from './src/context/LearningContext';
import { SaaSProvider } from './src/context/SaaSContext';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { LanguageProvider, useLanguage } from './src/context/LanguageContext';
import { GamificationProvider, useGamification } from './src/context/GamificationContext';
import { YouTubeProvider, useYouTube } from './src/context/YouTubeContext';
import { FeedbackProvider, useFeedback, useFeedbackActions } from './src/context/FeedbackContext';
import { NetworkProvider } from './src/context/NetworkContext';
import { ModalProvider, useModal, useModalActions } from './src/context/ModalContext';
import { triggerHaptic } from './src/utils/haptics';
import { RootTab } from './src/types';
import {
  AppNavigator,
  navigateToTab,
  navigateToCourse,
  openYouTubeVideos,
  navigateByNotificationData,
} from './src/navigation/AppNavigator';
import { RootStackParamList } from './src/navigation/deepLinking';

import {
  YouTubeMiniPlayer,
  SlidingTabBarIndicator,
  CelebrationToast,
  ActionToast,
  ModernSnackbar,
  ModernBanner,
  ModernPopup,
  FloatingCrmWidget,
  AppErrorBoundary,
  IosActionNotificationPanel,
  BrandSplashScreen,
} from './src/components';
import { AppModalHost } from './src/components/common/AppModalHost';
import { ProminentDisclosureModal } from './src/components/modals/ProminentDisclosureModal';
import { AppUpdateService } from './src/services/appUpdateService';
import * as Sentry from '@sentry/react-native';
import { TelemetryService } from './src/services/telemetry/telemetryService';
import { installGlobalErrorHandlers } from './src/services/telemetry/globalErrorHandlers';
import { ConsentService, type PrivacyConsentState } from './src/services/privacy/consentService';
import { PushNotificationService } from './src/services/notifications/pushNotificationService';
import { HabitNotificationQueue } from './src/services/notifications/habitNotificationQueue';
import { StorageSanitizer } from './src/services/storage/storageSanitizer';
import { Env } from './src/config/env';
import { hydrateSplashCache } from './src/services/splash/splashCacheService';

// Ensure browser omits external Referer on Web to prevent CDN hotlink blocks (Cloudflare 403)
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  try {
    let meta = document.querySelector('meta[name="referrer"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'referrer');
      meta.setAttribute('content', 'no-referrer');
      document.head.appendChild(meta);
    } else {
      meta.setAttribute('content', 'no-referrer');
    }
  } catch {}
}

// Suppress React 19 web SVG warning for legacy transform-origin prop from react-native-svg web runtime
if (Platform.OS === 'web' && typeof console !== 'undefined') {
  const origConsoleError = console.error;
  console.error = (...args: any[]) => {
    if (
      typeof args[0] === 'string' &&
      args[0].includes('Invalid DOM property `transform-origin`')
    ) {
      return;
    }
    origConsoleError.apply(console, args);
  };
}

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const APP_PROVIDERS: React.ComponentType<{ children: React.ReactNode }>[] = [
  NetworkProvider,
  FeedbackProvider,
  AuthProvider,
  GamificationProvider,
  SaaSProvider,
  LearningProvider,
  YouTubeProvider,
  ModalProvider,
];

function composeProviders(
  providers: React.ComponentType<{ children: React.ReactNode }>[],
  children: React.ReactNode
): React.ReactElement {
  return providers.reduceRight<React.ReactElement>(
    (acc, Provider) => <Provider>{acc}</Provider>,
    <>{children}</>
  );
}

const AnimatedTabIcon: React.FC<{
  isActive: boolean;
  name: string;
  size: number;
  color: string;
}> = ({ isActive, name, size, color }) => {
  const scaleAnim = useRef(new Animated.Value(isActive ? 1 : 0.92)).current;

  useEffect(() => {
    if (isActive) {
      scaleAnim.setValue(0.82);
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 4,
        tension: 180,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(scaleAnim, {
        toValue: 0.92,
        duration: 140,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    }
  }, [isActive, scaleAnim]);

  return (
    <Animated.View
      style={{ transform: [{ scale: scaleAnim }], alignItems: 'center', justifyContent: 'center' }}
    >
      <Ionicons name={name as any} size={size} color={color} />
    </Animated.View>
  );
};

const AppBottomTabBar: React.FC<BottomTabBarProps> = React.memo(function AppBottomTabBar({
  state,
  navigation,
}) {
  const { colors, isDark } = useTheme();
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  const { userProgress, hasActiveLiveWorkshop } = useLearning();
  const [tabBarWidth, setTabBarWidth] = useState(0);

  const inProgressCount = useMemo(
    () => Object.values(userProgress).filter((p) => !p.isCompleted).length,
    [userProgress]
  );

  const tabItems = useMemo<
    {
      id: RootTab;
      label: string;
      icon: string;
      iconOutline: string;
      badgeCount?: number;
      isLiveBadge?: boolean;
    }[]
  >(
    () => [
      { id: 'Home', label: t('tabHome'), icon: 'home', iconOutline: 'home-outline' },
      { id: 'Courses', label: t('tabCourses'), icon: 'compass', iconOutline: 'compass-outline' },
      {
        id: 'MyLearning',
        label: t('tabMyCourses'),
        icon: 'book',
        iconOutline: 'book-outline',
        badgeCount: inProgressCount,
      },
      {
        id: 'Workshops',
        label: t('tabLiveClass'),
        icon: 'videocam',
        iconOutline: 'videocam-outline',
        isLiveBadge: hasActiveLiveWorkshop,
      },
      { id: 'Profile', label: t('tabProfile'), icon: 'person', iconOutline: 'person-outline' },
    ],
    [t, inProgressCount, hasActiveLiveWorkshop]
  );

  const currentTab = (state.routes[state.index]?.name as RootTab) || 'Home';
  const activeIndex = tabItems.findIndex((item) => item.id === currentTab);

  return (
    <View
      style={[
        styles.tabBar,
        {
          backgroundColor: colors.tabBarBg,
          borderTopColor: colors.tabBarBorder,
          shadowColor: colors.cardShadow,
          paddingBottom: Math.max(insets.bottom, Platform.OS === 'ios' ? 12 : 8),
        },
      ]}
    >
      <View
        style={styles.tabBarInner}
        onLayout={(e) => {
          const width = e.nativeEvent.layout.width;
          if (width > 0 && width !== tabBarWidth) {
            setTabBarWidth(width);
          }
        }}
      >
        <SlidingTabBarIndicator
          activeIndex={activeIndex}
          tabCount={tabItems.length}
          containerWidth={tabBarWidth}
          isDark={isDark}
          accentColor={colors.accent}
        />
        {tabItems.map((tab) => {
          const isActive = currentTab === tab.id;
          return (
            <Pressable
              key={tab.id}
              style={styles.tabButton}
              onPress={() => {
                triggerHaptic('selection');
                navigation.navigate(tab.id);
              }}
              android_ripple={{
                color: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(16, 47, 83, 0.08)',
                borderless: true,
                radius: 32,
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={tab.label}
            >
              <View style={styles.tabPillIndicator}>
                <AnimatedTabIcon
                  isActive={isActive}
                  name={isActive ? tab.icon : tab.iconOutline}
                  size={21}
                  color={isActive ? colors.tabActive : colors.tabInactive}
                />
                {tab.isLiveBadge ? (
                  <View style={styles.tabLivePill}>
                    <View style={styles.tabLiveDot} />
                    <Text style={styles.tabLiveText}>LIVE</Text>
                  </View>
                ) : tab.badgeCount && tab.badgeCount > 0 ? (
                  <View style={[styles.tabBadge, { backgroundColor: colors.accent }]}>
                    <Text style={[styles.tabBadgeText, { color: colors.onAccent }]}>
                      {tab.badgeCount}
                    </Text>
                  </View>
                ) : null}
              </View>
              <View style={styles.tabLabelContainer}>
                <Text
                  style={[
                    styles.tabButtonLabel,
                    {
                      color: isActive ? colors.tabActive : colors.tabInactive,
                      fontWeight: isActive ? '700' : '500',
                    },
                  ]}
                  numberOfLines={1}
                >
                  {tab.label}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
});

const renderBottomTabBar = (props: BottomTabBarProps) => <AppBottomTabBar {...props} />;

const CrmAndMiniPlayerHost: React.FC<{ currentRouteName: keyof RootStackParamList }> = React.memo(
  function CrmAndMiniPlayerHost({ currentRouteName }) {
    const insets = useSafeAreaInsets();
    const { activeVideo, playerMode } = useYouTube();
    const { openModal } = useModalActions();
    const isMainTabs = currentRouteName === 'MainTabs';
    const handleOpenSupport = useCallback(() => openModal('support'), [openModal]);

    return (
      <>
        <YouTubeMiniPlayer
          bottomOffset={
            isMainTabs
              ? 64 + Math.max(insets.bottom, Platform.OS === 'ios' ? 12 : 8)
              : Math.max(insets.bottom, 16)
          }
        />

        {(isMainTabs || currentRouteName === 'CourseDetail') && (
          <FloatingCrmWidget
            bottomOffset={
              currentRouteName === 'CourseDetail'
                ? 84 + Math.max(insets.bottom, Platform.OS === 'ios' ? 12 : 8)
                : (playerMode === 'mini' && activeVideo !== null ? 134 : 68) +
                  Math.max(insets.bottom, Platform.OS === 'ios' ? 12 : 8)
            }
            inquiryType={currentRouteName === 'CourseDetail' ? 'course' : 'general'}
            onOpenFullModal={handleOpenSupport}
          />
        )}
      </>
    );
  }
);

const FeedbackOverlayHost: React.FC<{ isMainTabs: boolean }> = React.memo(
  function FeedbackOverlayHost({ isMainTabs }) {
    const insets = useSafeAreaInsets();
    const { celebration, clearCelebration } = useGamification();
    const {
      currentToast,
      dismissToast,
      currentSnackbar,
      dismissSnackbar,
      currentBanner,
      dismissBanner,
      currentPopup,
      dismissPopup,
    } = useFeedback();

    const bottomToastOffset = isMainTabs
      ? 74 + Math.max(insets.bottom, Platform.OS === 'ios' ? 12 : 8)
      : Math.max(insets.bottom, 16) + 12;

    return (
      <>
        <CelebrationToast data={celebration} onDismiss={clearCelebration} />
        <ActionToast
          toast={currentToast}
          onDismiss={dismissToast}
          bottomOffset={bottomToastOffset}
        />
        <ModernSnackbar
          snackbar={currentSnackbar}
          onDismiss={dismissSnackbar}
          bottomOffset={bottomToastOffset}
        />
        <ModernBanner banner={currentBanner} onDismiss={dismissBanner} sticky />
        <ModernPopup popup={currentPopup} onDismiss={dismissPopup} />
      </>
    );
  }
);

const NotificationPanelHost: React.FC = React.memo(function NotificationPanelHost() {
  const { bookmarks, toggleBookmark } = useLearning();
  const { showSnackbar } = useFeedbackActions();
  const { openModal } = useModalActions();
  const bookmarksRef = useRef(bookmarks);
  bookmarksRef.current = bookmarks;

  const handleBookmarkCourse = useCallback(
    (courseId: string) => {
      const wasBookmarked = bookmarksRef.current.includes(courseId);
      toggleBookmark(courseId);
      showSnackbar({
        message: wasBookmarked ? 'Course removed from Bookmarks' : 'Course saved to Bookmarks',
        actionLabel: 'Undo',
        onAction: () => toggleBookmark(courseId),
        type: 'success',
      });
    },
    [toggleBookmark, showSnackbar]
  );

  const handleOpenNotifications = useCallback(() => openModal('notifications'), [openModal]);

  return (
    <IosActionNotificationPanel
      onNavigateToCourse={navigateToCourse}
      onBookmarkCourse={handleBookmarkCourse}
      onOpenNotifications={handleOpenNotifications}
    />
  );
});

const MainAppContent: React.FC = () => {
  const { colors, isDark } = useTheme();
  const { user, isAuthenticated } = useAuth();
  const { isSplashVisible } = useModal();
  const { showToast } = useFeedbackActions();

  const [currentRouteName, setCurrentRouteName] = useState<keyof RootStackParamList>('MainTabs');
  const [consentLoaded, setConsentLoaded] = useState<boolean>(false);
  const [consentState, setConsentState] = useState<PrivacyConsentState | null>(null);
  const updateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasCheckedUpdateRef = useRef<boolean>(false);

  // Hydrate affirmative privacy consent before initializing Sentry telemetry or push token sync
  useEffect(() => {
    let mounted = true;
    HabitNotificationQueue.resetStartupSession();
    StorageSanitizer.runStartupSanitization().catch(() => {});

    ConsentService.getConsentState()
      .then((saved) => {
        if (!mounted) return;
        setConsentState(saved);
        setConsentLoaded(true);
        if (saved?.telemetryAndCrashConsent) {
          TelemetryService.initialize();
          installGlobalErrorHandlers();
        }
        if (saved?.pushTokenConsent) {
          PushNotificationService.syncGrantedPushRegistration().catch(() => {});
        }
      })
      .catch(() => {
        if (mounted) setConsentLoaded(true);
      });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (consentState?.telemetryAndCrashConsent) {
      TelemetryService.setUser(
        user ? { id: String(user.id), username: user.username, role: user.roles?.[0] } : null
      );
    }
    if (isAuthenticated && user?.id) {
      if (consentState?.pushTokenConsent) {
        PushNotificationService.syncGrantedPushRegistration(String(user.id)).catch(() => {});
      }
      PushNotificationService.scheduleDailyStreakNudge().catch(() => {});
    }
  }, [isAuthenticated, user, consentState]);

  const handleAcceptDisclosure = useCallback(async () => {
    const saved = await ConsentService.saveConsentState({
      telemetryAndCrashConsent: true,
      pushTokenConsent: true,
    });
    setConsentState(saved);
    TelemetryService.initialize();
    installGlobalErrorHandlers();
    if (user) {
      TelemetryService.setUser({
        id: String(user.id),
        username: user.username,
        role: user.roles?.[0],
      });
    }
    PushNotificationService.syncGrantedPushRegistration(
      isAuthenticated && user?.id ? String(user.id) : undefined
    ).catch(() => {});
  }, [isAuthenticated, user]);

  const handleDeclineOptionalDisclosure = useCallback(async () => {
    const saved = await ConsentService.saveConsentState({
      telemetryAndCrashConsent: false,
      pushTokenConsent: false,
    });
    setConsentState(saved);
  }, []);

  useEffect(() => {
    if (hasCheckedUpdateRef.current) return;
    hasCheckedUpdateRef.current = true;

    updateTimerRef.current = setTimeout(async () => {
      try {
        const update = await AppUpdateService.checkForUpdate();
        if (update.isDownloaded) {
          showToast({
            message: 'A new update was downloaded! Restart now to apply latest features.',
            type: 'success',
            actionLabel: 'Restart',
            onAction: () => AppUpdateService.reloadApp(),
            durationMs: 9000,
          });
        }
      } catch {
        // Silent catch for offline or dev mode
      }
    }, 6000);

    return () => {
      if (updateTimerRef.current) {
        clearTimeout(updateTimerRef.current);
        updateTimerRef.current = null;
      }
    };
  }, [showToast]);

  // Unified cold-start & warm-start deep-link routing when learner taps native push notification
  useEffect(() => {
    const unsub = PushNotificationService.addNativeNotificationResponseListener((data) => {
      navigateByNotificationData(data);
    });
    return unsub;
  }, []);

  const handleRouteChange = useCallback(
    ({ routeName }: { routeName: keyof RootStackParamList; activeTab: RootTab }) => {
      setCurrentRouteName((prev) => (prev === routeName ? prev : routeName));
      TelemetryService.addBreadcrumb({
        category: 'navigation',
        message: `Navigated to ${routeName}`,
      });
      HabitNotificationQueue.recordUserActivity().catch(() => {});
    },
    []
  );

  const isMainTabs = currentRouteName === 'MainTabs';

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
      edges={['left', 'right']}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <View style={styles.screenContainer}>
        <AppNavigator renderTabBar={renderBottomTabBar} onRouteChange={handleRouteChange} />
      </View>

      <CrmAndMiniPlayerHost currentRouteName={currentRouteName} />

      <AppModalHost
        onNavigateTab={navigateToTab}
        onNavigateToCourse={navigateToCourse}
        onOpenYouTube={openYouTubeVideos}
      />

      <FeedbackOverlayHost isMainTabs={isMainTabs} />

      <NotificationPanelHost />

      <ProminentDisclosureModal
        visible={consentLoaded && consentState === null && !isSplashVisible}
        onAcceptAll={handleAcceptDisclosure}
        onDeclineOptional={handleDeclineOptionalDisclosure}
      />
    </SafeAreaView>
  );
};

function App() {
  const [envReady, setEnvReady] = useState(false);
  const [envError, setEnvError] = useState<string | null>(null);

  // Single startup owner for environment initialization and splash-cache AsyncStorage hydration.
  useEffect(() => {
    let mounted = true;
    Promise.all([Env.init(), hydrateSplashCache().catch(() => null)])
      .then(() => {
        if (mounted) setEnvReady(true);
      })
      .catch((err: any) => {
        if (mounted) {
          setEnvError(
            err?.message ||
              'Missing required environment variables. Please check EXPO_PUBLIC_* build configuration.'
          );
        }
      });
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <AppErrorBoundary>
      <SafeAreaProvider>
        <ThemeProvider>
          <LanguageProvider>
            {envError ? (
              <SafeAreaView style={[styles.safeArea, styles.envErrorContainer]}>
                <Text style={styles.envErrorTitle}>Configuration Error</Text>
                <Text style={styles.envErrorMessage}>{envError}</Text>
              </SafeAreaView>
            ) : !envReady ? (
              <BrandSplashScreen isLoading={true} />
            ) : (
              composeProviders(APP_PROVIDERS, <MainAppContent />)
            )}
          </LanguageProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </AppErrorBoundary>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  screenContainer: {
    flex: 1,
  },
  tabBar: {
    paddingVertical: 8,
    borderTopWidth: 1,
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 8,
    paddingBottom: Platform.OS === 'ios' ? 12 : 8,
  },
  tabBarInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  tabButton: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    minHeight: 48,
    paddingVertical: 2,
    paddingHorizontal: 0,
    borderRadius: shape.full,
    ...Platform.select({
      web: {
        outlineStyle: 'none' as any,
        outlineWidth: 0 as any,
        boxShadow: 'none' as any,
        userSelect: 'none' as any,
        WebkitTapHighlightColor: 'transparent' as any,
      },
    }),
  },
  tabPillIndicator: {
    width: 60,
    height: 32,
    borderRadius: shape.full,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    backgroundColor: 'transparent',
  },
  tabBadge: {
    position: 'absolute',
    top: 1,
    right: 12,
    zIndex: 10,
    elevation: 3,
    minWidth: 16,
    height: 16,
    borderRadius: shape.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  tabBadgeText: {
    color: '#FFFFFF',
    fontSize: 8.5,
    lineHeight: 10,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  tabLivePill: {
    position: 'absolute',
    top: -2,
    right: 4,
    zIndex: 10,
    elevation: 3,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E34234',
    borderRadius: shape.full,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    gap: 3,
  },
  tabLiveDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#FFFFFF',
  },
  tabLiveText: {
    color: '#FFFFFF',
    fontSize: 7.5,
    fontWeight: '900',
    lineHeight: 9,
    letterSpacing: 0.4,
  },
  tabLabelContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    paddingHorizontal: 2,
    marginTop: 2,
    minHeight: 16,
    overflow: 'visible',
  },
  tabButtonLabel: {
    fontSize: 10,
    lineHeight: Platform.OS === 'android' ? 15 : 13,
    letterSpacing: -0.1,
    textAlign: 'center',
    paddingBottom: 0,
    maxWidth: '100%',
    includeFontPadding: true,
  },
  envErrorContainer: {
    backgroundColor: '#0F192C',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  envErrorTitle: {
    color: '#E34234',
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 12,
    textAlign: 'center',
  },
  envErrorMessage: {
    color: '#FFFFFF',
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
});

export default Sentry.wrap(App);
