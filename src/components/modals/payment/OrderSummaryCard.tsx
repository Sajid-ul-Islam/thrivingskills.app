import React, { useState } from 'react';
import { ActivityIndicator, Text, TextInput, TouchableOpacity, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Course } from '../../../types';
import { shape } from '../../../theme/shapes';
import { paymentModalStyles as styles } from './paymentModal.styles';

interface OrderSummaryCardProps {
  course: Course;
  cartItems?: { id: string; title: string; priceBdt: number }[];
  colors: any;
  isBangla: boolean;
  isBundle: boolean;
  subCourses: { id: string; title: string; priceBdt?: number }[];
  discountPercent: number;
  formattedPrice: string;
  formattedSubtotal: string;
  formattedDiscount: string;
  appliedCouponCode?: string | null;
  couponDiscountBdt?: number;
  isApplyingCoupon?: boolean;
  onApplyCoupon?: (code: string) => Promise<{ ok: boolean; message?: string }>;
  onRemoveCoupon?: () => void;
}

export const OrderSummaryCard: React.FC<OrderSummaryCardProps> = ({
  course,
  cartItems,
  colors,
  isBangla,
  isBundle,
  subCourses,
  discountPercent,
  formattedPrice,
  formattedSubtotal,
  formattedDiscount,
  appliedCouponCode,
  couponDiscountBdt = 0,
  isApplyingCoupon = false,
  onApplyCoupon,
  onRemoveCoupon,
}) => {
  const [couponInput, setCouponInput] = useState('');
  const [couponError, setCouponError] = useState<string | null>(null);
  const isMultiCart = Boolean(cartItems && cartItems.length > 1);

  const handleApply = async () => {
    if (!onApplyCoupon) return;
    setCouponError(null);
    const res = await onApplyCoupon(couponInput);
    if (res.ok) {
      setCouponInput('');
    } else if (res.message) {
      setCouponError(res.message);
    }
  };

  return (
    <View
      style={[
        styles.orderSummaryCard,
        { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
      ]}
    >
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 8,
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        <Text
          style={[styles.orderSummaryTitle, { color: colors.text, marginBottom: 0, flexShrink: 1 }]}
        >
          {isBangla ? 'আপনার অর্ডার' : 'Your order'}
        </Text>
        {isMultiCart ? (
          <View
            style={{
              backgroundColor: '#102F53',
              paddingHorizontal: 8,
              paddingVertical: 3,
              borderRadius: shape.full,
            }}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 10, fontWeight: '800' }}>
              {isBangla ? `${cartItems!.length}টি কোর্স` : `${cartItems!.length} COURSES`}
            </Text>
          </View>
        ) : (
          isBundle && (
            <View
              style={{
                backgroundColor: '#102F53',
                paddingHorizontal: 8,
                paddingVertical: 3,
                borderRadius: shape.full,
              }}
            >
              <Text style={{ color: '#E34234', fontSize: 10, fontWeight: '800' }}>
                {isBangla
                  ? `স্পেশাল বান্ডেল (${subCourses.length}টি কোর্স)`
                  : `SPECIAL BUNDLE (${subCourses.length} COURSES)`}
              </Text>
            </View>
          )
        )}
      </View>

      {isMultiCart ? (
        cartItems!.map((item) => (
          <View key={item.id} style={styles.orderItemRow}>
            <Text style={[styles.orderItemName, { color: colors.text }]} numberOfLines={2}>
              {item.title} × 1
            </Text>
            <Text style={[styles.orderItemPrice, { color: colors.text }]}>
              ৳ {item.priceBdt.toLocaleString('en-US')}
            </Text>
          </View>
        ))
      ) : (
        <View style={styles.orderItemRow}>
          <Text style={[styles.orderItemName, { color: colors.text }]} numberOfLines={2}>
            {course.title} × 1
          </Text>
          <Text style={[styles.orderItemPrice, { color: colors.text }]}>{formattedSubtotal}</Text>
        </View>
      )}

      {!isMultiCart && isBundle && subCourses.length > 0 && (
        <View
          style={{
            marginVertical: 8,
            padding: 10,
            backgroundColor: colors.surfaceSubtle,
            borderRadius: shape.medium,
          }}
        >
          <Text style={{ fontSize: 11, fontWeight: '700', color: colors.text, marginBottom: 6 }}>
            {isBangla
              ? `বান্ডেলে অন্তর্ভুক্ত ${subCourses.length}টি কোর্স:`
              : `Included ${subCourses.length} courses in this bundle:`}
          </Text>
          {subCourses.map((sub, idx) => (
            <View
              key={sub.id}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginVertical: 2.5 }}
            >
              <Ionicons name="checkmark-circle" size={14} color="#10B981" />
              <Text style={{ fontSize: 11, color: colors.text, flex: 1 }} numberOfLines={1}>
                {idx + 1}. {sub.title}
              </Text>
              {typeof sub.priceBdt === 'number' && sub.priceBdt > 0 && (
                <Text
                  style={{
                    fontSize: 10,
                    color: colors.textMuted,
                    textDecorationLine: 'line-through',
                  }}
                >
                  ৳{sub.priceBdt}
                </Text>
              )}
            </View>
          ))}
          {discountPercent > 0 && (
            <View
              style={{
                marginTop: 6,
                paddingTop: 4,
                borderTopWidth: 1,
                borderTopColor: colors.border,
                flexDirection: 'row',
                justifyContent: 'space-between',
                gap: 8,
              }}
            >
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: '700',
                  color: '#10B981',
                  flex: 1,
                  flexShrink: 1,
                }}
              >
                {isBangla
                  ? `বান্ডেল ছাড় (${discountPercent}% OFF)`
                  : `Bundle Discount Applied (-${discountPercent}%)`}
              </Text>
              <Text style={{ fontSize: 11, fontWeight: '800', color: '#10B981', flexShrink: 0 }}>
                {formattedDiscount}
              </Text>
            </View>
          )}
        </View>
      )}

      {/* WooCommerce Coupon Code Input / Applied Badge */}
      {onApplyCoupon && (
        <View style={{ marginTop: 10, marginBottom: 4 }}>
          {appliedCouponCode ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: 10,
                paddingVertical: 8,
                borderRadius: shape.medium,
                borderWidth: 1,
                borderColor: '#10B981',
                backgroundColor: 'rgba(16,185,129,0.1)',
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                <Ionicons name="pricetag" size={14} color="#10B981" />
                <Text style={{ fontSize: 12, fontWeight: '800', color: '#10B981' }}>
                  {appliedCouponCode.toUpperCase()}
                  {couponDiscountBdt > 0 ? ` (-৳${couponDiscountBdt.toLocaleString('en-US')})` : ''}
                </Text>
              </View>
              {onRemoveCoupon && (
                <TouchableOpacity
                  onPress={onRemoveCoupon}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  accessibilityRole="button"
                  accessibilityLabel="Remove coupon"
                >
                  <Ionicons name="close-circle" size={17} color="#10B981" />
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <TextInput
                style={{
                  flex: 1,
                  height: 40,
                  borderWidth: 1,
                  borderColor: couponError ? '#E34234' : colors.border,
                  backgroundColor: colors.surface,
                  borderRadius: shape.medium,
                  paddingHorizontal: 10,
                  fontSize: 12,
                  fontWeight: '600',
                  color: colors.text,
                }}
                placeholder={isBangla ? 'কুপন কোড (ঐচ্ছিক)' : 'Coupon code (optional)'}
                placeholderTextColor={colors.textMuted}
                value={couponInput}
                onChangeText={(txt) => {
                  setCouponInput(txt);
                  if (couponError) setCouponError(null);
                }}
                autoCapitalize="characters"
                autoCorrect={false}
                returnKeyType="done"
                onSubmitEditing={handleApply}
              />
              <TouchableOpacity
                style={{
                  height: 40,
                  paddingHorizontal: 14,
                  borderRadius: shape.medium,
                  backgroundColor: '#102F53',
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: isApplyingCoupon ? 0.7 : 1,
                }}
                onPress={handleApply}
                disabled={isApplyingCoupon}
                accessibilityRole="button"
                accessibilityLabel="Apply coupon"
              >
                {isApplyingCoupon ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>
                    {isBangla ? 'প্রয়োগ' : 'Apply'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          )}
          {couponError ? (
            <Text style={{ color: '#E34234', fontSize: 11, fontWeight: '600', marginTop: 4 }}>
              {couponError}
            </Text>
          ) : null}
        </View>
      )}

      <View style={[styles.divider, { backgroundColor: colors.border }]} />

      <View style={styles.orderSummaryRow}>
        <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>
          {isBangla ? 'সাবটোটাল' : 'Subtotal'}
        </Text>
        <Text style={[styles.summaryValue, { color: colors.text }]}>{formattedSubtotal}</Text>
      </View>

      {!isMultiCart && isBundle && (
        <View style={styles.orderSummaryRow}>
          <Text style={[styles.summaryLabel, { color: '#10B981' }]}>
            {isBangla ? 'বান্ডেল ছাড়' : 'Bundle Discount'}
          </Text>
          <Text style={[styles.summaryValue, { color: '#10B981' }]}>{formattedDiscount}</Text>
        </View>
      )}

      {couponDiscountBdt > 0 && (
        <View style={styles.orderSummaryRow}>
          <Text style={[styles.summaryLabel, { color: '#10B981' }]}>
            {isBangla ? 'কুপন ছাড়' : 'Coupon Discount'}
          </Text>
          <Text style={[styles.summaryValue, { color: '#10B981' }]}>
            -৳ {couponDiscountBdt.toLocaleString('en-US')}
          </Text>
        </View>
      )}

      <View style={styles.orderSummaryRow}>
        <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>
          {isBangla ? 'ডেলিভারি ফি' : 'Delivery Fee'}
        </Text>
        <Text style={[styles.summaryValue, { color: colors.textMuted }]}>
          ৳ 0 ({isBangla ? 'ডিজিটাল কন্টেন্ট' : 'Digital Content'})
        </Text>
      </View>

      <View style={styles.orderSummaryRow}>
        <Text style={[styles.totalLabel, { color: colors.text }]}>
          {isBangla ? 'সর্বমোট' : 'Total'}
        </Text>
        <Text style={[styles.totalValue, { color: colors.primary }]}>{formattedPrice}</Text>
      </View>
    </View>
  );
};
