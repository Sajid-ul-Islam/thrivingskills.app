import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import { Course, UserProgress, Certificate, Note, CategoryId, Review } from '../types';
import { useAuth } from './AuthContext';
import { useNetwork } from './NetworkContext';
import { CoursesService } from '../services/api/coursesService';
import { CompanionService } from '../services/api/companionService';
import { Endpoints } from '../services/api/endpoints';
import { SyncQueueManager } from '../services/offline/syncQueue';
import { AnalyticsService } from '../services/analytics/analyticsService';
import { SpacedRepetitionService } from '../services/study/spacedRepetitionService';
import { computeRecommendedCourses } from '../utils/recommendations';
import { computeCertificateEligibility } from '../utils/certificateEligibility';
import { LearningContextType } from './learning/learningContext.types';
import { buildCertificateRecord } from './learning/learningCatalogData';
import {
  LEARNING_STORAGE_KEYS,
  hydrateUserLearningScope,
  persistUserLearningKey,
} from './learning/learningStorage';
import { useCatalogAndBrandingSync } from './learning/useCatalogAndBrandingSync';

export interface LearningActionsContextType {
  toggleBookmark: (courseId: string) => void;
  setSelectedCategory: (category: CategoryId) => void;
  setSearchQuery: (query: string) => void;
  recordCategoryInteraction: (categoryId: string) => void;
  recordSearchKeyword: (keyword: string) => void;
  enrollInCourse: (courseId: string) => void;
  markLessonCompleted: (courseId: string, lessonId: string) => void;
  recordWatchPosition: (courseId: string, lessonId: string, seconds: number) => void;
  refreshCourses: () => Promise<void>;
  refreshBranding: (force?: boolean) => Promise<void>;
}

const noop = () => {};
const asyncNoop = async () => {};

const LearningActionsContext = createContext<LearningActionsContextType>({
  toggleBookmark: noop,
  setSelectedCategory: noop,
  setSearchQuery: noop,
  recordCategoryInteraction: noop,
  recordSearchKeyword: noop,
  enrollInCourse: noop,
  markLessonCompleted: noop,
  recordWatchPosition: noop,
  refreshCourses: asyncNoop,
  refreshBranding: asyncNoop,
});

const LearningContext = createContext<LearningContextType>({} as LearningContextType);

