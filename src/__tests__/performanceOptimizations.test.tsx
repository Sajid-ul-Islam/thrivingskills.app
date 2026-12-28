import React from 'react';
import { AccessibilityInfo, Animated, AppState, Text, View } from 'react-native';
import { act, render, waitFor } from '@testing-library/react-native';
import { FeedbackProvider, useFeedback, useFeedbackActions } from '../context/FeedbackContext';
import { ModalProvider, useModal, useModalActions } from '../context/ModalContext';
import { CourseCard } from '../components/cards/CourseCard';
import { BrandDrawer } from '../components/common/BrandDrawer';
import { StaggeredFadeIn } from '../components/common/StaggeredFadeIn';
import { FloatingCrmWidget } from '../components/common/FloatingCrmWidget';
import { FlashSaleBanner } from '../components/home/FlashSaleBanner';
import { useAppActive } from '../hooks/useAppActive';
import { transformCompanionCourse } from '../services/api/transformers';

const fs = require('fs');
const path = require('path');

jest.mock('../context/ThemeContext', () => ({
  useTheme: () => ({
    isDark: false,
    colors: {
      primary: '#102F53',
      onPrimary: '#FFFFFF',
      accent: '#E34234',
      onAccent: '#FFFFFF',
      surfaceCard: '#FFFFFF',
      surfaceSubtle: '#F5F7FA',
      border: '#E2E8F0',
      borderSubtle: '#E2E8F0',
      text: '#102F53',
      textMuted: '#64748B',
      badgeBackground: '#102F53',
      badgeText: '#FFFFFF',
      starColor: '#FFB606',
    },
  }),
}));

