import React from 'react';
import { Text, StyleProp, ViewStyle, TextStyle, StyleSheet } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SpringPressable } from './SpringPressable';
import { useTheme } from '../../context/ThemeContext';
import { shape } from '../../theme/shapes';

export interface BrandActionButtonProps {
  label: string;
  onPress: () => void;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  iconSize?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
}

/**
 * Primary brand CTA button (#102F53 in light mode, #FFFFFF in dark mode)
 * that briefly flashes Accent Crimson (#E34234) with #FFFFFF foreground on tap
 * to confirm an action occurred, matching thrivingskill.com.
 */
export const BrandActionButton: React.FC<BrandActionButtonProps> = ({
  label,
  onPress,
  icon,
  iconSize = 15,
  disabled = false,
  style,
  textStyle,
  accessibilityLabel,
}) => {
  const { colors } = useTheme();

  return (
    <SpringPressable
      flashAccent={true}
      disabled={disabled}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      style={[
        styles.button,
        { backgroundColor: colors.primary, opacity: disabled ? 0.55 : 1 },
        style,
      ]}
    >
      {({ isFlashing }) => {
        const fgColor = isFlashing ? colors.onAccent : colors.onPrimary;
        return (
          <>
            {icon && <Ionicons name={icon} size={iconSize} color={fgColor} />}
            <Text style={[styles.label, { color: fgColor }, textStyle]} numberOfLines={1}>
              {label}
            </Text>
          </>
        );
      }}
    </SpringPressable>
  );
};

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: shape.medium,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
  },
});
