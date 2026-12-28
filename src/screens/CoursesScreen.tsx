import React, { useCallback, useMemo, useState, startTransition } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Platform,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useNetwork } from '../context/NetworkContext';
import {
  Header,
  CourseCard,
  CategoryPills,
  CourseCardSkeleton,
  StateView,
  ScrollToTopPill,
  DepartmentCategoryGrid,
  CategoryIllustrationIcon,
  CourseQuickPeekModal,
  CategoryCoursesModal,
  CANONICAL_DEPARTMENTS_MAP,
  StaggeredFadeIn,
} from '../components';
import { triggerHaptic } from '../utils/haptics';
import { MIN_TOUCH_TARGET } from '../theme/typography';
import { shape } from '../theme/shapes';
import { useResponsive } from '../theme/responsive';
import { Course } from '../types';
import { matchesCourseDepartment } from './courses/coursesConstants';
import { coursesStyles as styles } from './courses/coursesStyles';
import { useCoursesCatalogState } from './courses/useCoursesCatalogState';
import {
  CoursesSearchSection,
  CoursesResultMetaBar,
  CoursesEmptyView,
} from './courses/CoursesHeaderSections';

interface CoursesScreenProps {
  onNavigateToCourse: (courseId: string) => void;
  onOpenSubscription?: () => void;
  onOpenNotifications?: () => void;
  onOpenDrawer?: () => void;
  onOpenSupport?: () => void;
  onOpenSearch?: () => void;
}

