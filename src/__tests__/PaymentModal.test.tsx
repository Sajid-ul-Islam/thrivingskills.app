import { Alert, Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react-native';
import {
  PaymentModal,
  CHECKOUT_AUTOFILL_KEY,
  getScopedCheckoutAutofillKey,
} from '../components/modals/PaymentModal';
import { CoursesService } from '../services/api/coursesService';
import { CompanionService } from '../services/api/companionService';
import { Course } from '../types';

let capturedWebViewProps: any = null;
let webViewRenderCount = 0;
const mockInjectJavaScript = jest.fn();

jest.mock('react-native-webview', () => {
  const ReactActual = require('react');
  const { View } = require('react-native');
  return {
    WebView: ReactActual.forwardRef((props: any, ref: any) => {
      capturedWebViewProps = props;
      webViewRenderCount += 1;
      ReactActual.useImperativeHandle(ref, () => ({
        goBack: jest.fn(),
        reload: jest.fn(),
        injectJavaScript: mockInjectJavaScript,
      }));
      return ReactActual.createElement(View, { testID: 'mock-checkout-webview' });
    }),
  };
});

jest.mock('@expo/vector-icons/Ionicons', () => {
  const ReactActual = require('react');
  const { Text } = require('react-native');
  return (props: any) => ReactActual.createElement(Text, null, props.name);
});

jest.mock('expo-status-bar', () => ({
  StatusBar: () => null,
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('../context/ThemeContext', () => ({
  useTheme: () => ({
    isDark: false,
    colors: {
      surface: '#FFFFFF',
      surfaceSubtle: '#F8FAFC',
      border: '#E2E8F0',
      text: '#0F172A',
      textMuted: '#64748B',
      primary: '#102F53',
      primaryLight: '#E0F2FE',
      onPrimary: '#FFFFFF',
    },
  }),
}));

jest.mock('../context/LanguageContext', () => ({
  useLanguage: () => ({
    isBangla: false,
    t: (key: string) => key,
  }),
}));

const mockUpdateUserProfile = jest.fn(async () => undefined);
const mockSetAuthModalVisible = jest.fn();

const defaultMockAuthUser = {
  id: 42,
  username: 'learner42',
  email: 'learner42@example.com',
  displayName: 'Tariqul Islam',
  first_name: 'Tariqul',
  last_name: 'Islam',
  phone: '01711223344',
  city: 'Dhaka',
};
let mockAuthUser: any = { ...defaultMockAuthUser };
let mockIsAuthenticated = true;

jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    isAuthenticated: mockIsAuthenticated,
    user: mockAuthUser,
    setAuthModalVisible: mockSetAuthModalVisible,
    updateUserProfile: mockUpdateUserProfile,
  }),
}));

const mockEnrollInCourse = jest.fn();
const mockConfirmServerEnrollments = jest.fn();
const mockRefreshCourses = jest.fn(async () => undefined);
const mockLoadCourseDetail = jest.fn(async () => null);

jest.mock('../context/LearningContext', () => ({
  useLearning: () => ({
    courses: [],
    userProgress: {},
    enrollInCourse: mockEnrollInCourse,
    confirmServerEnrollments: mockConfirmServerEnrollments,
    refreshCourses: mockRefreshCourses,
    loadCourseDetail: mockLoadCourseDetail,
  }),
}));

const mockShowToast = jest.fn();
const mockShowPopup = jest.fn();

jest.mock('../context/FeedbackContext', () => ({
  useFeedbackActions: () => ({
    showToast: mockShowToast,
    hideToast: jest.fn(),
    showPopup: mockShowPopup,
  }),
}));

jest.mock('../theme/responsive', () => ({
  useResponsive: () => ({ isTablet: false }),
}));

jest.mock('../services/api/coursesService', () => ({
  CoursesService: {
    getWooCommerceProductPricing: jest.fn(),
    enrollCourse: jest.fn(async () => ({ success: false })),
    verifyServerEnrollment: jest.fn(async () => ({
      enrolled: false,
      enrolledCourseIds: [],
      reason: 'not_enrolled',
    })),
  },
}));

