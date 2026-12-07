import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Transaction } from '../services/api';
import { colors, type } from '../theme';
import { formatDate, formatINR } from '../utils/format';
import { Avatar, StatusBadge } from './ui';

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
  const icon = isAdd
    ? 'wallet-outline'
    : txn.type === 'bill'
      ? 'receipt-outline'
      : txn.type === 'recharge'
        ? 'phone-portrait-outline'
        : txn.type === 'request'
          ? 'hand-left-outline'
          : isOut
            ? 'arrow-up-outline'
            : 'arrow-down-outline';
  const sign = isOut ? '−' : '+';
  return (
    <TouchableOpacity onPress={onPress} style={styles.row}>
      <Avatar name={name} size={44} />
      <View style={styles.mid}>
        <Text style={styles.name} numberOfLines={1}>{name}</Text>
        <Text style={styles.meta}>
          {formatDate(txn.created_at)} · {txn.category ?? txn.type}
        </Text>
        {txn.status === 'pending' ? (
          <View style={styles.badgeWrap}>
            <StatusBadge label="Waiting for verification" tone="warning" />
          </View>
        ) : txn.status === 'failed' ? (
          <View style={styles.badgeWrap}>
            <StatusBadge label="Failed" tone="danger" />
          </View>
        ) : null}
      </View>
      <View style={styles.right}>
        <Text style={styles.amount}>
          {sign}
          {formatINR(txn.amount)}
        </Text>
        <Ionicons name={icon} size={16} color={colors.muted} />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.divider },
  mid: { flex: 1, marginLeft: 12 },
  name: { fontSize: 15, fontWeight: '600', color: colors.ink, fontFamily: 'Inter_600SemiBold' },
  meta: { ...type.fine, marginTop: 2 },
  badgeWrap: { marginTop: 6 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  amount: { fontSize: 15, fontWeight: '600', color: colors.ink, fontFamily: 'Inter_600SemiBold' },
});
