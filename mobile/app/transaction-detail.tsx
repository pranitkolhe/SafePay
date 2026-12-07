import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Card, PrimaryButton, Screen, StatusBadge } from '../src/components/ui';
import { apiErrorMessage, getTransaction, getTransactionRisk, RiskAssessment, Transaction } from '../src/services/api';
import { colors, spacing, type } from '../src/theme';
import { formatDate, formatINR } from '../src/utils/format';

export default function TransactionDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [txn, setTxn] = useState<Transaction | null>(null);
  const [risk, setRisk] = useState<RiskAssessment | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getTransaction(Number(id)).then(setTxn).catch((e) => setError(apiErrorMessage(e)));
    getTransactionRisk(Number(id)).then(setRisk).catch(() => setRisk(null));
  }, [id]);

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error}</Text>
      </View>
    );
  }
  if (!txn) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.action} />
      </View>
    );
  }

  const rows: [string, string][] = [
    ['Status', txn.status],
    ['Type', txn.type],
    ['Category', txn.category ?? '—'],
    ['From', txn.sender_name ?? '—'],
    ['To', txn.receiver_name ?? '—'],
    ['UPI Ref', txn.upi_ref],
    ['Date', formatDate(txn.created_at)],
    ['City', txn.city ?? '—'],
    ['Balance after', txn.balance_after != null ? formatINR(txn.balance_after) : '—'],
    ['Note', txn.note ?? '—'],
  ];

  const badgeTone = txn.status === 'success' ? 'success' : txn.status === 'pending' ? 'warning' : txn.status === 'failed' ? 'danger' : 'neutral';

  return (
    <Screen>
      <View style={styles.head}>
        <Text style={styles.amount}>{formatINR(txn.amount)}</Text>
        <View style={styles.badgeWrap}>
          <StatusBadge label={txn.status.toUpperCase()} tone={badgeTone} />
        </View>
      </View>
      <Card>
        {rows.map(([k, v], i) => (
          <View key={k} style={[styles.row, i === rows.length - 1 && styles.lastRow]}>
            <Text style={styles.key}>{k}</Text>
            <Text style={styles.value}>{v}</Text>
          </View>
        ))}
      </Card>
      {txn.status === 'pending' ? (
        <PrimaryButton title="Verify this payment" onPress={() => router.push({ pathname: '/verify-payment', params: { id: String(txn.id) } } as never)} style={{ marginTop: spacing.sm }} />
      ) : null}
      <Text style={styles.hint}>
        {risk
          ? `Fraud check: risk score ${Math.round(risk.risk_score)}/100 — ${risk.decision} (${risk.model_version}).`
          : 'No risk assessment was recorded for this payment.'}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.parchment, padding: spacing.md },
  head: { paddingTop: 64, alignItems: 'center', marginBottom: spacing.md },
  amount: { ...type.amount, color: colors.ink, textAlign: 'center' },
  badgeWrap: { marginTop: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.divider },
  lastRow: { borderBottomWidth: 0 },
  key: { ...type.caption, color: colors.muted },
  value: { ...type.caption, color: colors.ink, fontWeight: '600', maxWidth: '60%', textAlign: 'right', fontFamily: 'Inter_600SemiBold' },
  error: { color: colors.danger, textAlign: 'center', ...type.body },
  hint: { ...type.fine, marginTop: spacing.sm, textAlign: 'center' },
});
