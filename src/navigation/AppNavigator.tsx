import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef } from 'react';
import { Linking } from 'react-native';
import {
  NavigationContainer,
  DefaultTheme,
  DarkTheme,
  createNavigationContainerRef,
  NavigationState,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator, BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { enableFreeze } from 'react-native-screens';

import { RootTab } from '../types';
import { useTheme } from '../context/ThemeContext';
import { useModalActions } from '../context/ModalContext';
import { useAuth } from '../context/AuthContext';
import { HomeScreen } from '../screens/HomeScreen';
import { CoursesScreen } from '../screens/CoursesScreen';
import { MyLearningScreen } from '../screens/MyLearningScreen';
import { WorkshopsScreen } from '../screens/WorkshopsScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { CourseDetailScreen } from '../screens/CourseDetailScreen';
import { LessonPlayerScreen } from '../screens/LessonPlayerScreen';
import { YouTubeVideosScreen } from '../screens/YouTubeVideosScreen';
import {
  APP_LINKING_CONFIG,
  MainTabParamList,
  RootStackParamList,
  parseAppDeepLink,
} from './deepLinking';
import { normalizeNotificationPayload } from '../services/notifications/pushNotificationService';

if (typeof enableFreeze === 'function') {
  enableFreeze(true);
}

export const navigationRef = createNavigationContainerRef<RootStackParamList>();

type PendingNavAction =
  | { type: 'tab'; tab: RootTab; courseId?: string }
  | { type: 'course'; courseId: string }
  | { type: 'lesson'; courseId: string; lessonId: string }
  | { type: 'youtube' };

let pendingNavigationQueue: PendingNavAction[] = [];

function executeNavAction(action: PendingNavAction): void {
  if (!navigationRef.isReady()) {
    pendingNavigationQueue.push(action);
    return;
  }

  switch (action.type) {
    case 'tab':
      navigationRef.navigate('MainTabs', { screen: action.tab });
      if (action.courseId) {
        navigationRef.navigate('CourseDetail', { courseId: action.courseId });
      }
      break;
    case 'course':
      navigationRef.navigate('CourseDetail', { courseId: action.courseId });
      break;
    case 'lesson':
      navigationRef.navigate('LessonPlayer', {
        courseId: action.courseId,
        lessonId: action.lessonId,
      });
      break;
    case 'youtube':
      navigationRef.navigate('YouTubeVideos');
      break;
  }
}

export function flushPendingNavigation(): void {
  if (!navigationRef.isReady() || pendingNavigationQueue.length === 0) return;
  const queued = [...pendingNavigationQueue];
  pendingNavigationQueue = [];
  queued.forEach(executeNavAction);
}

export function clearPendingNavigationForTest(): void {
  pendingNavigationQueue = [];
}

export function navigateToTab(tab: RootTab, courseId?: string): void {
  executeNavAction({ type: 'tab', tab, courseId });
}

export function navigateToCourse(courseId: string): void {
  if (!courseId) return;
  executeNavAction({ type: 'course', courseId });
}

function navigateToLesson(courseId: string, lessonId: string): void {
  if (!courseId || !lessonId) return;
  executeNavAction({ type: 'lesson', courseId, lessonId });
}

export function openYouTubeVideos(): void {
  executeNavAction({ type: 'youtube' });
}

function goBackNavigation(): void {
  if (!navigationRef.isReady()) return;
  if (navigationRef.canGoBack()) {
    navigationRef.goBack();
  } else {
    navigationRef.navigate('MainTabs', { screen: 'Home' });
  }
}

/**
 * Resolves any notification tap payload (`course_id`, `courseId`, `lesson_id`, `screen`, `postUrl`)
 * on either cold start or warm start and navigates to the destination screen.
 */
export function navigateByNotificationData(
  rawData: Record<string, any> | null | undefined
): boolean {
  const target = normalizeNotificationPayload(rawData);
  if (!target) return false;

  if (target.screen === 'LessonPlayer' && target.courseId && target.lessonId) {
    navigateToLesson(target.courseId, target.lessonId);
    return true;
  }
  if (target.screen === 'CourseDetail' && target.courseId) {
    navigateToCourse(target.courseId);
    return true;
  }
  if (target.screen === 'YouTubeVideos') {
    openYouTubeVideos();
    return true;
  }
  if (target.externalUrl) {
    const parsed = parseAppDeepLink(target.externalUrl);
    if (parsed?.type === 'course') {
      navigateToCourse(parsed.courseId);
      return true;
    }
    if (parsed?.type === 'lesson') {
      navigateToLesson(parsed.courseId, parsed.lessonId);
      return true;
    }
    if (parsed?.type === 'tab') {
      navigateToTab(parsed.tab);
      return true;
    }
    if (parsed?.type === 'youtube') {
      openYouTubeVideos();
      return true;
    }
    Linking.openURL(target.externalUrl).catch(() => {});
    return true;
  }
  if (target.tab) {
    navigateToTab(target.tab, target.courseId);
    return true;
  }
  return false;
}

const Tab = createBottomTabNavigator<MainTabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

type TabBarRenderer = (props: BottomTabBarProps) => React.ReactNode;
const TabBarRendererContext = createContext<TabBarRenderer | undefined>(undefined);

const navigateToCoursesTab = () => navigateToTab('Courses');

const HomeTabRoute: React.FC = React.memo(function HomeTabRoute() {
  const { openModal } = useModalActions();
  const onOpenCorporateModal = useCallback(() => openModal('corporate'), [openModal]);
  const onOpenSubscription = useCallback(() => openModal('subscription'), [openModal]);
  const onOpenNotifications = useCallback(() => openModal('notifications'), [openModal]);
  const onOpenAssessment = useCallback(() => openModal('assessment'), [openModal]);
  const onOpenSearch = useCallback(() => openModal('search'), [openModal]);
  const onOpenDrawer = useCallback(() => openModal('drawer'), [openModal]);
  const onOpenSupport = useCallback(() => openModal('support'), [openModal]);
  const onNavigateTab = useCallback((tab: RootTab) => navigateToTab(tab), []);

  return (
    <HomeScreen
      onNavigateToCourse={navigateToCourse}
      onNavigateToLesson={navigateToLesson}
      onNavigateTab={onNavigateTab}
      onOpenCorporateModal={onOpenCorporateModal}
      onOpenSubscription={onOpenSubscription}
      onOpenNotifications={onOpenNotifications}
      onOpenAssessment={onOpenAssessment}
      onOpenYouTube={openYouTubeVideos}
      onOpenSearch={onOpenSearch}
      onOpenDrawer={onOpenDrawer}
      onOpenSupport={onOpenSupport}
    />
  );
});

const CoursesTabRoute: React.FC = React.memo(function CoursesTabRoute() {
  const { openModal } = useModalActions();
  const onOpenSubscription = useCallback(() => openModal('subscription'), [openModal]);
  const onOpenNotifications = useCallback(() => openModal('notifications'), [openModal]);
  const onOpenDrawer = useCallback(() => openModal('drawer'), [openModal]);
  const onOpenSupport = useCallback(() => openModal('support'), [openModal]);
  const onOpenSearch = useCallback(() => openModal('search'), [openModal]);

  return (
    <CoursesScreen
      onNavigateToCourse={navigateToCourse}
      onOpenSubscription={onOpenSubscription}
      onOpenNotifications={onOpenNotifications}
      onOpenDrawer={onOpenDrawer}
      onOpenSupport={onOpenSupport}
      onOpenSearch={onOpenSearch}
    />
  );
});

const MyLearningTabRoute: React.FC = React.memo(function MyLearningTabRoute() {
  const { openModal } = useModalActions();
  const onOpenSubscription = useCallback(() => openModal('subscription'), [openModal]);
  const onOpenNotifications = useCallback(() => openModal('notifications'), [openModal]);
  const onOpenDrawer = useCallback(() => openModal('drawer'), [openModal]);
  const onOpenSupport = useCallback(() => openModal('support'), [openModal]);

  return (
    <MyLearningScreen
      onNavigateToCourse={navigateToCourse}
      onNavigateToLesson={navigateToLesson}
      onBrowseCourses={navigateToCoursesTab}
      onOpenSubscription={onOpenSubscription}
      onOpenNotifications={onOpenNotifications}
      onOpenYouTube={openYouTubeVideos}
      onOpenDrawer={onOpenDrawer}
      onOpenSupport={onOpenSupport}
    />
  );
});

const WorkshopsTabRoute: React.FC = React.memo(function WorkshopsTabRoute() {
  const { openModal } = useModalActions();
  const onOpenSubscription = useCallback(() => openModal('subscription'), [openModal]);
  const onOpenNotifications = useCallback(() => openModal('notifications'), [openModal]);
  const onOpenDrawer = useCallback(() => openModal('drawer'), [openModal]);
  const onOpenSupport = useCallback(() => openModal('support'), [openModal]);

  return (
    <WorkshopsScreen
      onOpenSubscription={onOpenSubscription}
      onOpenNotifications={onOpenNotifications}
      onOpenDrawer={onOpenDrawer}
      onOpenSupport={onOpenSupport}
    />
  );
});

const ProfileTabRoute: React.FC = React.memo(function ProfileTabRoute() {
  const { openModal } = useModalActions();
  const onOpenCorporateModal = useCallback(() => openModal('corporate'), [openModal]);
  const onOpenSubscription = useCallback(() => openModal('subscription'), [openModal]);
  const onOpenNotifications = useCallback(() => openModal('notifications'), [openModal]);
  const onOpenDrawer = useCallback(() => openModal('drawer'), [openModal]);
  const onOpenSupport = useCallback(() => openModal('support'), [openModal]);
  const onNavigateTab = useCallback((tab: RootTab) => navigateToTab(tab), []);

  return (
    <ProfileScreen
      onOpenCorporateModal={onOpenCorporateModal}
      onOpenSubscription={onOpenSubscription}
      onOpenNotifications={onOpenNotifications}
      onNavigateTab={onNavigateTab}
      onNavigateToCourse={navigateToCourse}
      onNavigateToLesson={navigateToLesson}
      onOpenDrawer={onOpenDrawer}
      onOpenSupport={onOpenSupport}
    />
  );
});

/**
 * Module-level stable Tab Navigator screen component.
 * Keeping MainTabs hoisted outside AppNavigator guarantees React Navigation never
 * tears down or re-reconciles the bottom-tab tree when parent props or context values update.
 */
const MainTabs: React.FC = React.memo(function MainTabs() {
  const renderTabBar = useContext(TabBarRendererContext);
  return (
    <Tab.Navigator
      initialRouteName="Home"
      tabBar={renderTabBar}
      screenOptions={{ headerShown: false, lazy: true, freezeOnBlur: true }}
    >
      <Tab.Screen name="Home" component={HomeTabRoute} />
      <Tab.Screen name="Courses" component={CoursesTabRoute} />
      <Tab.Screen name="MyLearning" component={MyLearningTabRoute} />
      <Tab.Screen name="Workshops" component={WorkshopsTabRoute} />
      <Tab.Screen name="Profile" component={ProfileTabRoute} />
    </Tab.Navigator>
  );
});

const CourseDetailRoute: React.FC<{ route: { params: { courseId: string } } }> = ({ route }) => (
  <CourseDetailScreen
    courseId={route.params.courseId}
    onBack={goBackNavigation}
    onNavigateToLesson={navigateToLesson}
  />
);

const LessonPlayerRoute: React.FC<{
  route: { params: { courseId: string; lessonId: string } };
}> = ({ route }) => (
  <LessonPlayerScreen
    courseId={route.params.courseId}
    lessonId={route.params.lessonId}
    onBack={goBackNavigation}
    onSelectLesson={navigateToLesson}
  />
);

const YouTubeVideosRoute: React.FC = () => <YouTubeVideosScreen onBack={goBackNavigation} />;

function extractActiveRouteInfo(state: NavigationState | undefined): {
  routeName: keyof RootStackParamList;
  activeTab: RootTab;
} {
  if (!state || !state.routes || state.routes.length === 0) {
    return { routeName: 'MainTabs', activeTab: 'Home' };
  }
  const current = state.routes[state.index ?? 0];
  if (current.name === 'MainTabs' && current.state && 'routes' in current.state) {
    const tabState = current.state as { routes: { name: string }[]; index?: number };
    const tabRoute = tabState.routes[tabState.index ?? 0];
    return {
      routeName: 'MainTabs',
      activeTab: (tabRoute?.name as RootTab) || 'Home',
    };
  }
  return {
    routeName: (current.name as keyof RootStackParamList) || 'MainTabs',
    activeTab: 'Home',
  };
}

interface AppNavigatorProps {
  renderTabBar: (props: BottomTabBarProps) => React.ReactNode;
  onRouteChange?: (info: { routeName: keyof RootStackParamList; activeTab: RootTab }) => void;
}

export const AppNavigator: React.FC<AppNavigatorProps> = React.memo(function AppNavigator({
  renderTabBar,
  onRouteChange,
}) {
  const { colors, isDark } = useTheme();
  const { setAuthInitialMode } = useModalActions();
  const { isAuthenticated, isLoading: isAuthLoading, setAuthModalVisible } = useAuth();
  const lastRouteRef = useRef<string>('MainTabs');
  const onRouteChangeRef = useRef(onRouteChange);
  const initialAuthUrlCheckedRef = useRef(false);
  onRouteChangeRef.current = onRouteChange;

  const navTheme = useMemo(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      dark: isDark,
      colors: {
        ...base.colors,
        primary: colors.primary,
        background: colors.background,
        card: colors.surface,
        text: colors.text,
        border: colors.border,
        notification: colors.accent,
      },
    };
  }, [colors, isDark]);

  const handleStateChange = useCallback((state: NavigationState | undefined) => {
    const info = extractActiveRouteInfo(state);
    lastRouteRef.current = info.routeName;
    onRouteChangeRef.current?.(info);
  }, []);

  const handleIncomingAuthUrl = useCallback(
    (url: string) => {
      if (isAuthLoading) return;
      const parsed = parseAppDeepLink(url);
      if (parsed?.type === 'auth' && !isAuthenticated) {
        setAuthInitialMode(parsed.mode);
        setAuthModalVisible(true);
      }
    },
    [isAuthLoading, isAuthenticated, setAuthInitialMode, setAuthModalVisible]
  );

  // Process cold-start auth deep link once session restore settles, plus warm-start URL events
  useEffect(() => {
    if (!isAuthLoading && !initialAuthUrlCheckedRef.current) {
      initialAuthUrlCheckedRef.current = true;
      Linking.getInitialURL()
        .then((url) => {
          if (url) handleIncomingAuthUrl(url);
        })
        .catch(() => {});
    }

    const sub = Linking.addEventListener('url', ({ url }) => {
      if (url) handleIncomingAuthUrl(url);
    });
    return () => sub.remove();
  }, [isAuthLoading, handleIncomingAuthUrl]);

  const handleReady = useCallback(() => {
    flushPendingNavigation();
  }, []);

  const stackScreenOptions = useMemo(
    () => ({
      headerShown: false,
      animation: 'slide_from_right' as const,
      freezeOnBlur: true,
      contentStyle: { backgroundColor: colors.background },
    }),
    [colors.background]
  );

  return (
    <TabBarRendererContext.Provider value={renderTabBar}>
      <NavigationContainer
        ref={navigationRef}
        linking={APP_LINKING_CONFIG}
        theme={navTheme}
        onReady={handleReady}
        onStateChange={handleStateChange}
      >
        <Stack.Navigator initialRouteName="MainTabs" screenOptions={stackScreenOptions}>
          <Stack.Screen name="MainTabs" component={MainTabs} />
          <Stack.Screen name="CourseDetail" component={CourseDetailRoute as any} />
          <Stack.Screen name="LessonPlayer" component={LessonPlayerRoute as any} />
          <Stack.Screen name="YouTubeVideos" component={YouTubeVideosRoute} />
        </Stack.Navigator>
      </NavigationContainer>
    </TabBarRendererContext.Provider>
  );
});
