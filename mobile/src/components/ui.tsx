/** Shared Apple-style primitives — every screen is built from these so the
 * design system stays identical everywhere. No gradients, no shadows. */
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { colors, radius, spacing, type } from '../theme';
import { initials } from '../utils/format';

/* ---------- Buttons ---------- */

interface ButtonProps {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}

export function PrimaryButton({ title, onPress, loading, disabled, style }: ButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.primaryBtn,
        (disabled || loading) && styles.btnDisabled,
        pressed && styles.btnPressed,
        style,
      ]}
    >
      {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryBtnText}>{title}</Text>}
    </Pressable>
  );
}

export function SecondaryButton({ title, onPress, loading, disabled, style }: ButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.secondaryBtn,
        (disabled || loading) && styles.btnDisabled,
        pressed && styles.btnPressed,
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={colors.action} /> : <Text style={styles.secondaryBtnText}>{title}</Text>}
    </Pressable>
  );
}

export function TextButton({ title, onPress, danger, style }: { title: string; onPress: () => void; danger?: boolean; style?: ViewStyle }) {
  return (
    <TouchableOpacity onPress={onPress} style={[styles.textBtn, style]} hitSlop={8}>
      <Text style={[styles.textBtnText, danger && { color: colors.danger }]}>{title}</Text>
    </TouchableOpacity>
  );
}

/* ---------- Layout ---------- */

/** Page canvas: parchment background, 20px side padding. */
export function Screen({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.screen, style]}>{children}</View>;
}

/** Header for stack screens: back chevron + large title. */
export function ScreenHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  const router = useRouter();
  return (
    <View style={styles.header}>
      <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={8} accessibilityLabel="Back">
        <Ionicons name="chevron-back" size={28} color={colors.ink} />
      </TouchableOpacity>
      <Text style={styles.heroTitle}>{title}</Text>
      {subtitle ? <Text style={styles.headerSub}>{subtitle}</Text> : null}
    </View>
  );
}

/** White card: 18px radius, 1px hairline, no shadow. */
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionTitle({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <Text style={[styles.sectionTitle, style]}>{children}</Text>;
}

/** Circular initials avatar on a neutral background — no photos. */
export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[styles.avatarText, { fontSize: size > 48 ? 20 : 14 }]}>{initials(name)}</Text>
    </View>
  );
}

/** Small status badge — the ONLY place status colours appear as fills. */
export type BadgeTone = 'success' | 'warning' | 'danger' | 'neutral';
export function StatusBadge({ label, tone }: { label: string; tone: BadgeTone }) {
  const color = tone === 'success' ? colors.success : tone === 'warning' ? colors.warning : tone === 'danger' ? colors.danger : colors.muted;
  return (
    <View style={[styles.badge, { borderColor: color }]}>
      <View style={[styles.badgeDot, { backgroundColor: color }]} />
      <Text style={[styles.badgeText, { color }]}>{label}</Text>
    </View>
  );
}

/** Pill-shaped input, 48px high, white, 1px hairline. */
export function PillInput(props: TextInputProps) {
  return (
    <TextInput
      {...props}
      style={[styles.input, props.style]}
      placeholderTextColor={colors.muted}
    />
  );
}

/** Pill chip; selected chip gets a 2px #0071e3 border. */
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <TouchableOpacity onPress={onPress} style={[styles.chip, selected && styles.chipSelected]}>
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
    </TouchableOpacity>
  );
}

/** Thin hairline divider. */
export function Divider() {
  return <View style={styles.divider} />;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.parchment, paddingHorizontal: spacing.screen },
  header: { paddingTop: 64, marginBottom: spacing.lg },
  backBtn: { width: 44, height: 44, justifyContent: 'center', marginLeft: -12, marginBottom: 4 },
  heroTitle: { ...type.hero, color: colors.ink },
  headerSub: { ...type.body, color: colors.muted, marginTop: 8 },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.hairline,
    padding: spacing.card,
  },
  sectionTitle: { ...type.section, color: colors.ink },
  primaryBtn: {
    backgroundColor: colors.action,
    borderRadius: radius.pill,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  primaryBtnText: { color: '#fff', fontSize: 17, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  secondaryBtn: {
    backgroundColor: 'transparent',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.action,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  secondaryBtnText: { color: colors.action, fontSize: 17, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  btnDisabled: { opacity: 0.45 },
  btnPressed: { transform: [{ scale: 0.95 }] },
  textBtn: { paddingVertical: 12, alignItems: 'center', minHeight: 44, justifyContent: 'center' },
  textBtnText: { color: colors.action, fontSize: 17, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  avatar: { backgroundColor: colors.avatarBg, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontWeight: '600', color: colors.ink, fontFamily: 'Inter_600SemiBold' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  badgeDot: { width: 7, height: 7, borderRadius: 4 },
  badgeText: { fontSize: 12, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  input: {
    backgroundColor: colors.white,
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: colors.hairline,
    minHeight: 48,
    paddingHorizontal: 20,
    paddingVertical: 12,
    fontSize: 17,
    color: colors.ink,
    fontFamily: 'Inter_400Regular',
  },
  chip: {
    backgroundColor: colors.white,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.hairline,
    paddingVertical: 9,
    paddingHorizontal: 18,
    minHeight: 44,
    justifyContent: 'center',
  },
  chipSelected: { borderWidth: 2, borderColor: colors.focus },
  chipText: { fontSize: 14, fontWeight: '400', color: colors.ink, fontFamily: 'Inter_400Regular' },
  chipTextSelected: { color: colors.action, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  divider: { height: 1, backgroundColor: colors.divider },
});
