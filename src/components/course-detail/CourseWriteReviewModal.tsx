import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
} from 'react-native';
import { Host, BottomSheet } from '@expo/ui';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { triggerHaptic } from '../../utils/haptics';

interface CourseWriteReviewModalProps {
  visible: boolean;
  courseTitle: string;
  rating: number;
  comment: string;
  isSubmitting: boolean;
  onChangeRating: (rating: number) => void;
  onChangeComment: (comment: string) => void;
  onSubmit: () => void;
  onClose: () => void;
}

export const CourseWriteReviewModal: React.FC<CourseWriteReviewModalProps> = ({
  visible,
  courseTitle,
  rating,
  comment,
  isSubmitting,
  onChangeRating,
  onChangeComment,
  onSubmit,
  onClose,
}) => {
  const { colors, isDark } = useTheme();
  const { isBangla } = useLanguage();
  const insets = useSafeAreaInsets();

  const handleDismiss = () => {
    if (!isSubmitting) onClose();
  };

  return (
    <Host
      colorScheme={isDark ? 'dark' : 'light'}
      seedColor={isDark ? colors.accent : colors.primary}
    >
      <BottomSheet
        isPresented={visible}
        onDismiss={handleDismiss}
        showDragIndicator
        contentPadding={0}
        containerColor={colors.surfaceCard}
      >
        <View
          style={[
            styles.reviewModalCard,
            {
              backgroundColor: colors.surfaceCard,
              paddingBottom: Math.max(insets.bottom, 16),
            },
          ]}
        >
          <View style={styles.reviewModalHeader}>
            <View style={styles.headerTitleRow}>
              <Ionicons
                name="star"
                size={20}
                color={colors.starColor}
                style={{ flexShrink: 0 }}
              />
              <Text style={[styles.reviewModalTitle, { color: colors.text }]} numberOfLines={1}>
                {isBangla ? 'কোর্স রেটিং ও রিভিউ' : 'Rate & Review Course'}
              </Text>
            </View>
            <Pressable
              onPress={handleDismiss}
              disabled={isSubmitting}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              style={({ pressed }) => ({ flexShrink: 0, opacity: pressed ? 0.65 : 1 })}
              accessibilityRole="button"
              accessibilityLabel="Close review dialog"
            >
              <Ionicons name="close" size={20} color={colors.textMuted} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={{ paddingBottom: 20 }}
          >
            <Text style={[styles.reviewCourseTitle, { color: colors.text }]}>{courseTitle}</Text>
            <Text style={[styles.reviewModalSub, { color: colors.textMuted }]}>
              {isBangla
                ? 'আপনার অভিজ্ঞতার ওপর ভিত্তি করে রেটিং এবং মূল্যবান মতামত শেয়ার করুন।'
                : 'Select your rating score and write your genuine learning experience.'}
            </Text>

            {/* Star Rating Selector */}
            <View style={styles.starsSelectorRow}>
              {[1, 2, 3, 4, 5].map((star) => (
                <Pressable
                  key={star}
                  onPress={() => {
                    triggerHaptic('selection');
                    onChangeRating(star);
                  }}
                  style={({ pressed }) => [styles.starTouch, { opacity: pressed ? 0.7 : 1 }]}
                  accessibilityRole="button"
                  accessibilityLabel={isBangla ? `${star} তারকা রেটিং` : `${star} stars rating`}
                  accessibilityState={{ selected: star <= rating }}
                  hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                >
                  <Ionicons
                    name={star <= rating ? 'star' : 'star-outline'}
                    size={32}
                    color={colors.starColor}
                  />
                </Pressable>
              ))}
            </View>
              <Text style={[styles.ratingFeedbackLabel, { color: colors.primary }]}>
                {rating === 5
                  ? '5.0 / 5 — Outstanding'
                  : rating === 4
                    ? '4.0 / 5 — Very Good'
                    : rating === 3
                      ? '3.0 / 5 — Good'
                      : rating === 2
                        ? '2.0 / 5 — Fair'
                        : '1.0 / 5 — Needs Improvement'}
              </Text>

              {/* Comment Input */}
              <Text style={[styles.inputLabel, { color: colors.text }]}>
                {isBangla ? 'আপনার রিভিউ লিখুন' : 'Your Detailed Feedback'}
              </Text>
              <TextInput
                style={[
                  styles.reviewTextInput,
                  {
                    backgroundColor: colors.surfaceSubtle,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
                placeholder={
                  isBangla
                    ? 'কোর্স কনটেন্ট, ইন্সট্রাক্টরের দক্ষতা ও আপনার অর্জিত অভিজ্ঞতা সম্পর্কে লিখুন...'
                    : 'Share how this masterclass improved your executive skillset and workplace productivity...'
                }
                placeholderTextColor={colors.textMuted}
                value={comment}
                onChangeText={onChangeComment}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                accessibilityLabel={isBangla ? 'আপনার রিভিউ মতামত' : 'Your Detailed Feedback'}
              />

              {/* Actions */}
              <View style={styles.reviewModalActions}>
                <Pressable
                  style={({ pressed }) => [
                    styles.submitReviewBtn,
                    { backgroundColor: colors.accent, opacity: pressed ? 0.88 : 1 },
                  ]}
                  onPress={onSubmit}
                  disabled={isSubmitting}
                  accessibilityRole="button"
                  accessibilityLabel={isBangla ? 'রিভিউ সাবমিট করুন' : 'Submit Review'}
                >
                  <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
                  <Text style={[styles.submitReviewBtnText, { color: '#FFFFFF' }]}>
                    {isBangla ? 'রিভিউ সাবমিট করুন' : 'Submit Review'}
                  </Text>
                </Pressable>

                <Pressable
                  style={({ pressed }) => [
                    styles.cancelReviewBtn,
                    {
                      backgroundColor: colors.surfaceSubtle,
                      borderColor: colors.border,
                      opacity: pressed ? 0.75 : 1,
                    },
                  ]}
                  onPress={onClose}
                  accessibilityRole="button"
                  accessibilityLabel={isBangla ? 'বাতিল' : 'Cancel'}
                >
                  <Text style={[styles.cancelReviewBtnText, { color: colors.textMuted }]}>
                    {isBangla ? 'বাতিল' : 'Cancel'}
                  </Text>
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </BottomSheet>
      </Host>
  );
};

const styles = StyleSheet.create({
  reviewModalCard: {
    width: '100%',
    paddingHorizontal: 20,
    paddingTop: 4,
    maxHeight: '90%',
  },
  reviewModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
    marginRight: 8,
  },
  reviewModalTitle: {
    fontSize: 16,
    fontWeight: '800',
    flex: 1,
  },
  reviewCourseTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  reviewModalSub: {
    fontSize: 12,
    lineHeight: 16,
    marginBottom: 16,
  },
  starsSelectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginBottom: 8,
  },
  starTouch: {
    padding: 4,
  },
  ratingFeedbackLabel: {
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  reviewTextInput: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    fontSize: 13,
    minHeight: 100,
    marginBottom: 16,
  },
  reviewModalActions: {
    gap: 8,
  },
  submitReviewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 10,
  },
  submitReviewBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  cancelReviewBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1,
  },
  cancelReviewBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
