import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Transaction } from '../services/api';
import { colors } from '../theme';
import { formatDate, formatINR } from '../utils/format';
import GradientButton from './GradientButton';

interface Props {
  txn: Transaction;
  onDone: () => void;
  onViewDetails: () => void;
}

/** Animated payment-success screen — replaces the old "Payment sent" popup.
 * A spring-in green check, then the amount, the payee and the receipt rows
 * fade/slide up. When the payee is not on SafePay yet, it says so plainly
 * instead of pretending the money arrived in an app they do not have. */
export default function PaymentSuccess({ txn, onDone, onViewDetails }: Props) {
  const circle = useRef(new Animated.Value(0)).current;
  const check = useRef(new Animated.Value(0)).current;
  const content = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    Animated.spring(circle, { toValue: 1, tension: 90, friction: 9, useNativeDriver: true }).start();
    Animated.spring(check, { toValue: 1, tension: 120, friction: 8, delay: 280, useNativeDriver: true }).start();
    Animated.parallel([
      Animated.timing(content, { toValue: 1, duration: 450, delay: 380, useNativeDriver: true }),
      Animated.timing(rise, { toValue: 0, duration: 450, delay: 380, useNativeDriver: true }),
    ]).start();
  }, [circle, check, content, rise]);

  const receiver = txn.receiver_name ?? 'Unknown';
  const rows: [string, string][] = [
    ['UPI Ref', txn.upi_ref],
    ['Date', formatDate(txn.created_at)],
    ['Balance after', txn.balance_after != null ? formatINR(txn.balance_after) : '—'],
  ];
  if (txn.note) rows.push(['Note', txn.note]);

  return (
    <View style={styles.wrap}>
      <Animated.View style={[styles.circle, { transform: [{ scale: circle }] }]}>
        <Animated.Text style={[styles.check, { transform: [{ scale: check }] }]}>✓</Animated.Text>
      </Animated.View>
      <Animated.View style={{ opacity: content, transform: [{ translateY: rise }], alignItems: 'center', width: '100%' }}>
        <Text style={styles.title}>Payment successful</Text>
        <Text style={styles.amount}>{formatINR(txn.amount)}</Text>
        <Text style={styles.to}>Paid to {receiver}</Text>
        {txn.receiver_is_invited ? (
          <View style={styles.invited}>
            <Text style={styles.invitedText}>
              {receiver} isn&apos;t on SafePay yet. The money is safe in their wallet — they&apos;ll get it as soon as they join with this number.
            </Text>
          </View>
        ) : null}
        <View style={styles.card}>
          {rows.map(([k, v]) => (
            <View key={k} style={styles.row}>
              <Text style={styles.key}>{k}</Text>
              <Text style={styles.value}>{v}</Text>
            </View>
          ))}
        </View>
        <GradientButton title="Done" onPress={onDone} style={{ marginTop: 20, width: '100%' }} />
        <TouchableOpacity onPress={onViewDetails} style={styles.receiptBtn}>
          <Text style={styles.receiptText}>View receipt</Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.background, padding: 24, paddingTop: 96, alignItems: 'center' },
  circle: { width: 92, height: 92, borderRadius: 46, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center', shadowColor: colors.success, shadowOpacity: 0.35, shadowRadius: 16, elevation: 8 },
  check: { color: '#fff', fontSize: 48, fontWeight: '800', lineHeight: 56 },
  title: { fontSize: 22, fontWeight: '800', color: colors.text, marginTop: 20 },
  amount: { fontSize: 40, fontWeight: '800', color: colors.text, marginTop: 8 },
  to: { fontSize: 15, color: colors.muted, marginTop: 4 },
  invited: { backgroundColor: colors.warningBg, borderRadius: 14, padding: 14, marginTop: 16, width: '100%', borderWidth: 1, borderColor: '#FDE68A' },
  invitedText: { color: '#92400E', fontSize: 13, lineHeight: 19 },
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 18, marginTop: 18, width: '100%', borderWidth: 1, borderColor: colors.border },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7 },
  key: { color: colors.muted, fontSize: 14 },
  value: { color: colors.text, fontSize: 14, fontWeight: '600' },
  receiptBtn: { marginTop: 16, padding: 8 },
  receiptText: { color: colors.primary, fontWeight: '700', fontSize: 15 },
});
