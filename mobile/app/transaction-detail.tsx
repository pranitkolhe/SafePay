import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import GradientButton from '../src/components/GradientButton';
import { apiErrorMessage, getTransaction, getTransactionRisk, RiskAssessment, Transaction } from '../src/services/api';
import { colors } from '../src/theme';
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

  if (error) return <View style={styles.center}><Text style={styles.error}>{error}</Text></View>;
  if (!txn) return <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>;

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

  return (
    <View style={styles.wrap}>
      <Text style={styles.amount}>{formatINR(txn.amount)}</Text>
      <Text style={[styles.status, txn.status === 'success' ? styles.ok : styles.warn]}>{txn.status.toUpperCase()}</Text>
      <View style={styles.card}>
        {rows.map(([k, v]) => (
          <View key={k} style={styles.row}>
            <Text style={styles.key}>{k}</Text>
            <Text style={styles.value}>{v}</Text>
          </View>
        ))}
      </View>
      {txn.status === 'pending' ? (
        <GradientButton title="Verify this payment" onPress={() => router.push({ pathname: '/verify-payment', params: { id: String(txn.id) } } as never)} style={{ marginTop: 18 }} />
      ) : null}
      <Text style={styles.hint}>{risk ? `Fraud check: risk score ${Math.round(risk.risk_score)}/100 — ${risk.decision} (${risk.model_version}).` : 'No risk assessment was recorded for this payment.'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.background, padding: 20, paddingTop: 64 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background, padding: 24 },
  amount: { fontSize: 38, fontWeight: '800', color: colors.text, textAlign: 'center' },
  status: { textAlign: 'center', fontWeight: '700', marginTop: 6, marginBottom: 20 },
  ok: { color: colors.success },
  warn: { color: colors.warning },
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 16 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.border },
  key: { color: colors.muted, fontSize: 14 },
  value: { color: colors.text, fontSize: 14, fontWeight: '600', maxWidth: '60%', textAlign: 'right' },
  error: { color: colors.danger, textAlign: 'center' },
  hint: { color: colors.muted, fontSize: 12, marginTop: 16, textAlign: 'center' },
});
