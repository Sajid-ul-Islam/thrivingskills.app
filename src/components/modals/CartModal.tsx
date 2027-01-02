import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Reanimated from 'react-native-reanimated';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { useCart, CartItem } from '../../context/CartContext';
import { useFeedbackActions } from '../../context/FeedbackContext';
import { useResponsive } from '../../theme/responsive';
import { shape } from '../../theme/shapes';
import { useBottomSheetDismiss } from '../../hooks/useBottomSheetDismiss';
import { BottomDrawerGrabHandle } from '../common/BottomDrawerControls';
import { SpringPressable } from '../common/SpringPressable';
import { triggerHaptic } from '../../utils/haptics';

interface CartModalProps {
  visible: boolean;
  onClose: () => void;
  onExploreCourses: () => void;
  onProceedToCheckout: (items: CartItem[], couponCode?: string) => void;
}

export const CartModal: React.FC<CartModalProps> = ({
  visible,
  onClose,
  onExploreCourses,
  onProceedToCheckout,
}) => {
  const { colors, isDark } = useTheme();
  const { isBangla } = useLanguage();
  const { isAuthenticated, setAuthModalVisible } = useAuth();
  const { showPopup } = useFeedbackActions();
  const {
    items,
    itemCount,
    subtotalBdt,
    discountBdt,
    totalBdt,
    appliedCoupon,
    isSyncing,
    isApplyingCoupon,
    refreshCart,
    removeFromCart,
    clearCart,
    applyCoupon,
    removeCoupon,
  } = useCart();
  const insets = useSafeAreaInsets();
  const { isTablet } = useResponsive();

  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState<string | null>(null);

  const { sheetAnimatedStyle, panGesture } = useBottomSheetDismiss({
    visible,
    onDismiss: onClose,
  });

  useEffect(() => {
    if (visible) {
      setCouponError(null);
      refreshCart().catch(() => {});
    }
  }, [visible, refreshCart]);

  const handleApplyCoupon = async () => {
    setCouponError(null);
    const result = await applyCoupon(couponInput);
    if (result.ok) {
      setCouponInput('');
    } else if (result.message) {
      setCouponError(result.message);
    }
  };

  const handleConfirmClear = () => {
    showPopup({
      type: 'destructive',
      isDestructive: true,
      title: isBangla ? 'কার্ট খালি করবেন?' : 'Clear Cart?',
      message: isBangla
        ? 'আপনার কার্ট থেকে সব কোর্স মুছে ফেলা হবে।'
        : 'Remove all courses from your cart?',
      primaryLabel: isBangla ? 'সব মুছুন' : 'Clear All',
      secondaryLabel: isBangla ? 'বাতিল' : 'Cancel',
      onConfirm: () => {
        clearCart().catch(() => {});
      },
    });
  };

  const handleCheckoutPress = () => {
    if (items.length === 0) return;
    if (!isAuthenticated) {
      triggerHaptic('light');
      onClose();
      setAuthModalVisible(true);
      return;
    }
    triggerHaptic('medium');
    onProceedToCheckout(items, appliedCoupon?.code);
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <GestureHandlerRootView style={styles.flex1}>
        <KeyboardAvoidingView
          style={styles.backdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <TouchableOpacity
            style={styles.backdropDismiss}
            activeOpacity={1}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Dismiss cart"
          />

          <Reanimated.View
            style={[
              styles.sheet,
              {
                backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
                maxHeight: isTablet ? '84%' : '88%',
                borderColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(16,47,83,0.08)',
              },
              sheetAnimatedStyle,
            ]}
          >
            <BottomDrawerGrabHandle
              panGesture={panGesture}
              onPress={onClose}
              accessibilityLabel="Swipe down or tap to close cart"
            />

            {/* Header */}
            <View
              style={[
                styles.header,
                { borderBottomColor: isDark ? 'rgba(255,255,255,0.08)' : '#F1F5F9' },
              ]}
            >
              <View style={styles.headerLeft}>
                <View style={[styles.headerIconBox, { backgroundColor: '#102F53' }]}>
                  <Ionicons name="cart-outline" size={18} color="#FFFFFF" />
                </View>
                <View>
                  <Text style={[styles.headerTitle, { color: colors.text }]}>
                    {isBangla ? `আপনার কার্ট (${itemCount})` : `Your Cart (${itemCount})`}
                  </Text>
                  <Text style={[styles.headerSubtitle, { color: colors.textMuted }]}>
                    {isAuthenticated
                      ? isBangla
                        ? 'thrivingskill.com এর সাথে সিঙ্কড'
                        : 'Synced with thrivingskill.com'
                      : isBangla
                        ? 'সিঙ্ক করতে সাইন ইন করুন'
                        : 'Sign in to sync across devices'}
                  </Text>
                </View>
              </View>

              <View style={styles.headerActions}>
                {itemCount > 0 && (
                  <TouchableOpacity
                    style={styles.clearBtn}
                    onPress={handleConfirmClear}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityRole="button"
                    accessibilityLabel="Clear cart"
                  >
                    <Text style={[styles.clearBtnText, { color: '#E34234' }]}>
                      {isBangla ? 'খালি করুন' : 'Clear'}
                    </Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  style={[styles.closeBtn, { backgroundColor: isDark ? '#1E293B' : '#F1F5F9' }]}
                  onPress={onClose}
                  accessibilityRole="button"
                  accessibilityLabel="Close cart"
                >
                  <Ionicons name="close" size={18} color={colors.text} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Body */}
            {isSyncing && items.length === 0 ? (
              <View style={styles.emptyState}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={[styles.emptySubtitle, { color: colors.textMuted, marginTop: 12 }]}>
                  {isBangla ? 'কার্ট সিঙ্ক হচ্ছে...' : 'Syncing your cart...'}
                </Text>
              </View>
            ) : items.length === 0 ? (
              <View style={styles.emptyState}>
                <View
                  style={[
                    styles.emptyIconCircle,
                    { backgroundColor: isDark ? '#162538' : '#F5F7FA' },
                  ]}
                >
                  <Ionicons name="bag-outline" size={34} color={colors.textMuted} />
                </View>
                <Text style={[styles.emptyTitle, { color: colors.text }]}>
                  {isBangla ? 'আপনার কার্ট খালি' : 'Your cart is empty'}
                </Text>
                <Text style={[styles.emptySubtitle, { color: colors.textMuted }]}>
                  {isBangla
                    ? 'একসাথে একাধিক কোর্স এনরোল করতে কোর্সগুলো কার্টে যোগ করুন।'
                    : 'Add courses to your cart to enroll in multiple courses in one checkout.'}
                </Text>
                <SpringPressable
                  style={[styles.exploreBtn, { backgroundColor: '#102F53' }]}
                  onPress={() => {
                    onClose();
                    onExploreCourses();
                  }}
                  haptic="light"
                  accessibilityRole="button"
                  accessibilityLabel="Explore Courses"
                >
                  <Text style={styles.exploreBtnText}>
                    {isBangla ? 'কোর্স ব্রাউজ করুন' : 'Explore Courses'}
                  </Text>
                </SpringPressable>
              </View>
            ) : (
              <>
                <ScrollView
                  style={styles.scrollArea}
                  contentContainerStyle={styles.scrollContent}
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                >
                  {items.map((item) => (
                    <View
                      key={item.id}
                      style={[
                        styles.itemCard,
                        {
                          backgroundColor: isDark ? '#162538' : '#F8FAFC',
                          borderColor: colors.border,
                        },
                      ]}
                    >
                      {item.thumbnail ? (
                        <Image
                          source={{ uri: item.thumbnail }}
                          style={styles.itemThumb}
                          contentFit="cover"
                        />
                      ) : (
                        <View
                          style={[
                            styles.itemThumb,
                            styles.thumbPlaceholder,
                            { backgroundColor: '#102F53' },
                          ]}
                        >
                          <Ionicons name="book-outline" size={20} color="#FFFFFF" />
                        </View>
                      )}

                      <View style={styles.itemInfo}>
                        <Text style={[styles.itemTitle, { color: colors.text }]} numberOfLines={2}>
                          {item.title}
                        </Text>
                        <View style={styles.priceRow}>
                          <Text style={[styles.itemPrice, { color: colors.primary }]}>
                            ৳ {item.priceBdt.toLocaleString('en-US')}
                          </Text>
                          {item.originalPriceBdt > item.priceBdt && (
                            <Text style={[styles.itemOrigPrice, { color: colors.textMuted }]}>
                              ৳ {item.originalPriceBdt.toLocaleString('en-US')}
                            </Text>
                          )}
                        </View>
                      </View>

                      <TouchableOpacity
                        style={styles.removeBtn}
                        onPress={() => removeFromCart(item.id)}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${item.title} from cart`}
                      >
                        <Ionicons name="trash-outline" size={18} color="#E34234" />
                      </TouchableOpacity>
                    </View>
                  ))}

                  {/* Coupon Section */}
                  <View
                    style={[
                      styles.couponCard,
                      {
                        backgroundColor: isDark ? '#162538' : '#F8FAFC',
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View style={styles.couponHeader}>
                      <Ionicons name="pricetag-outline" size={15} color={colors.primary} />
                      <Text style={[styles.couponLabel, { color: colors.text }]}>
                        {isBangla ? 'কুপন কোড আছে?' : 'Have a coupon code?'}
                      </Text>
                    </View>

                    {appliedCoupon ? (
                      <View
                        style={[
                          styles.appliedCouponPill,
                          {
                            backgroundColor: isDark
                              ? 'rgba(16,185,129,0.16)'
                              : 'rgba(16,185,129,0.1)',
                            borderColor: '#10B981',
                          },
                        ]}
                      >
                        <View style={styles.appliedCouponLeft}>
                          <Ionicons name="checkmark-circle" size={16} color="#10B981" />
                          <Text style={[styles.appliedCouponCode, { color: '#10B981' }]}>
                            {appliedCoupon.code.toUpperCase()}
                            {appliedCoupon.discountBdt > 0
                              ? ` (-৳${appliedCoupon.discountBdt.toLocaleString('en-US')})`
                              : ''}
                          </Text>
                        </View>
                        <TouchableOpacity
                          onPress={removeCoupon}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          accessibilityRole="button"
                          accessibilityLabel="Remove coupon"
                        >
                          <Ionicons name="close-circle" size={18} color="#10B981" />
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <View style={styles.couponInputRow}>
                        <TextInput
                          style={[
                            styles.couponInput,
                            {
                              color: colors.text,
                              backgroundColor: isDark ? '#0B1420' : '#FFFFFF',
                              borderColor: couponError ? '#E34234' : colors.border,
                            },
                          ]}
                          placeholder={isBangla ? 'কুপন কোড লিখুন' : 'Enter coupon code'}
                          placeholderTextColor={colors.textMuted}
                          value={couponInput}
                          onChangeText={(txt) => {
                            setCouponInput(txt);
                            if (couponError) setCouponError(null);
                          }}
                          autoCapitalize="characters"
                          autoCorrect={false}
                          returnKeyType="done"
                          onSubmitEditing={handleApplyCoupon}
                        />
                        <SpringPressable
                          style={[
                            styles.applyBtn,
                            {
                              backgroundColor: '#102F53',
                              opacity: isApplyingCoupon ? 0.7 : 1,
                            },
                          ]}
                          onPress={handleApplyCoupon}
                          disabled={isApplyingCoupon}
                          haptic="light"
                          accessibilityRole="button"
                          accessibilityLabel="Apply coupon"
                        >
                          {isApplyingCoupon ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                          ) : (
                            <Text style={styles.applyBtnText}>{isBangla ? 'প্রয়োগ' : 'Apply'}</Text>
                          )}
                        </SpringPressable>
                      </View>
                    )}

                    {couponError ? <Text style={styles.couponErrorText}>{couponError}</Text> : null}
                  </View>
                </ScrollView>

                {/* Summary & Checkout CTA Footer */}
                <View
                  style={[
                    styles.footer,
                    {
                      backgroundColor: isDark ? '#0B1420' : '#FFFFFF',
                      borderTopColor: colors.border,
                      paddingBottom: Math.max(insets.bottom, 16),
                    },
                  ]}
                >
                  <View style={styles.summaryRow}>
                    <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>
                      {isBangla ? 'সাবটোটাল' : 'Subtotal'}
                    </Text>
                    <Text style={[styles.summaryValue, { color: colors.text }]}>
                      ৳ {subtotalBdt.toLocaleString('en-US')}
                    </Text>
                  </View>

                  {discountBdt > 0 && (
                    <View style={styles.summaryRow}>
                      <Text style={[styles.summaryLabel, { color: '#10B981' }]}>
                        {isBangla ? 'কুপন ছাড়' : 'Coupon Discount'}
                      </Text>
                      <Text style={[styles.summaryValue, { color: '#10B981' }]}>
                        -৳ {discountBdt.toLocaleString('en-US')}
                      </Text>
                    </View>
                  )}

                  <View style={[styles.summaryRow, styles.totalRow]}>
                    <Text style={[styles.totalLabel, { color: colors.text }]}>
                      {isBangla ? 'সর্বমোট' : 'Total'}
                    </Text>
                    <Text style={[styles.totalValue, { color: colors.primary }]}>
                      ৳ {totalBdt.toLocaleString('en-US')}
                    </Text>
                  </View>

                  <SpringPressable
                    style={[styles.checkoutBtn, { backgroundColor: '#E34234' }]}
                    onPress={handleCheckoutPress}
                    haptic="medium"
                    accessibilityRole="button"
                    accessibilityLabel="Proceed to Checkout"
                  >
                    <Ionicons name="lock-closed-outline" size={18} color="#FFFFFF" />
                    <Text style={styles.checkoutBtnText}>
                      {isAuthenticated
                        ? isBangla
                          ? `চেকআউট করুন (${itemCount}টি কোর্স)`
                          : `Proceed to Checkout (${itemCount})`
                        : isBangla
                          ? 'চেকআউটের জন্য সাইন ইন করুন'
                          : 'Sign In to Checkout'}
                    </Text>
                  </SpringPressable>
                </View>
              </>
            )}
          </Reanimated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 20, 32, 0.55)',
    justifyContent: 'flex-end',
  },
  backdropDismiss: {
    flex: 1,
  },
  sheet: {
    borderTopLeftRadius: shape.large,
    borderTopRightRadius: shape.large,
    borderTopWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  headerIconBox: {
    width: 36,
    height: 36,
    borderRadius: shape.medium,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  headerSubtitle: {
    fontSize: 11,
    marginTop: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  clearBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  clearBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyState: {
    paddingHorizontal: 28,
    paddingVertical: 44,
    alignItems: 'center',
  },
  emptyIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  exploreBtn: {
    marginTop: 20,
    paddingHorizontal: 22,
    height: 44,
    borderRadius: shape.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  exploreBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  scrollArea: {
    maxHeight: 380,
  },
  scrollContent: {
    padding: 16,
    gap: 10,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: shape.medium,
    borderWidth: 1,
    gap: 12,
  },
  itemThumb: {
    width: 64,
    height: 48,
    borderRadius: shape.small,
  },
  thumbPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemInfo: {
    flex: 1,
    minWidth: 0,
  },
  itemTitle: {
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 18,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  itemPrice: {
    fontSize: 14,
    fontWeight: '800',
  },
  itemOrigPrice: {
    fontSize: 11,
    textDecorationLine: 'line-through',
  },
  removeBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  couponCard: {
    marginTop: 4,
    padding: 12,
    borderRadius: shape.medium,
    borderWidth: 1,
    gap: 8,
  },
  couponHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  couponLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  couponInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  couponInput: {
    flex: 1,
    height: 44,
    borderWidth: 1,
    borderRadius: shape.medium,
    paddingHorizontal: 12,
    fontSize: 13,
    fontWeight: '600',
  },
  applyBtn: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: shape.medium,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  appliedCouponPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: shape.medium,
    borderWidth: 1,
  },
  appliedCouponLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  appliedCouponCode: {
    fontSize: 13,
    fontWeight: '800',
  },
  couponErrorText: {
    color: '#E34234',
    fontSize: 12,
    fontWeight: '600',
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 6,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 13,
  },
  summaryValue: {
    fontSize: 13,
    fontWeight: '700',
  },
  totalRow: {
    marginTop: 2,
    marginBottom: 8,
  },
  totalLabel: {
    fontSize: 15,
    fontWeight: '800',
  },
  totalValue: {
    fontSize: 18,
    fontWeight: '800',
  },
  checkoutBtn: {
    height: 48,
    borderRadius: shape.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  checkoutBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
});
