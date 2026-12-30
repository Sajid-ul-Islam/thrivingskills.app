import React from 'react';
import { View, Text, StyleSheet, StyleProp, ViewStyle, Pressable, Platform } from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Course } from '../../types';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { useLearningActions } from '../../context/LearningContext';
import { useFeedbackActions } from '../../context/FeedbackContext';
import { getSafeImageSource } from '../../utils/imageUtils';
import { triggerHaptic } from '../../utils/haptics';

const FALLBACK_ICON = require('../../../assets/icon.png');

export interface CourseCardProps {
  course: Course;
  onPress: () => void;
  onLongPress?: () => void;
  horizontal?: boolean;
  isBookmarked?: boolean;
  isEnrolled?: boolean;
  progressPercent?: number;
  style?: StyleProp<ViewStyle>;
}

const CourseCardComponent: React.FC<CourseCardProps> = ({
  course,
  onPress,
  onLongPress,
  horizontal = false,
  isBookmarked: propIsBookmarked,
  isEnrolled: propIsEnrolled,
  progressPercent: propProgressPercent,
  style,
}) => {
  const { colors } = useTheme();
  const { isBangla } = useLanguage();
  const { toggleBookmark } = useLearningActions();
  const { showToast } = useFeedbackActions();

  const [thumbError, setThumbError] = React.useState(false);

  React.useEffect(() => {
    setThumbError(false);
  }, [course.thumbnail]);

  const safeSource = getSafeImageSource(course.thumbnail, FALLBACK_ICON);
  const imageSource =
    thumbError || !course.thumbnail
      ? FALLBACK_ICON
      : typeof safeSource === 'object' && safeSource !== null && 'uri' in safeSource
        ? { ...safeSource, cache: 'force-cache' as const }
        : safeSource;

  const bookmarked = propIsBookmarked ?? false;
  const isEnrolled = propIsEnrolled ?? false;
  const progressPercent = propProgressPercent ?? 0;

  const handleToggleBookmark = () => {
    const wasBookmarked = bookmarked;
    toggleBookmark(course.id);
    showToast({
      message: wasBookmarked
        ? isBangla
          ? `"${course.title}" সংরক্ষিত তালিকা থেকে মুছে ফেলা হয়েছে`
          : `Removed "${course.title}" from Saved`
        : isBangla
          ? `"${course.title}" আমার লার্নিং-এ সংরক্ষিত হয়েছে`
          : `Saved "${course.title}" to My Learning`,
      type: wasBookmarked ? 'info' : 'success',
      actionLabel: wasBookmarked ? (isBangla ? 'বাতিল' : 'Undo') : undefined,
      onAction: wasBookmarked ? () => toggleBookmark(course.id) : undefined,
    });
  };

  const bdtPrice = course.priceBdt || (course.price > 0 ? Math.round(course.price * 120) : 0);
  const origBdtPrice =
    course.originalPriceBdt ||
    (course.originalPrice && course.originalPrice > course.price
      ? Math.round(course.originalPrice * 120)
      : 0);
  const isFreeCourse =
    (!course.price || course.price === 0) && (!course.priceBdt || course.priceBdt === 0);

  // Authentic star rating & learner counts only (hidden when unavailable)
  const numericRating =
    typeof course.rating === 'number' && course.rating > 0 ? course.rating : null;
  const formattedRating = numericRating !== null ? Number(numericRating).toFixed(1) : null;
  const hasReviewsCount = typeof course.reviewsCount === 'number' && course.reviewsCount > 0;

  const rawEnrolled =
    typeof course.enrolledCount === 'number' && course.enrolledCount > 0
      ? course.enrolledCount
      : null;
  const formattedEnrolled =
    rawEnrolled !== null
      ? rawEnrolled >= 1000
        ? `${(rawEnrolled / 1000).toFixed(1)}k`
        : `${rawEnrolled}`
      : null;
  const hasStats = formattedRating !== null || formattedEnrolled !== null;

  // Red discount percentage (-33% OFF)
  const discountPercent =
    origBdtPrice > bdtPrice && origBdtPrice > 0
      ? Math.round(((origBdtPrice - bdtPrice) / origBdtPrice) * 100)
      : course.originalPrice > course.price && course.originalPrice > 0
        ? Math.round(((course.originalPrice - course.price) / course.originalPrice) * 100)
        : 0;

  if (horizontal) {
    return (
      <View
        style={[
          styles.horizontalCard,
          {
            backgroundColor: colors.surfaceCard,
            borderColor: colors.border,
            shadowColor: colors.cardShadow,
          },
          style,
        ]}
      >
        <Pressable
          style={({ pressed }) => [styles.horizontalCardBody, pressed && { opacity: 0.92 }]}
          onPress={onPress}
          onLongPress={
            onLongPress
              ? () => {
                  triggerHaptic('medium');
                  onLongPress();
                }
              : undefined
          }
          accessibilityRole="button"
          accessibilityLabel={`${course.title} by ${course.instructor?.name || 'Thriving Skills'}`}
        >
          <View style={[styles.horizontalThumbWrapper, { backgroundColor: colors.surfaceSubtle }]}>
            <Image
              source={imageSource}
              style={styles.horizontalThumb}
              contentFit={thumbError || !course.thumbnail ? 'contain' : 'cover'}
              cachePolicy="memory-disk"
              transition={Platform.OS === 'ios' ? 150 : 0}
              recyclingKey={course.id}
              accessible={false}
              onError={() => setThumbError(true)}
            />
            <View style={styles.horizontalBadgeRow}>
              {course.badge && (
                <View
                  style={[styles.horizontalBadgeTag, { backgroundColor: colors.badgeBackground }]}
                >
                  <Text
                    style={[styles.horizontalBadgeText, { color: colors.badgeText }]}
                    numberOfLines={1}
                    ellipsizeMode="tail"
                  >
                    {course.badge}
                  </Text>
                </View>
              )}
              {discountPercent > 0 && (
                <View style={[styles.horizontalDiscountTag, { backgroundColor: '#E34234' }]}>
                  <Text style={styles.horizontalDiscountText}>-{discountPercent}%</Text>
                </View>
              )}
            </View>
          </View>
          <View style={styles.horizontalContent}>
            <Text
              style={[
                styles.horizontalCardTitle,
                { color: colors.text, lineHeight: isBangla ? 21 : 19 },
              ]}
              numberOfLines={2}
            >
              {course.title}
            </Text>
            <Text style={[styles.instructorName, { color: colors.textMuted }]} numberOfLines={1}>
              {course.instructor?.name || 'Thriving Skills Instructor'}
            </Text>

            {hasStats && (
              <View style={styles.statsRow}>
                {formattedRating !== null && (
                  <View
                    style={[
                      styles.ratingBadge,
                      {
                        backgroundColor: colors.surfaceSubtle,
                      },
                    ]}
                  >
                    <Ionicons name="star" size={11.5} color={colors.starColor} />
                    <Text style={[styles.ratingNumber, { color: colors.text }]}>
                      {formattedRating}
                    </Text>
                  </View>
                )}
                {formattedRating !== null && formattedEnrolled !== null && (
                  <Text style={[styles.dotSeparator, { color: colors.textMuted }]}>•</Text>
                )}
                {formattedEnrolled !== null && (
                  <View style={styles.enrolledBadge}>
                    <Ionicons name="people-outline" size={12} color={colors.textMuted} />
                    <Text
                      style={[styles.enrolledText, { color: colors.textMuted }]}
                      numberOfLines={1}
                    >
                      {formattedEnrolled} {isBangla ? 'শিক্ষার্থী' : 'learners'}
                    </Text>
                  </View>
                )}
              </View>
            )}

            {isEnrolled ? (
              <View style={styles.progressContainer}>
                <View style={[styles.progressBarTrack, { backgroundColor: colors.surfaceSubtle }]}>
                  <View
                    style={[
                      styles.progressBarFill,
                      { backgroundColor: colors.primary, width: `${progressPercent}%` },
                    ]}
                  />
                </View>
                <Text style={[styles.progressLabel, { color: colors.primary }]}>
                  {progressPercent}% Complete
                </Text>
              </View>
            ) : (
              <View style={styles.priceRow}>
                <Text style={[styles.currentPrice, { color: colors.primary }]}>
                  {isFreeCourse
                    ? isBangla
                      ? 'বিনামূল্যে'
                      : 'Free'
                    : `৳ ${bdtPrice.toLocaleString('en-US')}`}
                </Text>
                {origBdtPrice > bdtPrice && (
                  <Text style={[styles.originalPrice, { color: colors.textMuted }]}>
                    ৳ {origBdtPrice.toLocaleString('en-US')}
                  </Text>
                )}
              </View>
            )}
          </View>
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            styles.bookmarkBtn,
            { backgroundColor: colors.surfaceSubtle },
            pressed && { opacity: 0.7 },
          ]}
          onPress={handleToggleBookmark}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole="button"
          accessibilityLabel={bookmarked ? 'Remove bookmark' : 'Save course bookmark'}
        >
          <Ionicons
            name={bookmarked ? 'bookmark' : 'bookmark-outline'}
            size={18}
            color={bookmarked ? colors.primary : colors.textMuted}
          />
        </Pressable>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surfaceCard,
          borderColor: colors.border,
          shadowColor: colors.cardShadow,
        },
        style,
      ]}
    >
      <Pressable
        style={({ pressed }) => [styles.cardPressable, pressed && { opacity: 0.92 }]}
        onPress={onPress}
        onLongPress={
          onLongPress
            ? () => {
                triggerHaptic('medium');
                onLongPress();
              }
            : undefined
        }
        accessibilityRole="button"
        accessibilityLabel={`${course.title} by ${course.instructor?.name || 'Thriving Skills'}`}
      >
        <View style={[styles.thumbWrapper, { backgroundColor: colors.surfaceSubtle }]}>
          <Image
            source={imageSource}
            style={styles.thumbnail}
            contentFit={thumbError || !course.thumbnail ? 'contain' : 'cover'}
            cachePolicy="memory-disk"
            transition={Platform.OS === 'ios' ? 150 : 0}
            recyclingKey={course.id}
            accessible={false}
            onError={() => setThumbError(true)}
          />
        </View>

        <View style={styles.content}>
          {(course.badge || discountPercent > 0) && (
            <View style={styles.badgeRow}>
              {course.badge && (
                <View style={[styles.badgeTag, { backgroundColor: colors.badgeBackground }]}>
                  <Text
                    style={[styles.badgeText, { color: colors.badgeText }]}
                    numberOfLines={1}
                    ellipsizeMode="tail"
                  >
                    {course.badge}
                  </Text>
                </View>
              )}
              {discountPercent > 0 && (
                <View style={[styles.discountTag, { backgroundColor: '#E34234' }]}>
                  <Text style={styles.discountTagText}>-{discountPercent}% OFF</Text>
                </View>
              )}
            </View>
          )}
          <View style={styles.topInfo}>
            <View style={[styles.titleContainer, { minHeight: isBangla ? 46 : 42 }]}>
              <Text
                style={[
                  styles.cardTitle,
                  {
                    color: colors.text,
                    lineHeight: isBangla ? 23 : 21,
                  },
                ]}
                numberOfLines={2}
              >
                {course.title}
              </Text>
            </View>
            <View style={styles.instructorContainer}>
              <Text style={[styles.instructorName, { color: colors.textMuted }]} numberOfLines={1}>
                {course.instructor?.name || 'Thriving Skills Instructor'}
                {course.instructor?.company ? ` • ${course.instructor.company}` : ''}
              </Text>
            </View>

            {hasStats && (
              <View style={styles.statsRow}>
                {formattedRating !== null && (
                  <View
                    style={[
                      styles.ratingBadge,
                      {
                        backgroundColor: colors.surfaceSubtle,
                      },
                    ]}
                  >
                    <Ionicons name="star" size={12} color={colors.starColor} />
                    <Text style={[styles.ratingNumber, { color: colors.text }]}>
                      {formattedRating}
                    </Text>
                    {hasReviewsCount && (
                      <Text style={[styles.reviewsCount, { color: colors.textMuted }]}>
                        ({course.reviewsCount})
                      </Text>
                    )}
                  </View>
                )}
                {formattedRating !== null && formattedEnrolled !== null && (
                  <Text style={[styles.dotSeparator, { color: colors.textMuted }]}>•</Text>
                )}
                {formattedEnrolled !== null && (
                  <View style={styles.enrolledBadge}>
                    <Ionicons name="people-outline" size={12} color={colors.textMuted} />
                    <Text
                      style={[styles.enrolledText, { color: colors.textMuted }]}
                      numberOfLines={1}
                    >
                      {formattedEnrolled} {isBangla ? 'শিক্ষার্থী' : 'learners'}
                    </Text>
                  </View>
                )}
              </View>
            )}
          </View>

          {isEnrolled ? (
            <View style={styles.progressContainer}>
              <View style={[styles.progressBarTrack, { backgroundColor: colors.surfaceSubtle }]}>
                <View
                  style={[
                    styles.progressBarFill,
                    { backgroundColor: colors.primary, width: `${progressPercent}%` },
                  ]}
                />
              </View>
              <View style={styles.progressRow}>
                <Text style={[styles.progressLabel, { color: colors.primary }]}>
                  {progressPercent}% Complete
                </Text>
                <Text style={[styles.continueText, { color: colors.primary }]}>Resume →</Text>
              </View>
            </View>
          ) : (
            <View style={styles.cardFooter}>
              <View style={styles.priceRow}>
                <Text style={[styles.currentPrice, { color: colors.primary }]}>
                  {isFreeCourse
                    ? isBangla
                      ? 'বিনামূল্যে'
                      : 'Free'
                    : `৳ ${bdtPrice.toLocaleString('en-US')}`}
                </Text>
                {origBdtPrice > bdtPrice && (
                  <Text style={[styles.originalPrice, { color: colors.textMuted }]}>
                    ৳ {origBdtPrice.toLocaleString('en-US')}
                  </Text>
                )}
              </View>
              <View style={[styles.certBadge, { backgroundColor: colors.surfaceSubtle }]}>
                <Ionicons name="ribbon-outline" size={13} color={colors.primary} />
                <Text style={[styles.certText, { color: colors.textMuted }]} numberOfLines={1}>
                  {isBangla ? 'সনদ' : 'Certificate'}
                </Text>
              </View>
            </View>
          )}
        </View>
      </Pressable>

      <Pressable
        style={({ pressed }) => [
          styles.floatingBookmark,
          { backgroundColor: 'rgba(0,0,0,0.72)' },
          pressed && { opacity: 0.7 },
        ]}
        onPress={handleToggleBookmark}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        accessibilityRole="button"
        accessibilityLabel={bookmarked ? 'Remove bookmark' : 'Save course bookmark'}
      >
        <Ionicons
          name={bookmarked ? 'bookmark' : 'bookmark-outline'}
          size={16}
          color={bookmarked ? '#E34234' : '#FFFFFF'}
        />
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    flex: 1,
    height: '100%',
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 16,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  cardPressable: {
    flex: 1,
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
  },
  thumbWrapper: {
    position: 'relative',
    width: '100%',
    aspectRatio: 4 / 3,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0, 0, 0, 0.08)',
    overflow: 'hidden',
  },
  thumbnail: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
    marginBottom: 6,
  },
  discountTag: {
    paddingHorizontal: 7,
    paddingVertical: 3.5,
    borderRadius: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 3,
  },
  discountTagText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  enrolledBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
  },
  enrolledText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  horizontalBadgeRow: {
    position: 'absolute',
    top: 6,
    left: 6,
    zIndex: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: 96,
  },
  horizontalDiscountTag: {
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 4,
  },
  horizontalDiscountText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  badgeTag: {
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 6,
    maxWidth: 120,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  floatingBookmark: {
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 10,
    elevation: 4,
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    padding: 16,
    paddingTop: 13,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
  },
  topInfo: {
    flexShrink: 0,
  },
  titleContainer: {
    minHeight: 42,
    justifyContent: 'flex-start',
    marginBottom: 4,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  instructorContainer: {
    minHeight: 16,
    marginBottom: 8,
    justifyContent: 'center',
  },
  instructorName: {
    fontSize: 12,
    lineHeight: 16,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    minHeight: 20,
    rowGap: 4,
    marginBottom: 12,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3.5,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    flexShrink: 0,
  },
  ratingNumber: {
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  reviewsCount: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  dotSeparator: {
    marginHorizontal: 6,
    flexShrink: 0,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    minHeight: 38,
    rowGap: 6,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(150, 150, 150, 0.2)',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    flex: 1,
    minWidth: 80,
    gap: 6,
  },
  currentPrice: {
    fontSize: 16,
    fontWeight: '900',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.3,
  },
  originalPrice: {
    fontSize: 12,
    textDecorationLine: 'line-through',
    fontVariant: ['tabular-nums'],
  },
  certBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 4,
  },
  certText: {
    fontSize: 11,
    fontWeight: '500',
  },
  progressContainer: {
    minHeight: 38,
    justifyContent: 'center',
    paddingTop: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(150, 150, 150, 0.2)',
  },
  progressBarTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 6,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  continueText: {
    fontSize: 12,
    fontWeight: '700',
  },

  // Horizontal Card
  horizontalCard: {
    flexDirection: 'row',
    minHeight: 112,
    borderRadius: 18,
    borderCurve: 'continuous',
    borderWidth: 1,
    overflow: 'hidden',
    marginBottom: 12,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
    position: 'relative',
  },
  horizontalCardBody: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    padding: 12,
    alignItems: 'center',
  },
  horizontalThumbWrapper: {
    position: 'relative',
    width: 104,
    height: 78,
    borderRadius: 12,
    borderCurve: 'continuous',
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0, 0, 0, 0.08)',
    flexShrink: 0,
  },
  horizontalThumb: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
    resizeMode: 'cover',
  },
  horizontalBadgeTag: {
    maxWidth: 72,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 4,
  },
  horizontalBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  horizontalContent: {
    flex: 1,
    minWidth: 0,
    marginLeft: 12,
    justifyContent: 'space-between',
    paddingRight: 36,
    minHeight: 78,
    gap: 3,
  },
  horizontalCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  bookmarkBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    zIndex: 10,
    elevation: 3,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export const CourseCard = React.memo<CourseCardProps>(CourseCardComponent, (prev, next) => {
  return (
    prev.course.id === next.course.id &&
    prev.horizontal === next.horizontal &&
    prev.isBookmarked === next.isBookmarked &&
    prev.isEnrolled === next.isEnrolled &&
    prev.progressPercent === next.progressPercent &&
    prev.course.title === next.course.title &&
    prev.course.priceBdt === next.course.priceBdt &&
    prev.course.rating === next.course.rating &&
    prev.course.enrolledCount === next.course.enrolledCount &&
    prev.course.thumbnail === next.course.thumbnail
  );
});
