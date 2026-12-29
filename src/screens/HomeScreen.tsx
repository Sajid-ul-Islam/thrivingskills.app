import React, { useState, useRef, useMemo, useEffect, useCallback, useContext } from 'react';
import {
  View,
  Text,
  FlatList,
  Platform,
  RefreshControl,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from 'react-native';
import { NavigationContext } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { useLearning } from '../context/LearningContext';
import { useSaaS } from '../context/SaaSContext';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useGamification } from '../context/GamificationContext';
import { useResponsive } from '../theme';
import {
  Header,
  CourseCard,
  HeroCarousel,
  SearchSpotlightBar,
  CourseCardSkeleton,
  SpringPressable,
  StateView,
  ScrollToTopPill,
  AboutTSLModal,
  AboutTabKey,
  PartnerLogoMarquee,
  HomeFeatureGrid,
  SpecialBundlesCarousel,
  HomeTestimonialsCarousel,
  HomeQuickNavPills,
  ThriveGenHub,
  HomeBlogInsightsFeed,
  FlashSaleBanner,
  BlogModal,
  SupportContactModal,
  StaggeredFadeIn,
} from '../components';
import type { WpPost, Course, RootTab, UserProgress } from '../types';
import { triggerHaptic } from '../utils/haptics';
import { typography, MIN_TOUCH_TARGET } from '../theme/typography';
import { AnalyticsService } from '../services/analytics/analyticsService';
import { homeStyles as styles } from './home/homeStyles';
import { HomeGreetingCard } from './home/HomeGreetingCard';
import { useHomeDashboard, DashboardCategoryRow } from './home/useHomeDashboard';

function useSafeIsFocused(): boolean {
  const navigation = useContext(NavigationContext);
  const [isFocused, setIsFocused] = useState<boolean>(() =>
    typeof navigation?.isFocused === 'function' ? navigation.isFocused() : true
  );

  useEffect(() => {
    if (!navigation || typeof navigation.addListener !== 'function') {
      return;
    }
    setIsFocused(typeof navigation.isFocused === 'function' ? navigation.isFocused() : true);
    const unsubFocus = navigation.addListener('focus', () => setIsFocused(true));
    const unsubBlur = navigation.addListener('blur', () => setIsFocused(false));
    return () => {
      unsubFocus?.();
      unsubBlur?.();
    };
  }, [navigation]);

  return isFocused;
}

interface CategoryRowProps {
  title: string;
  subtitle?: string;
  courses: Course[];
  isRecommendationRow?: boolean;
  recommendationId?: string;
  recommendationSource?: string;
  bookmarkSet?: ReadonlySet<string>;
  userProgress?: Record<string, UserProgress>;
  getCourseProgressPercentage?: (courseId: string) => number;
  onNavigateToCourse: (id: string) => void;
  onNavigateTab: (tab: RootTab) => void;
  colors: ReturnType<typeof useTheme>['colors'];
}

const CARD_GAP = 12;

