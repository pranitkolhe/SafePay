/** SafePay theme — indigo → violet → fuchsia gradients, emerald success,
 * amber/red risk. Light cards on a soft background. */
export const colors = {
  primary: '#4F46E5',
  violet: '#7C3AED',
  fuchsia: '#C026D3',
  gradient: ['#4F46E5', '#7C3AED', '#C026D3'] as const,
  gradientSoft: ['#EEF2FF', '#F5F3FF'] as const,
  background: '#F6F7FB',
  card: '#FFFFFF',
  text: '#111827',
  muted: '#6B7280',
  border: '#E5E7EB',
  success: '#059669',
  successBg: '#ECFDF5',
  danger: '#DC2626',
  dangerBg: '#FEF2F2',
  warning: '#D97706',
  warningBg: '#FFFBEB',
  inputBg: '#F3F4F6',
};

export const spacing = { xs: 6, sm: 10, md: 16, lg: 24, xl: 32 };
export const radius = { sm: 10, md: 16, lg: 22 };
