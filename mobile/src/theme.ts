/** SafePay theme — Apple-style quiet minimalism (base), plus the
 * PhonePe-style purple/amber tokens used by the redesigned Home, Send
 * Money, Activity screens and tab bar (Dec 2026).
 *
 * Action Blue #0066cc is the ONLY interactive/accent colour on the
 * untouched screens. The redesigned screens use primary purple #5f259f
 * as their accent, a warm amber #FDE9A8 header band and pale lavender
 * #F5F0FF search bars. No gradients, no shadows (except the raised Scan
 * button), no pink. Depth comes from surface colour and 1px hairlines.
 * Status colours appear only as small badges/icons/alerts, never as
 * buttons or decoration.
 * Typography: Inter via expo-font in the root layout (system fallback).
 * Base weights 300 / 400 / 600; the redesigned screens also use 700
 * (bold) and 800 (extra-bold) for screen/section titles. */

export const colors = {
  action: '#0066cc',
  focus: '#0071e3',
  linkDark: '#2997ff',
  ink: '#1d1d1f',
  body: '#333333',
  muted: '#7a7a7a',
  white: '#ffffff',
  parchment: '#f5f5f7',
  tile: '#272729',
  tileMuted: '#cccccc',
  black: '#000000',
  hairline: '#e0e0e0',
  divider: '#f0f0f0',
  avatarBg: '#e8e8ed',
  success: '#16A34A',
  warning: '#D97706',
  danger: '#DC2626',
  // PhonePe-style tokens (redesigned Home / Send Money / Activity / tab bar).
  purple: '#5f259f',
  lavender: '#F5F0FF',
  amber: '#FDE9A8',
  amberSoft: '#FEF3C7',
  greyMuted: '#6b7280',
  hairline2: '#E5E7EB',
  iconBg: '#F3F4F6',
  iconBlue: '#2563EB',
  // Backwards-compatible aliases used by older code paths.
  primary: '#0066cc',
  background: '#f5f5f7',
  card: '#ffffff',
  text: '#1d1d1f',
  border: '#e0e0e0',
  inputBg: '#ffffff',
  successBg: '#ffffff',
  warningBg: '#ffffff',
  dangerBg: '#ffffff',
} as const;

/** 8px spacing grid. */
export const spacing = {
  xs: 8,
  sm: 16,
  md: 24,
  lg: 32,
  xl: 40,
  xxl: 48,
  screen: 20,
  card: 20,
} as const;

export const radius = {
  card: 18,
  pill: 999,
  input: 999,
} as const;

export const fontFamily = {
  light: 'Inter_300Light',
  regular: 'Inter_400Regular',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extrabold: 'Inter_800ExtraBold',
} as const;

/** Type scale. Base weights 300 / 400 / 600; the redesigned screens also
 * use 700 / 800 for titles — never 500. */
export const type = {
  hero: {
    fontFamily: fontFamily.semibold,
    fontSize: 34,
    fontWeight: '600',
    letterSpacing: -0.374,
    lineHeight: 37,
  },
  section: {
    fontFamily: fontFamily.semibold,
    fontSize: 21,
    fontWeight: '600',
    letterSpacing: -0.374,
    lineHeight: 26,
  },
  body: {
    fontFamily: fontFamily.regular,
    fontSize: 17,
    fontWeight: '400',
    letterSpacing: -0.374,
    lineHeight: 25,
  },
  caption: {
    fontFamily: fontFamily.regular,
    fontSize: 14,
    fontWeight: '400',
    letterSpacing: -0.224,
    lineHeight: 20,
  },
  fine: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    fontWeight: '400',
    color: colors.muted,
    lineHeight: 16,
  },
  amount: {
    fontFamily: fontFamily.semibold,
    fontSize: 48,
    fontWeight: '600',
    letterSpacing: -0.5,
    lineHeight: 53,
  },
} as const;