export const CategoryRow: React.FC<CategoryRowProps> = React.memo(function CategoryRow({
  title,
  subtitle,
  courses,
  isRecommendationRow = false,
  recommendationId,
  recommendationSource,
  bookmarkSet,
  userProgress,
  getCourseProgressPercentage,
  onNavigateToCourse,
  onNavigateTab,
  colors,
}) {
  const { isTablet, isLandscape, width } = useResponsive();
  const { isBangla } = useLanguage();
  const activeRecommendationIdRef = useRef<string | undefined>(recommendationId);

  const displayCourses = useMemo(() => courses.slice(0, 7), [courses]);
  const itemCount = displayCourses.length;
  const isNonScrollableRow = itemCount === 1 || (isTablet && itemCount === 2 && !isLandscape);
  const effectiveWidth = Math.min(width, 1100);

  const cardWidth = useMemo(() => {
    if (!isTablet) return Math.min(270, Math.max(240, Math.round(width * 0.68)));
    if (itemCount === 2 && !isLandscape) {
      return Math.floor((effectiveWidth - 32 - CARD_GAP) / 2);
    }
    return isLandscape
      ? Math.max(280, Math.floor((effectiveWidth - 48) / 3.2))
      : Math.max(300, Math.floor((effectiveWidth - 48) / 2.2));
  }, [isTablet, isLandscape, effectiveWidth, itemCount, width]);

  const cardSnap = cardWidth + CARD_GAP;

  useEffect(() => {
    activeRecommendationIdRef.current = recommendationId;
  }, [recommendationId]);

  useEffect(() => {
    if (!isRecommendationRow || !isNonScrollableRow || displayCourses.length === 0) {
      return;
    }
    const visibleItems = displayCourses.map((c, idx) => ({
      courseId: c.id,
      position: idx,
    }));
    const trackedId = AnalyticsService.trackRecommendationImpression(visibleItems, {
      surface: 'home',
      source: recommendationSource || 'home_bm25_behavioral_v1',
      recommendationId,
    });
    if (trackedId) {
      activeRecommendationIdRef.current = trackedId;
    }
  }, [
    isRecommendationRow,
    isNonScrollableRow,
    displayCourses,
    recommendationId,
    recommendationSource,
  ]);

  type ViewableItemsInfo = Parameters<
    NonNullable<React.ComponentProps<typeof FlatList<Course>>['onViewableItemsChanged']>
  >[0];

  const viewabilityConfigRef = useRef({
    itemVisiblePercentThreshold: 50,
    minimumViewTime: 250,
  });

  const latestViewableHandlerRef = useRef<(info: ViewableItemsInfo) => void>(() => {});
  latestViewableHandlerRef.current = ({ viewableItems }) => {
    if (!isRecommendationRow || displayCourses.length === 0) return;
    const visibleCards = viewableItems
      .filter((token) => token.isViewable && token.item)
      .map((token) => ({
        courseId: String((token.item as Course).id),
        position: typeof token.index === 'number' ? token.index : 0,
      }));
    if (visibleCards.length === 0) return;

    const trackedId = AnalyticsService.trackRecommendationImpression(visibleCards, {
      surface: 'home',
      source: recommendationSource || 'home_bm25_behavioral_v1',
      recommendationId: activeRecommendationIdRef.current || recommendationId,
    });
    if (trackedId) {
      activeRecommendationIdRef.current = trackedId;
    }
  };

  const onViewableItemsChangedRef = useRef((info: ViewableItemsInfo) => {
    latestViewableHandlerRef.current(info);
  });

  const handleCoursePress = useCallback(
    (item: Course, position: number) => {
      triggerHaptic('light');
      if (isRecommendationRow) {
        AnalyticsService.trackRecommendationClick(item.id, {
          recommendationId: activeRecommendationIdRef.current || recommendationId,
          source: recommendationSource || 'home_bm25_behavioral_v1',
          surface: 'home',
          category: item.category,
          position,
        });
      }
      onNavigateToCourse(item.id);
    },
    [isRecommendationRow, recommendationId, recommendationSource, onNavigateToCourse]
  );

  const renderHorizontalCard = useCallback(
    ({ item, index }: { item: Course; index: number }) => (
      <StaggeredFadeIn index={index} style={{ width: cardWidth, alignSelf: 'stretch' }}>
        <CourseCard
          course={item}
          isBookmarked={bookmarkSet ? bookmarkSet.has(item.id) : false}
          isEnrolled={Boolean(userProgress?.[item.id])}
          progressPercent={getCourseProgressPercentage ? getCourseProgressPercentage(item.id) : 0}
          onPress={() => handleCoursePress(item, index)}
        />
      </StaggeredFadeIn>
    ),
    [cardWidth, bookmarkSet, userProgress, getCourseProgressPercentage, handleCoursePress]
  );

  if (courses.length === 0) return null;

  return (
    <View style={{ marginTop: 18, marginBottom: 4 }}>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingHorizontal: 16,
          marginBottom: 10,
        }}
      >
        <View style={{ flex: 1, minWidth: 0, marginRight: 8 }}>
          <Text
            style={{ fontSize: 17, fontWeight: '800', color: colors.text, letterSpacing: -0.3 }}
            numberOfLines={1}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <SpringPressable
          onPress={() => {
            triggerHaptic('light');
            onNavigateTab('Courses');
          }}
          style={{
            minHeight: MIN_TOUCH_TARGET,
            minWidth: MIN_TOUCH_TARGET,
            justifyContent: 'center',
            alignItems: 'flex-end',
            flexShrink: 0,
          }}
          accessibilityRole="button"
          accessibilityLabel={`See all ${title} courses`}
          haptic="light"
          activeScale={0.93}
        >
          <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>
            {isBangla ? 'সব দেখুন →' : 'See All →'}
          </Text>
        </SpringPressable>
      </View>

      {itemCount === 1 ? (
        <View style={{ paddingHorizontal: 16 }}>
          <StaggeredFadeIn index={0}>
            <CourseCard
              course={displayCourses[0]}
              horizontal={true}
              isBookmarked={bookmarkSet ? bookmarkSet.has(displayCourses[0].id) : false}
              isEnrolled={Boolean(userProgress?.[displayCourses[0].id])}
              progressPercent={
                getCourseProgressPercentage ? getCourseProgressPercentage(displayCourses[0].id) : 0
              }
              onPress={() => handleCoursePress(displayCourses[0], 0)}
            />
          </StaggeredFadeIn>
        </View>
      ) : isTablet && itemCount === 2 && !isLandscape ? (
        <View
          style={{
            flexDirection: 'row',
            paddingHorizontal: 16,
            gap: CARD_GAP,
            alignItems: 'stretch',
          }}
        >
          {displayCourses.map((item, idx) => (
            <StaggeredFadeIn
              key={`cat-row-${title}-${item.id}`}
              index={idx}
              style={{ flex: 1, height: '100%', alignSelf: 'stretch' }}
            >
              <CourseCard
                course={item}
                isBookmarked={bookmarkSet ? bookmarkSet.has(item.id) : false}
                isEnrolled={Boolean(userProgress?.[item.id])}
                progressPercent={
                  getCourseProgressPercentage ? getCourseProgressPercentage(item.id) : 0
                }
                onPress={() => handleCoursePress(item, idx)}
              />
            </StaggeredFadeIn>
          ))}
        </View>
      ) : (
        <FlatList
          data={displayCourses}
          keyExtractor={(item) => `cat-row-${title}-${item.id}`}
          horizontal
          showsHorizontalScrollIndicator={false}
          initialNumToRender={isTablet ? 4 : 3}
          maxToRenderPerBatch={4}
          windowSize={3}
          removeClippedSubviews={Platform.OS === 'android'}
          contentContainerStyle={{
            paddingHorizontal: 16,
            gap: CARD_GAP,
            paddingBottom: 4,
            alignItems: 'stretch',
          }}
          getItemLayout={(_, index) => ({ length: cardSnap, offset: cardSnap * index, index })}
          {...(isRecommendationRow
            ? {
                testID: 'home-recommendation-flatlist',
                viewabilityConfig: viewabilityConfigRef.current,
                onViewableItemsChanged: onViewableItemsChangedRef.current,
              }
            : {})}
          renderItem={renderHorizontalCard}
        />
      )}
    </View>
  );
});

