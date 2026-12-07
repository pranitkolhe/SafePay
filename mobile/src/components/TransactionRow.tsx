import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Transaction } from '../services/api';
import { colors } from '../theme';
import { formatDate, formatINR, initials } from '../utils/format';

interface Props {
  txn: Transaction;
  meId: number;
  onPress: () => void;
}

export default function TransactionRow({ txn, meId, onPress }: Props) {
  const isOut = txn.sender_id === meId && txn.receiver_id !== meId;
  const isAdd = txn.type === 'add_money';
  const name = isOut
    ? txn.receiver_name ?? 'Unknown'
    : txn.sender_name ?? (isAdd ? 'Wallet Top-up' : 'Unknown');
  const icon = isAdd ? 'wallet-outline' : txn.type === 'bill' ? 'receipt-outline' : txn.type === 'recharge' ? 'phone-portrait-outline' : txn.type === 'request' ? 'hand-left-outline' : isOut ? 'arrow-up-outline' : 'arrow-down-outline';
  const amountColor = txn.status === 'failed' ? colors.muted : isOut ? colors.text : colors.success;
  const sign = isOut ? '−' : '+';
  return (
    <TouchableOpacity onPress={onPress} style={styles.row}>
      <View style={[styles.avatar, { backgroundColor: isOut ? '#EEF2FF' : colors.successBg }]}>
        <Text style={[styles.avatarText, { color: isOut ? colors.primary : colors.success }]}>{initials(name)}</Text>
      </View>
      <View style={styles.mid}>
        <Text style={styles.name} numberOfLines={1}>{name}</Text>
        <Text style={styles.meta}>{formatDate(txn.created_at)} · {txn.category ?? txn.type}{txn.status !== 'success' ? ` · ${txn.status}` : ''}</Text>
      </View>
      <View style={styles.right}>
        <Text style={[styles.amount, { color: amountColor }]}>{sign}{formatINR(txn.amount)}</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.muted} />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  avatarText: { fontWeight: '700', fontSize: 14 },
  mid: { flex: 1 },
  name: { fontSize: 15, fontWeight: '600', color: colors.text },
  meta: { fontSize: 12, color: colors.muted, marginTop: 2 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  amount: { fontSize: 15, fontWeight: '700' },
});
