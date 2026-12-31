import React, { useEffect, useRef, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { useModal } from '../../context/ModalContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useYouTube } from '../../context/YouTubeContext';
import { useLearning } from '../../context/LearningContext';
import { CartItem, useCart } from '../../context/CartContext';
import { BrandDrawer } from './BrandDrawer';
import { SupportContactModal } from '../modals/SupportContactModal';
import { AppUpdateModal } from '../modals/AppUpdateModal';
import { SubscriptionModal } from '../modals/SubscriptionModal';
import { NotificationModal } from '../modals/NotificationModal';
import { SkillAssessmentModal } from '../modals/SkillAssessmentModal';
import { CorporateInquiryModal } from '../modals/CorporateInquiryModal';
import { CartModal } from '../modals/CartModal';
import { PaymentModal } from '../modals/PaymentModal';
import { AuthModal } from '../modals/AuthModal';
import { YouTubePlayerModal } from '../player/YouTubePlayerModal';
import { UniversalSearchModal } from '../modals/UniversalSearchModal';
import { BrandSplashScreen } from '../splash/BrandSplashScreen';
import { Course, RootTab } from '../../types';

interface AppModalHostProps {
  onNavigateTab: (tab: RootTab) => void;
  onNavigateToCourse: (courseId: string) => void;
  onOpenYouTube: () => void;
}

/**
 * Centralized Modal Manager Host rendering every application-wide modal, drawer,
 * auth gate, splash overlay, and hardware-back modal dismiss handler.
 */
export const AppModalHost: React.FC<AppModalHostProps> = ({
  onNavigateTab,
  onNavigateToCourse,
  onOpenYouTube,
}) => {
  const { isBangla } = useLanguage();
  const {
    activeModal,
    isModalOpen,
    openModal,
    closeModal,
    isSplashVisible,
    setIsSplashVisible,
    authInitialMode,
    setAuthInitialMode,
  } = useModal();
  const {
    isAuthenticated,
    isLoading: isAuthLoading,
    isGuest,
    isAuthModalVisible,
    setAuthModalVisible,
    sessionExpiredNotice,
    clearSessionExpiredNotice,
  } = useAuth();
  const { activeVideo, playerMode, closePlayer, minimizePlayer, playVideo } = useYouTube();
  const { courses } = useLearning();
  const { refreshCart } = useCart();
  const [cartCheckoutState, setCartCheckoutState] = useState<{
    course: Course;
    cartItems: CartItem[];
    couponCode?: string;
  } | null>(null);
  const wasAuthenticatedRef = useRef<boolean>(isAuthenticated);
  const isAuthenticatedRef = useRef<boolean>(isAuthenticated);
  const isGuestRef = useRef<boolean>(isGuest);
  const modalTransitionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  isAuthenticatedRef.current = isAuthenticated;
  isGuestRef.current = isGuest;

  useEffect(() => {
    return () => {
      if (modalTransitionTimerRef.current) {
        clearTimeout(modalTransitionTimerRef.current);
        modalTransitionTimerRef.current = null;
      }
    };
  }, []);

  const deferAfterModalClose = (task: () => void, delayMs: number = 180) => {
    closeModal();
    if (modalTransitionTimerRef.current) {
      clearTimeout(modalTransitionTimerRef.current);
    }
    modalTransitionTimerRef.current = setTimeout(() => {
      modalTransitionTimerRef.current = null;
      task();
    }, delayMs);
  };

  const deferNavigation = (task: () => void) => {
    requestAnimationFrame(() => {
      task();
    });
  };

  // Whenever an interactive sign-in/registration completes (AuthModal open or splash already dismissed),
  // ensure BrandSplashScreen stays hidden, close AuthModal, and direct the user to Home.
  // Cold-launch restored sessions keep the initial BrandSplashScreen poster until dismissed.
  useEffect(() => {
    if (isAuthenticated && (isAuthModalVisible || !isSplashVisible)) {
      setIsSplashVisible(false);
      setAuthModalVisible(false);
      if (!wasAuthenticatedRef.current) {
        onNavigateTab('Home');
      }
    }
  }, [
    isAuthenticated,
    isAuthModalVisible,
    isSplashVisible,
    setIsSplashVisible,
    setAuthModalVisible,
    onNavigateTab,
  ]);

  useEffect(() => {
    if (sessionExpiredNotice) {
      setAuthInitialMode('login');
      setIsSplashVisible(false);
    }
  }, [sessionExpiredNotice, setAuthInitialMode, setIsSplashVisible]);

  // Whenever an authenticated session signs out, ensure any global modal closes and AuthModal opens on Sign In ('login').
  useEffect(() => {
    if (wasAuthenticatedRef.current && !isAuthenticated) {
      setAuthInitialMode('login');
      setIsSplashVisible(false);
      if (activeModal !== null) {
        closeModal();
      }
    }
    wasAuthenticatedRef.current = isAuthenticated;
  }, [isAuthenticated, activeModal, closeModal, setAuthInitialMode, setIsSplashVisible]);

  const isAuthOpen =
    isAuthModalVisible || (!isAuthenticated && !isGuest && !isAuthLoading && !isSplashVisible);

  useEffect(() => {
    const onHardwareBack = () => {
      if (activeModal !== null) {
        closeModal();
        return true;
      }
      if (isAuthOpen) {
        clearSessionExpiredNotice();
        setAuthModalVisible(false);
        if (!isAuthenticatedRef.current && !isGuestRef.current) {
          setIsSplashVisible(true);
        }
        return true;
      }
      if (playerMode === 'modal') {
        minimizePlayer();
        return true;
      }
      return false;
    };

    const sub = BackHandler.addEventListener('hardwareBackPress', onHardwareBack);
    return () => sub.remove();
  }, [
    activeModal,
    closeModal,
    isAuthenticated,
    isAuthOpen,
    setAuthModalVisible,
    setIsSplashVisible,
    clearSessionExpiredNotice,
    playerMode,
    minimizePlayer,
  ]);

  return (
    <>
      <BrandDrawer
        visible={isModalOpen('drawer')}
        onClose={closeModal}
        onNavigateTab={(tab) => deferAfterModalClose(() => onNavigateTab(tab), 140)}
        onOpenYouTube={() => deferAfterModalClose(() => onOpenYouTube(), 140)}
        onOpenAssessment={() => deferAfterModalClose(() => openModal('assessment'))}
        onOpenUpdate={() => deferAfterModalClose(() => openModal('update'))}
        onOpenSupport={() => deferAfterModalClose(() => openModal('support'))}
        onOpenCorporate={() => deferAfterModalClose(() => openModal('corporate'))}
      />

      {isModalOpen('support') && <SupportContactModal visible onClose={closeModal} />}
      {isModalOpen('update') && <AppUpdateModal visible onClose={closeModal} />}
      {isModalOpen('subscription') && <SubscriptionModal visible onClose={closeModal} />}

      {isModalOpen('notifications') && (
        <NotificationModal
          visible
          onClose={closeModal}
          onNavigateToTab={(tab, courseId) => {
            closeModal();
            deferNavigation(() => {
              if (courseId) {
                onNavigateToCourse(courseId);
              } else if (tab) {
                onNavigateTab(tab);
              }
            });
          }}
        />
      )}

      {isModalOpen('assessment') && (
        <SkillAssessmentModal
          visible
          onClose={closeModal}
          onNavigateToCourse={(courseId) => {
            closeModal();
            deferNavigation(() => onNavigateToCourse(courseId));
          }}
        />
      )}

      {isModalOpen('corporate') && <CorporateInquiryModal visible onClose={closeModal} />}

      {isModalOpen('cart') && (
        <CartModal
          visible
          onClose={closeModal}
          onExploreCourses={() => deferNavigation(() => onNavigateTab('Courses'))}
          onProceedToCheckout={(cartItems, couponCode) => {
            const firstItem = cartItems[0];
            if (!firstItem) return;
            const matchedCourse: Course = courses.find((c) => c.id === firstItem.id) || {
              id: firstItem.id,
              title: firstItem.title,
              slug: firstItem.slug,
              subtitle: '',
              description: '',
              category: 'business',
              instructor: {
                id: 'ts',
                name: 'Thriving Skills',
                title: 'Instructor',
                company: 'Thriving Skills',
                avatar: '',
                bio: '',
                rating: 4.9,
                studentsCount: 0,
                coursesCount: 0,
              },
              rating: 4.9,
              reviewsCount: 0,
              enrolledCount: 0,
              durationHours: 0,
              lecturesCount: 0,
              certificateIncluded: true,
              language: 'English',
              lastUpdated: '',
              level: 'All Levels',
              price: firstItem.priceBdt,
              originalPrice: firstItem.originalPriceBdt,
              priceBdt: firstItem.priceBdt,
              originalPriceBdt: firstItem.originalPriceBdt,
              thumbnail: firstItem.thumbnail,
              highlights: [],
              prerequisites: [],
              modules: [],
              reviews: [],
            };
            deferAfterModalClose(() => {
              setCartCheckoutState({
                course: matchedCourse,
                cartItems,
                couponCode,
              });
            }, 180);
          }}
        />
      )}

      {cartCheckoutState && (
        <PaymentModal
          visible
          course={cartCheckoutState.course}
          cartItems={cartCheckoutState.cartItems}
          initialCouponCode={cartCheckoutState.couponCode}
          onClose={() => setCartCheckoutState(null)}
          onSuccess={(courseId) => {
            setCartCheckoutState(null);
            refreshCart().catch(() => {});
            deferNavigation(() => onNavigateToCourse(courseId));
          }}
        />
      )}

      {isAuthOpen && !isAuthenticated && (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: '#012B55', zIndex: 9997 }]}
        />
      )}

      {isAuthOpen && (
        <AuthModal
          visible
          initialMode={sessionExpiredNotice ? 'login' : authInitialMode}
          initialInfoMessage={
            sessionExpiredNotice
              ? isBangla
                ? 'আপনার সেশনের মেয়াদ শেষ হয়েছে। অনুগ্রহ করে আবার সাইন ইন করুন।'
                : 'Your session has expired. Please sign in again.'
              : null
          }
          dismissible={true}
          onClose={() => {
            clearSessionExpiredNotice();
            setAuthModalVisible(false);
            if (!isAuthenticatedRef.current && !isGuestRef.current) {
              setIsSplashVisible(true);
            }
          }}
        />
      )}

      {playerMode === 'modal' && activeVideo !== null && (
        <YouTubePlayerModal
          visible
          video={activeVideo}
          onClose={closePlayer}
          onMinimize={minimizePlayer}
          onNavigateToCourse={onNavigateToCourse}
          onSelectVideo={(v) => playVideo(v, 'modal')}
        />
      )}

      {isModalOpen('search') && (
        <UniversalSearchModal
          visible
          onClose={closeModal}
          onSelectCourse={(courseId) => {
            closeModal();
            deferNavigation(() => onNavigateToCourse(courseId));
          }}
          onSelectYouTubeVideo={(video) => {
            closeModal();
            deferNavigation(() => playVideo(video, 'modal'));
          }}
          onSelectWorkshop={() => {
            closeModal();
            deferNavigation(() => onNavigateTab('Workshops'));
          }}
        />
      )}

      {(isSplashVisible || isAuthLoading) && (
        <BrandSplashScreen
          isLoading={isAuthLoading}
          onGetStarted={() => {
            setIsSplashVisible(false);
            if (!isAuthenticated) {
              setAuthInitialMode('register');
              setAuthModalVisible(true);
            }
          }}
          onSignIn={() => {
            setIsSplashVisible(false);
            if (!isAuthenticated) {
              setAuthInitialMode('login');
              setAuthModalVisible(true);
            }
          }}
          onDismiss={() => setIsSplashVisible(false)}
          onExitComplete={() => setIsSplashVisible(false)}
        />
      )}
    </>
  );
};
