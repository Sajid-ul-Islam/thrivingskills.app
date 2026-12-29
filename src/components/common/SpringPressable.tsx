import React, { useRef, useMemo, useState, useEffect } from 'react';
import {
  Pressable,
  Animated,
  StyleProp,
  StyleSheet,
  ViewStyle,
  PressableProps,
  GestureResponderEvent,
} from 'react-native';
import { triggerHaptic, HapticKind } from '../../utils/haptics';
import { useTheme } from '../../context/ThemeContext';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { MOTION_DURATION, MOTION_EASING, PRESS_RETENTION_OFFSET } from '../../theme/motion';

export interface SpringPressableProps extends Omit<PressableProps, 'style' | 'children'> {
  children:
    React.ReactNode | ((state: { isFlashing: boolean; isPressed: boolean }) => React.ReactNode);
  style?: StyleProp<ViewStyle>;
  activeScale?: number;
  activeOpacity?: number;
  friction?: number;
  tension?: number;
  haptic?: HapticKind;
  flashAccent?: boolean;
  flashOutline?: boolean;
}

const OUTER_LAYOUT_KEYS = new Set<keyof ViewStyle>([
  'flex',
  'flexGrow',
  'flexShrink',
  'flexBasis',
  'alignSelf',
  'width',
  'minWidth',
  'maxWidth',
  'height',
  'minHeight',
  'maxHeight',
  'aspectRatio',
  'margin',
  'marginTop',
  'marginBottom',
  'marginLeft',
  'marginRight',
  'marginHorizontal',
  'marginVertical',
  'marginStart',
  'marginEnd',
  'position',
  'top',
  'bottom',
  'left',
  'right',
  'start',
  'end',
  'zIndex',
]);

/**
 * High-performance tactile pressable with native-driven spring scale and optional opacity.
 * Splits outer flex/positioning layout onto Pressable and visual/inner styles onto Animated.View
 * so flex: 1, absolute positioning, and card padding never collapse or clip children.
 */
