import React from 'react';
import { Host, Switch } from '@expo/ui';
import { useTheme } from '../../context/ThemeContext';

export interface NativeSwitchProps {
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
  testID?: string;
}

/**
 * Native platform toggle powered by `@expo/ui` (SwiftUI Toggle on iOS,
 * Material 3 Jetpack Compose Switch on Android, native control on Web).
 */
export const NativeSwitch: React.FC<NativeSwitchProps> = ({
  value,
  onValueChange,
  disabled = false,
  accessibilityLabel,
  testID,
}) => {
  const { colors, isDark } = useTheme();

  return (
    <Host
      matchContents
      colorScheme={isDark ? 'dark' : 'light'}
      seedColor={isDark ? colors.accent : colors.primary}
      accessibilityLabel={accessibilityLabel}
    >
      <Switch value={value} onValueChange={onValueChange} disabled={disabled} testID={testID} />
    </Host>
  );
};
