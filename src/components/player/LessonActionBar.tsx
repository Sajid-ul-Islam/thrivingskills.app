import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { SpringPressable } from '../common/SpringPressable';
import { triggerHaptic } from '../../utils/haptics';
import { MIN_TOUCH_TARGET } from '../../theme/typography';
import { Lesson, Course } from '../../types';

interface LessonActionBarProps {
  currentLesson: Lesson;
  course: Course;
  isLessonCompleted: boolean;
  onOpenFlashcards: () => void;
  onOpenAiTutor: () => void;
  onMarkComplete: () => void;
}

export const LessonActionBar: React.FC<LessonActionBarProps> = ({
  currentLesson,
  course,
  isLessonCompleted,
  onOpenFlashcards,
  onOpenAiTutor,
  onMarkComplete,
}) => {
  const { colors, isDark } = useTheme();
  const { isBangla } = useLanguage();

  return (
    <View style={[styles.lessonHeaderCard, { borderBottomColor: colors.border }]}>
      <View style={styles.titleCol}>
        <Text style={[styles.lessonTitle, { color: colors.text }]} numberOfLines={2}>
          {currentLesson.title}
        </Text>
        <Text style={[styles.lessonInstructor, { color: colors.textMuted }]}>
          {currentLesson.duration
            ? `${course.instructor.name} • ${currentLesson.duration}`
            : course.instructor.name}
        </Text>
      </View>

      <View style={[styles.actionRowRight, { width: '100%', alignItems: 'center' }]}>
        {/* Study Assistant Trigger */}
        <TouchableOpacity
          style={{
            minWidth: 40,
            minHeight: 40,
            alignItems: 'center',
            justifyContent: 'center',
          }}
          onPress={() => {
            triggerHaptic('light');
            onOpenAiTutor();
          }}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={isBangla ? 'স্কিল অ্যাসিস্ট্যান্ট খুলুন' : 'Open Skill Assistant'}
        >
          <Ionicons name="sparkles" size={20} color="#E34234" />
        </TouchableOpacity>

        {/* Spaced repetition flashcards */}
        <TouchableOpacity
          style={{
            minWidth: 40,
            minHeight: 40,
            alignItems: 'center',
            justifyContent: 'center',
          }}
          onPress={() => {
            triggerHaptic('light');
            onOpenFlashcards();
          }}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Study active recall flashcards"
        >
          <Ionicons name="layers-outline" size={20} color={colors.primary} />
        </TouchableOpacity>

        {/* Mark Complete Button */}
        <SpringPressable
          style={[
            styles.completeBtn,
            {
              marginLeft: 'auto',
              backgroundColor: isLessonCompleted ? colors.primaryLight : colors.primary,
            },
          ]}
          onPress={onMarkComplete}
          activeScale={0.96}
          accessibilityRole="button"
          accessibilityState={{ checked: isLessonCompleted }}
          accessibilityLabel={
            isLessonCompleted ? 'Lesson already completed' : 'Mark lesson as complete'
          }
        >
          <Ionicons
            name={isLessonCompleted ? 'checkmark-circle' : 'checkmark'}
            size={15}
            color={isLessonCompleted ? colors.primary : colors.onPrimary}
          />
          <Text
            style={[
              styles.completeBtnText,
              { color: isLessonCompleted ? colors.primary : colors.onPrimary },
            ]}
            numberOfLines={1}
          >
            {isLessonCompleted
              ? isBangla
                ? 'সম্পন্ন'
                : 'Completed'
              : isBangla
                ? 'সম্পন্ন করুন'
                : 'Complete'}
          </Text>
        </SpringPressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  lessonHeaderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    columnGap: 12,
    rowGap: 8,
  },
  titleCol: {
    flex: 1,
    minWidth: 150,
  },
  lessonTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 2,
  },
  lessonInstructor: {
    fontSize: 12,
  },
  actionRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  aiTutorBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 8,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: 22,
    borderWidth: 1,
  },
  aiTutorBtnText: {
    fontSize: 11,
    fontWeight: '800',
  },
  headerActionBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: 22,
  },
  completeBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
