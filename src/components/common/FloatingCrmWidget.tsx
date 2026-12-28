import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  useWindowDimensions,
  TouchableWithoutFeedback,
  Keyboard,
  Platform,
} from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { useFeedbackActions } from '../../context/FeedbackContext';
import { useAppActive } from '../../hooks/useAppActive';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { triggerHaptic } from '../../utils/haptics';
import {
  CRM_CHANNELS,
  openWhatsAppChat,
  openFacebookMessenger,
  openCallHelpline,
  CrmInquiryType,
} from '../../config/crm';
import { shape } from '../../theme/shapes';
import { MIN_TOUCH_TARGET, typography } from '../../theme/typography';
import { REANIMATED_SPRING } from '../../theme/motion';
import { MessengerIcon } from './MessengerIcon';

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

const FAB_SIZE = 46;
const SNAP_MARGIN = 10;
const MENU_WIDTH = 264;
const MENU_GAP = 8;
const AUTO_CHANGE_INTERVAL = 3800; // Auto-cycle between WhatsApp & Messenger every 3.8s
const BRAND_WHATSAPP = '#25D366';
const BRAND_MESSENGER = '#0084FF';

export interface FloatingCrmWidgetProps {
  bottomOffset?: number;
  inquiryType?: CrmInquiryType;
  onOpenFullModal?: () => void;
  isDismissed?: boolean;
  onDismissChange?: (dismissed: boolean) => void;
}

export type CrmChannel = 'whatsapp' | 'messenger';

interface DragBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

function getDragBounds(
  screenWidth: number,
  screenHeight: number,
  insetTop: number,
  insetBottom: number,
  insetLeft: number,
  insetRight: number,
  bottomOffset: number
): DragBounds {
  const minX = insetLeft + SNAP_MARGIN;
  const maxX = Math.max(minX, screenWidth - insetRight - FAB_SIZE - SNAP_MARGIN);
  const minY = insetTop + 50;
  const effectiveBottom = Math.max(bottomOffset, insetBottom + 24);
  const maxY = Math.max(minY, heightOrZero(screenHeight) - effectiveBottom - FAB_SIZE);
  return { minX, maxX, minY, maxY };
}