const mockIsSslcommerzNativeAvailable = jest.fn(() => false);
const mockStartSslcommerzNativePayment = jest.fn<
  Promise<{
    status: 'SUCCESS' | 'FAILED' | 'CANCELLED' | 'UNAVAILABLE';
    tranId?: string;
    valId?: string;
    errorMessage?: string;
  }>,
  [any]
>(async () => ({
  status: 'UNAVAILABLE',
}));

jest.mock('../../modules/sslcommerz-native', () => ({
  isSslcommerzNativeAvailable: () => mockIsSslcommerzNativeAvailable(),
  startSslcommerzNativePayment: (params: any) => mockStartSslcommerzNativePayment(params),
}));

jest.mock('../services/api/companionService', () => ({
  CompanionService: {
    createWebViewHandoffUrl: jest.fn(async ({ courseId }: { courseId?: string | number }) => ({
      loginUrl: `https://thrivingskill.com/?tsmb_handoff=single_use_tok_${courseId || '0'}`,
      expiresIn: 120,
    })),
    initSslcommerzPayment: jest.fn(async () => ({ mode: 'webview' as const })),
  },
}));

const sampleCourse: Course = {
  id: '88180',
  title: 'Generative AI for Professionals',
  slug: 'generative-ai-professionals',
  subtitle: 'Executive AI Skills',
  description: 'Course description',
  category: 'generative-ai',
  instructor: {
    id: 'inst-1',
    name: 'Dr. Mentor',
    title: 'AI Lead',
    company: 'Thriving Skills',
    avatar: '',
    bio: 'Bio',
    rating: 4.9,
    studentsCount: 1200,
    coursesCount: 4,
  },
  rating: 4.9,
  reviewsCount: 55,
  enrolledCount: 800,
  durationHours: 6,
  lecturesCount: 14,
  certificateIncluded: true,
  language: 'English',
  lastUpdated: '2026-01-10',
  level: 'Beginner',
  price: 25,
  originalPrice: 50,
  priceBdt: 1500,
  originalPriceBdt: 3000,
  thumbnail: 'https://thrivingskill.com/course.jpg',
  highlights: [],
  prerequisites: [],
  modules: [],
  reviews: [],
};

