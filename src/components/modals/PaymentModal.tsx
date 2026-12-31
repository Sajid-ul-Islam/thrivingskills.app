import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Platform,
  Linking,
  KeyboardAvoidingView,
} from 'react-native';
import { WebView, WebViewNavigation } from 'react-native-webview';
import Ionicons from '@expo/vector-icons/Ionicons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../context/ThemeContext';
import { Course } from '../../types';
import { CartItem } from '../../context/CartContext';
import { Env } from '../../config/env';
import {
  evaluateCheckoutNavigationRequest,
  getCheckoutOriginWhitelist,
  isCartRedirectUrl,
  isOrderCancellationUrl,
  isOrderCompletionUrl,
} from '../../services/checkout/checkoutHelpers';
import { triggerHaptic } from '../../utils/haptics';
import { useResponsive } from '../../theme/responsive';
import { paymentModalStyles as styles } from './payment/paymentModal.styles';
import {
  CHECKOUT_AUTOFILL_KEY,
  MAX_SYNC_ATTEMPTS,
  RETRY_DELAYS_MS,
  getScopedCheckoutAutofillKey,
  usePaymentCheckout,
} from './payment/usePaymentCheckout';
import { OrderSummaryCard } from './payment/OrderSummaryCard';
import { BillingDetailsForm } from './payment/BillingDetailsForm';
import { MemberSyncView } from './payment/MemberSyncView';
import { useBottomSheetDismiss } from '../../hooks/useBottomSheetDismiss';
import { BottomDrawerGrabHandle } from '../common/BottomDrawerControls';

import { SpringPressable } from '../common/SpringPressable';

import Reanimated from 'react-native-reanimated';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
export { CHECKOUT_AUTOFILL_KEY, MAX_SYNC_ATTEMPTS, RETRY_DELAYS_MS, getScopedCheckoutAutofillKey };

export interface PaymentModalProps {
  visible: boolean;
  course: Course | null;
  cartItems?: CartItem[];
  initialCouponCode?: string;
  onClose: () => void;
  onSuccess: (courseId: string) => void;
}

interface CheckoutWebViewProps {
  webViewRef: React.MutableRefObject<any>;
  checkoutUrl: string;
  injectedJavaScript: string;
  isDark: boolean;
  isBangla: boolean;
  textColor: string;
  textMutedColor: string;
  onNavigationStateChange: (navState: WebViewNavigation) => void;
  onShouldStartLoadWithRequest: (request: any) => boolean;
  onLoadProgress: (event: any) => void;
  onMessage: (event: any) => void;
}

/**
 * Isolated memoized WebView wrapper so progress bar ticks, back-button toggles,
 * or auto-detected billing edits never re-render <WebView> and re-invoke
 * Android RNCWebViewManager.setNewSource() with an already-consumed single-use
 * ?tsmb_handoff= URL.
 */
const CheckoutWebView = React.memo<CheckoutWebViewProps>(
  ({
    webViewRef,
    checkoutUrl,
    injectedJavaScript,
    isDark,
    isBangla,
    textColor,
    textMutedColor,
    onNavigationStateChange,
    onShouldStartLoadWithRequest,
    onLoadProgress,
    onMessage,
  }) => {
    const source = useMemo(() => ({ uri: checkoutUrl }), [checkoutUrl]);
    const originWhitelist = useMemo(() => getCheckoutOriginWhitelist(Env.SITE_URL), []);
    const renderLoading = useCallback(
      () => (
        <View
          style={[styles.drawerLoadingState, { backgroundColor: isDark ? '#0F172A' : '#FFFFFF' }]}
        >
          <View style={styles.drawerLoadingIconWrap}>
            <ActivityIndicator size="large" color="#E34234" />
          </View>
          <Text style={[styles.drawerLoadingTitle, { color: textColor }]}>
            {isBangla ? 'নিরাপদ চেকআউট লোড হচ্ছে...' : 'Connecting to Secure Checkout...'}
          </Text>
          <Text style={[styles.drawerLoadingSubtitle, { color: textMutedColor }]}>
            {isBangla
              ? 'নিরাপদ পেমেন্ট গেটওয়ে প্রস্তুত হচ্ছে...'
              : 'Preparing Secure Payment Gateway, please wait...'}
          </Text>
        </View>
      ),
      [isBangla, isDark, textColor, textMutedColor]
    );

    return (
      <WebView
        ref={webViewRef}
        source={source}
        allowFileAccess={false}
        allowUniversalAccessFromFileURLs={false}
        onNavigationStateChange={onNavigationStateChange}
        onShouldStartLoadWithRequest={onShouldStartLoadWithRequest}
        onLoadProgress={onLoadProgress}
        injectedJavaScript={injectedJavaScript}
        onMessage={onMessage}
        startInLoadingState
        renderLoading={renderLoading}
        style={styles.drawerWebView}
        domStorageEnabled
        javaScriptEnabled
        incognito={true}
        sharedCookiesEnabled={false}
        cacheEnabled={false}
        thirdPartyCookiesEnabled
        allowsBackForwardNavigationGestures
        mixedContentMode="never"
        setSupportMultipleWindows={false}
        originWhitelist={originWhitelist}
      />
    );
  }
);
CheckoutWebView.displayName = 'CheckoutWebView';

