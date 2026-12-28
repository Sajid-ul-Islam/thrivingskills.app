import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
  PanResponder,
  useWindowDimensions,
  TouchableWithoutFeedback,
  Keyboard,
  Platform,
} from 'react-native';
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
import { MessengerIcon } from './MessengerIcon';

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

    const pan = useRef(new Animated.ValueXY({ x: defaultX, y: defaultY })).current;
    const currentPos = useRef({ x: defaultX, y: defaultY });
    const hasUserMovedRef = useRef(false);
    const isMountedRef = useRef(true);
    const isMenuOpenRef = useRef(false);

    // Animated values (all driven on the native UI thread via useNativeDriver: true)
    const animValue = useRef(new Animated.Value(0)).current; // 0 = collapsed, 1 = expanded
    const flipAnim = useRef(new Animated.Value(0)).current; // 0 = WhatsApp, 1 = Messenger
    const pulseAnim = useRef(new Animated.Value(1)).current;

    // Auto-change timer ref (WhatsApp <-> Messenger)
    const cycleTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

    const messengerHandle = `@${CRM_CHANNELS.messengerUrl.split('/').filter(Boolean).pop() || 'thrivingskills'}`;

    useEffect(() => {
      isMountedRef.current = true;
      return () => {
        isMountedRef.current = false;
        pan.stopAnimation();
        animValue.stopAnimation();
        flipAnim.stopAnimation();
        pulseAnim.stopAnimation();
        if (cycleTimerRef.current) {
          clearInterval(cycleTimerRef.current);
          cycleTimerRef.current = null;
        }
      };
    }, [pan, animValue, flipAnim, pulseAnim]);

    // Track coordinates
    useEffect(() => {
      const id = pan.addListener((val) => {
        currentPos.current = val;
      });
      return () => {
        pan.removeListener(id);
      };
    }, [pan]);

    // Dismiss support if controlled by parent
    useEffect(() => {
      if (isDismissed) {
        isMenuOpenRef.current = false;
        animValue.stopAnimation();
        animValue.setValue(0);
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
        Animated.spring(pan, {
          toValue: { x: targetX, y: targetY },
          friction: 7,
          tension: 40,
          useNativeDriver: true,
        }).start();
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
          Animated.spring(pan, {
            toValue: { x: targetX, y: targetY },
            friction: 7,
            tension: 40,
            useNativeDriver: true,
          }).start();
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
      pan,
    ]);

    // Subtle breathing pulse on the FAB when idle & app is active (100% GPU native driver)
    useEffect(() => {
      if (isDismissed || expanded || isDragging || !isAppActive || reduceMotion) {
        pulseAnim.setValue(1);
        return;
      }
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.06,
            duration: 1300,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1300,
            useNativeDriver: true,
          }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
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
          flipAnim.stopAnimation();
          flipAnim.setValue(activeChannelRef.current === 'messenger' ? 1 : 0);
        }
        return;
      }

      cycleTimerRef.current = setInterval(() => {
        const next: CrmChannel = activeChannelRef.current === 'whatsapp' ? 'messenger' : 'whatsapp';
        activeChannelRef.current = next;
        Animated.timing(flipAnim, {
          toValue: next === 'messenger' ? 1 : 0,
          duration: 480,
          useNativeDriver: true,
        }).start();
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
      animValue.stopAnimation();
      Animated.spring(animValue, {
        toValue: 1,
        friction: 6,
        tension: 40,
        useNativeDriver: true,
      }).start();
    }, [animValue]);

    const closeMenu = useCallback(
      (withHaptic = true) => {
        if (!isMenuOpenRef.current && !expanded) return;
        isMenuOpenRef.current = false;
        if (withHaptic) {
          triggerHaptic('selection');
        }
        animValue.stopAnimation();
        Animated.timing(animValue, {
          toValue: 0,
          duration: 180,
          useNativeDriver: true,
        }).start(({ finished }) => {
          if (finished && isMountedRef.current && !isMenuOpenRef.current) {
            setExpanded(false);
          }
        });
      },
      [expanded, animValue]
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

    // PanResponder tuned for movable drag while keeping 100% reliable tap response:
    // onStartShouldSetPanResponder is FALSE so taps directly fire TouchableOpacity.onPress
    // onMoveShouldSetPanResponder activates when user drags > 10 pixels
    const panResponder = useRef(
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onStartShouldSetPanResponderCapture: () => false,
        onMoveShouldSetPanResponder: (_, gesture) => {
          return Math.abs(gesture.dx) > 10 || Math.abs(gesture.dy) > 10;
        },
        onMoveShouldSetPanResponderCapture: (_, gesture) => {
          return Math.abs(gesture.dx) > 10 || Math.abs(gesture.dy) > 10;
        },
        onPanResponderGrant: () => {
          pan.stopAnimation();
          pan.setOffset({
            x: currentPos.current.x,
            y: currentPos.current.y,
          });
          pan.setValue({ x: 0, y: 0 });
          setIsDragging(true);
          if (layoutRef.current.expanded || isMenuOpenRef.current) {
            layoutRef.current.closeMenu(false);
          }
        },
        onPanResponderMove: (_, gesture) => {
          pan.setValue({ x: gesture.dx, y: gesture.dy });
        },
        onPanResponderRelease: () => {
          pan.flattenOffset();
          setIsDragging(false);
          hasUserMovedRef.current = true;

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
          const currentCenterX = currentPos.current.x + FAB_SIZE / 2;
          const isLeft = currentCenterX < latestW / 2;
          const targetX = isLeft ? bounds.minX : bounds.maxX;
          const targetY = clamp(currentPos.current.y, bounds.minY, bounds.maxY);

          setSnappedSide(isLeft ? 'left' : 'right');
          setMenuAnchor({ x: targetX, y: targetY });

          triggerHaptic('light');
          Animated.spring(pan, {
            toValue: { x: targetX, y: targetY },
            friction: 7,
            tension: 45,
            useNativeDriver: true,
          }).start();
        },
        onPanResponderTerminate: () => {
          pan.flattenOffset();
          setIsDragging(false);
        },
      })
    ).current;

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

    const openDownward = menuAnchor.y < screenHeight * 0.45;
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

    // Animations for speed-dial menu
    const menuOpacity = animValue.interpolate({
      inputRange: [0, 1],
      outputRange: [0, 1],
    });

    const menuTranslateY = animValue.interpolate({
      inputRange: [0, 1],
      outputRange: [openDownward ? -12 : 16, 0],
    });

    const menuScale = animValue.interpolate({
      inputRange: [0, 1],
      outputRange: [0.92, 1],
    });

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
          style={[
            styles.menuContainer,
            menuPositionStyle,
            {
              opacity: menuOpacity,
              transform: [{ translateY: menuTranslateY }, { scale: menuScale }],
            },
          ]}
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
        <Animated.View
          style={[
            styles.draggableWrapper,
            {
              transform: [{ translateX: pan.x }, { translateY: pan.y }],
            },
          ]}
          {...panResponder.panHandlers}
        >
          <Animated.View
            style={{
              transform: [{ scale: expanded || isDragging ? 1 : pulseAnim }],
            }}
          >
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
                    {
                      backgroundColor: BRAND_MESSENGER,
                      opacity: flipAnim,
                    },
                  ]}
                />

                {/* 1. WhatsApp Icon Layer */}
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.iconLayer,
                    {
                      opacity: flipAnim.interpolate({
                        inputRange: [0, 0.45, 0.55, 1],
                        outputRange: [1, 0, 0, 0],
                      }),
                      transform: [
                        {
                          scale: flipAnim.interpolate({
                            inputRange: [0, 0.5, 1],
                            outputRange: [1, 0.3, 0],
                          }),
                        },
                      ],
                    },
                  ]}
                >
                  <Ionicons name="logo-whatsapp" size={26} color={colors.onAccent} />
                </Animated.View>

                {/* 2. Messenger Icon Layer */}
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.iconLayer,
                    {
                      opacity: flipAnim.interpolate({
                        inputRange: [0, 0.45, 0.55, 1],
                        outputRange: [0, 0, 1, 1],
                      }),
                      transform: [
                        {
                          scale: flipAnim.interpolate({
                            inputRange: [0, 0.5, 1],
                            outputRange: [0, 0.3, 1],
                          }),
                        },
                      ],
                    },
                  ]}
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
