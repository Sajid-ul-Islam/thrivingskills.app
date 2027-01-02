import { useState, useEffect, useCallback, useRef } from 'react';
import { Platform, TextInput } from 'react-native';
import { useKeyboardState } from 'react-native-keyboard-controller';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLanguage } from '../../../context/LanguageContext';
import { useAuth } from '../../../context/AuthContext';
import { useLearning } from '../../../context/LearningContext';
import { useCart, CartItem } from '../../../context/CartContext';
import { useFeedbackActions } from '../../../context/FeedbackContext';
import { Course } from '../../../types';
import { CoursesService } from '../../../services/api/coursesService';
import { CompanionService } from '../../../services/api/companionService';
import { Env } from '../../../config/env';
import {
  CHECKOUT_AUTOFILL_KEY,
  ServerProductData,
  getScopedCheckoutAutofillKey,
  isTrustedCheckoutOrigin,
  isTrustedPaymentGatewayUrl,
  parseWooOrderFromUrl,
  resolveServerCheckoutPricingAndBundle,
} from '../../../services/checkout/checkoutHelpers';
import { buildCheckoutAutofillScript } from './injectedCheckoutScript';
import {
  isSslcommerzNativeAvailable,
  startSslcommerzNativePayment,
} from '../../../../modules/sslcommerz-native';
import { triggerHaptic } from '../../../utils/haptics';

export { CHECKOUT_AUTOFILL_KEY, getScopedCheckoutAutofillKey };
export const MAX_SYNC_ATTEMPTS = 7;
export const RETRY_DELAYS_MS = [0, 1500, 2500, 4000, 5000, 6000, 6000];

export interface CheckoutWebSession {
  key: string;
  url: string;
  injectedJs: string;
  userId: string | null;
}

