import {
  computeCertificateEligibility,
  hasLessonReachedWatchThreshold,
  parseLessonDurationToSeconds,
} from '../utils/certificateEligibility';
import { Course, UserProgress } from '../types';

function makeCourse(overrides: Partial<Course> = {}): Course {
  return {
    id: '101',
    title: 'Executive Leadership',
    slug: 'executive-leadership',
    subtitle: 'Leadership mastery',
    category: 'leadership',
    instructor: {
      id: '1',
      name: 'Instructor',
      title: 'Lead',
      company: 'Thriving Skills',
      avatar: '',
      bio: '',
      rating: 4.9,
      studentsCount: 500,
      coursesCount: 5,
    },
    rating: 4.9,
    reviewsCount: 10,
    enrolledCount: 100,
    durationHours: 1,
    lecturesCount: 3,
    certificateIncluded: true,
    language: 'English',
    lastUpdated: '2026-12-14',
    level: 'All Levels',
    price: 0,
    originalPrice: 0,
    thumbnail: '',
    description: '',
    highlights: [],
    prerequisites: [],
    modules: [
      {
        id: 'm1',
        title: 'Module 1',
        lessons: [
          {
            id: 'l1',
            title: 'Video 1',
            duration: '5:00',
            type: 'lesson',
            videoUrl: 'https://example.com/1.mp4',
          },
          {
            id: 'l2',
            title: 'Video 2',
            duration: '5:00',
            type: 'lesson',
            videoUrl: 'https://example.com/2.mp4',
          },
          {
            id: 'l3',
            title: 'Video 3',
            duration: '6:40',
            type: 'lesson',
            videoUrl: 'https://example.com/3.mp4',
          }, // 400s => total 1000s
        ],
      },
    ],
    reviews: [],
    ...overrides,
  };
}

describe('certificateEligibility', () => {
  it('parses MM:SS, HH:MM:SS, and minute durations accurately', () => {
    expect(parseLessonDurationToSeconds('5:00')).toBe(300);
    expect(parseLessonDurationToSeconds('1:05:30')).toBe(3930);
    expect(parseLessonDurationToSeconds('15 min')).toBe(900);
  });

  it('requires at least 90% of total course videos before unlocking Certificate Collection', () => {
    const course = makeCourse();
    const belowProgress: UserProgress = {
      courseId: '101',
      enrolledDate: '2026-12-14',
      completedLessonIds: [],
      watchedSecondsByLesson: { l1: 300, l2: 300, l3: 290 }, // 890 / 1000 = 89%
      isCompleted: false,
    };

    const below = computeCertificateEligibility({
      course,
      progress: belowProgress,
      hasReviewed: false,
      hasCertificate: false,
    });
    expect(below.videoWatchPercent).toBe(89);
    expect(below.isVideoThresholdMet).toBe(false);
    expect(below.canCollectCertificate).toBe(false);

    const metProgress: UserProgress = {
      ...belowProgress,
      watchedSecondsByLesson: { l1: 300, l2: 300, l3: 300 }, // 900 / 1000 = 90%
    };
    const met = computeCertificateEligibility({
      course,
      progress: metProgress,
      hasReviewed: false,
      hasCertificate: false,
    });
    expect(met.videoWatchPercent).toBe(90);
    expect(met.isVideoThresholdMet).toBe(true);
    expect(met.areQuizzesCompleted).toBe(true);
    expect(met.canCollectCertificate).toBe(true);
  });

  it('requires all course quizzes (if applicable) in addition to >= 90% video watch', () => {
    const course = makeCourse({
      modules: [
        {
          id: 'm1',
          title: 'Module 1',
          lessons: [
            {
              id: 'l1',
              title: 'Video 1',
              duration: '10:00',
              type: 'lesson',
              videoUrl: 'https://example.com/1.mp4',
            },
            { id: 'q1', title: 'Module Quiz', duration: '5:00', type: 'quiz', quizId: '9001' },
          ],
        },
      ],
    });

    const watchedButQuizPending: UserProgress = {
      courseId: '101',
      enrolledDate: '2026-12-14',
      completedLessonIds: ['l1'],
      watchedSecondsByLesson: { l1: 600 },
      passedQuizIds: [],
      isCompleted: false,
    };

    const pending = computeCertificateEligibility({
      course,
      progress: watchedButQuizPending,
      hasReviewed: false,
      hasCertificate: false,
    });
    expect(pending.videoWatchPercent).toBe(100);
    expect(pending.isVideoThresholdMet).toBe(true);
    expect(pending.requiredQuizIds).toEqual(['q1']);
    expect(pending.areQuizzesCompleted).toBe(false);
    expect(pending.canCollectCertificate).toBe(false);

    const quizPassed = computeCertificateEligibility({
      course,
      progress: { ...watchedButQuizPending, passedQuizIds: ['q1'] },
      hasReviewed: false,
      hasCertificate: false,
    });
    expect(quizPassed.areQuizzesCompleted).toBe(true);
    expect(quizPassed.canCollectCertificate).toBe(true);
  });

  it('guards individual video lesson completion below 90% and unlocks at >= 90%', () => {
    expect(hasLessonReachedWatchThreshold(269, 300)).toBe(false);
    expect(hasLessonReachedWatchThreshold(270, 300)).toBe(true);
    expect(hasLessonReachedWatchThreshold(300, 300)).toBe(true);
  });

  it('preserves high-water watched seconds even if current watchPosition is reset to 0 for rewatching', () => {
    const course = makeCourse();
    const progress: UserProgress = {
      courseId: '101',
      enrolledDate: '2026-12-14',
      completedLessonIds: ['l1', 'l2'],
      watchedSecondsByLesson: { l1: 300, l2: 300, l3: 320 },
      lastWatchPositionSeconds: { l1: 0, l2: 15, l3: 0 }, // user rewound to rewatch
      isCompleted: false,
    };
    const res = computeCertificateEligibility({
      course,
      progress,
      watchPositions: { l1: 0, l2: 15, l3: 0 },
      hasReviewed: false,
      hasCertificate: false,
    });
    expect(res.videoWatchPercent).toBe(92);
    expect(res.canCollectCertificate).toBe(true);
  });
});
