/**
 * Modern cross-platform boxShadow elevation tokens (React Native 0.76+ New Arch & Web).
 * Prefer these over legacy shadowColor/shadowOffset/elevation props on new & refactored views.
 */
export const shadows = {
  none: 'none',
  card: '0 2px 8px rgba(16, 47, 83, 0.08)',
  raised: '0 6px 18px rgba(16, 47, 83, 0.12)',
  overlay: '0 10px 28px rgba(10, 28, 51, 0.20)',
} as const;

export type ShadowToken = keyof typeof shadows;
