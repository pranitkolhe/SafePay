import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { Transaction } from '../services/api';
import { colors, radius, spacing, type } from '../theme';
import { formatDate, formatINR } from '../utils/format';
import { Card, PrimaryButton, StatusBadge, TextButton } from './ui';

interface Props {
  txn: Transaction;
  onDone: () => void;
  onViewDetails: () => void;
}

/** Animated payment-success screen. A spring-in check (a status icon, so
 * the success green is allowed here), then the amount, the payee and the
 * receipt rows fade/slide up. When the payee is not on SafePay yet, it
 * says so plainly instead of pretending the money arrived in an app they
 * do not have. */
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
            <StatusBadge label="Invite pending" tone="warning" />
            <Text style={styles.invitedText}>
              {receiver} isn&apos;t on SafePay yet. The money is safe in their wallet — they&apos;ll get it as soon as they join with this number.
            </Text>
          </View>
        ) : null}
        <Card style={styles.receipt}>
          {rows.map(([k, v]) => (
            <View key={k} style={styles.row}>
              <Text style={styles.key}>{k}</Text>
              <Text style={styles.value}>{v}</Text>
            </View>
          ))}
        </Card>
        <PrimaryButton title="Done" onPress={onDone} style={{ marginTop: spacing.md, width: '100%' }} />
        <TextButton title="View receipt" onPress={onViewDetails} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.parchment, padding: spacing.screen, paddingTop: 96, alignItems: 'center' },
  circle: { width: 92, height: 92, borderRadius: 46, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center' },
  check: { color: '#fff', fontSize: 48, fontWeight: '600', lineHeight: 56, fontFamily: 'Inter_600SemiBold' },
  title: { ...type.section, color: colors.ink, marginTop: spacing.md },
  amount: { ...type.amount, color: colors.ink, marginTop: 8 },
  to: { ...type.body, color: colors.muted, marginTop: 4 },
  invited: { backgroundColor: colors.white, borderRadius: radius.card, borderWidth: 1, borderColor: colors.hairline, padding: spacing.sm, marginTop: spacing.sm, width: '100%', gap: 8 },
  invitedText: { ...type.caption, color: colors.body, lineHeight: 20 },
  receipt: { marginTop: spacing.sm, width: '100%' },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7 },
  key: { ...type.caption, color: colors.muted },
  value: { ...type.caption, color: colors.ink, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
});
