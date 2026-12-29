import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  NativeSyntheticEvent,
  NativeScrollEvent,
  Keyboard,
  Platform,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useLanguage } from '../../context/LanguageContext';
import {
  LessonActionBar,
  LessonPlaylistTab,
  LessonNotesTab,
  LessonTranscriptTab,
  CourseQnATab,
} from '../../components';
import { CertificateEligibility, Course, Lesson, Note } from '../../types';
import { lessonPlayerStyles as styles } from './lessonPlayerStyles';

export type PlayerTab = 'curriculum' | 'notes' | 'transcript' | 'qna';

interface LessonPlayerTabsSectionProps {
  course: Course;
  courseId: string;
  currentLesson: Lesson;
  displayLesson: Lesson;
  rawLessonContent?: string;
  isStudyGuideSaved?: boolean;
  onSaveStudyGuideOffline?: () => void;
  allLessons: { moduleTitle: string; lesson: Lesson }[];
  completedLessonIds: string[];
  isCourseCompleted: boolean;
  certificateEligibility?: CertificateEligibility;
  isEnrolled: boolean;
  isPrivileged: boolean;
  isLessonCompleted: boolean;
  isFocusMode?: boolean;
  isCommuteMode?: boolean;
  onToggleFocusMode?: () => void;
  onToggleCommuteMode?: () => void;
  lessonNotes: Note[];
  currentPositionSeconds: number;
  totalLessonSeconds: number;
  screenWidth: number;
  insetsBottom: number;
  colors: any;
  activeTab: PlayerTab;
  tabs: { id: PlayerTab; label: string; icon: any }[];
  tabScrollViewRef: React.RefObject<React.ElementRef<typeof ScrollView> | null>;
  onTabPress: (tabId: PlayerTab, index: number) => void;
  onTabScrollEnd: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  onOpenFlashcards: () => void;
  onOpenAiTutor: () => void;
  onMarkComplete: () => void;
  onSelectLesson: (courseId: string, lessonId: string) => void;
  onOpenQuiz: (lesson: Lesson) => void;
  onOpenCertModal: () => void;
  onOpenNotesFAB: () => void;
  onSeekTo: (sec: number) => void;
  onDeleteNote: (note: Note) => void;
  showToast: (opts: any) => void;
}

export const LessonPlayerTabsSection: React.FC<LessonPlayerTabsSectionProps> = ({
  course,
  courseId,
  currentLesson,
  displayLesson,
  rawLessonContent,
  isStudyGuideSaved,
  onSaveStudyGuideOffline,
  allLessons,
  completedLessonIds,
  isCourseCompleted,
  certificateEligibility,
  isEnrolled,
  isPrivileged,
  isLessonCompleted,
  isFocusMode,
  isCommuteMode,
  onToggleFocusMode,
  onToggleCommuteMode,
  lessonNotes,
  currentPositionSeconds,
  totalLessonSeconds,
  screenWidth,
  insetsBottom,
  colors,
  activeTab,
  tabs,
  tabScrollViewRef,
  onTabPress,
  onTabScrollEnd,
  onOpenFlashcards,
  onOpenAiTutor,
  onMarkComplete,
  onSelectLesson,
  onOpenQuiz,
  onOpenCertModal,
  onOpenNotesFAB,
  onSeekTo,
  onDeleteNote,
  showToast,
}) => {
  const { isBangla } = useLanguage();
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => setIsKeyboardVisible(true)
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setIsKeyboardVisible(false)
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  return (
    <>
      <LessonActionBar
        currentLesson={displayLesson}
        course={course}
        isLessonCompleted={isLessonCompleted}
        isFocusMode={isFocusMode}
        isCommuteMode={isCommuteMode}
        onToggleFocusMode={onToggleFocusMode}
        onToggleCommuteMode={onToggleCommuteMode}
        onOpenFlashcards={onOpenFlashcards}
        onOpenAiTutor={onOpenAiTutor}
        onMarkComplete={onMarkComplete}
      />

      <View style={[styles.tabsStrip, { borderBottomColor: colors.border }]}>
        {tabs.map((tab, idx) => {
          const isActive = activeTab === tab.id;
          return (
            <TouchableOpacity
              key={tab.id}
              style={[
                styles.tabButton,
                { borderBottomColor: isActive ? colors.primary : 'transparent' },
              ]}
              onPress={() => onTabPress(tab.id, idx)}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={tab.label}
            >
              <Ionicons
                name={tab.icon}
                size={15}
                color={isActive ? colors.primary : colors.textMuted}
              />
              <Text
                style={[
                  styles.tabButtonText,
                  {
                    color: isActive ? colors.primary : colors.textMuted,
                    fontWeight: isActive ? '700' : '500',
                  },
                ]}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView
        ref={tabScrollViewRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onTabScrollEnd}
        style={styles.horizontalPagingScroll}
      >
        <View style={{ width: screenWidth }}>
          <LessonPlaylistTab
            currentLessonId={currentLesson.id}
            allLessons={allLessons}
            completedLessonIds={completedLessonIds}
            isCourseCompleted={isCourseCompleted}
            certificateEligibility={certificateEligibility}
            isEnrolled={isEnrolled}
            isAdmin={isPrivileged}
            insetsBottom={insetsBottom}
            onSelectLesson={(nextLessonId) => onSelectLesson(courseId, nextLessonId)}
            onOpenQuiz={onOpenQuiz}
            onOpenCertModal={onOpenCertModal}
          />
        </View>

        <View style={{ width: screenWidth }}>
          <LessonNotesTab
            lessonNotes={lessonNotes}
            insetsBottom={insetsBottom}
            isStudyGuideSaved={isStudyGuideSaved}
            onSaveStudyGuideOffline={onSaveStudyGuideOffline}
            onOpenNewNote={onOpenNotesFAB}
            onSeekTo={onSeekTo}
            onDeleteNote={onDeleteNote}
            showToast={showToast}
          />
        </View>

        <View style={{ width: screenWidth, flex: 1, paddingHorizontal: 16, paddingTop: 10 }}>
          <LessonTranscriptTab
            currentPositionSeconds={currentPositionSeconds}
            lessonTitle={displayLesson.title}
            instructorName={course.instructor.name}
            lessonSummary={displayLesson.summary}
            lessonContent={rawLessonContent}
            durationSeconds={totalLessonSeconds}
            onSeekTo={onSeekTo}
          />
        </View>

        <View style={{ width: screenWidth }}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.tabContentScroll,
              { paddingBottom: Math.max(insetsBottom, 16) + 80 },
            ]}
            nestedScrollEnabled
          >
            <CourseQnATab courseId={course.id} currentLessonTitle={currentLesson.title} />
          </ScrollView>
        </View>
      </ScrollView>

      {!isKeyboardVisible && (
        <TouchableOpacity
          style={styles.notesFAB}
          onPress={onOpenNotesFAB}
          activeOpacity={0.88}
          accessibilityRole="button"
          accessibilityLabel={
            isBangla
              ? 'বর্তমান ভিডিও টাইমস্ট্যাম্পে নোট যোগ করুন'
              : 'Add Note at current video timestamp'
          }
        >
          <Ionicons name="create" size={18} color="#FFFFFF" />
          <Text style={styles.notesFABText}>{isBangla ? '+ নোট' : '+ Note'}</Text>
        </TouchableOpacity>
      )}
    </>
  );
};
