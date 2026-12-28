import React from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  Platform,
  GestureResponderHandlers,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { triggerHaptic } from '../../utils/haptics';
import { MIN_TOUCH_TARGET } from '../../theme/typography';

interface BottomDrawerBackdropProps {
  onPress: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}

/**
 * Full-bleed dimmed backdrop dismiss layer placed behind a bottom drawer card.
 */
export const BottomDrawerBackdrop: React.FC<BottomDrawerBackdropProps> = ({
  onPress,
  disabled = false,
  accessibilityLabel,
}) => {
  const { isBangla } = useLanguage();
  return (
    <TouchableOpacity
      style={styles.backdropTouch}
      activeOpacity={1}
      disabled={disabled}
      onPress={() => {
        if (disabled) return;
        triggerHaptic('light');
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={
        accessibilityLabel || (isBangla ? 'ড্রয়ার মিনিমাইজ বা বন্ধ করুন' : 'Minimize or close drawer')
      }
    />
  );
};

interface BottomDrawerGrabHandleProps {
  panHandlers?: GestureResponderHandlers;
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}

/**
 * Interactive grab handle bar for bottom drawers: supports both drag-down swipe
 * and single-tap minimize/close for discoverable recovery.
 */
export const BottomDrawerGrabHandle: React.FC<BottomDrawerGrabHandleProps> = ({
  panHandlers,
  onPress,
  disabled = false,
  accessibilityLabel,
}) => {
  const { colors, isDark } = useTheme();
  const { isBangla } = useLanguage();

  return (
    <View style={styles.handleZone} {...(panHandlers || {})}>
      <TouchableOpacity
        onPress={onPress}
        disabled={disabled || !onPress}
        activeOpacity={0.7}
        style={styles.handleTapArea}
        hitSlop={{ top: 10, bottom: 10, left: 24, right: 24 }}
        accessibilityRole="button"
        accessibilityLabel={
          accessibilityLabel ||
          (isBangla
            ? 'নিচে টানুন বা মিনিমাইজ করতে ট্যাপ করুন'
            : 'Swipe down or tap to minimize drawer')
        }
      >
        <View
          style={[
            styles.handlePill,
            { backgroundColor: isDark ? '#475569' : colors.border || '#CBD5E1' },
          ]}
        />
      </TouchableOpacity>
    </View>
  );
};

interface BottomDrawerLeftActionProps {
  /** When true, renders a Back / Undo button instead of Minimize. */
  canGoBack?: boolean;
  onBack?: () => void;
  onMinimize?: () => void;
  backLabel?: string;
  minimizeLabel?: string;
}

/**
 * Standardized >= 44dp top-left header button providing Back (undo step)
 * or Minimize (chevron-down) so users never feel trapped in a bottom drawer.
 */
export const BottomDrawerLeftAction: React.FC<BottomDrawerLeftActionProps> = ({
  canGoBack = false,
  onBack,
  onMinimize,
  backLabel,
  minimizeLabel,
}) => {
  const { colors, isDark } = useTheme();
  const { isBangla } = useLanguage();

  if (canGoBack && onBack) {
    return (
      <TouchableOpacity
        onPress={() => {
          triggerHaptic('selection');
          onBack();
        }}
        style={[
          styles.headerActionBtn,
          { backgroundColor: isDark ? colors.surfaceSubtle : '#F1F5F9' },
        ]}
        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        accessibilityRole="button"
        accessibilityLabel={backLabel || (isBangla ? 'আগের ধাপে ফিরুন' : 'Go back')}
      >
        <Ionicons
          name={Platform.OS === 'ios' ? 'chevron-back' : 'arrow-back'}
          size={20}
          color={colors.text}
        />
      </TouchableOpacity>
    );
  }

  if (!onMinimize) return null;

  return (
    <TouchableOpacity
      onPress={() => {
        triggerHaptic('light');
        onMinimize();
      }}
      style={[
        styles.headerActionBtn,
        { backgroundColor: isDark ? colors.surfaceSubtle : '#F1F5F9' },
      ]}
      hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
      accessibilityRole="button"
      accessibilityLabel={minimizeLabel || (isBangla ? 'ড্রয়ার মিনিমাইজ করুন' : 'Minimize drawer')}
    >
      <Ionicons name="chevron-down" size={20} color={colors.text} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  backdropTouch: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  handleZone: {
    width: '100%',
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 4,
  },
  handleTapArea: {
    minWidth: 72,
    minHeight: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handlePill: {
    width: 40,
    height: 4,
    borderRadius: 2,
  },
  headerActionBtn: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: MIN_TOUCH_TARGET / 2,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