export const SpringPressable: React.FC<SpringPressableProps> = ({
  children,
  style,
  activeScale = 0.97,
  activeOpacity,
  friction = 7,
  tension = 120,
  haptic = 'selection',
  flashAccent,
  flashOutline,
  onPressIn,
  onPressOut,
  onPress,
  disabled,
  ...rest
}) => {
  const { colors, isDark } = useTheme();
  const reduceMotion = useReducedMotion();
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const opacityAnim = useRef(new Animated.Value(1)).current;
  const [isFlashing, setIsFlashing] = useState(false);
  const [isPressed, setIsPressed] = useState(false);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) {
        clearTimeout(flashTimerRef.current);
      }
    };
  }, []);

  const { outerStyle, innerStyle } = useMemo(() => {
    const flat = StyleSheet.flatten(style) || {};
    const outer: Record<string, any> = {};
    const inner: Record<string, any> = {};

    Object.entries(flat).forEach(([key, val]) => {
      if (val === undefined) return;
      if (OUTER_LAYOUT_KEYS.has(key as keyof ViewStyle)) {
        outer[key] = val;
      } else {
        inner[key] = val;
      }
    });

    if (
      outer.width !== undefined ||
      outer.flex !== undefined ||
      outer.flexGrow !== undefined ||
      outer.alignSelf === 'stretch'
    ) {
      inner.width = '100%';
    }

    if (outer.height !== undefined || outer.flex !== undefined || outer.flexGrow !== undefined) {
      inner.flexGrow = 1;
    }

    if (inner.position === undefined) {
      inner.position = 'relative';
    }

    return {
      outerStyle: outer as ViewStyle,
      innerStyle: inner as ViewStyle,
    };
  }, [style]);

  const bgColor =
    typeof innerStyle.backgroundColor === 'string' ? innerStyle.backgroundColor.toLowerCase() : '';
  const shouldFlash =
    flashAccent !== undefined
      ? flashAccent
      : bgColor === '#102f53' ||
        (typeof colors.primary === 'string' && bgColor === colors.primary.toLowerCase());

  const hasBorder = typeof innerStyle.borderWidth === 'number' && innerStyle.borderWidth > 0;
  const shouldFlashOutline =
    flashOutline !== undefined
      ? flashOutline
      : !shouldFlash && flashAccent !== false && hasBorder && bgColor !== '';

  const canFlash = shouldFlash || shouldFlashOutline;

  const scheduleFlashReset = () => {
    if (flashTimerRef.current) {
      clearTimeout(flashTimerRef.current);
    }
    flashTimerRef.current = setTimeout(() => {
      setIsFlashing(false);
      flashTimerRef.current = null;
    }, 240);
  };

  const handlePressIn = (event: GestureResponderEvent) => {
    if (!disabled) {
      setIsPressed(true);
      if (canFlash) {
        if (flashTimerRef.current) {
          clearTimeout(flashTimerRef.current);
          flashTimerRef.current = null;
        }
        setIsFlashing(true);
      }
      if (haptic !== 'none') {
        triggerHaptic(haptic);
      }
      if (!reduceMotion) {
        Animated.spring(scaleAnim, {
          toValue: activeScale,
          friction,
          tension,
          useNativeDriver: true,
        }).start();
      }

      if (activeOpacity !== undefined) {
        Animated.timing(opacityAnim, {
          toValue: activeOpacity,
          duration: MOTION_DURATION.pressIn,
          easing: MOTION_EASING.out,
          useNativeDriver: true,
        }).start();
      }
    }
    onPressIn?.(event);
  };

  const handlePressOut = (event: GestureResponderEvent) => {
    if (!disabled) {
      setIsPressed(false);
      if (canFlash) {
        scheduleFlashReset();
      }
      if (!reduceMotion) {
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction,
          tension,
          useNativeDriver: true,
        }).start();
      }

      if (activeOpacity !== undefined) {
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: MOTION_DURATION.pressOut,
          easing: MOTION_EASING.out,
          useNativeDriver: true,
        }).start();
      }
    }
    onPressOut?.(event);
  };

  const handlePress = (event: GestureResponderEvent) => {
    if (!disabled && canFlash) {
      setIsFlashing(true);
      scheduleFlashReset();
    }
    onPress?.(event);
  };

  const forceOnAccentForeground = (node: React.ReactNode): React.ReactNode =>
    React.Children.map(node, (child) => {
      if (!React.isValidElement(child)) return child;
      const props = child.props as Record<string, any>;
      const overrides: Record<string, any> = {};
      if (props.color !== undefined) {
        overrides.color = colors.onAccent;
      }
      if (props.style) {
        const flatStyle = StyleSheet.flatten(props.style);
        if (flatStyle && 'color' in flatStyle) {
          overrides.style = [props.style, { color: colors.onAccent }];
        }
      }
      if (props.children !== undefined && typeof props.children !== 'function') {
        overrides.children = forceOnAccentForeground(props.children);
      }
      return Object.keys(overrides).length > 0 ? React.cloneElement(child, overrides) : child;
    });

  const renderedChildren =
    typeof children === 'function'
      ? children({ isFlashing, isPressed })
      : isFlashing && shouldFlash && isDark
        ? forceOnAccentForeground(children)
        : children;

  const flashStyle = isFlashing
    ? shouldFlash
      ? { backgroundColor: colors.accent }
      : shouldFlashOutline
        ? {
            borderColor: colors.accent,
            backgroundColor: isDark ? 'rgba(227, 66, 52, 0.14)' : colors.accentLight,
          }
        : undefined
    : undefined;

  return (
    <Pressable
      pressRetentionOffset={PRESS_RETENTION_OFFSET}
      {...rest}
      style={outerStyle}
      disabled={disabled}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={handlePress}
    >
      <Animated.View
        style={[
          innerStyle,
          flashStyle,
          {
            transform: [{ scale: scaleAnim }],
            opacity: opacityAnim,
          },
        ]}
      >
        {renderedChildren}
      </Animated.View>
    </Pressable>
  );
};