type HomeSectionItem =
  | { key: 'greeting'; type: 'greeting' }
  | { key: 'search'; type: 'search' }
  | { key: 'quickNav'; type: 'quickNav' }
  | { key: 'hero'; type: 'hero' }
  | { key: 'flashSale'; type: 'flashSale' }
  | { key: 'partners'; type: 'partners' }
  | { key: 'features'; type: 'features' }
  | { key: 'bundles'; type: 'bundles' }
  | { key: 'thriveGen'; type: 'thriveGen' }
  | { key: 'coursesStatus'; type: 'coursesStatus' }
  | { key: string; type: 'categoryRow'; row: DashboardCategoryRow }
  | { key: 'blog'; type: 'blog' }
  | { key: 'testimonials'; type: 'testimonials' }
  | { key: 'aboutCard'; type: 'aboutCard' };

interface HomeScreenProps {
  onNavigateToCourse: (courseId: string) => void;
  onNavigateToLesson: (courseId: string, lessonId: string) => void;
  onNavigateTab: (tab: RootTab) => void;
  onOpenCorporateModal: () => void;
  onOpenSubscription: () => void;
  onOpenNotifications: () => void;
  onOpenAssessment: () => void;
  onOpenYouTube?: () => void;
  onOpenSearch?: () => void;
  onOpenDrawer?: () => void;
  onOpenSupport?: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = React.memo(function HomeScreen({
  onNavigateToCourse,
  onNavigateTab,
  onOpenSubscription,
  onOpenNotifications,
  onOpenYouTube,
  onOpenSearch,
  onOpenDrawer,
  onOpenSupport,
}) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { isTablet, containerClampStyle } = useResponsive();
  const isHomeFocused = useSafeIsFocused();
  const [aboutModalVisible, setAboutModalVisible] = useState(false);
  const [aboutInitialTab, setAboutInitialTab] = useState<AboutTabKey>('overview');
  const [blogModalVisible, setBlogModalVisible] = useState(false);
  const [selectedBlogId, setSelectedBlogId] = useState<string | number | undefined>(undefined);
  const [supportModalVisible, setSupportModalVisible] = useState(false);
  const [showHeaderSearch, setShowHeaderSearch] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const listRef = useRef<FlatList<HomeSectionItem> | null>(null);

  const { isBangla } = useLanguage();
  const { streakDays, dailyMinutesSpent, dailyGoalMinutes } = useGamification();
  const dailyTargetMinutes = dailyGoalMinutes && dailyGoalMinutes > 0 ? dailyGoalMinutes : 30;
  const currentGoalPercent = Math.min(
    100,
    Math.round((dailyMinutesSpent / dailyTargetMinutes) * 100)
  );
  const isGoalAchieved = currentGoalPercent >= 100;

  const {
    courses,
    isLoadingCourses,
    coursesError,
    refreshCourses,
    setSelectedCategory,
    setSearchQuery,
    userProgress,
    bookmarks,
    getCourseProgressPercentage,
    recordSearchKeyword,
    getRecommendedCourses,
    banners,
    partnerLogos,
    homeFeatures,
    specialBundles,
    studentTestimonials,
    appRemoteConfig,
    refreshBranding,
    blogPosts,
  } = useLearning();

  const { subscriptionTier } = useSaaS();
  const { user, isAuthenticated, isGuest, setAuthModalVisible } = useAuth();

  const bookmarkSet = useMemo(() => new Set(bookmarks), [bookmarks]);

  useEffect(() => {
    setAvatarError(false);
  }, [user?.avatar]);

  const dashboard = useHomeDashboard({
    courses,
    userProgress,
    getCourseProgressPercentage,
    getRecommendedCourses,
    setSelectedCategory,
    setSearchQuery,
    isBangla,
    streakDays,
    user,
    onNavigateToCourse,
    onNavigateTab,
    onOpenSubscription,
  });

  const handleSelectBlogPost = useCallback((post: WpPost) => {
    setSelectedBlogId(post.id);
    setBlogModalVisible(true);
  }, []);

  const handleScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetY = event.nativeEvent.contentOffset.y;
    setIsScrolled((prev) => (offsetY > 8 ? (prev ? prev : true) : prev ? false : prev));
    setShowHeaderSearch((prev) => (offsetY > 140 ? (prev ? prev : true) : prev ? false : prev));
    setShowScrollTop((prev) => (offsetY > 480 ? (prev ? prev : true) : prev ? false : prev));
  }, []);

  const handleRefresh = useCallback(() => {
    triggerHaptic('light');
    refreshCourses();
    refreshBranding(true);
  }, [refreshCourses, refreshBranding]);

  const sections = useMemo<HomeSectionItem[]>(() => {
    const items: HomeSectionItem[] = [
      { key: 'greeting', type: 'greeting' },
      { key: 'search', type: 'search' },
      { key: 'hero', type: 'hero' },
      { key: 'flashSale', type: 'flashSale' },
    ];

    if (courses.length === 0) {
      items.push({ key: 'coursesStatus', type: 'coursesStatus' });
    } else if (dashboard.categoryRows.length > 0) {
      const firstRow = dashboard.categoryRows[0];
      items.push({
        key: `cat-${firstRow.isRecommendationRow ? 'rec-' : ''}${firstRow.title}`,
        type: 'categoryRow',
        row: firstRow,
      });
    }

    items.push(
      { key: 'partners', type: 'partners' },
      { key: 'bundles', type: 'bundles' },
      { key: 'thriveGen', type: 'thriveGen' },
      { key: 'features', type: 'features' },
      { key: 'quickNav', type: 'quickNav' }
    );

    if (courses.length > 0 && dashboard.categoryRows.length > 1) {
      for (const row of dashboard.categoryRows.slice(1)) {
        items.push({
          key: `cat-${row.isRecommendationRow ? 'rec-' : ''}${row.title}`,
          type: 'categoryRow',
          row,
        });
      }
    }

    items.push(
      { key: 'blog', type: 'blog' },
      { key: 'testimonials', type: 'testimonials' },
      { key: 'aboutCard', type: 'aboutCard' }
    );
    return items;
  }, [courses.length, dashboard.categoryRows]);

  const renderSection = useCallback(
    ({ item }: { item: HomeSectionItem }) => {
      switch (item.type) {
        case 'greeting':
          return (
            <HomeGreetingCard
              colors={colors}
              isDark={isDark}
              isTablet={isTablet}
              isBangla={isBangla}
              isAuthenticated={isAuthenticated}
              isGuest={isGuest}
              user={user}
              avatarError={avatarError}
              setAvatarError={setAvatarError}
              setAuthModalVisible={setAuthModalVisible}
              subscriptionTier={subscriptionTier}
              streakDays={streakDays}
              dailyMinutesSpent={dailyMinutesSpent}
              dailyTargetMinutes={dailyTargetMinutes}
              currentGoalPercent={currentGoalPercent}
              isGoalAchieved={isGoalAchieved}
              greetingInfo={dashboard.greetingInfo}
              learnerDisplayName={dashboard.learnerDisplayName}
              greetingSubtitleText={dashboard.greetingSubtitleText}
              onNavigateTab={onNavigateTab}
            />
          );
        case 'search':
          return (
            <SearchSpotlightBar
              hideSearchBox
              onPress={() => onOpenSearch && onOpenSearch()}
              onSelectTag={(query) => {
                recordSearchKeyword(query);
                setSelectedCategory('all');
                setSearchQuery(query);
                onNavigateTab('Courses');
              }}
            />
          );
        case 'quickNav':
          return (
            <HomeQuickNavPills
              onOpenCareerTrack={() => {
                setSearchQuery('');
                setSelectedCategory('career-track');
                onNavigateTab('Courses');
              }}
              onOpenThriveGen={() => {
                setSearchQuery('');
                setSelectedCategory('thrive-gen');
                onNavigateTab('Courses');
              }}
              onOpenBundles={dashboard.handleViewAllBundles}
              onOpenBlog={() => setBlogModalVisible(true)}
              onOpenSubscription={onOpenSubscription}
              onOpenWorkshops={() => onNavigateTab('Workshops')}
              onOpenAbout={() => {
                setAboutInitialTab('overview');
                setAboutModalVisible(true);
              }}
              onOpenContact={() => setSupportModalVisible(true)}
            />
          );
        case 'hero':
          return (
            <HeroCarousel
              slides={banners}
              onSelectSlide={dashboard.handleSelectSlide}
              onOpenSubscription={onOpenSubscription}
              isFocused={isHomeFocused}
            />
          );
        case 'flashSale':
          return (
            <FlashSaleBanner
              sale={appRemoteConfig?.flash_sale}
              onPress={() => onNavigateTab('Courses')}
              isFocused={isHomeFocused}
            />
          );
        case 'partners':
          return <PartnerLogoMarquee logos={partnerLogos} isFocused={isHomeFocused} />;
        case 'features':
          return (
            <HomeFeatureGrid
              features={homeFeatures}
              onSelectFeature={dashboard.handleSelectFeature}
            />
          );
        case 'bundles':
          return (
            <SpecialBundlesCarousel
              bundles={specialBundles}
              onSelectBundle={dashboard.handleSelectSpecialBundle}
              onViewAllBundles={dashboard.handleViewAllBundles}
            />
          );
        case 'thriveGen':
          return (
            <ThriveGenHub
              onSelectCourse={dashboard.handleSelectThriveGenCourse}
              onExploreAllThriveGen={() => {
                setSearchQuery('');
                setSelectedCategory('thrive-gen');
                onNavigateTab('Courses');
              }}
            />
          );
        case 'coursesStatus':
          if (isLoadingCourses && courses.length === 0) {
            return (
              <View style={{ paddingHorizontal: 16, marginTop: 14 }}>
                <CourseCardSkeleton />
                <CourseCardSkeleton />
              </View>
            );
          }
          if (!isLoadingCourses && coursesError && courses.length === 0) {
            return (
              <StateView
                mode="error"
                title={isBangla ? 'কোর্স লোড করা যায়নি' : 'Could not load courses'}
                message={coursesError}
                primaryActionLabel={isBangla ? 'আবার চেষ্টা করুন' : 'Retry'}
                onPrimaryAction={refreshCourses}
                compact
              />
            );
          }
          return null;
        case 'categoryRow':
          return (
            <CategoryRow
              title={item.row.title}
              subtitle={item.row.subtitle}
              courses={item.row.courses}
              isRecommendationRow={Boolean(item.row.isRecommendationRow)}
              recommendationId={item.row.recommendationId}
              recommendationSource={item.row.recommendationSource}
              bookmarkSet={bookmarkSet}
              userProgress={userProgress}
              getCourseProgressPercentage={getCourseProgressPercentage}
              onNavigateToCourse={onNavigateToCourse}
              onNavigateTab={onNavigateTab}
              colors={colors}
            />
          );
        case 'blog':
          return (
            <HomeBlogInsightsFeed
              posts={blogPosts}
              onSelectPost={handleSelectBlogPost}
              onViewAllPosts={() => setBlogModalVisible(true)}
            />
          );
        case 'testimonials':
          return <HomeTestimonialsCarousel testimonials={studentTestimonials} />;
        case 'aboutCard':
          return (
            <View style={styles.section}>
              <View
                style={[
                  styles.gatewayCard,
                  { backgroundColor: colors.surfaceCard, borderColor: colors.border },
                ]}
              >
                <View style={styles.gatewayHeaderRow}>
                  <View style={[styles.gatewayIconWrap, { backgroundColor: colors.primaryLight }]}>
                    <Ionicons name="information-circle-outline" size={20} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[typography.h4, { color: colors.text }]}>
                      {isBangla
                        ? 'থ্রাইভিং স্কিলস পরিচিতি ও ইকোসিস্টেম'
                        : 'About Thriving Skills & Ecosystem'}
                    </Text>
                    <Text
                      style={[typography.bodySmall, { color: colors.textMuted }]}
                      numberOfLines={2}
                    >
                      {isBangla
                        ? 'আমাদের মিশন, ভিশন, ফ্যাকাল্টি ও পার্টনারশিপ সম্পর্কে জানুন।'
                        : 'Learn about our mission, executive faculty, corporate partners, and university MoUs.'}
                    </Text>
                  </View>
                </View>
                <View style={styles.gatewayActionsRow}>
                  <SpringPressable
                    style={[
                      styles.gatewaySecondaryBtn,
                      {
                        backgroundColor: colors.surfaceSubtle,
                        borderColor: colors.border,
                        flex: 1,
                      },
                    ]}
                    onPress={() => {
                      setAboutInitialTab('overview');
                      setAboutModalVisible(true);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="About Thriving Skills"
                  >
                    <Ionicons name="information-circle-outline" size={16} color={colors.text} />
                    <Text style={[typography.button, { color: colors.text }]} numberOfLines={1}>
                      {isBangla ? 'আমাদের সম্পর্কে বিস্তারিত জানুন →' : 'Explore About TSL →'}
                    </Text>
                  </SpringPressable>
                </View>
              </View>
            </View>
          );
        default:
          return null;
      }
    },
    [
      colors,
      isDark,
      isTablet,
      isBangla,
      isAuthenticated,
      isGuest,
      user,
      avatarError,
      setAuthModalVisible,
      subscriptionTier,
      streakDays,
      dailyMinutesSpent,
      dailyTargetMinutes,
      currentGoalPercent,
      isGoalAchieved,
      dashboard,
      onNavigateTab,
      onOpenSearch,
      recordSearchKeyword,
      setSelectedCategory,
      setSearchQuery,
      onOpenSubscription,
      banners,
      isHomeFocused,
      appRemoteConfig?.flash_sale,
      partnerLogos,
      homeFeatures,
      specialBundles,
      isLoadingCourses,
      courses.length,
      coursesError,
      refreshCourses,
      bookmarkSet,
      userProgress,
      getCourseProgressPercentage,
      onNavigateToCourse,
      blogPosts,
      handleSelectBlogPost,
      studentTestimonials,
    ]
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Header
        isScrolled={isScrolled}
        showSearch
        onOpenSearch={onOpenSearch}
        onOpenSubscription={onOpenSubscription}
        onOpenNotifications={onOpenNotifications}
        onOpenYouTube={onOpenYouTube}
        onOpenDrawer={onOpenDrawer}
        onOpenSupport={onOpenSupport}
        onOpenOfflineContent={() => onNavigateTab('MyLearning')}
      />

      <FlatList
        ref={listRef}
        data={sections}
        keyExtractor={(item) => item.key}
        renderItem={renderSection}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          containerClampStyle,
          { paddingBottom: Math.max(insets.bottom, 16) + 84 },
        ]}
        onScroll={handleScroll}
        scrollEventThrottle={64}
        initialNumToRender={4}
        maxToRenderPerBatch={3}
        windowSize={5}
        removeClippedSubviews={Platform.OS === 'android'}
        updateCellsBatchingPeriod={50}
        refreshControl={
          <RefreshControl
            refreshing={isLoadingCourses}
            onRefresh={handleRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      />

      {aboutModalVisible && (
        <AboutTSLModal
          visible
          onClose={() => setAboutModalVisible(false)}
          initialTab={aboutInitialTab}
          onNavigateTab={onNavigateTab}
        />
      )}
      {blogModalVisible && (
        <BlogModal
          visible
          initialPostId={selectedBlogId}
          onClose={() => {
            setBlogModalVisible(false);
            setSelectedBlogId(undefined);
          }}
        />
      )}
      {supportModalVisible && (
        <SupportContactModal visible onClose={() => setSupportModalVisible(false)} />
      )}
      <ScrollToTopPill
        visible={showScrollTop}
        onPress={() => listRef.current?.scrollToOffset({ offset: 0, animated: true })}
        bottomOffset={16}
      />
    </View>
  );
});