describe('PaymentModal (Issue 14 checkout hardening)', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    mockIsAuthenticated = true;
    mockAuthUser = { ...defaultMockAuthUser };
    capturedWebViewProps = null;
    webViewRenderCount = 0;
    mockIsSslcommerzNativeAvailable.mockReturnValue(false);
    mockStartSslcommerzNativePayment.mockResolvedValue({ status: 'UNAVAILABLE' });
    (CompanionService.initSslcommerzPayment as jest.Mock).mockResolvedValue({ mode: 'webview' });
    (CoursesService.getWooCommerceProductPricing as jest.Mock).mockResolvedValue({
      id: '88180',
      priceBdt: 1850,
      originalPriceBdt: 3000,
      discountPercent: 38,
      bundledCourseIds: [],
    });
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  it('defaults terms unchecked, blocks checkout until explicitly ticked, and omits guest password & unverifiable claims', async () => {
    const onClose = jest.fn();
    const onSuccess = jest.fn();

    await render(
      <PaymentModal visible={true} course={sampleCourse} onClose={onClose} onSuccess={onSuccess} />
    );

    await waitFor(() => {
      expect(CoursesService.getWooCommerceProductPricing).toHaveBeenCalledWith('88180');
    });

    // Live WooCommerce price is rendered rather than USD*120 (25*120=3000)
    await waitFor(() => {
      expect(screen.getAllByText(/1,?850/).length).toBeGreaterThan(0);
    });

    // Dead guest password UI and unverifiable 256-bit security claim are removed
    expect(screen.queryByText(/Account Password/i)).toBeNull();
    expect(screen.queryByText(/256-Bit Bank Grade/i)).toBeNull();

    // Terms checkbox MUST default to unchecked
    const checkbox = screen.getByRole('checkbox');
    expect(checkbox.props.accessibilityState?.checked).toBe(false);

    // Tapping Proceed before checking terms must block WebView launch and show non-blocking warning toast
    await fireEvent.press(screen.getByRole('button', { name: 'Proceed to Secure Checkout' }));
    expect(mockShowToast).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'warning',
      })
    );
    expect(capturedWebViewProps).toBeNull();

    // Explicitly tick terms checkbox
    await fireEvent.press(checkbox);
    expect(screen.getByRole('checkbox').props.accessibilityState?.checked).toBe(true);

    // Now Proceed acquires a single-use cookie handoff URL and opens the WebView drawer
    await fireEvent.press(screen.getByRole('button', { name: 'Proceed to Secure Checkout' }));
    await waitFor(() => {
      expect(CompanionService.createWebViewHandoffUrl).toHaveBeenCalledWith({
        courseId: '88180',
        redirectPath: '/checkout/?add-to-cart=88180',
      });
      expect(capturedWebViewProps).not.toBeNull();
      expect(capturedWebViewProps.source?.uri).toBe(
        'https://thrivingskill.com/?tsmb_handoff=single_use_tok_88180'
      );
    });
  });

  it('enforces strict WebView originWhitelist, no #terms auto-tick, origin-checked onMessage, scheme allowlist, and single onSuccess invocation', async () => {
    const canOpenSpy = jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(true);
    const openUrlSpy = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      if (buttons && buttons[0]?.onPress) {
        buttons[0].onPress();
      }
    });

    const onClose = jest.fn();
    const onSuccess = jest.fn();

    await render(
      <PaymentModal visible={true} course={sampleCourse} onClose={onClose} onSuccess={onSuccess} />
    );

    await waitFor(() => {
      expect(CoursesService.getWooCommerceProductPricing).toHaveBeenCalled();
    });

    await fireEvent.press(screen.getByRole('checkbox'));
    await fireEvent.press(screen.getByRole('button', { name: 'Proceed to Secure Checkout' }));

    await waitFor(() => {
      expect(capturedWebViewProps).not.toBeNull();
    });

    // Tightened originWhitelist (no wildcard https://*)
    expect(capturedWebViewProps.originWhitelist).not.toContain('https://*');
    expect(capturedWebViewProps.originWhitelist).toContain('https://thrivingskill.com');

    // Injected JS does NOT auto-tick #terms or use brittle hideSelectors DOM hacks
    expect(capturedWebViewProps.injectedJavaScript).not.toContain('terms.checked');
    expect(capturedWebViewProps.injectedJavaScript).not.toContain('hideSelectors');

    // Scheme allowlist: block unknown schemes, allow bKash scheme
    const evilDecision = capturedWebViewProps.onShouldStartLoadWithRequest({ url: 'evil://steal' });
    expect(evilDecision).toBe(false);
    expect(openUrlSpy).not.toHaveBeenCalled();

    const jsDecision = capturedWebViewProps.onShouldStartLoadWithRequest({
      url: 'javascript:alert(1)',
    });
    expect(jsDecision).toBe(false);

    const bkashDecision = capturedWebViewProps.onShouldStartLoadWithRequest({
      url: 'bkash://pay?amount=1850',
    });
    expect(bkashDecision).toBe(false);
    await waitFor(() => {
      expect(canOpenSpy).toHaveBeenCalledWith('bkash://pay?amount=1850');
      expect(openUrlSpy).toHaveBeenCalledWith('bkash://pay?amount=1850');
    });

    // onMessage from untrusted origin MUST be ignored
    await act(async () => {
      capturedWebViewProps.onMessage({
        nativeEvent: {
          url: 'https://evil.example.com/checkout',
          data: JSON.stringify({
            type: 'CHECKOUT_FIELD_AUTO_DETECT',
            field: 'billing_phone',
            value: '01999999999',
          }),
        },
      });
    });
    expect(screen.queryByLabelText('Phone number')?.props.value ?? '01711223344').not.toBe(
      '01999999999'
    );

    // Unpaid/failed order-received redirect MUST keep course locked (never unlock locally!)
    (CoursesService.verifyServerEnrollment as jest.Mock).mockResolvedValueOnce({
      enrolled: false,
      enrolledCourseIds: [],
      orderStatus: 'failed',
      reason: 'payment_failed',
    });

    await act(async () => {
      await capturedWebViewProps.onNavigationStateChange({
        url: 'https://thrivingskill.com/checkout/order-received/997/?key=wc_order_failed',
        canGoBack: true,
      });
    });

    expect(CoursesService.verifyServerEnrollment).toHaveBeenCalledWith('88180', {
      orderId: '997',
      orderKey: 'wc_order_failed',
    });
    expect(mockConfirmServerEnrollments).not.toHaveBeenCalled();
    expect(mockEnrollInCourse).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();

    // Server-confirmed completion unlocks ONLY server-confirmed course IDs and calls onSuccess ONCE
    (CoursesService.verifyServerEnrollment as jest.Mock).mockResolvedValue({
      enrolled: true,
      enrolledCourseIds: ['88180', '88181'],
      orderStatus: 'completed',
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Proceed to Secure Checkout' }));
    await waitFor(() => {
      expect(capturedWebViewProps).not.toBeNull();
    });

    await act(async () => {
      capturedWebViewProps.onNavigationStateChange({
        url: 'https://thrivingskill.com/checkout/order-received/998/?key=wc_order_xyz',
        canGoBack: true,
      });
      capturedWebViewProps.onNavigationStateChange({
        url: 'https://thrivingskill.com/checkout/order-received/998/?key=wc_order_xyz',
        canGoBack: true,
      });
    });

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledTimes(1);
    });
    expect(onSuccess).toHaveBeenCalledWith('88180');
    expect(mockConfirmServerEnrollments).toHaveBeenCalledTimes(1);
    expect(mockConfirmServerEnrollments).toHaveBeenCalledWith(['88180', '88181'], {
      conversionType: 'paid_purchase_confirmed',
    });
    expect(mockEnrollInCourse).not.toHaveBeenCalled();
    expect(mockShowPopup).toHaveBeenCalled();

    canOpenSpy.mockRestore();
    openUrlSpy.mockRestore();
  });

  it('polls transient pending status after order-received redirect and unlocks once confirmed', async () => {
    jest.useFakeTimers();
    try {
      const onClose = jest.fn();
      const onSuccess = jest.fn();

      (CoursesService.verifyServerEnrollment as jest.Mock)
        .mockResolvedValueOnce({
          enrolled: false,
          enrolledCourseIds: [],
          orderStatus: 'pending',
          reason: 'pending',
        })
        .mockResolvedValueOnce({
          enrolled: true,
          enrolledCourseIds: ['88180'],
          orderStatus: 'completed',
        });

      await render(
        <PaymentModal
          visible={true}
          course={sampleCourse}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      );

      await waitFor(() => {
        expect(screen.getAllByText(/1,?850/).length).toBeGreaterThan(0);
      });

      await fireEvent.press(screen.getByRole('checkbox'));
      await fireEvent.press(screen.getByRole('button', { name: 'Proceed to Secure Checkout' }));

      await waitFor(() => {
        expect(capturedWebViewProps).not.toBeNull();
      });
      expect(capturedWebViewProps.incognito).toBe(true);
      expect(capturedWebViewProps.sharedCookiesEnabled).toBe(false);
      expect(capturedWebViewProps.cacheEnabled).toBe(false);

      await act(async () => {
        capturedWebViewProps.onNavigationStateChange({
          url: 'https://thrivingskill.com/checkout/order-received/999/?key=wc_order_poll',
          canGoBack: true,
        });
      });

      expect(CoursesService.verifyServerEnrollment).toHaveBeenCalledTimes(1);
      expect(onSuccess).not.toHaveBeenCalled();

      await act(async () => {
        jest.advanceTimersByTime(1600);
      });

      await waitFor(() => {
        expect(CoursesService.verifyServerEnrollment).toHaveBeenCalledTimes(2);
        expect(onSuccess).toHaveBeenCalledWith('88180');
      });
      expect(mockConfirmServerEnrollments).toHaveBeenCalledWith(['88180'], {
        conversionType: 'paid_purchase_confirmed',
      });
    } finally {
      jest.useRealTimers();
    }
  });

  it('isolates checkout autofill per user after logout/login and ignores legacy global cache', async () => {
    const onClose = jest.fn();
    const onSuccess = jest.fn();

    // Seed legacy global key + Account A's scoped key
    await AsyncStorage.setItem(
      CHECKOUT_AUTOFILL_KEY,
      JSON.stringify({
        firstName: 'OldAccount',
        lastName: 'UserA',
        email: 'accountA@example.com',
        phone: '01700000001',
        city: 'Sylhet',
      })
    );
    const keyA = getScopedCheckoutAutofillKey(42)!;
    await AsyncStorage.setItem(
      keyA,
      JSON.stringify({
        userId: '42',
        firstName: 'Tariqul',
        lastName: 'Islam',
        email: 'learner42@example.com',
        phone: '01711223344',
        city: 'Dhaka',
      })
    );

    // Mount as Account A first
    const view = await render(
      <PaymentModal visible={true} course={sampleCourse} onClose={onClose} onSuccess={onSuccess} />
    );
    await waitFor(() => {
      expect(screen.getByText(/learner42@example\.com/)).toBeTruthy();
    });

    // Simulate logout while PaymentModal remains mounted
    mockIsAuthenticated = false;
    mockAuthUser = null;
    await view.rerender(
      <PaymentModal visible={false} course={sampleCourse} onClose={onClose} onSuccess={onSuccess} />
    );

    // Login as Account B (different ID, email, phone, city) and reopen checkout
    mockIsAuthenticated = true;
    mockAuthUser = {
      id: 99,
      username: 'nadia99',
      email: 'nadia99@example.com',
      displayName: 'Nadia Karim',
      first_name: 'Nadia',
      last_name: 'Karim',
      phone: '01899887766',
      city: 'Chattogram',
    };
    await view.rerender(
      <PaymentModal visible={true} course={sampleCourse} onClose={onClose} onSuccess={onSuccess} />
    );

    // Account B MUST see their own email/name and NEVER Account A's or legacy cached email
    await waitFor(() => {
      expect(screen.getByText(/nadia99@example\.com/)).toBeTruthy();
    });
    expect(screen.queryByText(/learner42@example\.com/)).toBeNull();
    expect(screen.queryByText(/accountA@example\.com/)).toBeNull();
    expect(await AsyncStorage.getItem(CHECKOUT_AUTOFILL_KEY)).toBeNull();

    // Proceeding MUST inject Account B's details and write only to Account B's scoped key
    await fireEvent.press(screen.getByRole('checkbox'));
    await fireEvent.press(screen.getByRole('button', { name: 'Proceed to Secure Checkout' }));

    await waitFor(() => {
      expect(capturedWebViewProps).not.toBeNull();
    });
    expect(capturedWebViewProps.injectedJavaScript).toContain('nadia99@example.com');
    expect(capturedWebViewProps.injectedJavaScript).not.toContain('learner42@example.com');
    expect(capturedWebViewProps.injectedJavaScript).not.toContain('accountA@example.com');
    expect(mockUpdateUserProfile).toHaveBeenCalledWith(
      { phone: '01899887766', city: 'Chattogram' },
      true
    );

    const keyB = getScopedCheckoutAutofillKey(99)!;
    const savedB = JSON.parse((await AsyncStorage.getItem(keyB)) || '{}');
    expect(savedB.userId).toBe('99');
    expect(savedB.email).toBe('nadia99@example.com');
  });

  it('keeps CheckoutWebView stable across progress/nav/field updates so single-use handoff URL never reloads', async () => {
    const onClose = jest.fn();
    const onSuccess = jest.fn();

    await render(
      <PaymentModal visible={true} course={sampleCourse} onClose={onClose} onSuccess={onSuccess} />
    );
    await waitFor(() => {
      expect(CoursesService.getWooCommerceProductPricing).toHaveBeenCalled();
    });

    await fireEvent.press(screen.getByRole('checkbox'));
    await fireEvent.press(screen.getByRole('button', { name: 'Proceed to Secure Checkout' }));

    await waitFor(() => {
      expect(capturedWebViewProps).not.toBeNull();
    });
    expect(webViewRenderCount).toBe(1);

    // Simulate load progress ticks, navigation to /checkout/, and auto-detected billing field updates
    await act(async () => {
      capturedWebViewProps.onLoadProgress({ nativeEvent: { progress: 0.35 } });
      capturedWebViewProps.onLoadProgress({ nativeEvent: { progress: 0.85 } });
      capturedWebViewProps.onLoadProgress({ nativeEvent: { progress: 1 } });
      capturedWebViewProps.onNavigationStateChange({
        url: 'https://thrivingskill.com/checkout/?add-to-cart=88180',
        canGoBack: true,
      });
      capturedWebViewProps.onMessage({
        nativeEvent: {
          url: 'https://thrivingskill.com/checkout/',
          data: JSON.stringify({
            type: 'CHECKOUT_FIELD_AUTO_DETECT',
            field: 'billing_phone',
            value: '01755667788',
          }),
        },
      });
    });

    // Memoized CheckoutWebView MUST NOT re-render and re-invoke native setNewSource()
    expect(webViewRenderCount).toBe(1);
  });

  it('recovers /cart redirects with ?add-to-cart= at most once instead of looping infinitely', async () => {
    jest.useFakeTimers();
    try {
      const onClose = jest.fn();
      const onSuccess = jest.fn();

      await render(
        <PaymentModal
          visible={true}
          course={sampleCourse}
          onClose={onClose}
          onSuccess={onSuccess}
        />
      );
      await waitFor(() => {
        expect(CoursesService.getWooCommerceProductPricing).toHaveBeenCalled();
      });

      await fireEvent.press(screen.getByRole('checkbox'));
      await fireEvent.press(screen.getByRole('button', { name: 'Proceed to Secure Checkout' }));

      await waitFor(() => {
        expect(capturedWebViewProps).not.toBeNull();
      });

      // First /cart redirect restores checkout with ?add-to-cart=88180
      await act(async () => {
        capturedWebViewProps.onShouldStartLoadWithRequest({
          url: 'https://thrivingskill.com/cart/',
        });
        jest.advanceTimersByTime(100);
      });

      expect(mockInjectJavaScript).toHaveBeenCalledTimes(1);
      expect(mockInjectJavaScript.mock.calls[0][0]).toContain(
        'https://thrivingskill.com/checkout/?add-to-cart=88180'
      );

      // Second /cart redirect MUST NOT trigger another redirect loop
      await act(async () => {
        capturedWebViewProps.onShouldStartLoadWithRequest({
          url: 'https://thrivingskill.com/cart/',
        });
        jest.advanceTimersByTime(100);
      });

      expect(mockInjectJavaScript).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it('completes native SSLCommerz payment via server verification without opening WebView on SUCCESS', async () => {
    const onClose = jest.fn();
    const onSuccess = jest.fn();

    mockIsSslcommerzNativeAvailable.mockReturnValue(true);
    (CompanionService.initSslcommerzPayment as jest.Mock).mockResolvedValue({
      mode: 'native',
      orderId: '5012',
      orderKey: 'wc_order_native_5012',
      tranId: 'TSMB-5012-ABC123',
      sessionKey: 'ssl_session_key_xyz',
      gatewayPageUrl: 'https://sandbox.sslcommerz.com/EasyCheckOut/test',
      amount: 1850,
      currency: 'BDT',
      isSandbox: true,
      productName: 'Generative AI for Professionals',
    });
    mockStartSslcommerzNativePayment.mockResolvedValue({
      status: 'SUCCESS' as any,
      tranId: 'TSMB-5012-ABC123',
      valId: 'VAL_998877',
    });
    (CoursesService.verifyServerEnrollment as jest.Mock).mockResolvedValue({
      enrolled: true,
      enrolledCourseIds: ['88180'],
      orderStatus: 'completed',
    });

    await render(
      <PaymentModal visible={true} course={sampleCourse} onClose={onClose} onSuccess={onSuccess} />
    );
    await waitFor(() => {
      expect(CoursesService.getWooCommerceProductPricing).toHaveBeenCalled();
    });

    await fireEvent.press(screen.getByRole('checkbox'));
    await fireEvent.press(screen.getByRole('button', { name: 'Proceed to Secure Checkout' }));

    await waitFor(() => {
      expect(onSuccess).toHaveBeenCalledWith('88180');
    });
    expect(CompanionService.initSslcommerzPayment).toHaveBeenCalledWith(
      expect.objectContaining({
        courseId: '88180',
        email: 'learner42@example.com',
      })
    );
    expect(mockStartSslcommerzNativePayment).toHaveBeenCalledWith(
      expect.objectContaining({
        sessionKey: 'ssl_session_key_xyz',
        tranId: 'TSMB-5012-ABC123',
        amount: 1850,
      })
    );
    expect(CoursesService.verifyServerEnrollment).toHaveBeenCalledWith('88180', {
      orderId: '5012',
      orderKey: 'wc_order_native_5012',
    });
    // WebView MUST NOT open when native payment succeeds
    expect(capturedWebViewProps).toBeNull();
  });

  it('shows warning toast and keeps course locked when native SSLCommerz payment is CANCELLED', async () => {
    const onClose = jest.fn();
    const onSuccess = jest.fn();

    mockIsSslcommerzNativeAvailable.mockReturnValue(true);
    (CompanionService.initSslcommerzPayment as jest.Mock).mockResolvedValue({
      mode: 'native',
      orderId: '5013',
      orderKey: 'wc_order_native_5013',
      tranId: 'TSMB-5013-DEF456',
      sessionKey: 'ssl_session_key_cancel',
      amount: 1850,
      currency: 'BDT',
    });
    mockStartSslcommerzNativePayment.mockResolvedValue({
      status: 'CANCELLED' as any,
      errorMessage: 'Payment cancelled by user.',
    });

    await render(
      <PaymentModal visible={true} course={sampleCourse} onClose={onClose} onSuccess={onSuccess} />
    );
    await waitFor(() => {
      expect(CoursesService.getWooCommerceProductPricing).toHaveBeenCalled();
    });

    await fireEvent.press(screen.getByRole('checkbox'));
    await fireEvent.press(screen.getByRole('button', { name: 'Proceed to Secure Checkout' }));

    await waitFor(() => {
      expect(mockShowToast).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'warning',
          message: 'Payment cancelled by user.',
        })
      );
    });
    expect(onSuccess).not.toHaveBeenCalled();
    expect(capturedWebViewProps).toBeNull();
  });

  it('seamlessly falls back to WebView checkout when native SSLCommerz returns UNAVAILABLE', async () => {
    const onClose = jest.fn();
    const onSuccess = jest.fn();

    mockIsSslcommerzNativeAvailable.mockReturnValue(true);
    (CompanionService.initSslcommerzPayment as jest.Mock).mockResolvedValue({
      mode: 'native',
      orderId: '5014',
      orderKey: 'wc_order_native_5014',
      tranId: 'TSMB-5014-GHI789',
      sessionKey: 'ssl_session_key_fallback',
      amount: 1850,
      currency: 'BDT',
    });
    mockStartSslcommerzNativePayment.mockResolvedValue({
      status: 'UNAVAILABLE',
    });

    await render(
      <PaymentModal visible={true} course={sampleCourse} onClose={onClose} onSuccess={onSuccess} />
    );
    await waitFor(() => {
      expect(CoursesService.getWooCommerceProductPricing).toHaveBeenCalled();
    });

    await fireEvent.press(screen.getByRole('checkbox'));
    await fireEvent.press(screen.getByRole('button', { name: 'Proceed to Secure Checkout' }));

    await waitFor(() => {
      expect(capturedWebViewProps).not.toBeNull();
      expect(capturedWebViewProps.source?.uri).toBe(
        'https://thrivingskill.com/?tsmb_handoff=single_use_tok_88180'
      );
    });
  });
});
