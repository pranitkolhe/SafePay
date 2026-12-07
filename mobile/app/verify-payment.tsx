import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import PaymentSuccess from '../src/components/PaymentSuccess';
import PinPad from '../src/components/PinPad';
import { Card, PrimaryButton, Screen, StatusBadge, TextButton } from '../src/components/ui';
import { apiErrorMessage, confirmPayment, denyPayment, getTransaction, getTransactionRisk, RiskAssessment, Transaction } from '../src/services/api';
import { colors, spacing, type } from '../src/theme';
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
    if (!id) {
      setError('No payment to verify.');
      setLoading(false);
      return;
    }
    try {
      setTxn(await getTransaction(Number(id)));
      try {
        setRisk(await getTransactionRisk(Number(id)));
      } catch {
        setRisk(null);
      }
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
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
    } finally {
      setBusy(false);
    }
  };

  const deny = async () => {
    if (!txn) return;
    setBusy(true);
    try {
      await denyPayment(txn.id);
      setDenied(true);
    } catch (e) {
      Alert.alert('Could not block', apiErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.action} />
      </View>
    );
  }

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
        <Ionicons name="close-circle-outline" size={56} color={colors.danger} />
        <Text style={styles.blockedTitle}>Payment blocked</Text>
        <Text style={styles.blockedText}>That payment will not go through. No money was moved. If someone else is using your account, change your UPI PIN from Profile.</Text>
        <PrimaryButton title="Done" onPress={goHome} style={{ marginTop: spacing.md, width: '80%' }} />
      </View>
    );
  }

  if (error || !txn) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error ?? 'Payment not found.'}</Text>
        <PrimaryButton title="Back home" onPress={goHome} style={{ marginTop: spacing.md, width: '80%' }} />
      </View>
    );
  }

  if (txn.status === 'success') {
    return (
      <View style={styles.center}>
        <Text style={styles.blockedTitle}>Already confirmed</Text>
        <Text style={styles.blockedText}>This payment was already confirmed and sent.</Text>
        <PrimaryButton title="View receipt" onPress={() => router.replace({ pathname: '/transaction-detail', params: { id: String(txn.id) } } as never)} style={{ marginTop: spacing.md, width: '80%' }} />
      </View>
    );
  }

  if (txn.status !== 'pending') {
    return (
      <View style={styles.center}>
        <Text style={styles.blockedTitle}>No longer waiting</Text>
        <Text style={styles.blockedText}>This payment was blocked or expired. No money was moved.</Text>
        <PrimaryButton title="Done" onPress={goHome} style={{ marginTop: spacing.md, width: '80%' }} />
      </View>
    );
  }

  const reasons = risk?.reasons ? risk.reasons.split('; ').filter(Boolean) : ['This payment does not match your usual pattern.'];

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingTop: 64, paddingBottom: spacing.xl }} showsVerticalScrollIndicator={false}>
        <View style={styles.warnCard}>
          <Ionicons name="warning-outline" size={28} color={colors.warning} />
          <Text style={styles.warnTitle}>Unusual payment</Text>
          <Text style={styles.warnText}>This payment doesn&apos;t match your usual pattern, so it hasn&apos;t gone through yet. Check it and confirm it was you.</Text>
        </View>
        <Card style={styles.summary}>
          <Text style={styles.amount}>{formatINR(txn.amount)}</Text>
          <Text style={styles.payee}>to {txn.receiver_name ?? txn.receiver_id ?? 'payee'}</Text>
          <Text style={styles.meta}>
            {formatDate(txn.created_at)} · Ref {txn.upi_ref}
          </Text>
          {risk ? (
            <View style={styles.scoreWrap}>
              <StatusBadge label={`Risk score ${Math.round(risk.risk_score)}/100`} tone="warning" />
            </View>
          ) : null}
        </Card>
        <Card style={styles.reasons}>
          <Text style={styles.sectionTitle}>Why we flagged it</Text>
          {reasons.map((r) => (
            <View key={r} style={styles.reasonRow}>
              <Text style={styles.reasonBullet}>•</Text>
              <Text style={styles.reason}>{r}</Text>
            </View>
          ))}
        </Card>
        <Text style={styles.question}>Was this you?</Text>
        <PrimaryButton title="Yes, it's me — confirm" onPress={() => setPinOpen(true)} loading={busy} />
        <TextButton title="No, block this payment" danger onPress={deny} />
        <Text style={styles.expiry}>You have 15 minutes to confirm — after that the payment expires and nothing is sent.</Text>
      </ScrollView>
      <Modal visible={pinOpen} animationType="slide" transparent>
        <View style={styles.sheetWrap}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Confirm with UPI PIN</Text>
            <Text style={styles.sheetSub}>
              Confirm payment of {formatINR(txn.amount)} to {txn.receiver_name ?? 'payee'}
            </Text>
            <PinPad onComplete={confirmPin} confirmLabel="Confirm payment" />
            <TextButton title="Cancel" onPress={() => setPinOpen(false)} />
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.parchment, padding: spacing.md },
  warnCard: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.hairline, borderRadius: 18, padding: spacing.card, alignItems: 'center' },
  warnTitle: { ...type.section, color: colors.ink, marginTop: 8 },
  warnText: { ...type.caption, color: colors.body, textAlign: 'center', marginTop: 6, lineHeight: 20 },
  summary: { marginTop: spacing.sm, alignItems: 'center' },
  amount: { ...type.amount, fontSize: 40, color: colors.ink, textAlign: 'center' },
  payee: { fontSize: 16, fontWeight: '600', color: colors.ink, textAlign: 'center', marginTop: 4, fontFamily: 'Inter_600SemiBold' },
  meta: { ...type.fine, textAlign: 'center', marginTop: 6 },
  scoreWrap: { marginTop: 12 },
  reasons: { marginTop: spacing.sm },
  sectionTitle: { fontSize: 15, fontWeight: '600', color: colors.ink, marginBottom: 8, fontFamily: 'Inter_600SemiBold' },
  reasonRow: { flexDirection: 'row', marginTop: 4 },
  reasonBullet: { ...type.body, color: colors.warning, marginRight: 8 },
  reason: { ...type.body, fontSize: 15, lineHeight: 23, flex: 1 },
  question: { ...type.section, color: colors.ink, textAlign: 'center', marginTop: spacing.lg, marginBottom: 12 },
  expiry: { ...type.fine, textAlign: 'center', marginTop: spacing.sm, lineHeight: 18 },
  blockedTitle: { ...type.section, color: colors.ink, marginTop: 8 },
  blockedText: { ...type.caption, color: colors.muted, textAlign: 'center', marginTop: 8, lineHeight: 20 },
  error: { color: colors.danger, textAlign: 'center', fontSize: 15 },
  sheetWrap: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { backgroundColor: colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: spacing.card, paddingBottom: spacing.xl },
  sheetTitle: { ...type.section, fontSize: 21, color: colors.ink, textAlign: 'center' },
  sheetSub: { ...type.caption, color: colors.muted, textAlign: 'center', marginTop: 4, marginBottom: 8 },
});
