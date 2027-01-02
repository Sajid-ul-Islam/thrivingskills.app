import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { useFeedbackActions } from '../../context/FeedbackContext';
import { triggerHaptic } from '../../utils/haptics';
import { CertificateEligibility, Lesson } from '../../types';

interface LessonPlaylistItem {
  moduleTitle: string;
  lesson: Lesson;
}

interface LessonPlaylistTabProps {
  currentLessonId: string;
  allLessons: LessonPlaylistItem[];
  completedLessonIds: string[];
  isCourseCompleted: boolean;
  certificateEligibility?: CertificateEligibility;
  isEnrolled: boolean;
  isAdmin: boolean;
  insetsBottom: number;
  onSelectLesson: (lessonId: string) => void;
  onOpenQuiz: (lesson: Lesson) => void;
  onOpenCertModal: () => void;
}

export const LessonPlaylistTab: React.FC<LessonPlaylistTabProps> = ({
  currentLessonId,
  allLessons,
  completedLessonIds,
  isCourseCompleted,
  certificateEligibility,
  isEnrolled,
  isAdmin,
  insetsBottom,
  onSelectLesson,
  onOpenQuiz,
  onOpenCertModal,
}) => {
  const { colors, isDark } = useTheme();
  const { isBangla } = useLanguage();
  const { showPopup } = useFeedbackActions();

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[
        styles.tabContentScroll,
        { paddingBottom: Math.max(insetsBottom, 16) + 80 },
      ]}
      nestedScrollEnabled
    >
      {/* Certificate Collection Eligibility / Unlock Banner */}
      {isCourseCompleted || certificateEligibility?.canCollectCertificate ? (
        <View
          style={[
            styles.completionBanner,
            {
              backgroundColor: isDark ? 'rgba(16, 185, 129, 0.15)' : '#ECFDF5',
              borderColor: '#10B981',
            },
          ]}
        >
          <View style={styles.completionIconWrap}>
            <Ionicons name="trophy" size={24} color="#10B981" />
          </View>
          <View style={styles.completionContent}>
            <View style={styles.completionHeaderRow}>
              <Text
                style={[styles.completionTitle, { color: isDark ? '#A7F3D0' : '#065F46' }]}
                numberOfLines={1}
              >
                {certificateEligibility?.isCertificateIssued
                  ? isBangla
                    ? 'কোর্স সম্পন্ন ও সনদপত্র প্রস্তুত!'
                    : 'Course Completed & Certificate Ready!'
                  : isBangla
                    ? 'সার্টিফিকেট সংগ্রহ আনলক হয়েছে!'
                    : 'Certificate Collection Unlocked!'}
              </Text>
              <View style={styles.completionXpBadge}>
                <Text style={styles.completionXpText}>+150 XP</Text>
              </View>
            </View>
            <Text style={[styles.completionSub, { color: isDark ? '#D1FAE5' : '#047857' }]}>
              {certificateEligibility?.isCertificateIssued
                ? isBangla
                  ? 'আপনি যেকোনো সময় নিচের যেকোনো লেকচার পুনরায় দেখতে পারবেন অথবা আপনার সার্টিফিকেট ডাউনলোড করতে পারবেন।'
                  : 'You can rewatch any completed lesson anytime below, or view and download your verified certificate.'
                : isBangla
                  ? 'আপনি ৯০%+ ভিডিও ও প্রয়োজনীয় কুইজ সম্পন্ন করেছেন। কোর্স রিভিউ জমা দিয়ে আপনার সার্টিফিকেট সংগ্রহ করুন।'
                  : 'You watched 90%+ of course videos and completed required quizzes. Submit a quick course review to generate & download your certificate.'}
            </Text>
            <TouchableOpacity
              style={[
                styles.claimCertCTA,
                {
                  minHeight: 44,
                  backgroundColor: certificateEligibility?.isCertificateIssued
                    ? '#102F53'
                    : '#E34234',
                },
              ]}
              onPress={onOpenCertModal}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={
                certificateEligibility?.isCertificateIssued
                  ? 'View and download digital certificate'
                  : 'Collect certificate by submitting review'
              }
            >
              <Ionicons name="ribbon" size={16} color="#FFFFFF" />
              <Text style={styles.claimCertCTAText}>
                {certificateEligibility?.isCertificateIssued
                  ? isBangla
                    ? 'সার্টিফিকেট দেখুন ও ডাউনলোড করুন'
                    : 'View & Download Certificate'
                  : isBangla
                    ? 'সার্টিফিকেট সংগ্রহ করুন'
                    : 'Collect Certificate'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : isEnrolled && certificateEligibility ? (
        <View
          style={[
            styles.completionBanner,
            {
              backgroundColor: colors.surfaceSubtle,
              borderColor: colors.border,
            },
          ]}
        >
          <View style={styles.completionIconWrap}>
            <Ionicons name="ribbon-outline" size={22} color={colors.primary} />
          </View>
          <View style={styles.completionContent}>
            <Text style={[styles.completionTitle, { color: colors.text }]} numberOfLines={1}>
              {isBangla ? 'সার্টিফিকেট সংগ্রহের অগ্রগতি' : 'Certificate Collection Progress'}
            </Text>
            <Text style={[styles.completionSub, { color: colors.textMuted, marginBottom: 0 }]}>
              {isBangla
                ? `ভিডিও দেখা হয়েছে: ${certificateEligibility.videoWatchPercent}% / ৯০% আবশ্যক${
                    certificateEligibility.requiredQuizIds.length > 0
                      ? ` • কুইজ: ${certificateEligibility.completedQuizIds.length}/${certificateEligibility.requiredQuizIds.length}`
                      : ''
                  }`
                : `Videos watched: ${certificateEligibility.videoWatchPercent}% / 90% required${
                    certificateEligibility.requiredQuizIds.length > 0
                      ? ` • Quizzes: ${certificateEligibility.completedQuizIds.length}/${certificateEligibility.requiredQuizIds.length}`
                      : ''
                  }`}
            </Text>
          </View>
        </View>
      ) : null}

      <View style={styles.curriculumList}>
        {allLessons.map((item, idx) => {
          const isSelected = item.lesson.id === currentLessonId;
          const isCompleted = completedLessonIds.includes(item.lesson.id);
          const itemAccessible = isAdmin || isEnrolled || Boolean(item.lesson.isFreePreview);
          const twoDigitIndex = String(idx + 1).padStart(2, '0');

          return (
            <TouchableOpacity
              key={item.lesson.id}
              style={[
                styles.playlistRow,
                {
                  backgroundColor: isSelected
                    ? isDark
                      ? 'rgba(227, 66, 52, 0.12)'
                      : 'rgba(227, 66, 52, 0.05)'
                    : colors.surfaceCard,
                  borderColor: isSelected ? '#E34234' : colors.border,
                },
              ]}
              onPress={() => {
                if (itemAccessible) {
                  triggerHaptic('light');
                  onSelectLesson(item.lesson.id);
                } else {
                  showPopup({
                    type: 'info',
                    title: isBangla ? 'সদস্যদের জন্য সংরক্ষিত' : 'Enrolled Members Only',
                    message: isBangla
                      ? 'এই লেসনটি শুধুমাত্র কোর্সে এনরোল করা শিক্ষার্থীদের জন্য।'
                      : 'This lesson is part of your Thriving Skills library. Sign in with an enrolled account to unlock.',
                    primaryLabel: isBangla ? 'ঠিক আছে' : 'OK',
                  });
                }
              }}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={`${item.lesson.title}, ${item.lesson.duration || ''}, ${
                isCompleted
                  ? 'completed'
                  : isSelected
                    ? 'playing'
                    : itemAccessible
                      ? 'ready'
                      : 'locked'
              }`}
              accessibilityState={{ selected: isSelected, disabled: !itemAccessible }}
            >
              <View
                style={[
                  styles.playlistIconBg,
                  {
                    backgroundColor: isCompleted
                      ? colors.primaryLight
                      : isSelected
                        ? '#102F53'
                        : colors.surfaceSubtle,
                  },
                ]}
              >
                {isCompleted ? (
                  <Ionicons name="checkmark-circle" size={16} color="#10B981" />
                ) : isSelected ? (
                  <Ionicons name="play" size={14} color="#FFFFFF" />
                ) : (
                  <Text
                    style={[
                      styles.indexNumberText,
                      { color: itemAccessible ? colors.textMuted : colors.textLight },
                    ]}
                  >
                    {twoDigitIndex}
                  </Text>
                )}
              </View>

              <View style={styles.playlistInfo}>
                <View style={styles.playlistTitleRow}>
                  <Text
                    style={[
                      styles.playlistTitle,
                      {
                        color: isSelected
                          ? isDark
                            ? '#FFFFFF'
                            : '#102F53'
                          : itemAccessible
                            ? colors.text
                            : colors.textMuted,
                        fontWeight: isSelected ? '700' : '500',
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {item.lesson.title}
                  </Text>
                  {isSelected && (
                    <View style={styles.nowPlayingTag}>
                      <Text style={styles.nowPlayingTagText}>PLAYING</Text>
                    </View>
                  )}
                </View>
                {Boolean(item.lesson.duration) && (
                  <Text style={[styles.playlistDuration, { color: colors.textLight }]}>
                    {item.lesson.duration}
                  </Text>
                )}
              </View>

              {item.lesson.isFreePreview && !isEnrolled && !isAdmin && (
                <View style={[styles.previewBadge, { backgroundColor: colors.secondaryLight }]}>
                  <Text style={[styles.previewText, { color: colors.secondary }]}>Preview</Text>
                </View>
              )}

              {isAdmin && !isEnrolled && (
                <View style={[styles.previewBadge, { backgroundColor: 'rgba(227, 66, 52, 0.12)' }]}>
                  <Text style={[styles.previewText, { color: '#E34234', fontWeight: '700' }]}>
                    Master
                  </Text>
                </View>
              )}

              {(item.lesson.quiz || item.lesson.type === 'quiz') && itemAccessible && (
                <TouchableOpacity
                  style={[styles.quizPill, { backgroundColor: colors.secondaryLight }]}
                  onPress={() => onOpenQuiz(item.lesson)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel="Open quiz"
                >
                  <Ionicons name="help-circle" size={13} color={colors.secondary} />
                  <Text style={[styles.quizPillText, { color: colors.secondary }]}>Quiz</Text>
                </TouchableOpacity>
              )}
            </TouchableOpacity>
          );
        })}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  tabContentScroll: {
    padding: 16,
  },
  completionBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
    gap: 12,
  },
  completionIconWrap: {
    paddingTop: 2,
  },
  completionContent: {
    flex: 1,
  },
  completionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  completionTitle: {
    fontSize: 14,
    fontWeight: '800',
    flex: 1,
  },
  completionXpBadge: {
    backgroundColor: '#10B981',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  completionXpText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  completionSub: {
    fontSize: 12,
    lineHeight: 16,
    marginBottom: 10,
  },
  claimCertCTA: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: '#10B981',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  claimCertCTAText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  curriculumList: {
    gap: 8,
  },
  playlistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    gap: 12,
  },
  playlistIconBg: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  indexNumberText: {
    fontSize: 12,
    fontWeight: '700',
  },
  playlistInfo: {
    flex: 1,
    minWidth: 0,
  },
  playlistTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
    flex: 1,
    minWidth: 0,
  },
  nowPlayingTag: {
    backgroundColor: '#E34234',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    flexShrink: 0,
  },
  nowPlayingTagText: {
    fontSize: 9,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  playlistTitle: {
    fontSize: 13,
    marginBottom: 2,
    flexShrink: 1,
  },
  playlistDuration: {
    fontSize: 11,
  },
  previewBadge: {
    flexShrink: 0,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  previewText: {
    fontSize: 10,
    fontWeight: '700',
  },
  quizPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  quizPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