jest.mock('../context/LanguageContext', () => ({
  useLanguage: () => ({ isBangla: false, language: 'en', t: (k: string) => k }),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('../context/LearningContext', () => ({
  useLearningActions: () => ({
    toggleBookmark: jest.fn(),
  }),
}));

const ROOT_DIR = process.cwd();
const readRepoFile = (relPath: string): string =>
  fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf8');

describe('Performance Optimizations (Fixes 1–4)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  describe('Fix 1 & 2: Split Action Contexts Prevent Cascading Re-renders', () => {
    it('FeedbackActionsContext consumers do NOT re-render when toasts or snackbars fire', async () => {
      let actionConsumerRenders = 0;
      let capturedShowToast: ReturnType<typeof useFeedbackActions>['showToast'] | null = null;
      let capturedShowSnackbar: ReturnType<typeof useFeedbackActions>['showSnackbar'] | null = null;

      const MemoizedActionConsumer = React.memo(function MemoizedActionConsumer() {
        actionConsumerRenders += 1;
        const { showToast, showSnackbar } = useFeedbackActions();
        capturedShowToast = showToast;
        capturedShowSnackbar = showSnackbar;
        return <Text testID="action-consumer">ready</Text>;
      });

      const StateConsumer = () => {
        const { currentToast } = useFeedback();
        return <Text testID="toast-text">{currentToast?.message ?? 'none'}</Text>;
      };

      const { getByTestId, unmount } = await render(
        <FeedbackProvider>
          <MemoizedActionConsumer />
          <StateConsumer />
        </FeedbackProvider>
      );

      expect(actionConsumerRenders).toBe(1);
      expect(getByTestId('toast-text').props.children).toBe('none');

      await act(async () => {
        capturedShowToast?.({ message: 'Saved bookmark' });
      });
      expect(getByTestId('toast-text').props.children).toBe('Saved bookmark');
      expect(actionConsumerRenders).toBe(1);

      await act(async () => {
        capturedShowSnackbar?.({
          message: 'Undo available',
          actionLabel: 'Undo',
          onAction: jest.fn(),
        });
      });
      expect(actionConsumerRenders).toBe(1);

      await unmount();
    });

    it('ModalActionsContext consumers do NOT re-render when activeModal toggles', async () => {
      let actionConsumerRenders = 0;
      let capturedOpenModal: ReturnType<typeof useModalActions>['openModal'] | null = null;
      let capturedCloseModal: ReturnType<typeof useModalActions>['closeModal'] | null = null;

      const MemoizedRouteWrapper = React.memo(function MemoizedRouteWrapper() {
        actionConsumerRenders += 1;
        const { openModal, closeModal } = useModalActions();
        capturedOpenModal = openModal;
        capturedCloseModal = closeModal;
        return <Text testID="route-wrapper">tab</Text>;
      });

      const ActiveModalProbe = () => {
        const { activeModal } = useModal();
        return <Text testID="active-modal">{activeModal ?? 'closed'}</Text>;
      };

      const { getByTestId, unmount } = await render(
        <ModalProvider>
          <MemoizedRouteWrapper />
          <ActiveModalProbe />
        </ModalProvider>
      );

      expect(actionConsumerRenders).toBe(1);
      expect(getByTestId('active-modal').props.children).toBe('closed');

      await act(async () => {
        capturedOpenModal?.('search');
      });
      expect(getByTestId('active-modal').props.children).toBe('search');
      expect(actionConsumerRenders).toBe(1);

      await act(async () => {
        capturedCloseModal?.();
      });
      expect(getByTestId('active-modal').props.children).toBe('closed');
      expect(actionConsumerRenders).toBe(1);

      await unmount();
    });

    it('CourseCard does NOT re-render when FeedbackProvider fires toasts', async () => {
      const onRender = jest.fn();
      let fireToast: ReturnType<typeof useFeedbackActions>['showToast'] | null = null;

      const Trigger = () => {
        const { showToast } = useFeedbackActions();
        fireToast = showToast;
        return null;
      };

      const sampleCourse = transformCompanionCourse({
        id: 90101,
        title: 'Performance Engineering Mastery',
        price_bdt: 0,
        students_count: 1400,
        rating: 4.9,
        reviews_count: 120,
      });
      const stablePress = jest.fn();

      const { unmount } = await render(
        <FeedbackProvider>
          <Trigger />
          <React.Profiler id="course-card" onRender={onRender}>
            <CourseCard
              course={sampleCourse}
              isBookmarked={false}
              isEnrolled={false}
              progressPercent={0}
              onPress={stablePress}
            />
          </React.Profiler>
        </FeedbackProvider>
      );

      const rendersAfterMount = onRender.mock.calls.length;
      expect(rendersAfterMount).toBeGreaterThan(0);

      await act(async () => {
        fireToast?.({ message: 'Unrelated toast notification' });
      });

      expect(onRender).toHaveBeenCalledTimes(rendersAfterMount);
      await unmount();
    });

    it('BrandDrawer stays completely unmounted (zero-context shell) while closed', async () => {
      const { toJSON, unmount } = await render(
        <BrandDrawer visible={false} onClose={jest.fn()} onNavigateTab={jest.fn()} />
      );
      expect(toJSON()).toBeNull();
      await unmount();
    });
  });

  describe('Fix 3: Shared Singleton Hooks, Native-Driver CRM Widget & Focused Timers', () => {
    it('StaggeredFadeIn shares 1 AccessibilityInfo query & listener across 12 cards and skips animation for index > 6', async () => {
      const removeSpy = jest.fn();
      const querySpy = jest
        .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
        .mockResolvedValue(false);
      const listenerSpy = jest
        .spyOn(AccessibilityInfo, 'addEventListener')
        .mockReturnValue({ remove: removeSpy } as any);
      querySpy.mockClear();
      listenerSpy.mockClear();
      const parallelSpy = jest.spyOn(Animated, 'parallel');

      const { unmount, getByText } = await render(
        <View>
          {Array.from({ length: 12 }, (_, idx) => (
            <StaggeredFadeIn key={idx} index={idx}>
              <Text>{`Card-${idx}`}</Text>
            </StaggeredFadeIn>
          ))}
        </View>
      );

      await waitFor(() => {
        expect(querySpy).toHaveBeenCalledTimes(1);
      });
      expect(listenerSpy).toHaveBeenCalledTimes(1);
      // Only indices 0..6 (7 items) animate; indices 7..11 skip Animated.parallel
      expect(parallelSpy).toHaveBeenCalledTimes(7);
      expect(getByText('Card-11')).toBeTruthy();

      await unmount();
      expect(removeSpy).toHaveBeenCalledTimes(1);
    });

    it('useAppActive shares 1 AppState listener across multiple subscribers and propagates backgrounding', async () => {
      let stateHandler: ((nextState: string) => void) | null = null;
      const removeSpy = jest.fn();
      const addListenerSpy = jest
        .spyOn(AppState, 'addEventListener')
        .mockImplementation((_event, handler: any) => {
          stateHandler = handler;
          return { remove: removeSpy } as any;
        });

      const Probe = ({ id }: { id: string }) => {
        const active = useAppActive();
        return <Text testID={id}>{active ? 'active' : 'background'}</Text>;
      };

      const { getByTestId, unmount } = await render(
        <View>
          <Probe id="p1" />
          <Probe id="p2" />
          <Probe id="p3" />
        </View>
      );

      expect(addListenerSpy).toHaveBeenCalledTimes(1);
      expect(getByTestId('p1').props.children).toBe('active');
      expect(getByTestId('p3').props.children).toBe('active');

      await act(async () => {
        stateHandler?.('background');
      });
      expect(getByTestId('p1').props.children).toBe('background');
      expect(getByTestId('p2').props.children).toBe('background');
      expect(getByTestId('p3').props.children).toBe('background');

      await act(async () => {
        stateHandler?.('active');
      });
      expect(getByTestId('p1').props.children).toBe('active');

      await unmount();
      expect(removeSpy).toHaveBeenCalledTimes(1);
    });

    it('FlashSaleBanner pauses its 1s countdown interval when unfocused and resumes when focused', async () => {
      jest.useFakeTimers();
      const setIntervalSpy = jest.spyOn(globalThis, 'setInterval');
      const clearIntervalSpy = jest.spyOn(globalThis, 'clearInterval');

      const futureSale = {
        active: true,
        title: 'Save 40%',
        coupon_code: 'THRIVE40',
        discount_percent: 40,
        end_timestamp: Math.floor(Date.now() / 1000) + 3600,
      };

      const { rerender, unmount } = await render(
        <FlashSaleBanner sale={futureSale} onPress={jest.fn()} isFocused={false} />
      );
      expect(setIntervalSpy).not.toHaveBeenCalled();

      await rerender(<FlashSaleBanner sale={futureSale} onPress={jest.fn()} isFocused={true} />);
      expect(setIntervalSpy).toHaveBeenCalledTimes(1);

      await rerender(<FlashSaleBanner sale={futureSale} onPress={jest.fn()} isFocused={false} />);
      expect(clearIntervalSpy).toHaveBeenCalled();

      await unmount();
    });

    it('FloatingCrmWidget mounts and unmounts cleanly with zero useNativeDriver: false', async () => {
      const source = readRepoFile('src/components/common/FloatingCrmWidget.tsx');
      expect(source).not.toContain('useNativeDriver: false');
      expect(source).toContain('react-native-reanimated');
      expect(source).toContain('useSharedValue');

      const { unmount } = await render(
        <FeedbackProvider>
          <FloatingCrmWidget />
        </FeedbackProvider>
      );
      await unmount();
    });
  });

  describe('Fix 1–4 Structural Regression Guards', () => {
    it('hoists MainTabs outside AppNavigator and keeps MainAppContent decoupled in App.tsx', () => {
      const navSrc = readRepoFile('src/navigation/AppNavigator.tsx');
      const appSrc = readRepoFile('App.tsx');

      const mainTabsIdx = navSrc.indexOf('const MainTabs:');
      const appNavIdx = navSrc.indexOf('export const AppNavigator:');
      expect(mainTabsIdx).toBeGreaterThan(-1);
      expect(appNavIdx).toBeGreaterThan(mainTabsIdx);

      expect(appSrc).toContain('const AppBottomTabBar:');
      expect(appSrc).toContain('const renderBottomTabBar =');
      expect(appSrc).not.toContain('LayoutAnimation.configureNext');
    });

    it('removes LayoutAnimation from hot list/tab screens and tunes scrollEventThrottle to 64ms', () => {
      const noLayoutAnimFiles = [
        'src/components/common/HeroCarousel.tsx',
        'src/screens/courses/useCoursesCatalogState.ts',
        'src/screens/CoursesScreen.tsx',
        'src/screens/WorkshopsScreen.tsx',
      ];
      for (const relPath of noLayoutAnimFiles) {
        expect(readRepoFile(relPath)).not.toContain('LayoutAnimation.configureNext');
      }

      const throttledFiles = [
        'src/screens/HomeScreen.tsx',
        'src/screens/CoursesScreen.tsx',
        'src/screens/CourseDetailScreen.tsx',
        'src/screens/MyLearningScreen.tsx',
        'src/screens/ProfileScreen.tsx',
        'src/screens/WorkshopsScreen.tsx',
        'src/components/common/HeroCarousel.tsx',
      ];
      for (const relPath of throttledFiles) {
        const src = readRepoFile(relPath);
        expect(src).toContain('scrollEventThrottle={64}');
        expect(src).not.toContain('scrollEventThrottle={16}');
      }
    });

    it('virtualizes HomeScreen with FlatList, removes CategoryRow auto-scroll timers, and lazy-mounts AppModalHost modals', () => {
      const homeSrc = readRepoFile('src/screens/HomeScreen.tsx');
      expect(homeSrc).toContain('type HomeSectionItem =');
      expect(homeSrc).toContain('data={sections}');
      expect(homeSrc).not.toContain('AUTO_SCROLL_MS');
      expect(homeSrc).not.toContain('setInterval(');

      const modalHostSrc = readRepoFile('src/components/common/AppModalHost.tsx');
      expect(modalHostSrc).toContain("{isModalOpen('support') && <SupportContactModal");
      expect(modalHostSrc).toContain("{isModalOpen('notifications') && (");
      expect(modalHostSrc).toContain("{isModalOpen('search') && (");

      const courseCardSrc = readRepoFile('src/components/cards/CourseCard.tsx');
      expect(courseCardSrc).toContain('useLearningActions');
      expect(courseCardSrc).toContain('useFeedbackActions');
      expect(courseCardSrc).not.toContain('useLearning(');
      expect(courseCardSrc).not.toContain('useFeedback(');
    });

    it('uses expo-image with memory-disk caching and recyclingKey across CourseCard and all carousels', () => {
      const expoImageComponents = [
        'src/components/cards/CourseCard.tsx',
        'src/components/common/HeroCarousel.tsx',
        'src/components/home/SpecialBundlesCarousel.tsx',
        'src/components/home/PartnerLogoMarquee.tsx',
        'src/components/home/HomeBlogInsightsFeed.tsx',
        'src/components/home/HomeFeatureGrid.tsx',
        'src/components/home/ThriveGenHub.tsx',
        'src/components/cards/LiveWorkshopCard.tsx',
        'src/components/cards/YouTubeCard.tsx',
      ];
      for (const relPath of expoImageComponents) {
        const src = readRepoFile(relPath);
        expect(src).toContain("from 'expo-image'");
        expect(src).toContain('cachePolicy="memory-disk"');
        expect(src).toContain('recyclingKey=');
      }
    });
  });
});