export function usePaymentCheckout({
  visible,
  course,
  cartItems,
  initialCouponCode,
  onClose,
  onSuccess,
}: {
  visible: boolean;
  course: Course | null;
  cartItems?: CartItem[];
  initialCouponCode?: string;
  onClose: () => void;
  onSuccess: (courseId: string) => void;
}) {
  const { t, isBangla } = useLanguage();
  const { showToast, showPopup } = useFeedbackActions();
  const { user, isAuthenticated, setAuthModalVisible, updateUserProfile } = useAuth();
  const { courses, confirmServerEnrollments, refreshCourses } = useLearning();
  const { refreshCart } = useCart();

  const activeUserId =
    user?.id !== undefined &&
    user?.id !== null &&
    String(user.id).trim() !== '' &&
    String(user.id).trim() !== '0'
      ? String(user.id).trim()
      : null;

  const [activeTab, setActiveTab] = useState<'checkout' | 'sync'>('checkout');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const isKeyboardVisible = useKeyboardState((state) => state.isVisible);
  const [isEditingDetails, setIsEditingDetails] = useState(false);
  const [serverProductData, setServerProductData] = useState<ServerProductData | null>(null);
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const [checkoutSession, setCheckoutSession] = useState<CheckoutWebSession | null>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [loadProgress, setLoadProgress] = useState<number>(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isVerifyingPayment, setIsVerifyingPayment] = useState(false);
  const [appliedCouponCode, setAppliedCouponCode] = useState<string | null>(
    initialCouponCode || null
  );
  const [couponDiscountBdt, setCouponDiscountBdt] = useState<number>(0);
  const [couponTotalBdt, setCouponTotalBdt] = useState<number | null>(null);
  const [isApplyingCoupon, setIsApplyingCoupon] = useState(false);

  const checkoutWebUrl = checkoutSession?.url ?? null;

  const webViewRef = useRef<any>(null);
  const hasCompletedPurchaseRef = useRef(false);
  const isVerifyingCheckoutRef = useRef(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cartForwardTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(true);
  const isCancelledRef = useRef(false);
  const activeUserIdRef = useRef<string | null>(activeUserId);
  const prevUserIdRef = useRef<string | null>(activeUserId);
  const sessionSeqRef = useRef(0);
  activeUserIdRef.current = activeUserId;

  const lastNameRef = useRef<React.ElementRef<typeof TextInput>>(null);
  const phoneRef = useRef<React.ElementRef<typeof TextInput>>(null);
  const cityRef = useRef<React.ElementRef<typeof TextInput>>(null);
  const addressRef = useRef<React.ElementRef<typeof TextInput>>(null);
  const emailRef = useRef<React.ElementRef<typeof TextInput>>(null);
  const orderNotesRef = useRef<React.ElementRef<typeof TextInput>>(null);

  const clearCheckoutWebSession = useCallback(() => {
    setCheckoutSession(null);
    setCanGoBack(false);
    setLoadProgress(0);
  }, []);

  // Immediately wipe in-memory billing fields and any active WebView session when
  // the signed-in account changes (logout or switching from Account A to Account B).
  useEffect(() => {
    if (prevUserIdRef.current === activeUserId) return;
    prevUserIdRef.current = activeUserId;

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    if (cartForwardTimeoutRef.current) {
      clearTimeout(cartForwardTimeoutRef.current);
      cartForwardTimeoutRef.current = null;
    }

    setFirstName('');
    setLastName('');
    setEmail('');
    setPhone('');
    setCity('');
    setAddress('');
    setOrderNotes('');
    setFormErrors({});
    setAgreedToTerms(false);
    setIsEditingDetails(true);
    setIsPlacingOrder(false);
    setIsSyncing(false);
    setIsVerifyingPayment(false);
    setCheckoutSession(null);
    setCanGoBack(false);
    setLoadProgress(0);
    hasCompletedPurchaseRef.current = false;
    isVerifyingCheckoutRef.current = false;
  }, [activeUserId]);

  useEffect(() => {
    if (!visible) return;
    let isMounted = true;
    const hydrateDetails = async () => {
      // Remove legacy unscoped global autofill key so previous accounts can never leak
      AsyncStorage.removeItem(CHECKOUT_AUTOFILL_KEY).catch(() => {});

      if (!user) {
        if (!isMounted) return;
        setFirstName('');
        setLastName('');
        setEmail('');
        setPhone('');
        setCity('');
        setAddress('');
        setOrderNotes('');
        setIsEditingDetails(true);
        return;
      }

      const scopedKey = getScopedCheckoutAutofillKey(user.id);
      const parts = (user.displayName || user.username || '').trim().split(/\s+/).filter(Boolean);
      const accountEmail = (user.email || '').trim();

      try {
        const stored = scopedKey ? await AsyncStorage.getItem(scopedKey) : null;
        const parsed = stored ? JSON.parse(stored) : null;
        const cached =
          parsed &&
          typeof parsed === 'object' &&
          (!parsed.userId || String(parsed.userId) === String(user.id))
            ? parsed
            : null;
        if (!isMounted) return;

        const resolvedFirstName = cached?.firstName || user.first_name || parts[0] || '';
        const resolvedLastName =
          cached?.lastName ||
          user.last_name ||
          parts.slice(1).join(' ') ||
          (parts[0] ? '' : 'Learner');
        // Always prioritize the authenticated account's email over any cached value
        const resolvedEmail = accountEmail || cached?.email || '';
        const resolvedPhone = cached?.phone || user.phone || '';
        const resolvedCity = cached?.city || user.city || '';
        const resolvedAddress = cached?.address || '';

        setFirstName(resolvedFirstName);
        setLastName(resolvedLastName);
        setEmail(resolvedEmail);
        setPhone(resolvedPhone);
        setCity(resolvedCity);
        setAddress(resolvedAddress);
        setIsEditingDetails(!resolvedFirstName || !resolvedEmail || !resolvedPhone);
      } catch {
        if (isMounted && user) {
          const resolvedFirstName = user.first_name || parts[0] || '';
          const resolvedLastName =
            user.last_name || parts.slice(1).join(' ') || (parts[0] ? '' : 'Learner');
          setFirstName(resolvedFirstName);
          setLastName(resolvedLastName);
          setEmail(accountEmail);
          setPhone(user.phone || '');
          setCity(user.city || '');
          setAddress('');
          setIsEditingDetails(!resolvedFirstName || !accountEmail || !user.phone);
        }
      }
    };
    hydrateDetails();
    return () => {
      isMounted = false;
    };
  }, [visible, user]);

  useEffect(() => {
    isMountedRef.current = true;
    isCancelledRef.current = false;
    return () => {
      isMountedRef.current = false;
      isCancelledRef.current = true;
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      if (cartForwardTimeoutRef.current) {
        clearTimeout(cartForwardTimeoutRef.current);
        cartForwardTimeoutRef.current = null;
      }
    };
  }, []);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  useEffect(() => {
    if (!visible) {
      // Immediately cancel any background polling or redirect timers when checkout closes
      isCancelledRef.current = true;
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      if (cartForwardTimeoutRef.current) {
        clearTimeout(cartForwardTimeoutRef.current);
        cartForwardTimeoutRef.current = null;
      }
      return;
    }
    isCancelledRef.current = false;
    setActiveTab('checkout');
    setIsSyncing(false);
    setIsVerifyingPayment(false);
    setIsPlacingOrder(false);
    setCheckoutSession(null);
    setCanGoBack(false);
    setLoadProgress(0);
    setFormErrors({});
    setAgreedToTerms(false);
    setServerProductData(null);
    hasCompletedPurchaseRef.current = false;
    isVerifyingCheckoutRef.current = false;

    if (!course?.id) return;
    let active = true;
    CoursesService.getWooCommerceProductPricing(course.id)
      .then((product) => {
        if (active && product) setServerProductData(product);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [visible, course?.id]);

  const resolvedPricing = course
    ? resolveServerCheckoutPricingAndBundle(course, serverProductData, courses)
    : {
        isBundle: false,
        priceBdt: 0,
        subtotalBdt: 0,
        discountBdt: 0,
        discountPercent: 0,
        subCourses: [],
      };

  const validateBillingDetails = (): boolean => {
    const errors: Record<string, string> = {};
    if (!firstName.trim())
      errors.firstName = isBangla ? 'নামের প্রথম অংশ আবশ্যক' : 'First name is required';
    if (!lastName.trim())
      errors.lastName = isBangla ? 'নামের শেষ অংশ আবশ্যক' : 'Last name is required';
    if (!phone.trim()) errors.phone = isBangla ? 'ফোন নম্বর আবশ্যক' : 'Phone is required';
    if (!email.trim() || !email.includes('@')) {
      errors.email = isBangla ? 'সঠিক ইমেল ঠিকানা আবশ্যক' : 'Valid email is required';
    }
    if (!agreedToTerms) {
      errors.terms = isBangla
        ? 'শর্তাবলী মেনে নেওয়া আবশ্যক'
        : 'You must accept the terms and conditions';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleProceedToCheckout = async () => {
    if (!course) return;
    if (!isAuthenticated) {
      onClose();
      setAuthModalVisible(true);
      return;
    }
    if (resolvedPricing.priceBdt === 0) {
      performEnrollmentSync();
      return;
    }
    if (!validateBillingDetails()) {
      setIsEditingDetails(true);
      triggerHaptic('error');
      showToast({
        type: 'warning',
        message: isBangla
          ? 'অনুগ্রহ করে লাল চিহ্নিত সকল আবশ্যক তথ্য প্রদান করুন ও শর্তাবলী গ্রহণ করুন।'
          : 'Please fill in all required fields and agree to the terms to place your order.',
      });
      return;
    }

    const submitUserId = activeUserId;
    const scopedKey = getScopedCheckoutAutofillKey(submitUserId);
    const cleanFirstName = firstName.trim();
    const cleanLastName = lastName.trim();
    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();
    const cleanCity = city.trim();
    const cleanAddress = address.trim();
    const cleanOrderNotes = orderNotes.trim();

    triggerHaptic('medium');
    setIsPlacingOrder(true);
    hasCompletedPurchaseRef.current = false;
    try {
      // Remove legacy unscoped key and persist strictly under the current user's scope
      AsyncStorage.removeItem(CHECKOUT_AUTOFILL_KEY).catch(() => {});
      if (scopedKey && submitUserId) {
        AsyncStorage.setItem(
          scopedKey,
          JSON.stringify({
            userId: submitUserId,
            firstName: cleanFirstName,
            lastName: cleanLastName,
            email: cleanEmail,
            phone: cleanPhone,
            city: cleanCity,
            address: cleanAddress,
          })
        ).catch(() => {});
      }

      updateUserProfile({ phone: cleanPhone, city: cleanCity }, true).catch(() => {});

      const checkoutCourseIds =
        cartItems && cartItems.length > 0 ? cartItems.map((item) => item.id) : [course.id];

      const nativeInit = await CompanionService.initSslcommerzPayment({
        courseId: course.id,
        courseIds: checkoutCourseIds,
        couponCode: appliedCouponCode || undefined,
        fromCart: Boolean(cartItems && cartItems.length > 0),
        firstName: cleanFirstName,
        lastName: cleanLastName,
        email: cleanEmail,
        phone: cleanPhone,
        city: cleanCity,
        address: cleanAddress,
      });

      if (
        !isMountedRef.current ||
        isCancelledRef.current ||
        activeUserIdRef.current !== submitUserId
      ) {
        return;
      }

      if (nativeInit?.errorMessage) {
        triggerHaptic('error');
        showToast({ type: 'error', message: nativeInit.errorMessage });
        return;
      }

      if (nativeInit?.mode === 'free_completed') {
        const completedIds =
          nativeInit.courseIds && nativeInit.courseIds.length > 0
            ? nativeInit.courseIds
            : checkoutCourseIds;
        triggerHaptic('success');
        confirmServerEnrollments(completedIds, {
          conversionType: 'paid_purchase_confirmed',
        });
        refreshCourses().catch(() => {});
        refreshCart().catch(() => {});
        showToast({
          type: 'success',
          message: isBangla
            ? 'কুপন প্রয়োগ করে এনরোলমেন্ট সম্পন্ন হয়েছে!'
            : 'Enrollment completed with coupon!',
        });
        onSuccess(completedIds[0] || course.id);
        onClose();
        return;
      }

      if (
        nativeInit?.mode === 'native' &&
        nativeInit.sessionKey &&
        nativeInit.tranId &&
        nativeInit.amount
      ) {
        if (isSslcommerzNativeAvailable()) {
          const nativeResult = await startSslcommerzNativePayment({
            sessionKey: nativeInit.sessionKey,
            gatewayPageUrl: nativeInit.gatewayPageUrl,
            tranId: nativeInit.tranId,
            amount: nativeInit.amount,
            currency: nativeInit.currency ?? 'BDT',
            productName: nativeInit.productName ?? course.title,
            customerName: `${cleanFirstName} ${cleanLastName}`.trim(),
            customerEmail: cleanEmail,
            customerPhone: cleanPhone,
            customerAddress: cleanAddress,
            customerCity: cleanCity || 'Dhaka',
            customerCountry: 'Bangladesh',
            isSandbox: nativeInit.isSandbox,
          });

          if (
            !isMountedRef.current ||
            isCancelledRef.current ||
            activeUserIdRef.current !== submitUserId
          ) {
            return;
          }

          if (nativeResult.status === 'SUCCESS') {
            const orderUrl = nativeInit.orderId
              ? `${Env.SITE_URL}/checkout/order-received/${encodeURIComponent(nativeInit.orderId)}/?key=${encodeURIComponent(nativeInit.orderKey || '')}`
              : `${Env.SITE_URL}/checkout/order-received/`;
            await verifyCheckoutCompletionOnServer(orderUrl);
            return;
          }

          if (nativeResult.status === 'CANCELLED' || nativeResult.status === 'FAILED') {
            triggerHaptic('error');
            showToast({
              type: 'warning',
              message:
                nativeResult.errorMessage ||
                (isBangla ? 'পেমেন্ট সম্পন্ন হয়নি।' : 'Payment was not completed.'),
            });
            return;
          }
        }

        // Open SSLCommerz hosted gateway directly when no .aar is linked, skipping WP /checkout/ login/cart
        if (isTrustedPaymentGatewayUrl(nativeInit.gatewayPageUrl)) {
          sessionSeqRef.current += 1;
          setCanGoBack(false);
          setLoadProgress(0);
          setCheckoutSession({
            key: `checkout-ssl-${submitUserId || 'guest'}-${sessionSeqRef.current}`,
            url: nativeInit.gatewayPageUrl!,
            injectedJs: '',
            userId: submitUserId,
          });
          return;
        }
      }

      const fallbackCheckoutUrl = `${Env.SITE_URL}/checkout/?add-to-cart=${course.id}`;
      let resolvedCheckoutUrl = fallbackCheckoutUrl;
      try {
        const handoff = await CompanionService.createWebViewHandoffUrl({
          courseId: course.id,
          redirectPath: `/checkout/?add-to-cart=${course.id}`,
        });
        if (handoff?.loginUrl) {
          resolvedCheckoutUrl = handoff.loginUrl;
        }
      } catch (handoffErr: any) {
        if (handoffErr?.code === 'tsmb_handoff_forbidden_role' || handoffErr?.status === 403) {
          showToast({
            message: isBangla
              ? 'অ্যাডমিন অ্যাকাউন্টের জন্য ওয়েব চেকআউটে ম্যানুয়ালি সাইন ইন করতে হবে।'
              : 'Admin accounts must sign in manually on web checkout for security.',
            type: 'info',
          });
        }
      }
      if (
        !isMountedRef.current ||
        isCancelledRef.current ||
        activeUserIdRef.current !== submitUserId
      ) {
        return;
      }

      const frozenInjectedJs = buildCheckoutAutofillScript({
        siteUrl: Env.SITE_URL,
        courseId: course.id,
        firstName: cleanFirstName,
        lastName: cleanLastName,
        email: cleanEmail,
        phone: cleanPhone,
        city: cleanCity,
        address: cleanAddress,
        orderNotes: cleanOrderNotes,
      });

      sessionSeqRef.current += 1;
      setCanGoBack(false);
      setLoadProgress(0);
      setCheckoutSession({
        key: `checkout-wv-${submitUserId || 'guest'}-${sessionSeqRef.current}`,
        url: resolvedCheckoutUrl,
        injectedJs: frozenInjectedJs,
        userId: submitUserId,
      });
    } catch (err: any) {
      showToast({
        type: 'error',
        message:
          err?.message ||
          (isBangla ? 'অর্ডার প্রক্রিয়া শুরু করা যায়নি।' : 'Could not initiate checkout.'),
      });
    } finally {
      if (isMountedRef.current) {
        setIsPlacingOrder(false);
      }
    }
  };

  const handleWebViewMessage = (event: any) => {
    const messageOriginUrl = event?.nativeEvent?.url;
    if (!isTrustedCheckoutOrigin(messageOriginUrl, Env.SITE_URL)) return;

    const currentUserId = activeUserIdRef.current;
    if (!isAuthenticated || !currentUserId) return;
    if (checkoutSession && checkoutSession.userId && checkoutSession.userId !== currentUserId) {
      return;
    }

    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data?.type !== 'CHECKOUT_FIELD_AUTO_DETECT') return;
      const { field, value } = data;
      if (!value || typeof value !== 'string') return;
      const cleanVal = value.trim();
      if (!cleanVal) return;

      if (field === 'billing_phone') setPhone(cleanVal);
      if (field === 'billing_city') setCity(cleanVal);
      if (field === 'billing_first_name') setFirstName(cleanVal);
      if (field === 'billing_last_name') setLastName(cleanVal);
      if (field === 'billing_address_1') setAddress(cleanVal);

      const scopedKey = getScopedCheckoutAutofillKey(currentUserId);
      if (scopedKey) {
        AsyncStorage.getItem(scopedKey)
          .then((res) => {
            if (activeUserIdRef.current !== currentUserId) return;
            const current = res ? JSON.parse(res) : {};
            const fieldMap: Record<string, string> = {
              billing_first_name: 'firstName',
              billing_last_name: 'lastName',
              billing_phone: 'phone',
              billing_city: 'city',
              billing_address_1: 'address',
            };
            const mappedKey = fieldMap[field];
            if (mappedKey) {
              current.userId = currentUserId;
              current[mappedKey] = cleanVal;
              AsyncStorage.setItem(scopedKey, JSON.stringify(current)).catch(() => {});
            }
          })
          .catch(() => {});
      }

      if (field === 'billing_phone' || field === 'billing_city') {
        updateUserProfile(
          field === 'billing_phone' ? { phone: cleanVal } : { city: cleanVal },
          true
        ).catch(() => {});
      }
    } catch {}
  };

  const handleBackOrExitCheckout = () => {
    if (canGoBack && webViewRef.current) {
      webViewRef.current.goBack();
      return;
    }
    showPopup({
      type: 'warning',
      isDestructive: true,
      title: isBangla ? 'চেকআউট থেকে ফিরে যাবেন?' : 'Leave Checkout?',
      message: isBangla
        ? 'আপনি কি পেমেন্ট প্রক্রিয়া স্থগিত করে কোর্সে ফিরে যেতে চান? আপনি যেকোনো সময় পুনরায় চেকআউট করতে পারবেন।'
        : 'Do you want to exit the checkout? You can resume or sync your enrollment at any time.',
      primaryLabel: isBangla ? 'কোর্সে ফিরে যান' : 'Return to Course',
      secondaryLabel: isBangla ? 'পেমেন্ট চালিয়ে যান' : 'Continue Payment',
      onConfirm: () => {
        triggerHaptic('light');
        clearCheckoutWebSession();
      },
    });
  };

  const applyCheckoutCoupon = useCallback(
    async (rawCode: string): Promise<{ ok: boolean; message?: string }> => {
      const cleanCode = rawCode.trim();
      if (!cleanCode) {
        return {
          ok: false,
          message: isBangla ? 'একটি কুপন কোড লিখুন।' : 'Please enter a coupon code.',
        };
      }
      if (!isAuthenticated) {
        return {
          ok: false,
          message: isBangla
            ? 'কুপন ব্যবহার করতে সাইন ইন করুন।'
            : 'Please sign in to apply a coupon code.',
        };
      }
      const targetIds =
        cartItems && cartItems.length > 0 ? cartItems.map((i) => i.id) : course ? [course.id] : [];
      if (targetIds.length === 0) return { ok: false };

      setIsApplyingCoupon(true);
      try {
        const res = await CompanionService.validateCoupon({
          couponCode: cleanCode,
          courseIds: targetIds,
        });
        if (!isMountedRef.current) return { ok: false };
        if (res.valid && res.code) {
          triggerHaptic('success');
          setAppliedCouponCode(res.code);
          setCouponDiscountBdt(res.discountBdt ?? 0);
          setCouponTotalBdt(typeof res.totalBdt === 'number' ? res.totalBdt : null);
          showToast({
            type: 'success',
            message:
              res.message ||
              (isBangla
                ? `কুপন "${res.code.toUpperCase()}" প্রয়োগ হয়েছে!`
                : `Coupon "${res.code.toUpperCase()}" applied!`),
          });
          return { ok: true, message: res.message };
        }
        triggerHaptic('error');
        return {
          ok: false,
          message: res.message || (isBangla ? 'অবৈধ কুপন কোড।' : 'Invalid coupon code.'),
        };
      } finally {
        if (isMountedRef.current) setIsApplyingCoupon(false);
      }
    },
    [isAuthenticated, cartItems, course, isBangla, showToast]
  );

  const removeCheckoutCoupon = useCallback(() => {
    triggerHaptic('light');
    setAppliedCouponCode(null);
    setCouponDiscountBdt(0);
    setCouponTotalBdt(null);
  }, []);

  // Re-validate initialCouponCode when PaymentModal opens from CartModal
  useEffect(() => {
    if (!visible) {
      setAppliedCouponCode(null);
      setCouponDiscountBdt(0);
      setCouponTotalBdt(null);
      return;
    }
    if (initialCouponCode && isAuthenticated) {
      applyCheckoutCoupon(initialCouponCode).catch(() => {});
    }
  }, [visible, initialCouponCode, isAuthenticated, applyCheckoutCoupon]);

  const handledCancelSessionKeyRef = useRef<string | null>(null);
  const handleCheckoutCancelled = useCallback(() => {
    const activeKey = checkoutSession?.key ?? null;
    if (!activeKey || handledCancelSessionKeyRef.current === activeKey) return;
    handledCancelSessionKeyRef.current = activeKey;
    triggerHaptic('warning');
    clearCheckoutWebSession();
    showToast({
      type: 'info',
      message: isBangla
        ? 'পেমেন্ট বাতিল করা হয়েছে। আপনি যেকোনো সময় আবার চেষ্টা করতে পারবেন।'
        : 'Payment was cancelled. You can try again anytime.',
    });
  }, [checkoutSession?.key, clearCheckoutWebSession, isBangla, showToast]);

  const verifyCheckoutCompletionOnServer = useCallback(
    async (redirectUrl: string) => {
      if (!course || hasCompletedPurchaseRef.current || isVerifyingCheckoutRef.current) return;
      isVerifyingCheckoutRef.current = true;
      setIsVerifyingPayment(true);
      try {
        const orderInfo = parseWooOrderFromUrl(redirectUrl, Env.SITE_URL);
        const pollDelaysMs = RETRY_DELAYS_MS.slice(0, MAX_SYNC_ATTEMPTS);
        let verification = await CoursesService.verifyServerEnrollment(course.id, orderInfo);

        for (let attempt = 1; attempt < pollDelaysMs.length; attempt++) {
          if (!isMountedRef.current || isCancelledRef.current) return;
          if (
            verification.enrolled ||
            verification.reason === 'payment_failed' ||
            verification.reason === 'payment_cancelled' ||
            verification.reason === 'unauthenticated'
          ) {
            break;
          }

          await new Promise<void>((resolve) => {
            if (timeoutRef.current) clearTimeout(timeoutRef.current);
            timeoutRef.current = setTimeout(() => {
              timeoutRef.current = null;
              resolve();
            }, pollDelaysMs[attempt]);
          });

          if (!isMountedRef.current || isCancelledRef.current) return;
          verification = await CoursesService.verifyServerEnrollment(course.id, orderInfo);
        }

        if (!isMountedRef.current || isCancelledRef.current) return;

        if (verification.enrolled) {
          hasCompletedPurchaseRef.current = true;
          confirmServerEnrollments(
            verification.enrolledCourseIds.length > 0
              ? verification.enrolledCourseIds
              : [course.id],
            { conversionType: 'paid_purchase_confirmed' }
          );
          refreshCourses().catch(() => {});
          triggerHaptic('success');
          clearCheckoutWebSession();
          onClose();
          onSuccess(course.id);
          showPopup({
            type: 'success',
            title: isBangla ? 'ভর্তি সফল হয়েছে!' : 'Enrollment Successful!',
            message: isBangla
              ? `অভিনন্দন! "${course.title}" কোর্সটি স্বয়ংক্রিয়ভাবে আপনার "My Courses" তালিকায় যুক্ত হয়েছে। এখনই শেখা শুরু করুন।`
              : `Congratulations! "${course.title}" has been automatically added to My Courses. Let's begin learning!`,
            primaryLabel: isBangla ? 'ঠিক আছে' : 'Got it',
          });
          return;
        }

        clearCheckoutWebSession();
        triggerHaptic('error');
        if (
          verification.reason === 'payment_failed' ||
          verification.reason === 'payment_cancelled'
        ) {
          showPopup({
            type: 'warning',
            title: isBangla ? 'পেমেন্ট সম্পন্ন হয়নি' : 'Payment Not Completed',
            message: isBangla
              ? 'পেমেন্ট বাতিল বা ব্যর্থ হওয়ায় কোর্সটি আনলক করা হয়নি। আপনি যেকোনো সময় পুনরায় চেষ্টা করতে পারেন।'
              : 'Your payment was cancelled or failed, so the course remains locked. You can retry checkout at any time.',
            primaryLabel: isBangla ? 'ঠিক আছে' : 'OK',
          });
          return;
        }

        setActiveTab('sync');
        showPopup({
          type: 'info',
          title: isBangla ? 'পেমেন্ট নিশ্চিতকরণ মুলতুবি আছে' : 'Payment Confirmation Pending',
          message: isBangla
            ? 'সার্ভারে পেমেন্ট ও এনরোলমেন্ট এখনো নিশ্চিত হয়নি। পেমেন্ট সম্পন্ন হলে নিচের "অ্যাকাউন্ট এনরোলমেন্ট সিঙ্ক করুন" বাটনে ট্যাপ করুন।'
            : 'The server has not confirmed your enrollment yet. Once your payment completes, tap "Sync Account Enrollments" below to verify and unlock access.',
          primaryLabel: isBangla ? 'ঠিক আছে' : 'OK',
        });
      } catch {
        if (!isMountedRef.current || isCancelledRef.current) return;
        clearCheckoutWebSession();
        setActiveTab('sync');
        showPopup({
          type: 'warning',
          title: isBangla ? 'যাচাই করা যায়নি' : 'Verification Unavailable',
          message: isBangla
            ? 'সার্ভারের সাথে এনরোলমেন্ট যাচাই করা যায়নি। অনুগ্রহ করে সিঙ্ক ট্যাব থেকে পুনরায় চেষ্টা করুন।'
            : 'Could not verify your enrollment with the server right now. Please tap "Sync Account Enrollments" to check your status.',
          primaryLabel: isBangla ? 'ঠিক আছে' : 'OK',
        });
      } finally {
        isVerifyingCheckoutRef.current = false;
        if (isMountedRef.current) setIsVerifyingPayment(false);
      }
    },
    [
      clearCheckoutWebSession,
      confirmServerEnrollments,
      course,
      isBangla,
      onClose,
      onSuccess,
      refreshCourses,
    ]
  );

  // Short background auto-poll when slow SSLCommerz webhook lands user on the sync tab
  useEffect(() => {
    if (
      !visible ||
      activeTab !== 'sync' ||
      !course ||
      !isAuthenticated ||
      hasCompletedPurchaseRef.current
    ) {
      return;
    }
    let cancelled = false;
    let pollTimer: ReturnType<typeof setTimeout> | null = null;

    const runAutoPoll = async () => {
      for (let attempt = 1; attempt < MAX_SYNC_ATTEMPTS; attempt++) {
        const delayMs = RETRY_DELAYS_MS[attempt] ?? 3000;
        await new Promise<void>((resolve) => {
          pollTimer = setTimeout(() => {
            pollTimer = null;
            resolve();
          }, delayMs);
        });
        if (
          cancelled ||
          !isMountedRef.current ||
          isCancelledRef.current ||
          hasCompletedPurchaseRef.current
        ) {
          return;
        }
        try {
          const check = await CoursesService.verifyServerEnrollment(course.id);
          if (
            check.enrolled &&
            !cancelled &&
            isMountedRef.current &&
            !hasCompletedPurchaseRef.current
          ) {
            hasCompletedPurchaseRef.current = true;
            confirmServerEnrollments(
              check.enrolledCourseIds.length > 0 ? check.enrolledCourseIds : [course.id],
              { conversionType: 'paid_purchase_confirmed' }
            );
            refreshCourses().catch(() => {});
            triggerHaptic('success');
            onCloseRef.current();
            onSuccessRef.current(course.id);
            return;
          }
        } catch {
          // Continue remaining poll attempts silently
        }
      }
    };

    runAutoPoll();
    return () => {
      cancelled = true;
      if (pollTimer) clearTimeout(pollTimer);
    };
  }, [visible, activeTab, course, isAuthenticated, confirmServerEnrollments, refreshCourses]);

  const performEnrollmentSync = useCallback(async () => {
    if (!course) return;
    if (!isAuthenticated || !user?.id) {
      onClose();
      setAuthModalVisible(true);
      return;
    }

    setIsSyncing(true);
    try {
      const verification = await CoursesService.verifyServerEnrollment(course.id);
      let isServerEnrolled = verification.enrolled;
      let confirmedIds =
        verification.enrolledCourseIds.length > 0 ? verification.enrolledCourseIds : [course.id];

      if (!isServerEnrolled && resolvedPricing.priceBdt === 0) {
        try {
          const enrollRes = await CoursesService.enrollCourse(course.id);
          if (enrollRes?.success) {
            isServerEnrolled = true;
            confirmedIds = [course.id];
          }
        } catch {
          isServerEnrolled = false;
        }
      }

      if (!isMountedRef.current || isCancelledRef.current) return;
      setIsSyncing(false);

      if (isServerEnrolled) {
        confirmServerEnrollments(confirmedIds, {
          conversionType:
            resolvedPricing.priceBdt === 0
              ? 'free_enrollment_confirmed'
              : 'paid_purchase_confirmed',
        });
        refreshCourses().catch(() => {});
        showPopup({
          type: 'success',
          title: t('syncSuccessTitle'),
          message: t('syncSuccessMsg'),
          primaryLabel: isBangla ? 'শেখা শুরু করুন' : 'Start Learning',
          onConfirm: () => {
            if (!hasCompletedPurchaseRef.current) {
              hasCompletedPurchaseRef.current = true;
              onSuccess(course.id);
            }
            onClose();
          },
        });
        return;
      }

      showPopup({
        type: 'info',
        title: isBangla ? 'এনরোলমেন্ট পাওয়া যায়নি' : 'Enrollment Not Found',
        message: isBangla
          ? 'এই অ্যাকাউন্টে কোর্সটির সক্রিয় অর্ডার বা এনরোলমেন্ট পাওয়া যায়নি। আপনি যদি এইমাত্র অর্ডার সম্পন্ন করে থাকেন, তবে ১ মিনিট পর পুনরায় সিঙ্ক করুন।'
          : 'No active order or enrollment was verified for this course. If you just placed an order, please wait 30–60 seconds for gateway confirmation and retry.',
        primaryLabel: isBangla ? 'ঠিক আছে' : 'OK',
      });
    } catch {
      if (!isMountedRef.current || isCancelledRef.current) return;
      setIsSyncing(false);
      showPopup({
        type: 'warning',
        title: isBangla ? 'সংযোগ ত্রুটি' : 'Sync Error',
        message: isBangla
          ? 'সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি। অনুগ্রহ করে আপনার ইন্টারনেট সংযোগ চেক করুন।'
          : 'Could not communicate with Thriving Skills servers. Please check your connection and try again.',
        primaryLabel: isBangla ? 'ঠিক আছে' : 'OK',
      });
    }
  }, [
    course,
    resolvedPricing.priceBdt,
    isAuthenticated,
    user,
    refreshCourses,
    confirmServerEnrollments,
    onSuccess,
    onClose,
    setAuthModalVisible,
    t,
    isBangla,
  ]);

  return {
    user,
    isAuthenticated,
    t,
    isBangla,
    activeTab,
    setActiveTab,
    firstName,
    setFirstName,
    lastName,
    setLastName,
    phone,
    setPhone,
    email,
    setEmail,
    city,
    setCity,
    address,
    setAddress,
    orderNotes,
    setOrderNotes,
    agreedToTerms,
    setAgreedToTerms,
    formErrors,
    setFormErrors,
    isKeyboardVisible,
    isEditingDetails,
    setIsEditingDetails,
    isPlacingOrder,
    checkoutSession,
    checkoutWebUrl,
    clearCheckoutWebSession,
    canGoBack,
    setCanGoBack,
    loadProgress,
    setLoadProgress,
    isSyncing,
    isVerifyingPayment,
    webViewRef,
    cartForwardTimeoutRef,
    lastNameRef,
    phoneRef,
    cityRef,
    addressRef,
    emailRef,
    orderNotesRef,
    resolvedPricing,
    handleProceedToCheckout,
    handleWebViewMessage,
    handleBackOrExitCheckout,
    handleCheckoutCancelled,
    verifyCheckoutCompletionOnServer,
    performEnrollmentSync,
    appliedCouponCode,
    couponDiscountBdt,
    couponTotalBdt,
    isApplyingCoupon,
    applyCheckoutCoupon,
    removeCheckoutCoupon,
  };
}
