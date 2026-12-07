import * as Location from 'expo-location';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Modal, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import GradientButton from '../src/components/GradientButton';
import PaymentSuccess from '../src/components/PaymentSuccess';
import PinPad from '../src/components/PinPad';
import { apiErrorMessage, getBalance, sendMoney, Transaction } from '../src/services/api';
import { colors } from '../src/theme';
import { formatINR } from '../src/utils/format';

/** Send money — amount + note, then a UPI PIN sheet, then an animated
 * success screen (no bare popup). Location is captured (with permission)
 * and stored with the transaction for fraud signals. Paying a number that
 * is not on SafePay yet still goes through: the money waits in a wallet
 * for that number until they join. */
export default function SendMoneyScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ phone?: string; upi_id?: string; name?: string; amount?: string }>();
  const [to, setTo] = useState(params.upi_id ?? params.phone ?? '');
  const [amount, setAmount] = useState(params.amount ?? '');
  const [note, setNote] = useState('');
  const [balance, setBalance] = useState<number | null>(null);
  const [pinOpen, setPinOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState<Transaction | null>(null);
  const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(null);

  useEffect(() => {
    getBalance().then((w) => setBalance(w.balance)).catch(() => undefined);
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const pos = await Location.getCurrentPositionAsync({});
        setLocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
      }
    })();
  }, []);

  const startPay = () => {
    const amt = parseFloat(amount);
    if (!to.trim()) { Alert.alert('Missing payee', 'Enter a phone number or UPI ID.'); return; }
    if (!amt || amt <= 0) { Alert.alert('Invalid amount', 'Enter an amount greater than zero.'); return; }
    if (balance != null && amt > balance) { Alert.alert('Insufficient balance', `Your balance is ${formatINR(balance)}.`); return; }
    setPinOpen(true);
  };

  const confirmPin = async (pin: string) => {
    setPinOpen(false);
    setSending(true);
    try {
      const isUpi = to.includes('@');
      const txn = await sendMoney({
        receiver_phone: isUpi ? undefined : to.trim(),
        receiver_upi_id: isUpi ? to.trim() : undefined,
        amount: parseFloat(amount),
        upi_pin: pin,
        note: note || undefined,
        latitude: location?.latitude,
        longitude: location?.longitude,
        device_info: 'SafePay mobile app',
      });
      if (txn.status === 'pending') {
        // Held for verification — the verify screen asks the user to confirm.
        router.replace({ pathname: '/verify-payment', params: { id: String(txn.id) } } as never);
        return;
      }
      setSuccess(txn);
    } catch (e) {
      Alert.alert('Payment failed', apiErrorMessage(e));
    } finally {
      setSending(false);
    }
  };

  const done = () => {
    setSuccess(null);
    setAmount('');
    setNote('');
    getBalance().then((w) => setBalance(w.balance)).catch(() => undefined);
    router.replace('/(tabs)');
  };

  if (success) {
    return (
      <PaymentSuccess
        txn={success}
        onDone={done}
        onViewDetails={() => router.replace({ pathname: '/transaction-detail', params: { id: String(success.id) } } as never)}
      />
    );
  }

  return (
    <ScrollView style={styles.wrap} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <LinearGradient colors={[...colors.gradient]} style={styles.header}>
        <Text style={styles.headerTitle}>Send money</Text>
        <Text style={styles.headerSub}>Fast payments. Fraud protection built in.</Text>
      </LinearGradient>
      <View style={styles.card}>
        {params.name ? (
          <View style={styles.payee}>
            <Text style={styles.payeeLabel}>Paying</Text>
            <Text style={styles.payeeName}>{params.name}</Text>
          </View>
        ) : null}
        <Text style={styles.label}>Pay to (phone or UPI ID)</Text>
        <TextInput style={styles.input} placeholder="e.g. +919876543210 or name@safepay" value={to} onChangeText={setTo} autoCapitalize="none" />
        <Text style={styles.hint}>Not on SafePay yet? No problem — the money waits safely in their wallet until they join.</Text>
        <Text style={styles.label}>Amount (₹)</Text>
        <TextInput style={[styles.input, styles.amountInput]} placeholder="0" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} />
        {balance != null ? <Text style={styles.balance}>Wallet balance: {formatINR(balance)}</Text> : null}
        <Text style={styles.label}>Note (optional)</Text>
        <TextInput style={styles.input} placeholder="What's this for?" value={note} onChangeText={setNote} />
        <GradientButton title="Pay now" onPress={startPay} loading={sending} style={{ marginTop: 16 }} />
      </View>
      <Modal visible={pinOpen} animationType="slide" transparent>
        <View style={styles.sheetWrap}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Enter UPI PIN</Text>
            <Text style={styles.sheetSub}>Confirm payment of {formatINR(parseFloat(amount) || 0)} to {to.trim() || 'payee'}</Text>
            <PinPad onComplete={confirmPin} confirmLabel="Pay" />
            <GradientButton title="Cancel" onPress={() => setPinOpen(false)} />
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.background },
  content: { paddingBottom: 40 },
  header: { paddingTop: 72, paddingBottom: 44, paddingHorizontal: 24, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  headerTitle: { color: '#fff', fontSize: 28, fontWeight: '800' },
  headerSub: { color: 'rgba(255,255,255,0.85)', fontSize: 14, marginTop: 4 },
  card: { margin: 20, marginTop: -24, backgroundColor: colors.card, borderRadius: 22, padding: 20, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 12, elevation: 4 },
  payee: { backgroundColor: colors.inputBg, borderRadius: 12, padding: 12, marginBottom: 6 },
  payeeLabel: { fontSize: 12, color: colors.muted },
  payeeName: { fontSize: 16, fontWeight: '700', color: colors.text, marginTop: 2 },
  label: { fontSize: 13, fontWeight: '600', color: colors.muted, marginTop: 14, marginBottom: 6 },
  input: { backgroundColor: colors.inputBg, borderRadius: 12, padding: 14, fontSize: 16 },
  hint: { color: colors.muted, fontSize: 12, marginTop: 6, lineHeight: 17 },
  amountInput: { fontSize: 28, fontWeight: '700' },
  balance: { color: colors.muted, marginTop: 6 },
  sheetWrap: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  sheetTitle: { fontSize: 19, fontWeight: '700', color: colors.text, textAlign: 'center' },
  sheetSub: { color: colors.muted, textAlign: 'center', marginTop: 4 },
});