function heightOrZero(val: number): number {
  return Number.isFinite(val) ? val : 0;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Omnipresent Support Chat Widget
 * - Sticks to the right edge of the screen by default while remaining smoothly movable/draggable
 * - Auto-alternates between official WhatsApp (#25D366) and Messenger (#0084FF) icons
 * - 1-Tap ON / 1-Tap OFF toggle (no 'X' needed, button stays as the recognizable chat icon)
 * - Guaranteed instant touch response (onStartShouldSetPanResponder: () => false ensures taps directly hit TouchableOpacity)
 * - Renders the expanded menu in a full-screen overlay sibling so Android touches and top-edge flips never clip
 * - Instant access to WhatsApp live chat, Facebook Messenger inbox, and 24/7 hotline helpline
 */
export const FloatingCrmWidget: React.FC<FloatingCrmWidgetProps> = React.memo(
  function FloatingCrmWidget({
    bottomOffset = 84,
    inquiryType = 'general',
    onOpenFullModal,
    isDismissed = false,
  }) {
    const { colors, isDark } = useTheme();
    const { isBangla } = useLanguage();
    const { showToast } = useFeedbackActions();
    const isAppActive = useAppActive();
    const reduceMotion = useReducedMotion();
    const { width: screenWidth, height: screenHeight } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const { top: insetTop, bottom: insetBottom, left: insetLeft, right: insetRight } = insets;

    const initialBounds = getDragBounds(
      screenWidth,
      screenHeight,
      insetTop,
      insetBottom,
      insetLeft,
      insetRight,
      bottomOffset
    );
    const defaultX = initialBounds.maxX;
    const defaultY = initialBounds.maxY;

    const [expanded, setExpanded] = useState(false);
    const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
    const activeChannelRef = useRef<CrmChannel>('whatsapp');
    const [isDragging, setIsDragging] = useState(false);
    // Sticks to right edge by default per mobile UX best practices
    const [snappedSide, setSnappedSide] = useState<'left' | 'right'>('right');
    const [menuAnchor, setMenuAnchor] = useState({ x: defaultX, y: defaultY });

    const panX = useSharedValue(defaultX);
    const panY = useSharedValue(defaultY);
    const dragStartX = useSharedValue(defaultX);
    const dragStartY = useSharedValue(defaultY);
    const currentPos = useRef({ x: defaultX, y: defaultY });
    const hasUserMovedRef = useRef(false);
    const isMountedRef = useRef(true);
    const isMenuOpenRef = useRef(false);

    // Animated values (all driven on the UI thread via Reanimated)
    const animValue = useSharedValue(0); // 0 = collapsed, 1 = expanded
    const flipAnim = useSharedValue(0); // 0 = WhatsApp, 1 = Messenger
    const pulseAnim = useSharedValue(1);

    // Auto-change timer ref (WhatsApp <-> Messenger)
    const cycleTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

    const messengerHandle = `@${CRM_CHANNELS.messengerUrl.split('/').filter(Boolean).pop() || 'thrivingskills'}`;

    useEffect(() => {
      isMountedRef.current = true;
      return () => {
        isMountedRef.current = false;
        cancelAnimation(panX);
        cancelAnimation(panY);
        cancelAnimation(animValue);
        cancelAnimation(flipAnim);
        cancelAnimation(pulseAnim);
        if (cycleTimerRef.current) {
          clearInterval(cycleTimerRef.current);
          cycleTimerRef.current = null;
        }
      };
    }, [panX, panY, animValue, flipAnim, pulseAnim]);

    // Dismiss support if controlled by parent
    useEffect(() => {
      if (isDismissed) {
        isMenuOpenRef.current = false;
        cancelAnimation(animValue);
        animValue.value = 0;
        setExpanded(false);
      }
    }, [isDismissed, animValue]);

    // Adjust default position or re-clamp user-moved position on screen/offset/insets changes
    useEffect(() => {
      const bounds = getDragBounds(
        screenWidth,
        screenHeight,
        insetTop,
        insetBottom,
        insetLeft,
        insetRight,
        bottomOffset
      );
      if (!hasUserMovedRef.current) {
        const targetX = bounds.maxX;
        const targetY = bounds.maxY;
        panX.value = withSpring(targetX, REANIMATED_SPRING.fabSnap);
        panY.value = withSpring(targetY, REANIMATED_SPRING.fabSnap);
        currentPos.current = { x: targetX, y: targetY };
        setMenuAnchor({ x: targetX, y: targetY });
        setSnappedSide('right');
      } else {
        const targetX = snappedSide === 'left' ? bounds.minX : bounds.maxX;
        const targetY = clamp(currentPos.current.y, bounds.minY, bounds.maxY);
        if (
          Math.abs(currentPos.current.x - targetX) > 1 ||
          Math.abs(currentPos.current.y - targetY) > 1
        ) {
          panX.value = withSpring(targetX, REANIMATED_SPRING.fabSnap);
          panY.value = withSpring(targetY, REANIMATED_SPRING.fabSnap);
          currentPos.current = { x: targetX, y: targetY };
          setMenuAnchor({ x: targetX, y: targetY });
        }
      }
    }, [
      bottomOffset,
      screenHeight,
      screenWidth,
      insetTop,
      insetBottom,
      insetLeft,
      insetRight,
      snappedSide,
      panX,
      panY,
    ]);

    // Subtle breathing pulse on the FAB when idle & app is active (UI thread)
    useEffect(() => {
      if (isDismissed || expanded || isDragging || !isAppActive || reduceMotion) {
        cancelAnimation(pulseAnim);
        pulseAnim.value = 1;
        return;
      }
      pulseAnim.value = withRepeat(
        withSequence(
          withTiming(1.06, { duration: 1300 }),
          withTiming(1, { duration: 1300 })
        ),
        -1,
        false
      );
      return () => {
        cancelAnimation(pulseAnim);
      };
    }, [isDismissed, expanded, isDragging, isAppActive, reduceMotion, pulseAnim]);

    // Auto-change: Alternate between WhatsApp (#25D366) and Messenger (#0084FF) every 3.8s
    // Pauses when dismissed, menu is open, dragging, app is backgrounded, or reduced motion is enabled
    useEffect(() => {
      if (isDismissed || expanded || isDragging || !isAppActive || reduceMotion) {
        if (cycleTimerRef.current) {
          clearInterval(cycleTimerRef.current);
          cycleTimerRef.current = null;
        }
        if (reduceMotion) {
          cancelAnimation(flipAnim);
          flipAnim.value = activeChannelRef.current === 'messenger' ? 1 : 0;
        }
        return;
      }

      cycleTimerRef.current = setInterval(() => {
        const next: CrmChannel = activeChannelRef.current === 'whatsapp' ? 'messenger' : 'whatsapp';
        activeChannelRef.current = next;
        flipAnim.value = withTiming(next === 'messenger' ? 1 : 0, {
          duration: 480,
          easing: EASE_OUT,
        });
      }, AUTO_CHANGE_INTERVAL);

      return () => {
        if (cycleTimerRef.current) {
          clearInterval(cycleTimerRef.current);
          cycleTimerRef.current = null;
        }
      };
    }, [isDismissed, expanded, isDragging, isAppActive, reduceMotion, flipAnim]);

    const openMenu = useCallback(() => {
      isMenuOpenRef.current = true;
      setMenuAnchor({ x: currentPos.current.x, y: currentPos.current.y });
      setExpanded(true);
      cancelAnimation(animValue);
      animValue.value = withSpring(1, REANIMATED_SPRING.snappy);
    }, [animValue]);

    const finishCloseMenu = useCallback(() => {
      if (isMountedRef.current && !isMenuOpenRef.current) {
        setExpanded(false);
      }
    }, []);

    const closeMenu = useCallback(
      (withHaptic = true) => {
        if (!isMenuOpenRef.current && !expanded) return;
        isMenuOpenRef.current = false;
        if (withHaptic) {
          triggerHaptic('selection');
        }
        cancelAnimation(animValue);
        animValue.value = withTiming(0, { duration: 180, easing: EASE_OUT }, (finished) => {
          if (finished) {
            scheduleOnRN(finishCloseMenu);
          }
        });
      },
      [expanded, animValue, finishCloseMenu]
    );

    // 1-Tap ON / OFF Toggle (no 'X' needed)
    const toggleExpand = useCallback(() => {
      triggerHaptic('light');
      if (isMenuOpenRef.current) {
        closeMenu(false);
      } else {
        openMenu();
      }
    }, [closeMenu, openMenu]);

    const layoutRef = useRef({
      screenWidth,
      screenHeight,
      insets,
      bottomOffset,
      expanded,
      closeMenu,
    });

    useEffect(() => {
      layoutRef.current = {
        screenWidth,
        screenHeight,
        insets,
        bottomOffset,
        expanded,
        closeMenu,
      };
    }, [screenWidth, screenHeight, insets, bottomOffset, expanded, closeMenu]);

    const handleWhatsApp = useCallback(async () => {
      triggerHaptic('medium');
      closeMenu(false);
      showToast({
        message: isBangla ? 'হোয়াটসঅ্যাপ খোলা হচ্ছে...' : 'Launching WhatsApp...',
        type: 'info',
      });
      const opened = await openWhatsAppChat(inquiryType, isBangla);
      if (!opened && isMountedRef.current) {
        showToast({
          message: isBangla
            ? 'হোয়াটসঅ্যাপ খোলা যায়নি। অনুগ্রহ করে পরে চেষ্টা করুন।'
            : 'Unable to open WhatsApp. Please try again.',
          type: 'error',
        });
      }
    }, [closeMenu, showToast, isBangla, inquiryType]);

    const handleMessenger = useCallback(async () => {
      triggerHaptic('medium');
      closeMenu(false);
      showToast({
        message: isBangla ? 'মেসেঞ্জার খোলা হচ্ছে...' : 'Launching Messenger...',
        type: 'info',
      });
      const opened = await openFacebookMessenger();
      if (!opened && isMountedRef.current) {
        showToast({
          message: isBangla
            ? 'মেসেঞ্জার খোলা যায়নি। অনুগ্রহ করে পরে চেষ্টা করুন।'
            : 'Unable to open Messenger. Please try again.',
          type: 'error',
        });
      }
    }, [closeMenu, showToast, isBangla]);

    const handleCall = useCallback(async () => {
      triggerHaptic('medium');
      closeMenu(false);
      showToast({
        message: isBangla ? 'হেল্পলাইনে কল করা হচ্ছে...' : 'Calling helpline...',
        type: 'info',
      });
      const opened = await openCallHelpline();
      if (!opened && isMountedRef.current) {
        showToast({
          message: isBangla
            ? 'ফোন ডায়ালার খোলা যায়নি। সরাসরি কল করুন: ' + CRM_CHANNELS.phoneDisplay
            : 'Unable to open dialer. Call: ' + CRM_CHANNELS.phoneDisplay,
          type: 'error',
        });
      }
    }, [closeMenu, showToast, isBangla]);

    const handleMore = useCallback(() => {
      closeMenu(false);
      if (onOpenFullModal) {
        onOpenFullModal();
      }
    }, [closeMenu, onOpenFullModal]);

    // Pan gesture tuned for movable drag while keeping reliable tap response
    const handleDragStart = useCallback(() => {
      setIsDragging(true);
      if (layoutRef.current.expanded || isMenuOpenRef.current) {
        layoutRef.current.closeMenu(false);
      }
    }, []);

    const handleDragEnd = useCallback(
      (finalX: number, finalY: number) => {
        setIsDragging(false);
        hasUserMovedRef.current = true;
        currentPos.current = { x: finalX, y: finalY };

        const {
          screenWidth: latestW,
          screenHeight: latestH,
          insets: latestInsets,
          bottomOffset: latestBottomOffset,
          expanded: isExpandedNow,
          closeMenu: closeMenuNow,
        } = layoutRef.current;

        if (isExpandedNow || isMenuOpenRef.current) {
          closeMenuNow(false);
        }

        const bounds = getDragBounds(
          latestW,
          latestH,
          latestInsets.top,
          latestInsets.bottom,
          latestInsets.left,
          latestInsets.right,
          latestBottomOffset
        );
        const currentCenterX = finalX + FAB_SIZE / 2;
        const isLeft = currentCenterX < latestW / 2;
        const targetX = isLeft ? bounds.minX : bounds.maxX;
        const targetY = clamp(finalY, bounds.minY, bounds.maxY);

        currentPos.current = { x: targetX, y: targetY };
        setSnappedSide(isLeft ? 'left' : 'right');
        setMenuAnchor({ x: targetX, y: targetY });

        triggerHaptic('light');
        panX.value = withSpring(targetX, REANIMATED_SPRING.fabSnap);
        panY.value = withSpring(targetY, REANIMATED_SPRING.fabSnap);
      },
      [panX, panY]
    );

    const handleDragFinalize = useCallback(() => {
      setIsDragging(false);
    }, []);

    const panGesture = useMemo(
      () =>
        Gesture.Pan()
          .minDistance(10)
          .onStart(() => {
            cancelAnimation(panX);
            cancelAnimation(panY);
            dragStartX.value = panX.value;
            dragStartY.value = panY.value;
            scheduleOnRN(handleDragStart);
          })
          .onUpdate((event) => {
            panX.value = dragStartX.value + event.translationX;
            panY.value = dragStartY.value + event.translationY;
          })
          .onEnd(() => {
            scheduleOnRN(handleDragEnd, panX.value, panY.value);
          })
          .onFinalize(() => {
            scheduleOnRN(handleDragFinalize);
          }),
      [panX, panY, dragStartX, dragStartY, handleDragStart, handleDragEnd, handleDragFinalize]
    );

    const openDownward = menuAnchor.y < screenHeight * 0.45;

    // UI-thread animated styles (declared before early return to obey Rules of Hooks)
    const menuAnimatedStyle = useAnimatedStyle(() => ({
      opacity: interpolate(animValue.value, [0, 1], [0, 1]),
      transform: [
        { translateY: interpolate(animValue.value, [0, 1], [openDownward ? -12 : 16, 0]) },
        { scale: interpolate(animValue.value, [0, 1], [0.92, 1]) },
      ],
    }));

    const fabPositionStyle = useAnimatedStyle(() => ({
      transform: [{ translateX: panX.value }, { translateY: panY.value }],
    }));

    const fabScaleStyle = useAnimatedStyle(() => ({
      transform: [{ scale: expanded || isDragging ? 1 : pulseAnim.value }],
    }));

    const messengerBgStyle = useAnimatedStyle(() => ({
      opacity: flipAnim.value,
    }));

    const whatsappIconStyle = useAnimatedStyle(() => ({
      opacity: interpolate(flipAnim.value, [0, 0.45, 0.55, 1], [1, 0, 0, 0]),
      transform: [{ scale: interpolate(flipAnim.value, [0, 0.5, 1], [1, 0.3, 0]) }],
    }));

    const messengerIconStyle = useAnimatedStyle(() => ({
      opacity: interpolate(flipAnim.value, [0, 0.45, 0.55, 1], [0, 0, 1, 1]),
      transform: [{ scale: interpolate(flipAnim.value, [0, 0.5, 1], [0, 0.3, 1]) }],
    }));

    // Hide floating CRM widget while soft keyboard is open so it never overlaps focused inputs
    useEffect(() => {
      const showSub = Keyboard.addListener(
        Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
        () => setIsKeyboardVisible(true)
      );
      const hideSub = Keyboard.addListener(
        Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
        () => setIsKeyboardVisible(false)
      );
      return () => {
        showSub.remove();
        hideSub.remove();
      };
    }, []);

    if (isDismissed || isKeyboardVisible) {
      return null;
    }

    const menuPositionStyle = {
      ...(openDownward
        ? { top: menuAnchor.y + FAB_SIZE + MENU_GAP }
        : { bottom: Math.max(insets.bottom + 12, screenHeight - menuAnchor.y + MENU_GAP) }),
      ...(snappedSide === 'left'
        ? {
            left: clamp(
              menuAnchor.x,
              insets.left + SNAP_MARGIN,
              Math.max(
                insets.left + SNAP_MARGIN,
                screenWidth - MENU_WIDTH - SNAP_MARGIN - insets.right
              )
            ),
          }
        : {
            right: clamp(
              screenWidth - (menuAnchor.x + FAB_SIZE),
              insets.right + SNAP_MARGIN,
              Math.max(
                insets.right + SNAP_MARGIN,
                screenWidth - MENU_WIDTH - SNAP_MARGIN - insets.left
              )
            ),
          }),
    };

    return (
      <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, styles.overlayRoot]}>
        {/* Semi-transparent backdrop when menu is expanded */}
        {expanded && (
          <TouchableWithoutFeedback
            onPress={() => closeMenu(true)}
            accessibilityRole="button"
            accessibilityLabel={isBangla ? 'সাপোর্ট মেনু বন্ধ করুন' : 'Close support menu'}
          >
            <View
              style={[
                StyleSheet.absoluteFill,
                styles.backdrop,
                {
                  backgroundColor: isDark ? 'rgba(11, 20, 32, 0.62)' : 'rgba(16, 47, 83, 0.36)',
                },
              ]}
            />
          </TouchableWithoutFeedback>
        )}

        {/* Expanded Options Menu: rendered outside draggableWrapper so Android hit-testing & screen flips work cleanly */}
        <Animated.View
          pointerEvents={expanded ? 'auto' : 'none'}
          style={[styles.menuContainer, menuPositionStyle, menuAnimatedStyle]}
        >
          {/* Header Hint */}
          <View
            style={[
              styles.menuHeader,
              {
                backgroundColor: colors.surfaceCard,
                borderColor: colors.border,
                shadowColor: colors.cardShadow,
              },
            ]}
          >
            <View style={styles.onlineStatusBadge}>
              <View style={[styles.pulseDot, { backgroundColor: colors.success }]} />
              <Text style={[styles.menuHeaderText, { color: colors.text }]}>
                {isBangla ? '২৪/৭ লাইভ সাপোর্ট' : '24/7 Live Support'}
              </Text>
            </View>
            <Text style={[styles.menuHeaderSubtext, { color: colors.textMuted }]}>
              {isBangla ? 'পছন্দের মাধ্যমে যুক্ত হোন' : 'Select preferred channel'}
            </Text>
          </View>

          {/* 1. WhatsApp Live Chat */}
          <TouchableOpacity
            style={[
              styles.menuItem,
              {
                backgroundColor: colors.surfaceCard,
                borderColor: colors.border,
                shadowColor: colors.cardShadow,
              },
            ]}
            onPress={handleWhatsApp}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={
              isBangla
                ? `হোয়াটসঅ্যাপে চ্যাট করুন (${CRM_CHANNELS.phoneDisplay})`
                : `Chat on WhatsApp (${CRM_CHANNELS.phoneDisplay})`
            }
          >
            <View style={[styles.menuIconBg, { backgroundColor: BRAND_WHATSAPP }]}>
              <Ionicons name="logo-whatsapp" size={20} color={colors.onAccent} />
            </View>
            <View style={styles.menuTextCol}>
              <View style={styles.titleBadgeRow}>
                <Text style={[styles.menuTitle, { color: colors.text }]}>WhatsApp</Text>
                <View style={[styles.fastReplyPill, { backgroundColor: colors.successLight }]}>
                  <Text style={[styles.fastReplyPillText, { color: colors.success }]}>
                    {isBangla ? 'দ্রুত উত্তর' : 'Instant'}
                  </Text>
                </View>
              </View>
              <Text style={[styles.menuSubtitle, { color: colors.textMuted }]}>
                {CRM_CHANNELS.phoneDisplay}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>

          {/* 2. Facebook Messenger */}
          <TouchableOpacity
            style={[
              styles.menuItem,
              {
                backgroundColor: colors.surfaceCard,
                borderColor: colors.border,
                shadowColor: colors.cardShadow,
              },
            ]}
            onPress={handleMessenger}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={
              isBangla ? 'ফেসবুক মেসেঞ্জারে চ্যাট করুন' : 'Chat on Facebook Messenger'
            }
          >
            <View style={[styles.menuIconBg, { backgroundColor: BRAND_MESSENGER }]}>
              <MessengerIcon size={20} color={colors.onAccent} />
            </View>
            <View style={styles.menuTextCol}>
              <View style={styles.titleBadgeRow}>
                <Text style={[styles.menuTitle, { color: colors.text }]}>Messenger</Text>
                <View style={[styles.fastReplyPill, { backgroundColor: colors.badgeBackground }]}>
                  <Text style={[styles.fastReplyPillText, { color: colors.badgeText }]}>
                    {isBangla ? 'মেসেজ করুন' : 'Inbox'}
                  </Text>
                </View>
              </View>
              <Text style={[styles.menuSubtitle, { color: colors.textMuted }]}>
                {messengerHandle}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </TouchableOpacity>

          {/* 3. Direct Phone Call Helpline */}
          <TouchableOpacity
            style={[
              styles.menuItem,
              {
                backgroundColor: colors.surfaceCard,
                borderColor: colors.border,
                shadowColor: colors.cardShadow,
              },
            ]}
            onPress={handleCall}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={
              isBangla
                ? `অফিসিয়াল হেল্পলাইনে কল করুন (${CRM_CHANNELS.phoneDisplay})`
                : `Call Official Helpline (${CRM_CHANNELS.phoneDisplay})`
            }
          >
            <View style={[styles.menuIconBg, { backgroundColor: colors.primary }]}>
              <Ionicons name="call" size={17} color={colors.onPrimary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={[styles.menuTitle, { color: colors.text }]}>
                {isBangla ? 'হেল্পলাইনে কল' : 'Call Helpline'}
              </Text>
              <Text style={[styles.menuSubtitle, { color: colors.textMuted }]}>
                {CRM_CHANNELS.phoneDisplay}
              </Text>
            </View>
            <Ionicons name="call-outline" size={16} color={colors.primary} />
          </TouchableOpacity>

          {/* 4. More Options / Full Support Sheet Trigger */}
          {onOpenFullModal && (
            <TouchableOpacity
              style={[
                styles.moreItem,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                },
              ]}
              onPress={handleMore}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={
                isBangla ? 'সকল সাপোর্ট অপশন ও প্রশ্নোত্তর দেখুন' : 'View full support options and FAQs'
              }
            >
              <Ionicons name="help-circle-outline" size={16} color={colors.textMuted} />
              <Text style={[styles.moreItemText, { color: colors.textMuted }]}>
                {isBangla ? 'সকল প্রশ্ন ও সাপোর্ট ক্যাটাগরি' : 'All topics & FAQs'}
              </Text>
            </TouchableOpacity>
          )}
        </Animated.View>

        {/* Main Movable Floating Support FAB */}
        <GestureDetector gesture={panGesture}>
          <Animated.View style={[styles.draggableWrapper, fabPositionStyle]}>
            <Animated.View style={fabScaleStyle}>
              <TouchableOpacity
                onPress={toggleExpand}
                activeOpacity={0.82}
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                accessibilityLabel={
                  expanded
                    ? isBangla
                      ? 'সাপোর্ট অপশন বন্ধ করুন'
                      : 'Close support options'
                    : isBangla
                      ? 'সাপোর্ট চ্যাট খুলুন'
                      : 'Open support chat'
                }
              >
                <View
                  style={[
                    styles.fabButton,
                    {
                      backgroundColor: BRAND_WHATSAPP,
                      shadowColor: colors.cardShadow,
                    },
                  ]}
                >
                  {/* GPU-composited Messenger blue overlay crossfading on top of WhatsApp green */}
                  <Animated.View
                    pointerEvents="none"
                    style={[
                      StyleSheet.absoluteFill,
                      styles.fabColorLayer,
                      { backgroundColor: BRAND_MESSENGER },
                      messengerBgStyle,
                    ]}
                  />

                  {/* 1. WhatsApp Icon Layer */}
                  <Animated.View
                    pointerEvents="none"
                    style={[styles.iconLayer, whatsappIconStyle]}
                  >
                    <Ionicons name="logo-whatsapp" size={26} color={colors.onAccent} />
                  </Animated.View>

                  {/* 2. Messenger Icon Layer */}
                  <Animated.View
                    pointerEvents="none"
                    style={[styles.iconLayer, messengerIconStyle]}
                  >
                    <MessengerIcon size={26} color={colors.onAccent} />
                  </Animated.View>

                  {/* Online Availability Dot Indicator */}
                  <View
                    style={[
                      styles.bubbleStatusDot,
                      {
                        backgroundColor: colors.success,
                        borderColor: colors.surfaceCard,
                      },
                    ]}
                  />
                </View>
              </TouchableOpacity>
            </Animated.View>
          </Animated.View>
        </GestureDetector>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  overlayRoot: {
    zIndex: 998,
  },
  backdrop: {
    zIndex: 998,
  },
  draggableWrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: FAB_SIZE,
    height: FAB_SIZE,
    zIndex: 1000,
    elevation: 8,
  },
  menuContainer: {
    width: MENU_WIDTH,
    gap: 8,
    borderRadius: shape.large,
    position: 'absolute',
    zIndex: 999,
    elevation: 7,
  },
  menuHeader: {
    width: '100%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: shape.medium,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 4,
    elevation: 3,
  },
  onlineStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: shape.full,
  },
  menuHeaderText: {
    ...typography.h6,
  },
  menuHeaderSubtext: {
    ...typography.caption,
    marginTop: 2,
  },
  menuItem: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: shape.large,
    borderWidth: 1,
    gap: 10,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.14,
    shadowRadius: 6,
    elevation: 4,
    minHeight: MIN_TOUCH_TARGET,
  },
  menuIconBg: {
    width: 34,
    height: 34,
    borderRadius: shape.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTextCol: {
    flex: 1,
    minWidth: 0,
  },
  titleBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  menuTitle: {
    ...typography.button,
  },
  fastReplyPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: shape.full,
  },
  fastReplyPillText: {
    ...typography.caption,
    fontWeight: '700',
  },
  menuSubtitle: {
    ...typography.bodySmall,
    marginTop: 1,
  },
  moreItem: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: shape.medium,
    borderWidth: 1,
    gap: 6,
    minHeight: MIN_TOUCH_TARGET,
  },
  moreItemText: {
    ...typography.caption,
    fontWeight: '600',
  },
  fabButton: {
    width: FAB_SIZE,
    height: FAB_SIZE,
    borderRadius: FAB_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.28,
    shadowRadius: 6,
  },
  fabColorLayer: {
    borderRadius: FAB_SIZE / 2,
  },
  iconLayer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    width: FAB_SIZE,
    height: FAB_SIZE,
  },
  bubbleStatusDot: {
    position: 'absolute',
    top: 2,
    right: 2,
    width: 12,
    height: 12,
    borderRadius: shape.full,
    borderWidth: 2,
    zIndex: 5,
  },
});
