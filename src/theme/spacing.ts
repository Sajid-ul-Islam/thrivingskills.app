/**
 * 4-Point Spacing Scale
 * Mirrors Expo Design System & Material Design 3 spatial rhythm.
 */
export const spacing = {
  none: 0,
  xs: 4, // 4dp: micro gaps, icon-to-label tight spacing
  sm: 8, // 8dp: compact spacing, chip gaps, row internal gaps
  md: 12, // 12dp: card internal gaps, compact section padding
  base: 16, // 16dp: standard screen horizontal padding, card padding
  lg: 20, // 20dp: generous modal / section padding
  xl: 24, // 24dp: section separation
  xxl: 32, // 32dp: major block separation
  xxxl: 48, // 48dp: hero / screen-level spacing
} as const;

export type SpacingTokens = typeof spacing;
export type SpacingKey = keyof typeof spacing;
