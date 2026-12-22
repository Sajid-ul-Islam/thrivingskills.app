import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { isUserAdmin } from '../context/AuthContext';
import { EnrolledCoursesGrid } from '../screens/my-learning/MyLearningTabPanels';
import {
  MAX_SYNC_ATTEMPTS,
  RETRY_DELAYS_MS,
} from '../components/modals/payment/usePaymentCheckout';
import { Certificate, Course, UserProgress } from '../types';

jest.mock('react-native-webview', () => ({
  WebView: () => null,
}));

jest.mock('../utils/haptics', () => ({
  triggerHaptic: jest.fn(),
}));

const sampleCourse: Course = {
  id: '202',
  title: 'Business Communication Mastery',
  slug: 'business-communication-mastery',
  subtitle: 'Master communication',
  category: 'leadership',
  instructor: {
    id: '1',
    name: 'Lead Instructor',
    title: 'Director',
    company: 'Thriving Skills',
    avatar: '',
    bio: '',
    rating: 4.9,
    studentsCount: 500,
    coursesCount: 5,
  },
  rating: 4.8,
  reviewsCount: 25,
  enrolledCount: 300,
  durationHours: 2,
  lecturesCount: 2,
  certificateIncluded: true,
  language: 'English',
  lastUpdated: '2026-12-14',
  level: 'Beginner',
  price: 1000,
  originalPrice: 1500,
  priceBdt: 1000,
  thumbnail: 'https://staging.thrivingskill.com/thumb.jpg',
  description: 'Test course',
  highlights: [],
  prerequisites: [],
  modules: [
    {
      id: 'm1',
      title: 'Module 1',
      lessons: [
        { id: 'les-1', title: 'Lesson 1', duration: '5:00', type: 'lesson' },
        { id: 'les-2', title: 'Lesson 2', duration: '5:00', type: 'lesson' },
      ],
    },
  ],
  reviews: [],
};

const sampleCert: Certificate = {
  id: 'cert-202-1',
  courseId: '202',
  courseTitle: sampleCourse.title,
  studentName: 'Test Student',
  instructorName: 'Lead Instructor',
  issueDate: 'December 14, 2026',
  credentialId: 'TS-2026-TEST1234',
  verificationUrl: 'https://staging.thrivingskill.com/?tsmb_cert=TS-2026-TEST1234',
  serverVerified: true,
};

const mockColors = {
  surfaceCard: '#FFFFFF',
  surfaceSubtle: '#F5F7FA',
  border: '#E2E8F0',
  text: '#102F53',
  textMuted: '#64748B',
  primary: '#102F53',
  onPrimary: '#FFFFFF',
  accent: '#E34234',
  onAccent: '#FFFFFF',
};

describe('Student Role Isolation, Rewatch UX & Post-Payment Sync', () => {
  it('strictly classifies subscriber accounts as non-admin and administrator accounts as admin', () => {
    expect(isUserAdmin({ id: 5, username: 'student1', roles: ['subscriber'] } as any)).toBe(false);
    expect(isUserAdmin({ id: 6, username: 'instructor1', roles: ['lp_teacher'] } as any)).toBe(
      false
    );
    expect(isUserAdmin({ id: 1, username: 'admin', roles: ['administrator'] } as any)).toBe(true);
  });

  it('keeps an explicit Rewatch CTA alongside Certificate on completed courses in My Courses', async () => {
    const onNavigateToLesson = jest.fn();
    const onSelectCert = jest.fn();
    const userProgress: Record<string, UserProgress> = {
      '202': {
        courseId: '202',
        enrolledDate: '2026-12-01',
        completedLessonIds: ['les-1', 'les-2'],
        lastAccessedLessonId: 'les-2',
        isCompleted: true,
        hasReviewed: true,
        status: 'passed',
        certificateId: sampleCert.credentialId,
      },
    };

    const { getByText } = await render(
      <EnrolledCoursesGrid
        list={[sampleCourse]}
        isTablet={false}
        isDark={false}
        isBangla={false}
        colors={mockColors}
        userProgress={userProgress}
        certificates={[sampleCert]}
        getCourseProgressPercentage={() => 100}
        getCourseStatus={() => 'passed'}
        hasReviewedCourse={() => true}
        onNavigateToCourse={jest.fn()}
        onNavigateToLesson={onNavigateToLesson}
        onSelectCert={onSelectCert}
        onOpenMandatoryReview={jest.fn()}
      />
    );

    const rewatchBtn = getByText('Rewatch');
    const certBtn = getByText('Certificate');
    expect(rewatchBtn).toBeTruthy();
    expect(certBtn).toBeTruthy();

    fireEvent.press(rewatchBtn);
    expect(onNavigateToLesson).toHaveBeenCalledWith('202', 'les-1');

    fireEvent.press(certBtn);
    expect(onSelectCert).toHaveBeenCalledWith(sampleCert);
  });

  it('uses an extended ~25s progressive polling window for post-payment enrollment confirmation', () => {
    expect(MAX_SYNC_ATTEMPTS).toBeGreaterThanOrEqual(7);
    const totalWaitMs = RETRY_DELAYS_MS.reduce((acc, ms) => acc + ms, 0);
    expect(totalWaitMs).toBeGreaterThanOrEqual(20000);
  });
});
