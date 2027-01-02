import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, Platform, StatusBar as RNStatusBar } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../../context/ThemeContext';
import { useSaaS } from '../../context/SaaSContext';
import { useAuth } from '../../context/AuthContext';
import { useLearningActions } from '../../context/LearningContext';
import { useModalActions } from '../../context/ModalContext';
import { useCart } from '../../context/CartContext';
import { OfflineBanner } from './OfflineBanner';
import { SpringPressable } from './SpringPressable';
import { MarqueeText } from './MarqueeText';
import { typography, MIN_TOUCH_TARGET } from '../../theme/typography';
import { shape } from '../../theme/shapes';
import { REANIMATED_EASING, MOTION_DURATION } from '../../theme/motion';

interface HeaderProps {
  title?: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  showThemeToggle?: boolean;
  rightAction?: React.ReactNode;
  onOpenSubscription?: () => void;
  onOpenNotifications?: () => void;
  onOpenYouTube?: () => void;
  onOpenSearch?: () => void;
  showSearch?: boolean;
  isScrolled?: boolean;
  onOpenUpdate?: () => void;
  onOpenDrawer?: () => void;
  onOpenOfflineContent?: () => void;
  onOpenSupport?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  subtitle,
  showBack,
  onBack,
  rightAction,
  onOpenNotifications,
  onOpenSearch,
  showSearch = true,
  isScrolled = false,
  onOpenOfflineContent,
}) => {
  const { colors, isDark } = useTheme();
  const { isAuthenticated } = useAuth();
  const { unreadNotificationsCount } = useSaaS();
  const { refreshCourses } = useLearningActions();
  const { openModal } = useModalActions();
  const { itemCount: cartItemCount } = useCart();
  const resolvedOpenNotifications = onOpenNotifications ?? (() => openModal('notifications'));
  const insets = useSafeAreaInsets();

  const isSearchVisible = Boolean(onOpenSearch && showSearch !== false);
  const searchProgress = useSharedValue(isSearchVisible ? 1 : 0);
  const [renderSearch, setRenderSearch] = useState(isSearchVisible);

  const hideSearchButton = useCallback(() => {
    setRenderSearch(false);
  }, []);

  useEffect(() => {
    if (isSearchVisible) {
      setRenderSearch(true);
      searchProgress.set(
        withTiming(1, {
          duration: MOTION_DURATION.sheetExit,
          easing: REANIMATED_EASING.out,
        })
      );
    } else {
      searchProgress.set(
        withTiming(
          0,
          {
            duration: MOTION_DURATION.micro,
            easing: REANIMATED_EASING.out,
          },
          (finished) => {
            'worklet';
            if (finished) {
              scheduleOnRN(hideSearchButton);
            }
          }
        )
      );
    }
  }, [isSearchVisible, searchProgress, hideSearchButton]);

  const searchAnimatedStyle = useAnimatedStyle(() => {
    const value = searchProgress.get();
    return {
      opacity: value,
      transform: [{ scale: interpolate(value, [0, 1], [0.8, 1]) }],
    };
  });

  const topInset = Math.max(
    insets.top,
    Platform.OS === 'android' ? RNStatusBar.currentHeight || 24 : 0
  );

  const backIconName = Platform.OS === 'ios' ? 'chevron-back' : 'arrow-back';

  return (
    <View style={{ backgroundColor: colors.surface }}>
      <View
        style={[
          styles.container,
          {
            backgroundColor: colors.surface,
            borderBottomColor: isScrolled ? colors.border : 'transparent',
            elevation: isScrolled ? 3 : 0,
            shadowColor: '#000000',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: isScrolled ? (isDark ? 0.25 : 0.06) : 0,
            shadowRadius: 4,
            paddingTop: topInset + 6,
          },
        ]}
      >
        {/* Left Area: Back Button + Screen Title OR Clean Brand Logo */}
        <View style={styles.leftRow}>
          {showBack ? (
            <View style={styles.backGroup}>
              <SpringPressable
                style={[styles.iconButton, { backgroundColor: colors.surfaceSubtle }]}
                onPress={onBack}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                accessibilityRole="button"
                accessibilityLabel="Go back"
                haptic="light"
                activeScale={0.91}
              >
                <Ionicons name={backIconName} size={22} color={colors.text} />
              </SpringPressable>

              <View style={styles.titleContainer}>
                <MarqueeText
                  text={title || 'Thriving Skills'}
                  style={[typography.h4, styles.headerTitle, { color: colors.text }]}
                  accessibilityRole="header"
                />
                {subtitle && (
                  <Text
                    style={[typography.caption, styles.headerSubtitle, { color: colors.textMuted }]}
                    numberOfLines={1}
                  >
                    {subtitle}
                  </Text>
                )}
              </View>
            </View>
          ) : (
            <View style={styles.brandRow}>
              <Image
                source={require('../../../assets/icon.png')}
                style={styles.brandAppIcon}
                contentFit="contain"
                accessible={false}
              />

              <View style={styles.brandTitleCol}>
                <Text
                  style={[typography.h3, styles.brandTitle, { color: colors.text }]}
                  accessibilityRole="header"
                >
                  Thriving<Text style={{ color: '#E34234' }}>Skills</Text>
                </Text>
                {title && title !== 'Thriving Skills' ? (
                  <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={1}>
                    {title}
                  </Text>
                ) : null}
              </View>
            </View>
          )}
        </View>

        {/* Right Area: Minimal, Uncluttered 1-2 Actions Max (44x44 touch targets) */}
        <View style={styles.rightRow}>
          {rightAction}

          {renderSearch && onOpenSearch && (
            <Animated.View style={searchAnimatedStyle}>
              <SpringPressable
                style={[styles.iconButton, { backgroundColor: colors.surfaceSubtle }]}
                onPress={onOpenSearch}
                hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                accessibilityRole="button"
                accessibilityLabel="Universal Search"
                haptic="light"
                activeScale={0.91}
              >
                <Ionicons name="search" size={20} color={colors.text} />
              </SpringPressable>
            </Animated.View>
          )}

          <SpringPressable
            style={[styles.iconButton, { backgroundColor: colors.surfaceSubtle }]}
            onPress={() => openModal('cart')}
            hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
            accessibilityRole="button"
            accessibilityLabel={cartItemCount > 0 ? `Cart, ${cartItemCount} items` : 'Cart'}
            haptic="light"
            activeScale={0.91}
          >
            <Ionicons name="cart-outline" size={20} color={colors.text} />
            {cartItemCount > 0 && (
              <View style={[styles.notifBadge, { backgroundColor: '#E34234' }]}>
                <Text style={[styles.notifBadgeText, { color: '#FFFFFF' }]}>
                  {cartItemCount > 9 ? '9+' : cartItemCount}
                </Text>
              </View>
            )}
          </SpringPressable>

          {isAuthenticated && (
            <SpringPressable
              style={[styles.iconButton, { backgroundColor: colors.surfaceSubtle }]}
              onPress={resolvedOpenNotifications}
              hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
              accessibilityRole="button"
              accessibilityLabel="Notifications"
              haptic="light"
              activeScale={0.91}
            >
              <Ionicons name="notifications-outline" size={20} color={colors.text} />
              {unreadNotificationsCount > 0 && (
                <View style={[styles.notifBadge, { backgroundColor: colors.accent }]}>
                  <Text style={[styles.notifBadgeText, { color: colors.onAccent }]}>
                    {unreadNotificationsCount}
                  </Text>
                </View>
              )}
            </SpringPressable>
          )}
        </View>
      </View>

      <OfflineBanner onRetry={refreshCourses} onOpenOfflineContent={onOpenOfflineContent} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  brandAppIcon: {
    width: 36,
    height: 36,
    borderRadius: shape.small,
  },
  brandTitleCol: {
    justifyContent: 'center',
    flex: 1,
    minWidth: 0,
  },
  brandTitle: {
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  backGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 10,
    minWidth: 0,
  },
  titleContainer: {
    flex: 1,
    minWidth: 0,
  },
  headerTitle: {
    fontWeight: '700',
  },
  headerSubtitle: {
    marginTop: 1,
  },
  rightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  iconButton: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: shape.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    zIndex: 10,
    elevation: 3,
    minWidth: 16,
    height: 16,
    borderRadius: shape.full,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  notifBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    lineHeight: 11,
    includeFontPadding: false,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
});