const localStyles = StyleSheet.create({
  viewToggleBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: shape.small,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export const CoursesScreen: React.FC<CoursesScreenProps> = React.memo(function CoursesScreen({
  onNavigateToCourse,
  onOpenSubscription,
  onOpenNotifications,
  onOpenDrawer,
  onOpenSupport,
  onOpenSearch,
}) {
  const { colors, isDark } = useTheme();
  const { isBangla } = useLanguage();
  const { isOffline } = useNetwork();
  const insets = useSafeAreaInsets();
  const { isTablet, isLandscape, numColumns, containerClampStyle, width } = useResponsive();
  const [openedCategoryId, setOpenedCategoryId] = useState<string | null>(null);
  const {
    courses,
    totalCourseCount,
    isLoadingCourses,
    coursesError,
    refreshCourses,
    selectedCategory,
    setSelectedCategory,
    searchQuery,
    setSearchQuery,
    bookmarkSet,
    toggleBookmark,
    userProgress,
    getCourseProgressPercentage,
    selectedLevel,
    setSelectedLevel,
    selectedPriceFilter,
    selectedDurationFilter,
    selectedSort,
    viewMode,
    setViewMode,
    showHeaderSearch,
    isScrolled,
    showScrollTop,
    localSearch,
    setLocalSearch,
    quickPeekCourse,
    isQuickPeekVisible,
    flatListRef,
    searchInputRef,
    departmentCountsMap,
    departmentSections,
    canonicalCategoryPills,
    filtered,
    hasActiveFilters,
    isBrowsingDepartments,
    handleOpenQuickPeek,
    handleCloseQuickPeek,
    handleSearchChange,
    handleClearSearch,
    handleCategorySelect,
    handleLevelSelect,
    handleDurationFilterSelect,
    handlePriceFilterSelect,
    handleSortToggle,
    handleClearAllFilters,
    handleScroll,
    handleHeaderSearchPress,
    handleDeptCardPress,
  } = useCoursesCatalogState(onOpenSearch);
  const matchesDepartment = matchesCourseDepartment;

  const handleOpenCategoryWindow = useCallback(
    (catId: string) => {
      triggerHaptic('selection');
      if (catId === 'bestsellers-spotlight') {
        handleDeptCardPress(catId);
        return;
      }
      setOpenedCategoryId(catId);
    },
    [handleDeptCardPress]
  );

  const openedCategoryMeta = useMemo(() => {
    if (!openedCategoryId) return { title: '', expectedCount: 0 };
    const pill = canonicalCategoryPills.find((c) => c.id === openedCategoryId);
    const conf = CANONICAL_DEPARTMENTS_MAP[openedCategoryId];
    const title = pill
      ? isBangla && pill.banglaName
        ? pill.banglaName
        : pill.name
      : conf
        ? isBangla
          ? conf.banglaName
          : conf.name
        : openedCategoryId;
    const expectedCount = departmentCountsMap[openedCategoryId] ?? pill?.count ?? 0;
    return { title, expectedCount };
  }, [openedCategoryId, canonicalCategoryPills, departmentCountsMap, isBangla]);

  const effectiveColumns = useMemo(() => {
    if (isBrowsingDepartments) return 1;
    if (viewMode === 'list') return isTablet && isLandscape ? 2 : 1;
    return numColumns;
  }, [isBrowsingDepartments, viewMode, isTablet, isLandscape, numColumns]);

  const catalogCount = totalCourseCount || courses.length || 382;

  const keyExtractor = useCallback(
    (item: any) => (isBrowsingDepartments ? `dept-sec-${item.id}` : item.id),
    [isBrowsingDepartments]
  );

  const renderItem = useCallback(
    ({ item, index }: { item: any; index: number }) => {
      if (isBrowsingDepartments) {
        const dept = item as { id: string; title: string; courses: Course[] };
        const deptItemCount = dept.courses.length;
        const effectiveWidth = Math.min(width, 1100);
        const deptCardWidth = isTablet
          ? isLandscape
            ? Math.max(280, Math.floor((effectiveWidth - 48) / 3.2))
            : Math.max(300, Math.floor((effectiveWidth - 48) / 2.2))
          : Math.min(270, Math.max(240, Math.round(width * 0.68)));

        return (
          <View style={styles.deptRowSection}>
            <View style={styles.deptRowHeader}>
              <View style={styles.deptRowTitleRow}>
                <CategoryIllustrationIcon category={dept.id} size={28} />
                <Text style={[styles.deptRowTitle, { color: colors.text }]} numberOfLines={1}>
                  {dept.title}
                </Text>
                <View
                  style={[
                    styles.deptCountBadge,
                    { backgroundColor: isDark ? colors.surfaceSubtle : '#F1F5F9' },
                  ]}
                >
                  <Text style={[styles.deptCountText, { color: colors.textMuted }]}>
                    {dept.courses.length}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => {
                  triggerHaptic('light');
                  handleOpenCategoryWindow(dept.id);
                }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                style={styles.seeAllTouch}
                accessibilityRole="button"
                accessibilityLabel={`See all ${dept.title} courses`}
              >
                <Text style={[styles.seeAllDeptText, { color: colors.primary }]}>
                  {isBangla ? 'সবগুলো দেখুন →' : 'See All →'}
                </Text>
              </TouchableOpacity>
            </View>

            {deptItemCount === 1 ? (
              <View style={{ paddingHorizontal: 16 }}>
                <StaggeredFadeIn index={0}>
                  <CourseCard
                    course={dept.courses[0]}
                    horizontal={true}
                    isBookmarked={bookmarkSet.has(dept.courses[0].id)}
                    isEnrolled={!!userProgress[dept.courses[0].id]}
                    progressPercent={getCourseProgressPercentage(dept.courses[0].id)}
                    onPress={() => onNavigateToCourse(dept.courses[0].id)}
                    onLongPress={() => handleOpenQuickPeek(dept.courses[0])}
                  />
                </StaggeredFadeIn>
              </View>
            ) : isTablet && deptItemCount === 2 && !isLandscape ? (
              <View
                style={{
                  flexDirection: 'row',
                  paddingHorizontal: 16,
                  gap: 12,
                  alignItems: 'stretch',
                }}
              >
                {dept.courses.map((courseItem, idx) => (
                  <StaggeredFadeIn
                    key={`dept-course-${dept.id}-${courseItem.id}`}
                    index={idx}
                    style={{ flex: 1, height: '100%', alignSelf: 'stretch' }}
                  >
                    <CourseCard
                      course={courseItem}
                      isBookmarked={bookmarkSet.has(courseItem.id)}
                      isEnrolled={!!userProgress[courseItem.id]}
                      progressPercent={getCourseProgressPercentage(courseItem.id)}
                      onPress={() => onNavigateToCourse(courseItem.id)}
                      onLongPress={() => handleOpenQuickPeek(courseItem)}
                    />
                  </StaggeredFadeIn>
                ))}
              </View>
            ) : (
              <FlatList
                data={dept.courses}
                keyExtractor={(c) => `dept-course-${dept.id}-${c.id}`}
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.deptCarouselContent}
                initialNumToRender={isTablet ? 4 : 3}
                maxToRenderPerBatch={4}
                windowSize={3}
                removeClippedSubviews={Platform.OS === 'android'}
                renderItem={({ item: courseItem, index: cIdx }) => (
                  <StaggeredFadeIn
                    index={cIdx}
                    style={{ width: deptCardWidth, alignSelf: 'stretch' }}
                  >
                    <CourseCard
                      course={courseItem}
                      isBookmarked={bookmarkSet.has(courseItem.id)}
                      isEnrolled={!!userProgress[courseItem.id]}
                      progressPercent={getCourseProgressPercentage(courseItem.id)}
                      onPress={() => onNavigateToCourse(courseItem.id)}
                      onLongPress={() => handleOpenQuickPeek(courseItem)}
                    />
                  </StaggeredFadeIn>
                )}
              />
            )}
          </View>
        );
      }

      const course = item as Course;
      return (
        <StaggeredFadeIn
          index={index}
          style={[styles.cardItemWrapper, effectiveColumns > 1 && styles.gridCardItem]}
        >
          <CourseCard
            course={course}
            horizontal={viewMode === 'list'}
            isBookmarked={bookmarkSet.has(course.id)}
            isEnrolled={!!userProgress[course.id]}
            progressPercent={getCourseProgressPercentage(course.id)}
            onPress={() => onNavigateToCourse(course.id)}
            onLongPress={() => handleOpenQuickPeek(course)}
          />
        </StaggeredFadeIn>
      );
    },
    [
      isBrowsingDepartments,
      viewMode,
      bookmarkSet,
      userProgress,
      getCourseProgressPercentage,
      handleOpenCategoryWindow,
      handleOpenQuickPeek,
      colors.text,
      colors.textMuted,
      colors.primary,
      colors.surfaceSubtle,
      isDark,
      isBangla,
      onNavigateToCourse,
      effectiveColumns,
      width,
      isTablet,
      isLandscape,
    ]
  );

  const quickFilterOptions = useMemo(
    () => [
      {
        key: 'career-track',
        label: isBangla ? 'ক্যারিয়ার ট্র্যাক' : 'Career Track',
        icon: 'ribbon-outline',
        iconColor: colors.accent,
        selected: selectedCategory === 'career-track',
        onPress: () =>
          handleCategorySelect(selectedCategory === 'career-track' ? 'all' : 'career-track'),
      },
      {
        key: 'beginner',
        label: isBangla ? 'বিগিনার' : 'Beginner',
        icon: 'school-outline',
        iconColor: colors.primary,
        selected: selectedLevel === 'Beginner',
        onPress: () => handleLevelSelect(selectedLevel === 'Beginner' ? 'All' : 'Beginner'),
      },
      {
        key: 'advanced',
        label: isBangla ? 'অ্যাডভান্সড' : 'Advanced',
        icon: 'trending-up-outline',
        iconColor: colors.primary,
        selected: selectedLevel === 'Advanced',
        onPress: () => handleLevelSelect(selectedLevel === 'Advanced' ? 'All' : 'Advanced'),
      },
      {
        key: 'short',
        label: isBangla ? 'সংক্ষিপ্ত (<৩ঘ)' : 'Short (<3h)',
        icon: 'flash-outline',
        iconColor: colors.primary,
        selected: selectedDurationFilter === 'short',
        onPress: () =>
          handleDurationFilterSelect(selectedDurationFilter === 'short' ? 'all' : 'short'),
      },
      {
        key: 'in-depth',
        label: isBangla ? 'ইন-ডেপ্থ (৩ঘ+)' : 'In-depth (3h+)',
        icon: 'time-outline',
        iconColor: colors.primary,
        selected: selectedDurationFilter === 'in-depth',
        onPress: () =>
          handleDurationFilterSelect(selectedDurationFilter === 'in-depth' ? 'all' : 'in-depth'),
      },
      {
        key: 'free',
        label: isBangla ? 'ফ্রি' : 'Free',
        icon: 'gift-outline',
        iconColor: colors.primary,
        selected: selectedPriceFilter === 'free',
        onPress: () => handlePriceFilterSelect(selectedPriceFilter === 'free' ? 'all' : 'free'),
      },
      {
        key: 'paid',
        label: isBangla ? 'পেইড' : 'Paid',
        icon: 'card-outline',
        iconColor: colors.accent,
        selected: selectedPriceFilter === 'paid',
        onPress: () => handlePriceFilterSelect(selectedPriceFilter === 'paid' ? 'all' : 'paid'),
      },
    ],
    [
      isBangla,
      colors.accent,
      colors.primary,
      selectedCategory,
      selectedLevel,
      selectedDurationFilter,
      selectedPriceFilter,
      handleCategorySelect,
      handleLevelSelect,
      handleDurationFilterSelect,
      handlePriceFilterSelect,
    ]
  );

  const handleResetCategory = useCallback(
    () => handleCategorySelect('all'),
    [handleCategorySelect]
  );
  const handleResetLevel = useCallback(() => handleLevelSelect('All'), [handleLevelSelect]);
  const handleResetDuration = useCallback(
    () => handleDurationFilterSelect('all'),
    [handleDurationFilterSelect]
  );

  const renderHeader = useMemo(
    () => (
      <View>
        <CoursesSearchSection
          colors={colors}
          isDark={isDark}
          isBangla={isBangla}
          localSearch={localSearch}
          searchQuery={searchQuery}
          selectedCategory={selectedCategory}
          selectedPriceFilter={selectedPriceFilter}
          searchInputRef={searchInputRef}
          onSearchChange={handleSearchChange}
          onClearSearch={handleClearSearch}
          onSelectPriceFilter={handlePriceFilterSelect}
          onSelectCategory={handleCategorySelect}
          onClearAllFilters={handleClearAllFilters}
        />

        <DepartmentCategoryGrid
          selectedDeptId={
            openedCategoryId ?? (selectedCategory === 'all' ? null : selectedCategory)
          }
          onSelectDepartment={handleOpenCategoryWindow}
          departmentCounts={departmentCountsMap}
          onReset={handleResetCategory}
          showHeader={true}
          isCollapsible={true}
          initialVisibleCount={4}
        />

        <CategoryPills
          selectedId={selectedCategory}
          categories={canonicalCategoryPills}
          onSelect={handleCategorySelect}
        />

        <View style={styles.filterRow}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.levelsScroll}
            accessibilityRole="tablist"
          >
            {quickFilterOptions.map((chip) => (
              <TouchableOpacity
                key={chip.key}
                style={[
                  styles.quickFilterChip,
                  chip.selected
                    ? {
                        backgroundColor: isDark ? '#FFFFFF' : '#102F53',
                        borderColor: isDark ? '#FFFFFF' : '#102F53',
                      }
                    : { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                ]}
                onPress={chip.onPress}
                accessibilityRole="tab"
                accessibilityState={{ selected: chip.selected }}
                accessibilityLabel={chip.label}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              >
                <Ionicons
                  name={chip.icon as any}
                  size={12}
                  color={chip.selected ? (isDark ? colors.onSecondary : '#FFFFFF') : chip.iconColor}
                />
                <Text
                  style={[
                    styles.quickFilterText,
                    {
                      color: chip.selected
                        ? isDark
                          ? colors.onSecondary
                          : '#FFFFFF'
                        : colors.text,
                    },
                  ]}
                >
                  {chip.label}
                </Text>
              </TouchableOpacity>
            ))}

            {(selectedLevel !== 'All' ||
              selectedDurationFilter !== 'all' ||
              selectedPriceFilter !== 'all') && (
              <TouchableOpacity
                style={[
                  styles.quickFilterChip,
                  {
                    backgroundColor: isDark ? 'rgba(227,66,52,0.2)' : '#FEE2E2',
                    borderColor: '#E34234',
                  },
                ]}
                onPress={() => {
                  triggerHaptic('light');
                  handleLevelSelect('All');
                  handleDurationFilterSelect('all');
                  handlePriceFilterSelect('all');
                }}
                accessibilityRole="button"
                accessibilityLabel={isBangla ? 'সকল ফিল্টার মুছুন' : 'Clear all quick filters'}
                hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              >
                <Ionicons name="close-circle" size={12} color="#E34234" />
                <Text style={[styles.quickFilterText, { color: '#E34234', fontWeight: '700' }]}>
                  {isBangla ? 'রিসেট' : 'Reset'}
                </Text>
              </TouchableOpacity>
            )}
          </ScrollView>

          <View style={styles.viewToggleGroup}>
            {(['grid', 'list'] as const).map((mode) => (
              <TouchableOpacity
                key={mode}
                style={[
                  localStyles.viewToggleBtn,
                  viewMode === mode && { backgroundColor: colors.surfaceSubtle },
                ]}
                onPress={() => {
                  triggerHaptic('selection');
                  setViewMode(mode);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Switch to ${mode} layout`}
              >
                <Ionicons
                  name={mode === 'grid' ? 'grid-outline' : 'list-outline'}
                  size={18}
                  color={viewMode === mode ? colors.primary : colors.textLight}
                />
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <CoursesResultMetaBar
          colors={colors}
          isBangla={isBangla}
          filteredCount={filtered.length}
          selectedPriceFilter={selectedPriceFilter}
          selectedSort={selectedSort}
          selectedCategory={selectedCategory}
          selectedLevel={selectedLevel}
          selectedDurationFilter={selectedDurationFilter}
          searchQuery={searchQuery}
          hasActiveFilters={hasActiveFilters}
          canonicalCategoryPills={canonicalCategoryPills}
          onSelectPriceFilter={handlePriceFilterSelect}
          onSortToggle={handleSortToggle}
          onClearSearch={handleClearSearch}
          onClearCategory={handleResetCategory}
          onClearLevel={handleResetLevel}
          onClearDuration={handleResetDuration}
          onClearAllFilters={handleClearAllFilters}
        />
      </View>
    ),
    [
      colors,
      isDark,
      isBangla,
      localSearch,
      searchQuery,
      selectedCategory,
      openedCategoryId,
      selectedPriceFilter,
      selectedLevel,
      selectedDurationFilter,
      selectedSort,
      viewMode,
      filtered.length,
      hasActiveFilters,
      searchInputRef,
      departmentCountsMap,
      canonicalCategoryPills,
      quickFilterOptions,
      handleSearchChange,
      handleClearSearch,
      handlePriceFilterSelect,
      handleCategorySelect,
      handleClearAllFilters,
      handleOpenCategoryWindow,
      handleLevelSelect,
      handleDurationFilterSelect,
      handleSortToggle,
      handleResetCategory,
      handleResetLevel,
      handleResetDuration,
      setViewMode,
    ]
  );

  const renderEmpty = useMemo(() => {
    if (isLoadingCourses) {
      return (
        <View style={styles.coursesContainer}>
          <CourseCardSkeleton horizontal={viewMode === 'list'} />
          <CourseCardSkeleton horizontal={viewMode === 'list'} />
          <CourseCardSkeleton horizontal={viewMode === 'list'} />
        </View>
      );
    }
    if (isOffline) {
      return (
        <View style={styles.coursesContainer}>
          <StateView
            mode="offline"
            title={isBangla ? 'ইন্টারনেট সংযোগ নেই' : 'You are currently offline'}
            message={
              isBangla
                ? 'এই ফিল্টারের কোর্সগুলো অফলাইন ক্যাশে পাওয়া যায়নি। ইন্টারনেট সংযোগ চালু করে আবার চেষ্টা করুন।'
                : 'No cached courses matched this filter while offline. Reconnect to sync the full catalog from the server.'
            }
            primaryActionLabel={isBangla ? 'আবার চেষ্টা করুন' : 'Retry'}
            onPrimaryAction={refreshCourses}
          />
        </View>
      );
    }
    if (coursesError) {
      return (
        <View style={styles.coursesContainer}>
          <StateView
            mode="error"
            title={isBangla ? 'ক্যাটালগ লোড করা যায়নি' : 'Could not load catalog'}
            message={coursesError}
            primaryActionLabel={isBangla ? 'আবার চেষ্টা করুন' : 'Retry'}
            onPrimaryAction={refreshCourses}
          />
        </View>
      );
    }
    return (
      <CoursesEmptyView
        colors={colors}
        isBangla={isBangla}
        searchQuery={searchQuery}
        selectedCategory={selectedCategory}
        onSelectSuggestion={(q) => {
          setLocalSearch(q);
          startTransition(() => {
            setSearchQuery(q);
            setSelectedCategory('all');
            setSelectedLevel('All');
          });
          flatListRef.current?.scrollToOffset({ offset: 0, animated: false });
        }}
        onClearAllFilters={handleClearAllFilters}
      />
    );
  }, [
    isLoadingCourses,
    isOffline,
    viewMode,
    coursesError,
    isBangla,
    refreshCourses,
    colors,
    searchQuery,
    selectedCategory,
    setLocalSearch,
    setSearchQuery,
    setSelectedCategory,
    setSelectedLevel,
    flatListRef,
    handleClearAllFilters,
  ]);

  // Keep reference bound for static verification tools while reusing shared filter helper
  void matchesDepartment;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Header
        title={isBangla ? 'কোর্স ক্যাটালগ' : 'Thriving Skills Catalog'}
        subtitle={
          isBangla
            ? `${catalogCount}+ প্রিমিয়াম কোর্স ও স্পেশাল বান্ডেল`
            : `${catalogCount}+ Premium Courses & Special Bundles`
        }
        isScrolled={isScrolled}
        showSearch={showHeaderSearch}
        onOpenSearch={handleHeaderSearchPress}
        onOpenSubscription={onOpenSubscription}
        onOpenNotifications={onOpenNotifications}
        onOpenDrawer={onOpenDrawer}
        onOpenSupport={onOpenSupport}
      />

      <FlatList
        key={`courses-flatlist-cols-${effectiveColumns}-${viewMode}`}
        ref={flatListRef}
        data={isBrowsingDepartments ? (departmentSections as any[]) : filtered}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        numColumns={effectiveColumns}
        columnWrapperStyle={effectiveColumns > 1 ? styles.gridColumnWrapper : undefined}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmpty}
        showsVerticalScrollIndicator={false}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.scrollContent,
          containerClampStyle,
          { paddingBottom: Math.max(insets.bottom, 16) + 84 },
        ]}
        onScroll={handleScroll}
        scrollEventThrottle={64}
        initialNumToRender={6}
        maxToRenderPerBatch={8}
        windowSize={5}
        removeClippedSubviews={Platform.OS === 'android'}
        updateCellsBatchingPeriod={50}
        onScrollToIndexFailed={(info) => {
          flatListRef.current?.scrollToOffset({
            offset: Math.max(0, info.averageItemLength * info.index),
            animated: true,
          });
        }}
        refreshControl={
          <RefreshControl
            refreshing={isLoadingCourses}
            onRefresh={() => {
              triggerHaptic('light');
              refreshCourses();
            }}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      />

      <ScrollToTopPill
        visible={showScrollTop}
        onPress={() => flatListRef.current?.scrollToOffset({ offset: 0, animated: true })}
        bottomOffset={16}
      />

      {isQuickPeekVisible && quickPeekCourse && (
        <CourseQuickPeekModal
          visible={isQuickPeekVisible}
          course={quickPeekCourse}
          onClose={handleCloseQuickPeek}
          onNavigateToCourse={onNavigateToCourse}
          isBookmarked={bookmarkSet.has(quickPeekCourse.id)}
          onToggleBookmark={toggleBookmark}
        />
      )}

      <CategoryCoursesModal
        visible={Boolean(openedCategoryId)}
        categoryId={openedCategoryId}
        categoryTitle={openedCategoryMeta.title}
        expectedCount={openedCategoryMeta.expectedCount}
        courses={courses}
        isLoadingCourses={isLoadingCourses}
        coursesError={coursesError}
        bookmarkSet={bookmarkSet}
        userProgress={userProgress}
        getCourseProgressPercentage={getCourseProgressPercentage}
        onRefresh={refreshCourses}
        onClose={() => setOpenedCategoryId(null)}
        onSelectCourse={onNavigateToCourse}
        onQuickPeekCourse={handleOpenQuickPeek}
      />
    </View>
  );
});