export const LearningProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, token, canBypassCourseLocks } = useAuth();
  const { isOffline } = useNetwork();
  const userScope = user?.id ? `_u_${user.id}` : '_guest';

  const [selectedCategory, setSelectedCategory] = useState<CategoryId>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [userProgress, setUserProgress] = useState<Record<string, UserProgress>>({});
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [rsvpWorkshops, setRsvpWorkshops] = useState<string[]>([]);
  const [categoryAffinities, setCategoryAffinities] = useState<Record<string, number>>({});
  const [searchKeywordsHistory, setSearchKeywordsHistory] = useState<string[]>([]);
  const [reviewedCourseIds, setReviewedCourseIds] = useState<string[]>([]);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);
  const [isSyncingOffline, setIsSyncingOffline] = useState<boolean>(false);

  const catalogCoursesRef = useRef<Course[]>([]);
  const activeUserScopeRef = useRef<string>(userScope);
  const userProgressRef = useRef<Record<string, UserProgress>>(userProgress);
  const reviewedCourseIdsRef = useRef<string[]>(reviewedCourseIds);
  const isOfflineRef = useRef<boolean>(isOffline);
  const watchPositionsRef = useRef<Record<string, Record<string, number>>>({});
  const watchSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingWatchDeltaRef = useRef<Record<string, Record<string, number>>>({});

  activeUserScopeRef.current = userScope;
  userProgressRef.current = userProgress;
  reviewedCourseIdsRef.current = reviewedCourseIds;
  isOfflineRef.current = isOffline;

  useEffect(() => {
    SpacedRepetitionService.setUserScope(userScope);
  }, [userScope]);

  useEffect(() => {
    return () => {
      if (watchSyncTimerRef.current) {
        clearTimeout(watchSyncTimerRef.current);
        watchSyncTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const unsub = SyncQueueManager.subscribe((count, isSyncing) => {
      setPendingSyncCount(count);
      setIsSyncingOffline(isSyncing);
    });
    return unsub;
  }, []);

  const syncUserEnrollments = useCallback(async (): Promise<string[] | null> => {
    if (!user?.id || !token) return null;
    const capturedScope = userScope;

    const serverLearning = await CompanionService.fetchLearningState();
    if (activeUserScopeRef.current !== capturedScope) return null;

    let pendingMutations: { action: string; payload: any }[] = [];
    try {
      pendingMutations = await SyncQueueManager.getPendingMutations(capturedScope);
    } catch {}
    if (activeUserScopeRef.current !== capturedScope) return null;

    const pendingEnrollIds = new Set(
      pendingMutations
        .filter((m) => m.action === 'ENROLL_COURSE' && m.payload?.id != null)
        .map((m) => String(m.payload.id))
    );
    const pendingCompleteCourseIds = new Set(
      pendingMutations
        .filter((m) => m.action === 'COMPLETE_COURSE' && m.payload?.id != null)
        .map((m) => String(m.payload.id))
    );
    const pendingLessonsByCourse: Record<string, string[]> = {};
    for (const m of pendingMutations) {
      if (m.action === 'COMPLETE_LESSON' && m.payload?.course_id != null && m.payload?.id != null) {
        const cid = String(m.payload.course_id);
        if (!pendingLessonsByCourse[cid]) pendingLessonsByCourse[cid] = [];
        pendingLessonsByCourse[cid].push(String(m.payload.id));
      }
    }

    const today = new Date().toISOString().split('T')[0];

    if (serverLearning !== null) {
      const serverIds = serverLearning.enrolledCourseIds;
      const serverIdSet = new Set(serverIds);

      setUserProgress((prev) => {
        const next: Record<string, UserProgress> = {};
        const candidateIds = Array.from(
          new Set([...serverIds, ...Object.keys(prev).filter((cid) => pendingEnrollIds.has(cid))])
        );

        for (const cId of candidateIds) {
          const prevProg = prev[cId];
          const serverProg = serverLearning.progress[cId];
          const matchedCourse = catalogCoursesRef.current.find((c) => c.id === cId);
          const firstLessonId = matchedCourse?.modules?.[0]?.lessons?.[0]?.id || `les-${cId}-1`;

          const mergedCompletedLessons = Array.from(
            new Set([
              ...(serverProg?.completedLessonIds || []),
              ...(pendingLessonsByCourse[cId] || []),
            ])
          );

          if (!serverIdSet.has(cId) && prevProg) {
            next[cId] = prevProg;
            continue;
          }

          next[cId] = {
            courseId: cId,
            enrolledDate: serverProg?.enrolledDate || prevProg?.enrolledDate || today,
            completedLessonIds: mergedCompletedLessons,
            lastAccessedLessonId: prevProg?.lastAccessedLessonId || firstLessonId,
            lastWatchPositionSeconds: prevProg?.lastWatchPositionSeconds,
            isCompleted: Boolean(serverProg?.isCompleted || pendingCompleteCourseIds.has(cId)),
            hasReviewed: Boolean(
              serverProg?.hasReviewed || serverLearning.reviewedCourseIds.includes(cId)
            ),
            completedDate: serverProg?.completedDate || prevProg?.completedDate,
            certificateId: serverProg?.certificateId,
            status: serverProg?.status,
            grade: serverProg?.grade,
          };
        }

        persistUserLearningKey(LEARNING_STORAGE_KEYS.PROGRESS, userScope, next);
        return next;
      });

      setReviewedCourseIds(serverLearning.reviewedCourseIds);
      persistUserLearningKey(
        LEARNING_STORAGE_KEYS.REVIEWS,
        userScope,
        serverLearning.reviewedCourseIds
      );

      setCertificates(serverLearning.certificates);
      persistUserLearningKey(
        LEARNING_STORAGE_KEYS.CERTIFICATES,
        userScope,
        serverLearning.certificates
      );

      if (serverLearning.watchPositions) {
        const mergedWatch: Record<string, Record<string, number>> = {
          ...watchPositionsRef.current,
        };
        for (const [cid, lessons] of Object.entries(serverLearning.watchPositions)) {
          const localLessons = mergedWatch[cid] || {};
          const nextCoursePositions: Record<string, number> = { ...localLessons };
          for (const [lid, serverSec] of Object.entries(lessons)) {
            const localVal = typeof localLessons[lid] === 'number' ? localLessons[lid] : 0;
            nextCoursePositions[lid] = Math.max(localVal, Number(serverSec) || 0);
          }
          mergedWatch[cid] = nextCoursePositions;
        }
        watchPositionsRef.current = mergedWatch;
        persistUserLearningKey(LEARNING_STORAGE_KEYS.WATCH_POSITIONS, userScope, mergedWatch);
      }

      return serverIds;
    }

    const serverIds = await CoursesService.fetchEnrolledCourseIdsFromServer();
    if (activeUserScopeRef.current !== capturedScope) return null;
    if (serverIds === null) return null;

    const serverIdSet = new Set(serverIds);

    setUserProgress((prev) => {
      let changed = false;
      const next: Record<string, UserProgress> = {};

      for (const [cId, prog] of Object.entries(prev)) {
        if (serverIdSet.has(cId) || pendingEnrollIds.has(cId)) {
          next[cId] = prog;
        } else {
          changed = true;
        }
      }

      for (const cId of serverIds) {
        if (next[cId]) continue;
        const matchedCourse = catalogCoursesRef.current.find((c) => c.id === cId);
        const firstLessonId = matchedCourse?.modules?.[0]?.lessons?.[0]?.id || `les-${cId}-1`;
        next[cId] = {
          courseId: cId,
          enrolledDate: today,
          completedLessonIds: [],
          lastAccessedLessonId: firstLessonId,
          isCompleted: Boolean(matchedCourse?.isCompleted),
        };
        changed = true;
      }

      if (!changed) return prev;
      persistUserLearningKey(LEARNING_STORAGE_KEYS.PROGRESS, userScope, next);
      return next;
    });

    return serverIds;
  }, [user?.id, token, userScope]);

  const syncOfflineData = useCallback(
    async (force?: boolean) => {
      const pendingBefore = await SyncQueueManager.getPendingMutations(userScope).catch(() => []);
      const pendingEnrollCourseIds = pendingBefore
        .filter((m) => m.action === 'ENROLL_COURSE' && m.payload?.id != null)
        .map((m) => String(m.payload.id));

      const result = await SyncQueueManager.processQueue(force, userScope);

      if (result.succeeded > 0 && pendingEnrollCourseIds.length > 0) {
        const pendingAfter = await SyncQueueManager.getPendingMutations(userScope).catch(() => []);
        const stillPendingSet = new Set(
          pendingAfter
            .filter((m) => m.action === 'ENROLL_COURSE' && m.payload?.id != null)
            .map((m) => String(m.payload.id))
        );
        for (const cid of pendingEnrollCourseIds) {
          if (!stillPendingSet.has(cid)) {
            AnalyticsService.trackRecommendationConversion(cid, {
              conversionType: 'free_enrollment_confirmed',
              learnerId: user?.id ? String(user.id) : null,
            });
          }
        }
      }

      if ((result.succeeded > 0 || result.failed > 0) && user?.id && token) {
        await syncUserEnrollments().catch(() => null);
      }
      return result;
    },
    [syncUserEnrollments, user?.id, token, userScope]
  );

  const catalog = useCatalogAndBrandingSync(isOffline, syncUserEnrollments);
  catalogCoursesRef.current = catalog.courses;

  useEffect(() => {
    AnalyticsService.setUser(
      user?.id ? { id: String(user.id), username: user.username, role: user.roles?.[0] } : null
    );
  }, [user?.id, user?.username, user?.roles]);

  useEffect(() => {
    let active = true;
    SyncQueueManager.setUserScope(userScope);
    AnalyticsService.hydrate().catch(() => {});
    setUserProgress({});
    setBookmarks([]);
    setCertificates([]);
    setNotes([]);
    setRsvpWorkshops([]);
    setCategoryAffinities({});
    setSearchKeywordsHistory([]);
    setReviewedCourseIds([]);
    watchPositionsRef.current = {};
    pendingWatchDeltaRef.current = {};
    if (watchSyncTimerRef.current) {
      clearTimeout(watchSyncTimerRef.current);
      watchSyncTimerRef.current = null;
    }

    (async () => {
      try {
        const hydrated = await hydrateUserLearningScope(userScope);
        if (!active) return;

        setUserProgress(hydrated.userProgress);
        watchPositionsRef.current = hydrated.watchPositions || {};
        setBookmarks(hydrated.bookmarks);
        setNotes(hydrated.notes);
        setRsvpWorkshops(hydrated.rsvpWorkshops);
        setCategoryAffinities(hydrated.categoryAffinities);
        setSearchKeywordsHistory(hydrated.searchKeywordsHistory);
        setReviewedCourseIds(hydrated.reviewedCourseIds);
        setCertificates(hydrated.certificates);

        if (user?.id && token) {
          await syncUserEnrollments();
        }
      } catch {}
    })();

    return () => {
      active = false;
    };
  }, [user?.id, token, userScope, syncUserEnrollments]);

  const enrollInCourse = (courseId: string) => {
    const course = catalog.courses.find((c) => c.id === courseId);
    const isPaid = Boolean(
      (course?.priceBdt && course.priceBdt > 0) || (course?.price && course.price > 0)
    );
    if (isPaid || !user?.id) return;

    const firstLessonId = course?.modules?.[0]?.lessons?.[0]?.id || `les-${courseId}-1`;
    setUserProgress((prev) => {
      if (prev[courseId]) return prev;
      const updated = {
        ...prev,
        [courseId]: {
          courseId,
          enrolledDate: new Date().toISOString().split('T')[0],
          completedLessonIds: [],
          lastAccessedLessonId: firstLessonId,
          isCompleted: false,
        },
      };
      persistUserLearningKey(LEARNING_STORAGE_KEYS.PROGRESS, userScope, updated);
      return updated;
    });

    SyncQueueManager.enqueue(
      'ENROLL_COURSE',
      Endpoints.LEARNPRESS.COURSE_ENROLL,
      { id: courseId },
      'POST',
      5,
      userScope
    )
      .then(async () => {
        if (isOfflineRef.current) return;
        const queueRes = await SyncQueueManager.processQueue(false, userScope);
        if (queueRes.succeeded > 0) {
          const pendingAfter = await SyncQueueManager.getPendingMutations(userScope).catch(
            () => []
          );
          const stillQueued = pendingAfter.some(
            (m) => m.action === 'ENROLL_COURSE' && String(m.payload?.id) === String(courseId)
          );
          if (!stillQueued) {
            AnalyticsService.trackRecommendationConversion(courseId, {
              conversionType: 'free_enrollment_confirmed',
              learnerId: user?.id ? String(user.id) : null,
            });
          }
        }
      })
      .catch(() => {});
  };

  const { coursesRef: enrollmentCatalogCoursesRef, loadCourseDetail: loadEnrollmentCourseDetail } =
    catalog;

  /**
   * Records enrollment locally ONLY after server-side confirmation (no blind queue mutation).
   */
  const confirmServerEnrollments = useCallback(
    (
      courseIds: string[],
      options?: {
        conversionType?:
          'free_enrollment_confirmed' | 'paid_purchase_confirmed' | 'course_enrollment_confirmed';
      }
    ) => {
      const uniqueIds = Array.from(new Set(courseIds.map((id) => String(id)).filter(Boolean)));
      if (uniqueIds.length === 0) return;

      const conversionType = options?.conversionType || 'course_enrollment_confirmed';
      for (const enrolledId of uniqueIds) {
        AnalyticsService.trackRecommendationConversion(enrolledId, {
          conversionType,
          learnerId: user?.id ? String(user.id) : null,
        });
      }

      setUserProgress((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const courseId of uniqueIds) {
          if (next[courseId]) continue;
          const course = enrollmentCatalogCoursesRef.current.find((c) => c.id === courseId);
          const firstLessonId = course?.modules?.[0]?.lessons?.[0]?.id || `les-${courseId}-1`;
          next[courseId] = {
            courseId,
            enrolledDate: new Date().toISOString().split('T')[0],
            completedLessonIds: [],
            lastAccessedLessonId: firstLessonId,
            isCompleted: false,
          };
          changed = true;
        }
        if (!changed) return prev;
        userProgressRef.current = next;
        persistUserLearningKey(LEARNING_STORAGE_KEYS.PROGRESS, userScope, next);
        return next;
      });

      // Immediately hydrate any newly enrolled courses (or bundle items) missing from the local catalog
      // so My Courses displays them right away without requiring an app restart.
      for (const enrolledId of uniqueIds) {
        const existingCourse = enrollmentCatalogCoursesRef.current.find((c) => c.id === enrolledId);
        if (!existingCourse || !existingCourse.modules || existingCourse.modules.length === 0) {
          Promise.resolve(loadEnrollmentCourseDetail(enrolledId)).catch(() => {});
        }
      }
      if (user?.id && token && !isOfflineRef.current) {
        syncUserEnrollments().catch(() => {});
      }
    },
    [
      enrollmentCatalogCoursesRef,
      loadEnrollmentCourseDetail,
      userScope,
      user?.id,
      token,
      syncUserEnrollments,
    ]
  );

  const markLessonCompleted = (courseId: string, lessonId: string) => {
    const course = catalog.courses.find((c) => c.id === courseId);
    if (!course) return;

    const isPaidCourse = Boolean(
      (course.priceBdt && course.priceBdt > 0) || (course.price && course.price > 0)
    );

    const prevProgress = userProgressRef.current;
    const existing = prevProgress[courseId];
    // Prevent watching/completing a free-preview lesson from fabricating a paid enrollment entry
    if (!existing && isPaidCourse && !canBypassCourseLocks) {
      return;
    }

    const current = existing || {
      courseId,
      enrolledDate: new Date().toISOString().split('T')[0],
      completedLessonIds: [],
      lastAccessedLessonId: lessonId,
      isCompleted: false,
    };
    if (current.completedLessonIds.includes(lessonId)) return;

    const newCompleted = [...current.completedLessonIds, lessonId];
    const totalLessons = course.modules?.reduce((acc, m) => acc + (m.lessons?.length || 0), 0) || 0;
    const isCourseCompleted = totalLessons > 0 && newCompleted.length >= totalLessons;
    const userHasReviewed =
      reviewedCourseIdsRef.current.includes(courseId) || !!current.hasReviewed;

    const updated: Record<string, UserProgress> = {
      ...prevProgress,
      [courseId]: {
        ...current,
        completedLessonIds: newCompleted,
        lastAccessedLessonId: lessonId,
        isCompleted: isCourseCompleted,
        hasReviewed: userHasReviewed,
        completedDate: isCourseCompleted
          ? current.completedDate || new Date().toISOString().split('T')[0]
          : current.completedDate,
        certificateId: current.certificateId,
      },
    };

    userProgressRef.current = updated;
    setUserProgress(updated);
    persistUserLearningKey(LEARNING_STORAGE_KEYS.PROGRESS, userScope, updated);

    SyncQueueManager.enqueue(
      'COMPLETE_LESSON',
      Endpoints.LEARNPRESS.LESSON_FINISH,
      {
        id: lessonId,
        course_id: courseId,
      },
      'POST',
      5,
      userScope
    )
      .then(async () => {
        if (isCourseCompleted) {
          await SyncQueueManager.enqueue(
            'COMPLETE_COURSE',
            Endpoints.LEARNPRESS.COURSE_FINISH,
            { id: courseId },
            'POST',
            5,
            userScope
          );
        }
        if (isOfflineRef.current) return;
        const res = await SyncQueueManager.processQueue(false, userScope).catch(() => null);
        if (isCourseCompleted && res && res.succeeded > 0 && user?.id && token) {
          await syncUserEnrollments().catch(() => null);
        }
      })
      .catch(() => {});
  };

  const coursesById = useMemo(() => {
    const map = new Map<string, Course>();
    for (let i = 0; i < catalog.courses.length; i++) {
      map.set(catalog.courses[i].id, catalog.courses[i]);
    }
    return map;
  }, [catalog.courses]);

  const bookmarkSet = useMemo(() => new Set(bookmarks), [bookmarks]);
  const rsvpSet = useMemo(() => new Set(rsvpWorkshops), [rsvpWorkshops]);
  const reviewedSet = useMemo(() => new Set(reviewedCourseIds), [reviewedCourseIds]);

  const toggleBookmark = useCallback(
    (courseId: string) => {
      setBookmarks((prev) => {
        const next = prev.includes(courseId)
          ? prev.filter((id) => id !== courseId)
          : [...prev, courseId];
        persistUserLearningKey(LEARNING_STORAGE_KEYS.BOOKMARKS, userScope, next);
        return next;
      });
    },
    [userScope]
  );

  const isBookmarked = useCallback((courseId: string) => bookmarkSet.has(courseId), [bookmarkSet]);

  const addNote = useCallback(
    (courseId: string, lessonId: string, text: string, timestamp?: string) => {
      const newNote: Note = {
        id: `note-${Date.now()}`,
        courseId,
        lessonId,
        timestamp: timestamp || '00:00',
        text,
        createdAt: new Date().toISOString().split('T')[0],
      };
      setNotes((prev) => {
        const updated = [newNote, ...prev];
        persistUserLearningKey(LEARNING_STORAGE_KEYS.NOTES, userScope, updated);
        return updated;
      });
    },
    [userScope]
  );

  const addCourseReview = useCallback(
    (courseId: string, reviewData: Omit<Review, 'id' | 'date'>) => {
      const newReview: Review = {
        ...reviewData,
        id: `rev-${Date.now()}`,
        date: new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
      };
      const { setCourses } = catalog;
      setCourses((prevCourses) =>
        prevCourses.map((c) => {
          if (c.id !== courseId) return c;
          const updatedReviews = [newReview, ...(c.reviews || [])];
          const newAvgRating =
            updatedReviews.reduce((sum, r) => sum + r.rating, 0) / updatedReviews.length;
          return {
            ...c,
            reviews: updatedReviews,
            reviewsCount: updatedReviews.length,
            rating: Number(newAvgRating.toFixed(1)),
          };
        })
      );
    },
    [catalog]
  );

  const deleteNote = useCallback(
    (noteId: string) => {
      setNotes((prev) => {
        const updated = prev.filter((n) => n.id !== noteId);
        persistUserLearningKey(LEARNING_STORAGE_KEYS.NOTES, userScope, updated);
        return updated;
      });
    },
    [userScope]
  );

  const restoreNote = useCallback(
    (note: Note) => {
      setNotes((prev) => {
        if (prev.some((n) => n.id === note.id)) return prev;
        const updated = [note, ...prev];
        persistUserLearningKey(LEARNING_STORAGE_KEYS.NOTES, userScope, updated);
        return updated;
      });
    },
    [userScope]
  );

  const getNotesForLesson = useCallback(
    (courseId: string, lessonId: string) =>
      notes.filter((n) => n.courseId === courseId && n.lessonId === lessonId),
    [notes]
  );

  const getCourseProgressPercentage = useCallback(
    (courseId: string): number => {
      const course = coursesById.get(courseId);
      if (!course) return 0;
      const progress = userProgress[courseId];
      if (!progress) return 0;
      if (progress.isCompleted) return 100;

      const moduleLessons =
        course.modules?.reduce((acc, m) => acc + (m.lessons?.length || 0), 0) || 0;
      const totalLessons = moduleLessons > 0 ? moduleLessons : course.lecturesCount || 0;
      if (totalLessons === 0) return 0;
      return Math.min(100, Math.round((progress.completedLessonIds.length / totalLessons) * 100));
    },
    [coursesById, userProgress]
  );

  const recordWatchPosition = useCallback(
    (courseId: string, lessonId: string, seconds: number) => {
      const clampedSec = Math.max(0, Math.floor(seconds));
      const nextPositions = {
        ...watchPositionsRef.current,
        [courseId]: {
          ...(watchPositionsRef.current[courseId] || {}),
          [lessonId]: clampedSec,
        },
      };
      watchPositionsRef.current = nextPositions;
      persistUserLearningKey(LEARNING_STORAGE_KEYS.WATCH_POSITIONS, userScope, nextPositions);

      if (user?.id && token && !isOffline) {
        pendingWatchDeltaRef.current = {
          ...pendingWatchDeltaRef.current,
          [courseId]: {
            ...(pendingWatchDeltaRef.current[courseId] || {}),
            [lessonId]: clampedSec,
          },
        };
        if (watchSyncTimerRef.current) {
          clearTimeout(watchSyncTimerRef.current);
        }
        watchSyncTimerRef.current = setTimeout(() => {
          watchSyncTimerRef.current = null;
          const delta = pendingWatchDeltaRef.current;
          pendingWatchDeltaRef.current = {};
          if (Object.keys(delta).length > 0) {
            CompanionService.syncEngagementState({ watchPositions: delta }).catch(() => {});
          }
        }, 2000);
      }

      // Update lastAccessedLessonId and monotonic watchedSecondsByLesson only for genuinely enrolled courses
      setUserProgress((prev) => {
        const existing = prev[courseId];
        if (!existing) return prev;
        const prevMaxWatched = existing.watchedSecondsByLesson?.[lessonId] ?? 0;
        const nextMaxWatched = Math.max(prevMaxWatched, clampedSec);
        if (
          existing.lastAccessedLessonId === lessonId &&
          existing.lastWatchPositionSeconds?.[lessonId] === clampedSec &&
          prevMaxWatched === nextMaxWatched
        ) {
          return prev;
        }
        const updated = {
          ...prev,
          [courseId]: {
            ...existing,
            lastAccessedLessonId: lessonId,
            lastWatchPositionSeconds: {
              ...(existing.lastWatchPositionSeconds || {}),
              [lessonId]: clampedSec,
            },
            watchedSecondsByLesson: {
              ...(existing.watchedSecondsByLesson || {}),
              [lessonId]: nextMaxWatched,
            },
          },
        };
        userProgressRef.current = updated;
        persistUserLearningKey(LEARNING_STORAGE_KEYS.PROGRESS, userScope, updated);
        return updated;
      });
    },
    [userScope, user?.id, token, isOffline]
  );

  const getWatchPosition = useCallback(
    (courseId: string, lessonId: string): number =>
      watchPositionsRef.current[courseId]?.[lessonId] ??
      userProgress[courseId]?.lastWatchPositionSeconds?.[lessonId] ??
      0,
    [userProgress]
  );

  const getMaxWatchedSeconds = useCallback(
    (courseId: string, lessonId: string): number =>
      Math.max(
        userProgress[courseId]?.watchedSecondsByLesson?.[lessonId] ?? 0,
        watchPositionsRef.current[courseId]?.[lessonId] ?? 0,
        userProgress[courseId]?.lastWatchPositionSeconds?.[lessonId] ?? 0
      ),
    [userProgress]
  );

  const recordQuizPassed = useCallback(
    (courseId: string, quizLessonId: string) => {
      if (!courseId || !quizLessonId) return;
      setUserProgress((prev) => {
        const existing = prev[courseId];
        if (!existing) return prev;
        const prevPassed = existing.passedQuizIds || [];
        if (prevPassed.includes(quizLessonId)) return prev;
        const updated = {
          ...prev,
          [courseId]: {
            ...existing,
            passedQuizIds: [...prevPassed, quizLessonId],
          },
        };
        userProgressRef.current = updated;
        persistUserLearningKey(LEARNING_STORAGE_KEYS.PROGRESS, userScope, updated);
        return updated;
      });
      actionDispatchRef.current.markLessonCompleted(courseId, quizLessonId);
    },
    [userScope]
  );

  const rsvpForWorkshop = useCallback(
    (workshopId: string) => {
      setRsvpWorkshops((prev) => {
        if (prev.includes(workshopId)) return prev;
        const updated = [...prev, workshopId];
        persistUserLearningKey(LEARNING_STORAGE_KEYS.WORKSHOPS, userScope, updated);
        return updated;
      });
    },
    [userScope]
  );

  const toggleWorkshopRsvp = useCallback(
    (workshopId: string): boolean => {
      const exists = rsvpSet.has(workshopId);
      setRsvpWorkshops((prev) => {
        const updated = prev.includes(workshopId)
          ? prev.filter((id) => id !== workshopId)
          : [...prev, workshopId];
        persistUserLearningKey(LEARNING_STORAGE_KEYS.WORKSHOPS, userScope, updated);
        return updated;
      });
      return !exists;
    },
    [rsvpSet, userScope]
  );

  const isRsvpd = useCallback((workshopId: string) => rsvpSet.has(workshopId), [rsvpSet]);
  const getCourseById = useCallback(
    (courseId: string) => {
      const cleanId = String(courseId || '').trim();
      if (!cleanId) return undefined;
      return (
        coursesById.get(cleanId) ||
        catalog.courses.find(
          (c) => c.id === cleanId || (c.slug && c.slug.toLowerCase() === cleanId.toLowerCase())
        )
      );
    },
    [coursesById, catalog.courses]
  );
  const getWorkshopById = useCallback(
    (workshopId: string) => catalog.workshops.find((w) => w.id === workshopId),
    [catalog.workshops]
  );

  const recordCategoryInteraction = useCallback(
    (categoryId: string) => {
      if (!categoryId || categoryId === 'all') return;
      setCategoryAffinities((prev) => {
        const updated = { ...prev, [categoryId]: (prev[categoryId] || 0) + 1 };
        persistUserLearningKey(LEARNING_STORAGE_KEYS.AFFINITIES, userScope, updated);
        return updated;
      });
    },
    [userScope]
  );

  const recordSearchKeyword = useCallback(
    (keyword: string) => {
      const trimmed = keyword.trim().toLowerCase();
      if (!trimmed || trimmed.length < 2) return;
      setSearchKeywordsHistory((prev) => {
        const updated = [trimmed, ...prev.filter((k) => k !== trimmed)].slice(0, 10);
        persistUserLearningKey(LEARNING_STORAGE_KEYS.SEARCH_HISTORY, userScope, updated);
        return updated;
      });
    },
    [userScope]
  );

  const hasReviewedCourse = useCallback(
    (courseId: string) => reviewedSet.has(courseId) || !!userProgress[courseId]?.hasReviewed,
    [reviewedSet, userProgress]
  );

  const isCertificateUnlocked = useCallback(
    (courseId: string) => {
      if (canBypassCourseLocks) return true;
      const progress = userProgress[courseId];
      const hasServerCert =
        Boolean(progress?.certificateId) || certificates.some((c) => c.courseId === courseId);
      return Boolean(progress?.isCompleted && hasReviewedCourse(courseId) && hasServerCert);
    },
    [canBypassCourseLocks, userProgress, certificates, hasReviewedCourse]
  );

  const getCertificateEligibility = useCallback(
    (courseId: string) =>
      computeCertificateEligibility({
        course: coursesById.get(courseId),
        progress: userProgress[courseId],
        watchPositions: watchPositionsRef.current[courseId],
        hasReviewed: hasReviewedCourse(courseId),
        hasCertificate: certificates.some((c) => c.courseId === courseId),
      }),
    [coursesById, userProgress, hasReviewedCourse, certificates]
  );

  const unlockCertificateForDev = (courseId: string, studentName?: string): Certificate | null => {
    const devEnabled = typeof __DEV__ !== 'undefined' && __DEV__;
    if (!devEnabled) return null;

    const course = catalog.courses.find((c) => c.id === courseId);
    if (!course) return null;

    const recipientName =
      studentName || user?.displayName || user?.name || user?.username || 'Executive Developer';
    const current = userProgress[courseId] || {
      courseId,
      enrolledDate: new Date().toISOString().split('T')[0],
      completedLessonIds: course.modules?.flatMap((m) => m.lessons.map((l) => l.id)) || [],
      isCompleted: true,
    };

    let cert = certificates.find((c) => c.courseId === courseId);
    const certId =
      current.certificateId ||
      cert?.credentialId ||
      buildCertificateRecord(course, recipientName).credentialId;

    if (!cert) {
      cert = buildCertificateRecord(course, recipientName, certId);
      setCertificates((prev) => {
        const nextCerts = [cert!, ...prev.filter((c) => c.courseId !== courseId)];
        persistUserLearningKey(LEARNING_STORAGE_KEYS.CERTIFICATES, userScope, nextCerts);
        return nextCerts;
      });
    }

    if (!reviewedCourseIds.includes(courseId)) {
      const nextReviewed = [...reviewedCourseIds, courseId];
      setReviewedCourseIds(nextReviewed);
      persistUserLearningKey(LEARNING_STORAGE_KEYS.REVIEWS, userScope, nextReviewed);
    }

    const updated = {
      ...userProgress,
      [courseId]: {
        ...current,
        completedLessonIds:
          course.modules?.flatMap((m) => m.lessons.map((l) => l.id)) || current.completedLessonIds,
        isCompleted: true,
        hasReviewed: true,
        certificateId: certId,
        completedDate: current.completedDate || new Date().toISOString().split('T')[0],
      },
    };
    setUserProgress(updated);
    persistUserLearningKey(LEARNING_STORAGE_KEYS.PROGRESS, userScope, updated);
    return cert;
  };

  const submitMandatoryCourseReview = async (
    courseId: string,
    rating: number,
    feedback: string,
    userName = 'Executive Graduate',
    userRole = 'Learner'
  ): Promise<Certificate | null> => {
    if (!user?.id || !token) {
      throw new Error('Please sign in to submit your review and unlock your certificate.');
    }

    // Flush any pending lesson/course completion mutations so WordPress reflects 100% completion first.
    await SyncQueueManager.processQueue(true, userScope).catch(() => null);

    const serverResult = await CoursesService.submitCourseReview({
      courseId,
      rating,
      feedback,
      requireCompletion: true,
    });

    if (!serverResult.courseCompleted || !serverResult.hasReviewed) {
      throw new Error(
        'Course completion and review verification could not be confirmed by the server.'
      );
    }

    if (serverResult.review) {
      catalog.setCourses((prevCourses) =>
        prevCourses.map((c) => {
          if (c.id !== courseId) return c;
          const existing = (c.reviews || []).filter((r) => r.id !== serverResult.review!.id);
          const updatedReviews = [
            {
              ...serverResult.review!,
              userName: serverResult.review!.userName || userName,
              userRole,
            },
            ...existing,
          ];
          const avg = updatedReviews.reduce((sum, r) => sum + r.rating, 0) / updatedReviews.length;
          return {
            ...c,
            reviews: updatedReviews,
            reviewsCount: Math.max(c.reviewsCount || 0, updatedReviews.length),
            rating: Number(avg.toFixed(1)),
          };
        })
      );
    } else {
      addCourseReview(courseId, { userName, userAvatar: '', rating, comment: feedback, userRole });
    }

    setReviewedCourseIds((prev) => {
      const next = prev.includes(courseId) ? prev : [...prev, courseId];
      persistUserLearningKey(LEARNING_STORAGE_KEYS.REVIEWS, userScope, next);
      return next;
    });

    const serverCert = serverResult.certificate;
    if (serverCert) {
      setCertificates((prev) => {
        const nextCerts = [serverCert, ...prev.filter((c) => c.courseId !== courseId)];
        persistUserLearningKey(LEARNING_STORAGE_KEYS.CERTIFICATES, userScope, nextCerts);
        return nextCerts;
      });
    }

    setUserProgress((prev) => {
      const current = prev[courseId] || {
        courseId,
        enrolledDate: new Date().toISOString().split('T')[0],
        completedLessonIds: [],
        isCompleted: true,
      };
      const updated = {
        ...prev,
        [courseId]: {
          ...current,
          isCompleted: true,
          hasReviewed: true,
          completedDate: current.completedDate || new Date().toISOString().split('T')[0],
          certificateId: serverCert?.credentialId || current.certificateId,
        },
      };
      persistUserLearningKey(LEARNING_STORAGE_KEYS.PROGRESS, userScope, updated);
      return updated;
    });

    return serverCert;
  };

  const recommendedCoursesResult = useMemo(
    () =>
      computeRecommendedCourses({
        courses: catalog.courses,
        categories: catalog.categories,
        userProgress,
        categoryAffinities,
        searchKeywordsHistory,
      }),
    [catalog.courses, catalog.categories, userProgress, categoryAffinities, searchKeywordsHistory]
  );

  const getRecommendedCourses = useCallback(
    () => recommendedCoursesResult,
    [recommendedCoursesResult]
  );

  const hasActiveLiveWorkshop = useMemo(
    () => catalog.workshops.some((w) => !!w.isLive),
    [catalog.workshops]
  );

  const actionDispatchRef = useRef({
    toggleBookmark,
    enrollInCourse,
    markLessonCompleted,
    recordCategoryInteraction,
    recordSearchKeyword,
    recordWatchPosition,
    refreshCourses: catalog.refreshCourses,
    refreshBranding: catalog.refreshBranding,
    unlockCertificateForDev,
    submitMandatoryCourseReview,
  });
  actionDispatchRef.current = {
    toggleBookmark,
    enrollInCourse,
    markLessonCompleted,
    recordCategoryInteraction,
    recordSearchKeyword,
    recordWatchPosition,
    refreshCourses: catalog.refreshCourses,
    refreshBranding: catalog.refreshBranding,
    unlockCertificateForDev,
    submitMandatoryCourseReview,
  };

  const stableToggleBookmark = useCallback(
    (courseId: string) => actionDispatchRef.current.toggleBookmark(courseId),
    []
  );
  const stableEnrollInCourse = useCallback(
    (courseId: string) => actionDispatchRef.current.enrollInCourse(courseId),
    []
  );
  const stableMarkLessonCompleted = useCallback(
    (courseId: string, lessonId: string) =>
      actionDispatchRef.current.markLessonCompleted(courseId, lessonId),
    []
  );
  const stableRecordCategoryInteraction = useCallback(
    (categoryId: string) => actionDispatchRef.current.recordCategoryInteraction(categoryId),
    []
  );
  const stableRecordSearchKeyword = useCallback(
    (keyword: string) => actionDispatchRef.current.recordSearchKeyword(keyword),
    []
  );
  const stableRecordWatchPosition = useCallback(
    (courseId: string, lessonId: string, seconds: number) =>
      actionDispatchRef.current.recordWatchPosition(courseId, lessonId, seconds),
    []
  );
  const stableRefreshCourses = useCallback(() => actionDispatchRef.current.refreshCourses(), []);
  const stableRefreshBranding = useCallback(
    (force?: boolean) => actionDispatchRef.current.refreshBranding(force),
    []
  );
  const stableUnlockCertificateForDev = useCallback(
    (courseId: string, studentName?: string) =>
      actionDispatchRef.current.unlockCertificateForDev(courseId, studentName),
    []
  );
  const stableSubmitMandatoryCourseReview = useCallback(
    (courseId: string, rating: number, feedback: string, userName?: string, userRole?: string) =>
      actionDispatchRef.current.submitMandatoryCourseReview(
        courseId,
        rating,
        feedback,
        userName,
        userRole
      ),
    []
  );

  const actionsValue = useMemo<LearningActionsContextType>(
    () => ({
      toggleBookmark: stableToggleBookmark,
      setSelectedCategory,
      setSearchQuery,
      recordCategoryInteraction: stableRecordCategoryInteraction,
      recordSearchKeyword: stableRecordSearchKeyword,
      enrollInCourse: stableEnrollInCourse,
      markLessonCompleted: stableMarkLessonCompleted,
      recordWatchPosition: stableRecordWatchPosition,
      refreshCourses: stableRefreshCourses,
      refreshBranding: stableRefreshBranding,
    }),
    [
      stableToggleBookmark,
      stableRecordCategoryInteraction,
      stableRecordSearchKeyword,
      stableEnrollInCourse,
      stableMarkLessonCompleted,
      stableRecordWatchPosition,
      stableRefreshCourses,
      stableRefreshBranding,
    ]
  );

  const value = useMemo<LearningContextType>(
    () => ({
      courses: catalog.courses,
      totalCourseCount: catalog.totalCourseCount,
      categories: catalog.categories,
      workshops: catalog.workshops,
      hasActiveLiveWorkshop,
      blogPosts: catalog.blogPosts,
      isLoadingCourses: catalog.isLoadingCourses,
      coursesError: catalog.coursesError,
      userProgress,
      bookmarks,
      certificates,
      notes,
      rsvpWorkshops,
      selectedCategory,
      searchQuery,
      setSelectedCategory,
      setSearchQuery,
      refreshCourses: stableRefreshCourses,
      loadCourseDetail: catalog.loadCourseDetail,
      enrollInCourse: stableEnrollInCourse,
      confirmServerEnrollments,
      markLessonCompleted: stableMarkLessonCompleted,
      toggleBookmark: stableToggleBookmark,
      isBookmarked,
      addNote,
      deleteNote,
      restoreNote,
      getNotesForLesson,
      getCourseProgressPercentage,
      recordWatchPosition: stableRecordWatchPosition,
      getWatchPosition,
      getMaxWatchedSeconds,
      recordQuizPassed,
      getCertificateEligibility,
      addCourseReview,
      rsvpForWorkshop,
      toggleWorkshopRsvp,
      isRsvpd,
      getCourseById,
      getWorkshopById,
      recordCategoryInteraction: stableRecordCategoryInteraction,
      recordSearchKeyword: stableRecordSearchKeyword,
      getRecommendedCourses,
      reviewedCourseIds,
      hasReviewedCourse,
      isCertificateUnlocked,
      unlockCertificateForDev: stableUnlockCertificateForDev,
      submitMandatoryCourseReview: stableSubmitMandatoryCourseReview,
      pendingSyncCount,
      isSyncingOffline,
      syncOfflineData,
      siteBranding: catalog.siteBranding,
      banners: catalog.banners,
      partnerLogos: catalog.partnerLogos,
      homeFeatures: catalog.homeFeatures,
      specialBundles: catalog.specialBundles,
      studentTestimonials: catalog.studentTestimonials,
      appRemoteConfig: catalog.appRemoteConfig,
      isBrandingLoading: catalog.isBrandingLoading,
      refreshBranding: stableRefreshBranding,
      lastSyncedAt: catalog.lastSyncedAt,
      isBackgroundSyncing: catalog.isBackgroundSyncing,
    }),
    [
      catalog.courses,
      catalog.totalCourseCount,
      catalog.categories,
      catalog.workshops,
      hasActiveLiveWorkshop,
      catalog.blogPosts,
      catalog.isLoadingCourses,
      catalog.coursesError,
      userProgress,
      bookmarks,
      certificates,
      notes,
      rsvpWorkshops,
      selectedCategory,
      searchQuery,
      stableRefreshCourses,
      catalog.loadCourseDetail,
      stableEnrollInCourse,
      confirmServerEnrollments,
      stableMarkLessonCompleted,
      stableToggleBookmark,
      isBookmarked,
      addNote,
      deleteNote,
      restoreNote,
      getNotesForLesson,
      getCourseProgressPercentage,
      stableRecordWatchPosition,
      getWatchPosition,
      getMaxWatchedSeconds,
      recordQuizPassed,
      getCertificateEligibility,
      addCourseReview,
      rsvpForWorkshop,
      toggleWorkshopRsvp,
      isRsvpd,
      getCourseById,
      getWorkshopById,
      stableRecordCategoryInteraction,
      stableRecordSearchKeyword,
      getRecommendedCourses,
      reviewedCourseIds,
      hasReviewedCourse,
      isCertificateUnlocked,
      stableUnlockCertificateForDev,
      stableSubmitMandatoryCourseReview,
      pendingSyncCount,
      isSyncingOffline,
      syncOfflineData,
      catalog.siteBranding,
      catalog.banners,
      catalog.partnerLogos,
      catalog.homeFeatures,
      catalog.specialBundles,
      catalog.studentTestimonials,
      catalog.appRemoteConfig,
      catalog.isBrandingLoading,
      stableRefreshBranding,
      catalog.lastSyncedAt,
      catalog.isBackgroundSyncing,
    ]
  );

  return (
    <LearningActionsContext.Provider value={actionsValue}>
      <LearningContext.Provider value={value}>{children}</LearningContext.Provider>
    </LearningActionsContext.Provider>
  );
};

export const useLearning = () => useContext(LearningContext);
export const useLearningActions = () => useContext(LearningActionsContext);
