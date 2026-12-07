import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import GradientButton from '../src/components/GradientButton';
import PaymentSuccess from '../src/components/PaymentSuccess';
import PinPad from '../src/components/PinPad';
import { apiErrorMessage, confirmPayment, denyPayment, getTransaction, getTransactionRisk, RiskAssessment, Transaction } from '../src/services/api';
import { colors } from '../src/theme';
import { formatDate, formatINR } from '../src/utils/format';

/** Reverification screen — shown when the fraud model holds a payment.
 * The money has NOT moved yet. The user confirms with their UPI PIN
 * (that re-check is the reverification) or blocks the payment. A held
 * payment expires after 15 minutes. */
export default function VerifyPaymentScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const [txn, setTxn] = useState<Transaction | null>(null);
  const [risk, setRisk] = useState<RiskAssessment | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pinOpen, setPinOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState<Transaction | null>(null);
  const [denied, setDenied] = useState(false);

  const load = useCallback(async () => {
    if (!id) { setError('No payment to verify.'); setLoading(false); return; }
    try {
      setTxn(await getTransaction(Number(id)));
      try { setRisk(await getTransactionRisk(Number(id))); } catch { setRisk(null); }
    } catch (e) { setError(apiErrorMessage(e)); } finally { setLoading(false); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const goHome = () => router.replace('/(tabs)');

  const confirmPin = async (pin: string) => {
    if (!txn) return;
    setPinOpen(false);
    setBusy(true);
    try {
      setConfirmed(await confirmPayment(txn.id, pin));
    } catch (e) {
      Alert.alert('Could not confirm', apiErrorMessage(e));
    } finally { setBusy(false); }
  };

  const deny = async () => {
    if (!txn) return;
    setBusy(true);
    try {
      await denyPayment(txn.id);
      setDenied(true);
    } catch (e) {
      Alert.alert('Could not block', apiErrorMessage(e));
    } finally { setBusy(false); }
  };

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>;

  if (confirmed) {
    return (
      <PaymentSuccess
        txn={confirmed}
        onDone={goHome}
        onViewDetails={() => router.replace({ pathname: '/transaction-detail', params: { id: String(confirmed.id) } } as never)}
      />
    );
  }

  if (denied) {
    return (
      <View style={styles.center}>
        <Text style={styles.blockedIcon}>✕</Text>
        <Text style={styles.blockedTitle}>Payment blocked</Text>
        <Text style={styles.blockedText}>That payment will not go through. No money was moved. If someone else is using your account, change your UPI PIN from Profile.</Text>
        <GradientButton title="Done" onPress={goHome} style={{ marginTop: 20, width: '80%' }} />
      </View>
    );
  }

  if (error || !txn) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error ?? 'Payment not found.'}</Text>
        <GradientButton title="Back home" onPress={goHome} style={{ marginTop: 20, width: '80%' }} />
      </View>
    );
  }

  if (txn.status === 'success') {
    return (
      <View style={styles.center}>
        <Text style={styles.blockedTitle}>Already confirmed</Text>
        <Text style={styles.blockedText}>This payment was already confirmed and sent.</Text>
        <GradientButton title="View receipt" onPress={() => router.replace({ pathname: '/transaction-detail', params: { id: String(txn.id) } } as never)} style={{ marginTop: 20, width: '80%' }} />
      </View>
    );
  }

  if (txn.status !== 'pending') {
    return (
      <View style={styles.center}>
        <Text style={styles.blockedTitle}>No longer waiting</Text>
        <Text style={styles.blockedText}>This payment was blocked or expired. No money was moved.</Text>
        <GradientButton title="Done" onPress={goHome} style={{ marginTop: 20, width: '80%' }} />
      </View>
    );
  }

  const reasons = risk?.reasons ? risk.reasons.split('; ').filter(Boolean) : ['This payment does not match your usual pattern.'];

  return (
    <ScrollView style={styles.wrap} contentContainerStyle={styles.content}>
      <View style={styles.warnCard}>
        <Text style={styles.warnIcon}>!</Text>
        <Text style={styles.warnTitle}>Unusual payment</Text>
        <Text style={styles.warnText}>This payment doesn&apos;t match your usual pattern, so it hasn&apos;t gone through yet. Check it and confirm it was you.</Text>
      </View>
      <View style={styles.card}>
        <Text style={styles.amount}>{formatINR(txn.amount)}</Text>
        <Text style={styles.payee}>to {txn.receiver_name ?? txn.receiver_id ?? 'payee'}</Text>
        <Text style={styles.meta}>{formatDate(txn.created_at)} · Ref {txn.upi_ref}</Text>
        {risk ? <Text style={styles.score}>Risk score {Math.round(risk.risk_score)}/100</Text> : null}
      </View>
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Why we flagged it</Text>
        {reasons.map((r) => (
          <Text key={r} style={styles.reason}>•  {r}</Text>
        ))}
      </View>
      <Text style={styles.question}>Was this you?</Text>
      <GradientButton title="Yes, it's me — confirm" onPress={() => setPinOpen(true)} loading={busy} />
      <TouchableOpacity onPress={deny} disabled={busy} style={styles.denyBtn}>
        <Text style={styles.denyText}>No, block this payment</Text>
      </TouchableOpacity>
      <Text style={styles.expiry}>You have 15 minutes to confirm — after that the payment expires and nothing is sent.</Text>
      <Modal visible={pinOpen} animationType="slide" transparent>
        <View style={styles.sheetWrap}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Confirm with UPI PIN</Text>
            <Text style={styles.sheetSub}>Confirm payment of {formatINR(txn.amount)} to {txn.receiver_name ?? 'payee'}</Text>
            <PinPad onComplete={confirmPin} confirmLabel="Confirm payment" />
            <GradientButton title="Cancel" onPress={() => setPinOpen(false)} />
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingTop: 64, paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background, padding: 24 },
  warnCard: { backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#F59E0B', borderRadius: 18, padding: 18, alignItems: 'center' },
  warnIcon: { fontSize: 26, fontWeight: '800', color: '#D97706' },
  warnTitle: { fontSize: 20, fontWeight: '800', color: '#92400E', marginTop: 4 },
  warnText: { color: '#78350F', textAlign: 'center', marginTop: 6, lineHeight: 20 },
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 18, marginTop: 14, borderWidth: 1, borderColor: colors.border },
  amount: { fontSize: 32, fontWeight: '800', color: colors.text, textAlign: 'center' },
  payee: { fontSize: 16, fontWeight: '600', color: colors.text, textAlign: 'center', marginTop: 4 },
  meta: { color: colors.muted, textAlign: 'center', marginTop: 6, fontSize: 13 },
  score: { color: '#D97706', fontWeight: '700', textAlign: 'center', marginTop: 8 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: colors.text, marginBottom: 8 },
  reason: { color: colors.text, fontSize: 15, lineHeight: 23 },
  question: { fontSize: 19, fontWeight: '800', color: colors.text, textAlign: 'center', marginTop: 22, marginBottom: 12 },
  denyBtn: { marginTop: 14, padding: 14, alignItems: 'center', borderRadius: 14, borderWidth: 1, borderColor: colors.danger },
  denyText: { color: colors.danger, fontWeight: '700', fontSize: 16 },
  expiry: { color: colors.muted, textAlign: 'center', marginTop: 16, fontSize: 13, lineHeight: 18 },
  blockedIcon: { fontSize: 44, fontWeight: '800', color: colors.danger },
  blockedTitle: { fontSize: 22, fontWeight: '800', color: colors.text, marginTop: 8 },
  blockedText: { color: colors.muted, textAlign: 'center', marginTop: 8, lineHeight: 21 },
  error: { color: colors.danger, textAlign: 'center', fontSize: 15 },
  sheetWrap: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  sheetTitle: { fontSize: 19, fontWeight: '700', color: colors.text, textAlign: 'center' },
  sheetSub: { color: colors.muted, textAlign: 'center', marginTop: 4 },
});
