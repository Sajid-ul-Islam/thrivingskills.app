import React from 'react';
import { Text, TextProps } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { typography } from '../../theme/typography';

export type TypographyVariant = keyof typeof typography;
export type TextTone =
  'default' | 'muted' | 'primary' | 'accent' | 'inverse' | 'danger' | 'success';

export interface ThemedTextProps extends TextProps {
  variant?: TypographyVariant;
  tone?: TextTone;
}

/**
 * Theme-aware typography primitive backed by `src/theme/typography.ts` and `useTheme()`.
 * Preserves Dynamic Type (`allowFontScaling` defaults to true) and merges caller `style` last.
 */
export const ThemedText: React.FC<ThemedTextProps> = ({
  variant = 'body',
  tone = 'default',
  style,
  ...rest
}) => {
  const { colors } = useTheme();

  const toneColor =
    tone === 'muted'
      ? colors.textMuted
      : tone === 'primary'
        ? colors.primary
        : tone === 'accent'
          ? colors.accent
          : tone === 'inverse'
            ? colors.textInverse
            : tone === 'danger'
              ? colors.danger
              : tone === 'success'
                ? colors.success
                : colors.text;

  return <Text style={[typography[variant], { color: toneColor }, style]} {...rest} />;
};