/**
 * Authentic WooCommerce & LearnPress Checkout Modal.
 * Matches https://thrivingskill.com/checkout/ with Billing Details,
 * SSLCommerz gateway sheet, Order Summary, and instant member sync.
 */
export const PaymentModal: React.FC<PaymentModalProps> = ({
  visible,
  course,
  cartItems,
  initialCouponCode,
  onClose,
  onSuccess,
}) => {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { isTablet } = useResponsive();

  const p = usePaymentCheckout({
    visible,
    course,
    cartItems,
    initialCouponCode,
    onClose,
    onSuccess,
  });
  const { sheetAnimatedStyle, panGesture } = useBottomSheetDismiss({
    visible,
    onDismiss: p.checkoutWebUrl ? p.handleBackOrExitCheckout : onClose,
  });

  const cartRestoreCountRef = useRef(0);
  const checkoutSessionKey = p.checkoutSession?.key ?? null;
  useEffect(() => {
    cartRestoreCountRef.current = 0;
  }, [checkoutSessionKey]);

  const handleWebViewNavChange = (navState: WebViewNavigation) => {
    const url = navState.url || '';
    p.setCanGoBack(navState.canGoBack);
    if (isOrderCancellationUrl(url, Env.SITE_URL)) {
      p.handleCheckoutCancelled();
      return;
    }
    if (isOrderCompletionUrl(url, Env.SITE_URL)) {
      p.verifyCheckoutCompletionOnServer(url);
    }
  };

  const handleShouldStartLoadWithRequest = (request: any) => {
    const url = request.url || '';
    const decision = evaluateCheckoutNavigationRequest(url, Env.SITE_URL);
    if (decision.action === 'block') return false;
    if (decision.action === 'open_external') {
      Linking.canOpenURL(decision.url)
        .then((supported) => {
          if (supported) Linking.openURL(decision.url).catch(() => {});
        })
        .catch(() => {});
      return false;
    }
    if (isOrderCancellationUrl(url, Env.SITE_URL)) {
      p.handleCheckoutCancelled();
      return false;
    }
    if (isCartRedirectUrl(url, Env.SITE_URL)) {
      if (cartRestoreCountRef.current < 1) {
        cartRestoreCountRef.current += 1;
        if (p.cartForwardTimeoutRef.current) clearTimeout(p.cartForwardTimeoutRef.current);
        const targetCheckout = course?.id
          ? `${Env.SITE_URL}/checkout/?add-to-cart=${course.id}`
          : `${Env.SITE_URL}/checkout/`;
        p.cartForwardTimeoutRef.current = setTimeout(() => {
          p.webViewRef.current?.injectJavaScript(`
            window.location.replace(${JSON.stringify(targetCheckout)});
            true;
          `);
        }, 50);
      }
    }
    return true;
  };

  const navChangeHandlerRef = useRef(handleWebViewNavChange);
  navChangeHandlerRef.current = handleWebViewNavChange;
  const shouldStartHandlerRef = useRef(handleShouldStartLoadWithRequest);
  shouldStartHandlerRef.current = handleShouldStartLoadWithRequest;
  const messageHandlerRef = useRef(p.handleWebViewMessage);
  messageHandlerRef.current = p.handleWebViewMessage;
  const loadProgressHandlerRef = useRef(p.setLoadProgress);
  loadProgressHandlerRef.current = p.setLoadProgress;

  const stableOnNavigationStateChange = useCallback((navState: WebViewNavigation) => {
    navChangeHandlerRef.current(navState);
  }, []);
  const stableOnShouldStartLoadWithRequest = useCallback((request: any) => {
    return shouldStartHandlerRef.current(request);
  }, []);
  const stableOnMessage = useCallback((event: any) => {
    messageHandlerRef.current(event);
  }, []);
  const stableOnLoadProgress = useCallback((e: any) => {
    loadProgressHandlerRef.current(e.nativeEvent.progress);
  }, []);

  if (!course) return null;

  const syncStep = p.isAuthenticated ? 2 : 1;
  const { isBundle, priceBdt, subtotalBdt, discountBdt, discountPercent, subCourses } =
    p.resolvedPricing;
  const isMultiCart = Boolean(cartItems && cartItems.length > 1);
  const effectiveSubtotalBdt = isMultiCart
    ? cartItems!.reduce((sum, item) => sum + (item.priceBdt || 0), 0)
    : isBundle
      ? subtotalBdt
      : priceBdt;
  const baseTotalBdt = isMultiCart ? effectiveSubtotalBdt : priceBdt;
  const finalTotalBdt =
    p.couponTotalBdt !== null
      ? p.couponTotalBdt
      : Math.max(0, baseTotalBdt - (p.couponDiscountBdt || 0));
  const formattedPrice =
    finalTotalBdt > 0 ? `৳ ${finalTotalBdt.toLocaleString('en-US')}` : p.isBangla ? 'ফ্রি' : 'Free';
  const formattedSubtotal = `৳ ${effectiveSubtotalBdt.toLocaleString('en-US')}`;
  const formattedDiscount = `-৳ ${discountBdt.toLocaleString('en-US')}`;

  if (p.checkoutSession) {
    return (
      <Modal
        visible={visible}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={p.handleBackOrExitCheckout}
      >
        <GestureHandlerRootView style={{ flex: 1 }}>
          <StatusBar style="light" />
          <View style={styles.drawerBackdrop}>
            <TouchableOpacity
              style={styles.drawerBackdropDismiss}
              activeOpacity={1}
              onPress={p.handleBackOrExitCheckout}
              accessibilityRole="button"
              accessibilityLabel="Dismiss checkout sheet"
            />
            <Reanimated.View
              style={[
                styles.drawerSheet,
                {
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                  height: isTablet ? '88%' : '92%',
                  borderColor: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.08)',
                },
                sheetAnimatedStyle,
              ]}
            >
              <BottomDrawerGrabHandle
                panGesture={panGesture}
                onPress={p.handleBackOrExitCheckout}
                accessibilityLabel="Swipe down or tap to go back or minimize checkout"
              />
              <View
                style={[
                  styles.drawerHeader,
                  { borderBottomColor: isDark ? 'rgba(255, 255, 255, 0.08)' : '#F1F5F9' },
                ]}
              >
                <TouchableOpacity
                  style={[
                    styles.drawerCloseBtn,
                    { backgroundColor: isDark ? '#1E293B' : '#F1F5F9' },
                  ]}
                  onPress={() => {
                    if (p.canGoBack) {
                      p.handleBackOrExitCheckout();
                    } else {
                      triggerHaptic('light');
                      p.clearCheckoutWebSession();
                      onClose();
                    }
                  }}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  accessibilityRole="button"
                  accessibilityLabel={p.canGoBack ? 'Go back' : 'Cancel checkout'}
                >
                  <Ionicons
                    name={p.canGoBack ? 'arrow-back' : 'close'}
                    size={18}
                    color={colors.text}
                  />
                </TouchableOpacity>
                <View style={styles.drawerTitleCenter}>
                  <Text style={[styles.drawerTitleText, { color: colors.text }]} numberOfLines={1}>
                    {p.isBangla ? 'নিরাপদ চেকআউট' : 'Complete Payment'}
                  </Text>
                  <View style={styles.drawerSecurityTag}>
                    <Ionicons name="shield-checkmark" size={11} color="#10B981" />
                    <Text style={styles.drawerSecurityTagText}>
                      {p.isBangla ? 'SSL সুরক্ষিত গেটওয়ে' : 'Secure SSL Gateway'}
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  style={[
                    styles.drawerCloseBtn,
                    { backgroundColor: isDark ? '#1E293B' : '#F1F5F9' },
                  ]}
                  onPress={() => p.webViewRef.current?.reload()}
                  accessibilityRole="button"
                  accessibilityLabel="Reload checkout"
                >
                  <Ionicons name="reload" size={16} color={colors.textMuted} />
                </TouchableOpacity>
              </View>

              {p.loadProgress < 1 && (
                <View style={styles.progressBarTrack}>
                  <View
                    style={[
                      styles.progressBarFill,
                      { width: `${Math.max(8, Math.round(p.loadProgress * 100))}%` },
                    ]}
                  />
                </View>
              )}

              <CheckoutWebView
                key={p.checkoutSession.key}
                webViewRef={p.webViewRef}
                checkoutUrl={p.checkoutSession.url}
                injectedJavaScript={p.checkoutSession.injectedJs}
                isDark={isDark}
                isBangla={p.isBangla}
                textColor={colors.text}
                textMutedColor={colors.textMuted}
                onNavigationStateChange={stableOnNavigationStateChange}
                onShouldStartLoadWithRequest={stableOnShouldStartLoadWithRequest}
                onLoadProgress={stableOnLoadProgress}
                onMessage={stableOnMessage}
              />

              {p.isVerifyingPayment && (
                <View
                  style={[
                    styles.drawerLoadingState,
                    { backgroundColor: isDark ? '#0F172A' : '#FFFFFF' },
                  ]}
                >
                  <ActivityIndicator size="large" color={colors.primary} />
                  <Text style={[styles.drawerLoadingTitle, { color: colors.text }]}>
                    {p.isBangla
                      ? 'এনরোলমেন্ট যাচাই করা হচ্ছে...'
                      : 'Verifying Payment & Enrollment...'}
                  </Text>
                  <Text style={[styles.drawerLoadingSubtitle, { color: colors.textMuted }]}>
                    {p.isBangla
                      ? 'সার্ভার থেকে নিশ্চিতকরণ পাওয়া মাত্রই কোর্স আনলক হবে।'
                      : 'Waiting for server confirmation before unlocking access.'}
                  </Text>
                </View>
              )}
              <View
                style={{
                  height: Math.max(insets.bottom, 16),
                  backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                }}
              />
            </Reanimated.View>
          </View>
        </GestureHandlerRootView>
      </Modal>
    );
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={{ flex: 1 }}>
        <KeyboardAvoidingView
          style={[styles.backdrop, isTablet && styles.backdropTablet]}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
        >
          <TouchableOpacity
            style={styles.overlayClose}
            activeOpacity={1}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Dismiss checkout dialog"
          />
          <Reanimated.View
            style={[
              styles.modalCard,
              isTablet && styles.modalCardTablet,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                paddingBottom: Math.max(insets.bottom, 20) + 12,
              },
              ,
              sheetAnimatedStyle,
            ]}
            accessibilityViewIsModal
          >
            <BottomDrawerGrabHandle
              panGesture={panGesture}
              onPress={onClose}
              accessibilityLabel="Swipe down or tap to close checkout modal"
            />
            <TouchableOpacity
              style={[styles.closeBtn, { backgroundColor: isDark ? '#27272A' : '#F4F4F5' }]}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close checkout modal"
            >
              <Ionicons name="close" size={20} color={colors.textMuted} />
            </TouchableOpacity>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              contentContainerStyle={[styles.scroll, p.isKeyboardVisible && { paddingBottom: 160 }]}
            >
              <View style={styles.headerRow}>
                <View style={[styles.shieldBadge, { backgroundColor: colors.primaryLight }]}>
                  <Ionicons name="bag-check-outline" size={24} color={colors.primary} />
                </View>
                <View style={{ flex: 1, paddingRight: 28 }}>
                  <Text style={[styles.title, { color: colors.text }]}>
                    {p.isBangla ? 'কোর্স ভর্তি ও চেকআউট' : 'Checkout & Enrollment'}
                  </Text>
                  <Text style={[styles.subtitle, { color: colors.textMuted }]}>
                    {p.isBangla
                      ? 'বিকাশ, নগদ, কার্ড ও ব্যাংকিং এর মাধ্যমে নিরাপদ পেমেন্ট'
                      : 'Secure payment via Mobile Banking, Cards & Net Banking'}
                  </Text>
                </View>
              </View>

              <View style={[styles.stepperContainer, { backgroundColor: colors.surfaceSubtle }]}>
                <View style={styles.stepperInfoRow}>
                  <Text style={[styles.stepperLabel, { color: colors.textMuted }]}>
                    {p.isBangla
                      ? `ধাপ ${syncStep}/২: সদস্য অ্যাক্সেস যাচাই`
                      : `Step ${syncStep} of 2: Member Access Sync`}
                  </Text>
                  <Text style={[styles.stepperPercent, { color: colors.primary }]}>
                    {syncStep === 2 ? '100%' : '50%'}
                  </Text>
                </View>
                <View style={[styles.stepperTrack, { backgroundColor: colors.border }]}>
                  <View
                    style={[
                      styles.stepperFill,
                      { width: syncStep === 2 ? '100%' : '50%', backgroundColor: colors.primary },
                    ]}
                  />
                </View>
              </View>

              <View
                style={[
                  styles.tabSelector,
                  { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                ]}
              >
                {(['checkout', 'sync'] as const).map((tabKey) => {
                  const isActive = p.activeTab === tabKey;
                  return (
                    <TouchableOpacity
                      key={tabKey}
                      style={[
                        styles.tabBtn,
                        isActive && [styles.activeTabBtn, { backgroundColor: colors.surface }],
                      ]}
                      onPress={() => {
                        triggerHaptic('selection');
                        p.setActiveTab(tabKey);
                      }}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: isActive }}
                      accessibilityLabel={
                        tabKey === 'checkout' ? 'Checkout tab' : 'Sync enrollment tab'
                      }
                    >
                      <Ionicons
                        name={tabKey === 'checkout' ? 'card-outline' : 'sync-outline'}
                        size={16}
                        color={isActive ? colors.primary : colors.textMuted}
                        style={{ marginRight: 6 }}
                      />
                      <Text
                        style={[
                          styles.tabBtnText,
                          { color: isActive ? colors.primary : colors.textMuted },
                        ]}
                      >
                        {tabKey === 'checkout'
                          ? p.isBangla
                            ? 'অর্ডার ও চেকআউট'
                            : 'Order & Checkout'
                          : p.isBangla
                            ? 'পূর্ববর্তী এনরোলমেন্ট সিঙ্ক'
                            : 'Sync Enrolled Access'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {p.activeTab === 'checkout' ? (
                <>
                  <OrderSummaryCard
                    course={course}
                    cartItems={cartItems}
                    colors={colors}
                    isBangla={p.isBangla}
                    isBundle={isBundle}
                    subCourses={subCourses}
                    discountPercent={discountPercent}
                    formattedPrice={formattedPrice}
                    formattedSubtotal={formattedSubtotal}
                    formattedDiscount={formattedDiscount}
                    appliedCouponCode={p.appliedCouponCode}
                    couponDiscountBdt={p.couponDiscountBdt}
                    isApplyingCoupon={p.isApplyingCoupon}
                    onApplyCoupon={p.applyCheckoutCoupon}
                    onRemoveCoupon={p.removeCheckoutCoupon}
                  />

                  <BillingDetailsForm
                    colors={colors}
                    isBangla={p.isBangla}
                    isAuthenticated={p.isAuthenticated}
                    user={p.user}
                    firstName={p.firstName}
                    lastName={p.lastName}
                    phone={p.phone}
                    city={p.city}
                    address={p.address}
                    email={p.email}
                    orderNotes={p.orderNotes}
                    formErrors={p.formErrors}
                    isEditingDetails={p.isEditingDetails}
                    lastNameRef={p.lastNameRef}
                    phoneRef={p.phoneRef}
                    cityRef={p.cityRef}
                    addressRef={p.addressRef}
                    emailRef={p.emailRef}
                    orderNotesRef={p.orderNotesRef}
                    setFirstName={p.setFirstName}
                    setLastName={p.setLastName}
                    setPhone={p.setPhone}
                    setCity={p.setCity}
                    setAddress={p.setAddress}
                    setEmail={p.setEmail}
                    setOrderNotes={p.setOrderNotes}
                    setIsEditingDetails={p.setIsEditingDetails}
                    clearError={(field) =>
                      p.formErrors[field] && p.setFormErrors((prev) => ({ ...prev, [field]: '' }))
                    }
                  />

                  <View
                    style={[
                      styles.sslCard,
                      { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                    ]}
                  >
                    <View style={styles.sslHeader}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Ionicons name="shield-checkmark" size={16} color="#059669" />
                        <Text style={[styles.sslTitle, { color: colors.text }]}>
                          {p.isBangla ? 'নিরাপদ পেমেন্ট গেটওয়ে' : 'Secure Payment Gateway'}
                        </Text>
                      </View>
                      <View style={styles.sslBadge}>
                        <Text style={styles.sslBadgeText}>22+ Payment Methods</Text>
                      </View>
                    </View>
                    <Text style={[styles.sslDesc, { color: colors.textMuted }]}>
                      {p.isBangla
                        ? 'বিকাশ, নগদ, রকেট, ভিসা, মাস্টারকার্ড ও সকল ইন্টারনেট ব্যাংকিংয়ের মাধ্যমে তাত্ক্ষণিক স্বয়ংক্রিয় পেমেন্ট।'
                        : 'Pay securely via bKash, Nagad, Rocket, VISA, Mastercard, or Internet Banking.'}
                    </Text>
                    <View style={styles.badgeChipsRow}>
                      {['bKash', 'Nagad', 'Rocket', 'VISA', 'Mastercard', 'Internet Banking'].map(
                        (b) => (
                          <View
                            key={b}
                            style={[
                              styles.chip,
                              { backgroundColor: colors.surface, borderColor: colors.border },
                            ]}
                          >
                            <Text style={[styles.chipText, { color: colors.text }]}>{b}</Text>
                          </View>
                        )
                      )}
                    </View>
                  </View>

                  <TouchableOpacity
                    style={styles.termsRow}
                    activeOpacity={0.8}
                    onPress={() => {
                      triggerHaptic('selection');
                      p.setAgreedToTerms(!p.agreedToTerms);
                      if (p.formErrors.terms) p.setFormErrors((prev) => ({ ...prev, terms: '' }));
                    }}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: p.agreedToTerms }}
                    accessibilityLabel={
                      p.isBangla
                        ? 'ওয়েবসাইট শর্তাবলী মেনে নিচ্ছি'
                        : 'I agree to the terms and conditions'
                    }
                  >
                    <View
                      style={[
                        styles.checkbox,
                        {
                          borderColor: p.formErrors.terms
                            ? '#DC2626'
                            : p.agreedToTerms
                              ? '#102F53'
                              : colors.border,
                          backgroundColor: p.agreedToTerms ? '#102F53' : colors.surface,
                        },
                      ]}
                    >
                      {p.agreedToTerms && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                    </View>
                    <Text style={[styles.termsText, { color: colors.text }]}>
                      {p.isBangla
                        ? 'আমি ওয়েবসাইটটির সাধারণ শর্তাবলী ও নীতিমালা মেনে নিচ্ছি'
                        : 'I have read and agree to the website terms and conditions'}{' '}
                      <Text style={styles.requiredAsterisk}>*</Text>
                    </Text>
                  </TouchableOpacity>

                  <SpringPressable
                    style={[styles.placeOrderBtn, { backgroundColor: '#102F53' }]}
                    onPress={p.handleProceedToCheckout}
                    disabled={p.isPlacingOrder}
                    activeOpacity={0.88}
                    accessibilityRole="button"
                    accessibilityLabel={
                      p.isBangla ? 'নিরাপদ চেকআউট শুরু করুন' : 'Proceed to Secure Checkout'
                    }
                  >
                    {p.isPlacingOrder ? (
                      <>
                        <ActivityIndicator
                          color="#FFFFFF"
                          size="small"
                          style={{ marginRight: 8 }}
                        />
                        <Text style={styles.placeOrderBtnText}>
                          {p.isBangla ? 'অর্ডার প্রস্তুত হচ্ছে...' : 'Preparing Checkout...'}
                        </Text>
                      </>
                    ) : (
                      <>
                        <Ionicons
                          name="shield-checkmark"
                          size={18}
                          color="#FFFFFF"
                          style={{ marginRight: 8 }}
                        />
                        <Text style={styles.placeOrderBtnText}>
                          {p.isBangla
                            ? 'নিরাপদ চেকআউট শুরু করুন (PROCEED)'
                            : 'PROCEED TO SECURE CHECKOUT'}
                        </Text>
                      </>
                    )}
                  </SpringPressable>
                </>
              ) : (
                <MemberSyncView
                  course={course}
                  colors={colors}
                  isDark={isDark}
                  isBangla={p.isBangla}
                  isAuthenticated={p.isAuthenticated}
                  user={p.user}
                  isSyncing={p.isSyncing}
                  syncingLabel={p.t('syncingEnrollment')}
                  onSync={p.performEnrollmentSync}
                />
              )}
            </ScrollView>
          </Reanimated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
};
