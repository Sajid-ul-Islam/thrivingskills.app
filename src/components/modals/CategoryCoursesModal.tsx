import React, { useMemo, useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  FlatList,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  Platform,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { useNetwork } from '../../context/NetworkContext';
import { useResponsive } from '../../theme/responsive';
import { MIN_TOUCH_TARGET } from '../../theme/typography';
import { shape } from '../../theme/shapes';
import { triggerHaptic } from '../../utils/haptics';
import { Course } from '../../types';
import { CourseCard } from '../cards/CourseCard';
import { CourseCardSkeleton } from '../common/SkeletonLoader';
import { StateView } from '../common/StateView';
import { CategoryIllustrationIcon } from '../common/CategoryIllustrationIcon';
import { StaggeredFadeIn } from '../common/StaggeredFadeIn';
import { matchesCourseDepartment } from '../../screens/courses/coursesConstants';
import { getCanonicalCareerTrackCourses } from '../../services/site/siteNavigationService';

import { SpringPressable } from '../common/SpringPressable';

interface CategoryCoursesModalProps {
  visible: boolean;
  categoryId: string | null;
  categoryTitle: string;
  expectedCount?: number;
  courses: Course[];
  isLoadingCourses: boolean;
  coursesError: string | null;
  bookmarkSet: Set<string>;
  userProgress: Record<string, any>;
  getCourseProgressPercentage: (courseId: string) => number;
  onRefresh: () => void;
  onClose: () => void;
  onSelectCourse: (courseId: string) => void;
  onQuickPeekCourse?: (course: Course) => void;
}

export const CategoryCoursesModal: React.FC<CategoryCoursesModalProps> = ({
  visible,
  categoryId,
  categoryTitle,
  expectedCount = 0,
  courses,
  isLoadingCourses,
  coursesError,
  bookmarkSet,
  userProgress,
  getCourseProgressPercentage,
  onRefresh,
  onClose,
  onSelectCourse,
  onQuickPeekCourse,
}) => {
  const { colors, isDark } = useTheme();
  const { isBangla } = useLanguage();
  const { isOffline } = useNetwork();
  const insets = useSafeAreaInsets();
  const { isTablet, isLandscape, numColumns, containerClampStyle } = useResponsive();

  const [query, setQuery] = useState('');
  const [priceFilter, setPriceFilter] = useState<'all' | 'free' | 'paid'>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  useEffect(() => {
    if (visible) {
      setQuery('');
      setPriceFilter('all');
    }
  }, [visible, categoryId]);

  const categoryCourses = useMemo(() => {
    if (!categoryId) return [];
    if (categoryId === 'career-track') {
      const tracks = getCanonicalCareerTrackCourses();
      const matched = courses.filter((c) => matchesCourseDepartment(c, 'career-track'));
      const seen = new Set(tracks.map((t) => t.id));
      return [...tracks, ...matched.filter((c) => !seen.has(c.id))];
    }
    return courses.filter(
      (c) =>
        matchesCourseDepartment(c, categoryId) ||
        c.category === categoryId ||
        c.categorySlugs?.some((s) => s === categoryId || s.includes(categoryId))
    );
  }, [categoryId, courses]);

  const displayedCourses = useMemo(() => {
    const q = query.trim().toLowerCase();
    return categoryCourses.filter((course) => {
      if (priceFilter !== 'all') {
        const isFree =
          (!course.price || course.price === 0) && (!course.priceBdt || course.priceBdt === 0);
        if (priceFilter === 'free' && !isFree) return false;
        if (priceFilter === 'paid' && isFree) return false;
      }
      if (q) {
        const hay =
          `${course.title} ${course.subtitle || ''} ${course.instructor?.name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [categoryCourses, priceFilter, query]);

  const effectiveColumns = useMemo(() => {
    if (viewMode === 'list') return isTablet && isLandscape ? 2 : 1;
    return numColumns;
  }, [viewMode, isTablet, isLandscape, numColumns]);

  const hasLocalSubFilters = query.trim().length > 0 || priceFilter !== 'all';
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? 16 : 0);
  const backIconName = Platform.OS === 'ios' ? 'chevron-back' : 'arrow-back';

  const renderEmptyState = () => {
    if (isLoadingCourses) {
      return (
        <View style={styles.emptyWrap}>
          <View
            style={[
              styles.statusBanner,
              {
                backgroundColor: isDark ? colors.surfaceCard : '#EFF6FF',
                borderColor: isDark ? colors.border : '#BFDBFE',
              },
            ]}
          >
            <Ionicons name="cloud-download-outline" size={18} color={colors.primary} />
            <Text style={[styles.statusBannerText, { color: colors.text }]}>
              {isBangla
                ? `"${categoryTitle}" এর কোর্স সার্ভার থেকে লোড হচ্ছে...`
                : `Fetching courses for "${categoryTitle}" from server...`}
            </Text>
          </View>
          <CourseCardSkeleton horizontal={viewMode === 'list'} />
          <CourseCardSkeleton horizontal={viewMode === 'list'} />
          <CourseCardSkeleton horizontal={viewMode === 'list'} />
        </View>
      );
    }

    if (isOffline && categoryCourses.length === 0) {
      return (
        <View style={styles.emptyWrap}>
          <StateView
            mode="offline"
            title={isBangla ? 'ইন্টারনেট সংযোগ নেই' : 'You are currently offline'}
            message={
              isBangla
                ? `"${categoryTitle}" ক্যাটাগরির কোর্সগুলো অফলাইন ক্যাশে সংরক্ষিত নেই। সংযোগ ফিরে পেলে আবার চেষ্টা করুন।`
                : `Courses for "${categoryTitle}" are not cached for offline viewing yet. Reconnect to load them from the server.`
            }
            primaryActionLabel={isBangla ? 'আবার চেষ্টা করুন' : 'Retry'}
            onPrimaryAction={onRefresh}
            secondaryActionLabel={isBangla ? 'ফিরে যান' : 'Back to Categories'}
            onSecondaryAction={onClose}
          />
        </View>
      );
    }

    if (coursesError && categoryCourses.length === 0) {
      return (
        <View style={styles.emptyWrap}>
          <StateView
            mode="error"
            title={isBangla ? 'সার্ভার থেকে কোর্স লোড হয়নি' : 'Could not fetch category courses'}
            message={coursesError}
            primaryActionLabel={isBangla ? 'আবার চেষ্টা করুন' : 'Retry Sync'}
            onPrimaryAction={onRefresh}
            secondaryActionLabel={isBangla ? 'ফিরে যান' : 'Back to Categories'}
            onSecondaryAction={onClose}
          />
        </View>
      );
    }

    if (hasLocalSubFilters && categoryCourses.length > 0) {
      return (
        <View style={styles.emptyWrap}>
          <StateView
            mode="empty"
            title={isBangla ? 'ফিল্টারের সাথে কোনো কোর্স মেলেনি' : 'No matching courses'}
            message={
              isBangla
                ? `"${categoryTitle}" এ আপনার সার্চ বা ফিল্টারের সাথে কোনো কোর্স মেলেনি (${categoryCourses.length}টি কোর্স রয়েছে)।`
                : `No courses in "${categoryTitle}" match your current search or price filter (${categoryCourses.length} available in this category).`
            }
            primaryActionLabel={isBangla ? 'ফিল্টার মুছুন' : 'Clear Search & Filters'}
            onPrimaryAction={() => {
              setQuery('');
              setPriceFilter('all');
            }}
          />
        </View>
      );
    }

    if (expectedCount > 0) {
      return (
        <View style={styles.emptyWrap}>
          <StateView
            mode="empty"
            title={isBangla ? 'কোর্স সিঙ্ক সম্পন্ন হয়নি' : 'Courses not synced yet'}
            message={
              isBangla
                ? `সার্ভারে "${categoryTitle}" ক্যাটাগরিতে ${expectedCount}টি কোর্স তালিকাভুক্ত আছে, তবে সেগুলো এখনো লোকাল ক্যাটালগে লোড হয়নি।`
                : `The server lists ${expectedCount} courses under "${categoryTitle}", but they have not finished syncing to the local catalog yet.`
            }
            primaryActionLabel={isBangla ? 'এখনই সিঙ্ক করুন' : 'Sync Catalog Now'}
            onPrimaryAction={onRefresh}
            secondaryActionLabel={isBangla ? 'ফিরে যান' : 'Back to Categories'}
            onSecondaryAction={onClose}
          />
        </View>
      );
    }

    return (
      <View style={styles.emptyWrap}>
        <StateView
          mode="empty"
          title={isBangla ? 'এই ক্যাটাগরিতে কোনো কোর্স নেই' : 'No courses in this category yet'}
          message={
            isBangla
              ? `"${categoryTitle}" ক্যাটাগরিতে বর্তমানে কোনো প্রকাশিত কোর্স নেই।`
              : `There are currently 0 published courses in "${categoryTitle}".`
          }
          primaryActionLabel={isBangla ? 'সব ক্যাটাগরি দেখুন' : 'Browse Other Categories'}
          onPrimaryAction={onClose}
        />
      </View>
    );
  };

  const countLabel =
    displayedCourses.length > 0
      ? isBangla
        ? `${displayedCourses.length}টি কোর্স`
        : `${displayedCourses.length} ${displayedCourses.length === 1 ? 'Course' : 'Courses'}`
      : isLoadingCourses
        ? isBangla
          ? 'কোর্স লোড হচ্ছে...'
          : 'Fetching courses...'
        : expectedCount > 0
          ? isBangla
            ? `${expectedCount}টি কোর্স (সিঙ্ক প্রয়োজন)`
            : `${expectedCount} listed on server`
          : isBangla
            ? '০টি কোর্স'
            : '0 Courses';

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        {/* Dedicated Category Window Header */}
        <View
          style={[
            styles.header,
            {
              backgroundColor: colors.surface,
              borderBottomColor: colors.borderSubtle,
              paddingTop: topInset + 8,
            },
          ]}
        >
          <TouchableOpacity
            style={[styles.backBtn, { backgroundColor: colors.surfaceSubtle }]}
            onPress={() => {
              triggerHaptic('light');
              onClose();
            }}
            accessibilityRole="button"
            accessibilityLabel={isBangla ? 'ক্যাটাগরিতে ফিরে যান' : 'Back to categories'}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          >
            <Ionicons name={backIconName} size={20} color={colors.text} />
          </TouchableOpacity>

          <View style={styles.headerTitleWrap}>
            {categoryId ? <CategoryIllustrationIcon category={categoryId} size={28} /> : null}
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
                {categoryTitle}
              </Text>
              <Text style={[styles.headerSubtitle, { color: colors.textMuted }]} numberOfLines={1}>
                {countLabel}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.backBtn, { backgroundColor: colors.surfaceSubtle }]}
            onPress={() => {
              triggerHaptic('selection');
              setViewMode((prev) => (prev === 'grid' ? 'list' : 'grid'));
            }}
            accessibilityRole="button"
            accessibilityLabel={viewMode === 'grid' ? 'Switch to list view' : 'Switch to grid view'}
          >
            <Ionicons
              name={viewMode === 'grid' ? 'list-outline' : 'grid-outline'}
              size={19}
              color={colors.primary}
            />
          </TouchableOpacity>
        </View>

        {/* Focused Search & Price Strip */}
        <View style={[styles.controlsBar, { borderBottomColor: colors.borderSubtle }]}>
          <View
            style={[
              styles.searchBar,
              { backgroundColor: colors.surfaceCard, borderColor: colors.border },
            ]}
          >
            <Ionicons name="search" size={16} color={colors.textMuted} />
            <TextInput
              accessibilityLabel="Search courses in category"
              style={[styles.searchInput, { color: colors.text }]}
              placeholder={isBangla ? `${categoryTitle}-এ খুঁজুন...` : `Search in ${categoryTitle}...`}
              placeholderTextColor={colors.textLight}
              value={query}
              onChangeText={setQuery}
            />
            {query.length > 0 && (
              <TouchableOpacity
                onPress={() => setQuery('')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                accessibilityRole="button"
                accessibilityLabel="Clear category search"
              >
                <Ionicons name="close-circle" size={17} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          <View
            style={[
              styles.priceGroup,
              { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
            ]}
            accessibilityRole="tablist"
          >
            {(['all', 'free', 'paid'] as const).map((pf) => {
              const selected = priceFilter === pf;
              const label =
                pf === 'all'
                  ? isBangla
                    ? 'সকল'
                    : 'All'
                  : pf === 'free'
                    ? isBangla
                      ? 'ফ্রি'
                      : 'Free'
                    : isBangla
                      ? 'পেইড'
                      : 'Paid';
              return (
                <SpringPressable
                  key={pf}
                  style={[styles.priceBtn, selected && { backgroundColor: colors.primary }]}
                  onPress={() => {
                    triggerHaptic('selection');
                    setPriceFilter(pf);
                  }}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  accessibilityLabel={label}
                >
                  <Text
                    style={[
                      styles.priceBtnText,
                      { color: selected ? colors.onPrimary : colors.textMuted },
                    ]}
                  >
                    {label}
                  </Text>
                </SpringPressable>
              );
            })}
          </View>
        </View>

        <FlatList
          key={`cat-modal-cols-${effectiveColumns}`}
          data={displayedCourses}
          keyExtractor={(item) => `cat-modal-${item.id}`}
          numColumns={effectiveColumns}
          columnWrapperStyle={effectiveColumns > 1 ? styles.columnWrapper : undefined}
          contentContainerStyle={[
            styles.listContent,
            containerClampStyle,
            { paddingBottom: Math.max(insets.bottom, 24) + 16 },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={isLoadingCourses}
              onRefresh={onRefresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={renderEmptyState()}
          renderItem={({ item, index }) => (
            <StaggeredFadeIn
              index={index}
              style={[styles.cardWrap, effectiveColumns > 1 && styles.gridCardWrap]}
            >
              <CourseCard
                course={item}
                horizontal={viewMode === 'list'}
                isBookmarked={bookmarkSet.has(item.id)}
                isEnrolled={!!userProgress[item.id]}
                progressPercent={getCourseProgressPercentage(item.id)}
                onPress={() => {
                  onClose();
                  onSelectCourse(item.id);
                }}
                onLongPress={onQuickPeekCourse ? () => onQuickPeekCourse(item) : undefined}
              />
            </StaggeredFadeIn>
          )}
        />
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    gap: 10,
  },
  backBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: shape.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  headerSubtitle: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 1,
  },
  controlsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
    borderBottomWidth: 1,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: MIN_TOUCH_TARGET,
    borderRadius: shape.medium,
    borderCurve: 'continuous',
    borderWidth: 1,
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 0,
  },
  priceGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: shape.medium,
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: 3,
  },
  priceBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: shape.small,
    borderCurve: 'continuous',
    minHeight: 34,
    justifyContent: 'center',
  },
  priceBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  listContent: {
    paddingTop: 14,
    paddingHorizontal: 14,
    flexGrow: 1,
  },
  columnWrapper: {
    gap: 12,
  },
  cardWrap: {
    marginBottom: 12,
  },
  gridCardWrap: {
    flex: 1,
  },
  emptyWrap: {
    paddingVertical: 16,
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: shape.medium,
    borderCurve: 'continuous',
    borderWidth: 1,
    marginBottom: 14,
  },
  statusBannerText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
});
