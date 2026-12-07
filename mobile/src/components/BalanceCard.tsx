import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors, radius, spacing, type } from '../theme';
import { formatINR } from '../utils/format';

interface Props {
  balance: number | null;
  name: string;
  onAddMoney: () => void;
  onMyQr: () => void;
}

/** Balance tile — near-black surface with white text (the design system's
 * dark section). No gradient, no shadow. */
export default function BalanceCard({ balance, name, onAddMoney, onMyQr }: Props) {
  const [hidden, setHidden] = useState(false);
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View>
          <Text style={styles.greet}>Hello, {name.split(' ')[0]}</Text>
          <Text style={styles.label}>Total Balance</Text>
          <Text style={styles.balance}>{balance == null ? '—' : hidden ? '₹ ••••••' : formatINR(balance)}</Text>
        </View>
        <TouchableOpacity onPress={() => setHidden(!hidden)} style={styles.eye} hitSlop={8}>
          <Ionicons name={hidden ? 'eye-off-outline' : 'eye-outline'} size={24} color="#fff" />
        </TouchableOpacity>
      </View>
      <View style={styles.actions}>
        <TouchableOpacity onPress={onAddMoney} style={styles.actionBtn}>
          <Ionicons name="add-outline" size={18} color="#fff" />
          <Text style={styles.actionText}>Add Money</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onMyQr} style={styles.actionBtn}>
          <Ionicons name="qr-code-outline" size={18} color="#fff" />
          <Text style={styles.actionText}>My QR</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.tile, borderRadius: radius.card, padding: spacing.card, marginBottom: spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  greet: { ...type.caption, color: colors.tileMuted },
  label: { ...type.caption, color: colors.tileMuted, marginTop: 12 },
  balance: { ...type.amount, color: '#fff', fontSize: 40, marginTop: 2 },
  eye: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: 10, marginTop: spacing.sm },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: radius.pill,
    minHeight: 44,
  },
  actionText: { color: '#fff', fontWeight: '600', fontSize: 14, fontFamily: 'Inter_600SemiBold' },
});
