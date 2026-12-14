import { CertificateEligibility, Course, Lesson, UserProgress } from '../types';

export const CERTIFICATE_VIDEO_THRESHOLD_PERCENT = 90;
export const CERTIFICATE_VIDEO_THRESHOLD_RATIO = 0.9;
const DEFAULT_VIDEO_LESSON_SECONDS = 300;

/**
 * Parses human-readable lesson durations (e.g. "12:30", "1:05:00", "15 min", "45m") into seconds.
 */
export function parseLessonDurationToSeconds(duration?: string): number {
  if (!duration || typeof duration !== 'string') return 0;
  const trimmed = duration.trim();
  if (!trimmed) return 0;

  if (trimmed.includes(':')) {
    const parts = trimmed.split(':').map((p) => Number(p.trim()));
    if (parts.every((n) => Number.isFinite(n) && n >= 0)) {
      if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
      if (parts.length === 2) return parts[0] * 60 + parts[1];
    }
  }

  let total = 0;
  const hourMatch = trimmed.match(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)/i);
  const minMatch = trimmed.match(/(\d+(?:\.\d+)?)\s*(?:m|min|mins|minute|minutes)/i);
  const secMatch = trimmed.match(/(\d+(?:\.\d+)?)\s*(?:s|sec|secs|second|seconds)/i);
  if (hourMatch) total += Math.round(parseFloat(hourMatch[1]) * 3600);
  if (minMatch) total += Math.round(parseFloat(minMatch[1]) * 60);
  if (secMatch) total += Math.round(parseFloat(secMatch[1]));
  if (total > 0) return total;

  const numericOnly = Number(trimmed);
  if (Number.isFinite(numericOnly) && numericOnly > 0) {
    return Math.round(numericOnly);
  }
  return 0;
}

export function isQuizLessonItem(lesson: Lesson): boolean {
  return (
    lesson.type === 'quiz' ||
    Boolean(lesson.quizId) ||
    (Array.isArray(lesson.quiz) && lesson.quiz.length > 0)
  );
}

export function isVideoLessonItem(lesson: Lesson): boolean {
  if (lesson.type === 'quiz') return false;
  if (lesson.videoUrl || lesson.videoIntro || lesson.videoId) return true;
  // Standard LearnPress lessons (`type === 'lesson'` or omitted) are treated as video lessons.
  return true;
}

export function hasLessonReachedWatchThreshold(
  watchedSeconds: number,
  durationSeconds: number,
  thresholdRatio: number = CERTIFICATE_VIDEO_THRESHOLD_RATIO
): boolean {
  if (durationSeconds <= 0) return true;
  return watchedSeconds / durationSeconds >= thresholdRatio;
}

/**
 * Computes whether a student has satisfied the required workflow to unlock Certificate Collection:
 * 1. Watch at least 90% of the total course videos.
 * 2. Complete all required quizzes (if applicable).
 */
export function computeCertificateEligibility(params: {
  course: Course | undefined;
  progress: UserProgress | undefined;
  watchPositions?: Record<string, number>;
  hasReviewed: boolean;
  hasCertificate: boolean;
}): CertificateEligibility {
  const { course, progress, watchPositions, hasReviewed, hasCertificate } = params;
  const completedSet = new Set(progress?.completedLessonIds || []);
  const passedQuizSet = new Set([...(progress?.passedQuizIds || []), ...completedSet]);

  if (!course || !progress) {
    return {
      videoWatchPercent: 0,
      watchedVideoSeconds: 0,
      totalVideoSeconds: 0,
      requiredVideoPercent: CERTIFICATE_VIDEO_THRESHOLD_PERCENT,
      isVideoThresholdMet: false,
      requiredQuizIds: [],
      completedQuizIds: [],
      areQuizzesCompleted: true,
      canCollectCertificate: false,
      hasReviewed,
      isCertificateIssued: hasCertificate,
    };
  }

  const allLessons: Lesson[] = (course.modules || []).flatMap((m) => m.lessons || []);
  const requiredQuizIds = allLessons.filter(isQuizLessonItem).map((l) => l.id);
  const completedQuizIds = requiredQuizIds.filter((id) => passedQuizSet.has(id));
  const areQuizzesCompleted =
    requiredQuizIds.length === 0 || completedQuizIds.length >= requiredQuizIds.length;

  const videoLessons = allLessons.filter(isVideoLessonItem);
  let totalVideoSeconds = 0;
  let watchedVideoSeconds = 0;

  for (const lesson of videoLessons) {
    const parsedDur = parseLessonDurationToSeconds(lesson.duration);
    const lessonDur = parsedDur > 0 ? parsedDur : DEFAULT_VIDEO_LESSON_SECONDS;
    totalVideoSeconds += lessonDur;

    const highWater = progress.watchedSecondsByLesson?.[lesson.id] ?? 0;
    const savedPos =
      watchPositions?.[lesson.id] ?? progress.lastWatchPositionSeconds?.[lesson.id] ?? 0;
    const effectiveWatched = completedSet.has(lesson.id)
      ? lessonDur
      : Math.min(lessonDur, Math.max(highWater, savedPos));
    watchedVideoSeconds += Math.max(0, effectiveWatched);
  }

  let videoWatchPercent = 0;
  if (totalVideoSeconds > 0) {
    videoWatchPercent = Math.min(100, Math.round((watchedVideoSeconds / totalVideoSeconds) * 100));
  } else if (allLessons.length > 0) {
    const doneCount = allLessons.filter((l) => completedSet.has(l.id)).length;
    videoWatchPercent = Math.min(100, Math.round((doneCount / allLessons.length) * 100));
  } else if (progress.isCompleted) {
    videoWatchPercent = 100;
  }

  // Respect authoritative server completion while enforcing >= 90% video threshold for in-progress courses
  const isVideoThresholdMet =
    Boolean(progress.isCompleted) || videoWatchPercent >= CERTIFICATE_VIDEO_THRESHOLD_PERCENT;
  const canCollectCertificate = isVideoThresholdMet && areQuizzesCompleted;

  return {
    videoWatchPercent: progress.isCompleted ? Math.max(videoWatchPercent, 100) : videoWatchPercent,
    watchedVideoSeconds,
    totalVideoSeconds,
    requiredVideoPercent: CERTIFICATE_VIDEO_THRESHOLD_PERCENT,
    isVideoThresholdMet,
    requiredQuizIds,
    completedQuizIds,
    areQuizzesCompleted,
    canCollectCertificate,
    hasReviewed,
    isCertificateIssued: hasCertificate || Boolean(progress.certificateId),
  };
}
