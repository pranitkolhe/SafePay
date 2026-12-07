import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, View } from 'react-native';
import GradientButton from '../src/components/GradientButton';
import { apiErrorMessage, requestMoney } from '../src/services/api';
import { colors } from '../src/theme';

export default function RequestMoneyScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ phone?: string; upi_id?: string; name?: string }>();
  const [from, setFrom] = useState(params.upi_id ?? params.phone ?? '');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    const amt = parseFloat(amount);
    if (!from.trim() || !amt || amt <= 0) { Alert.alert('Missing details', 'Enter who to request from and an amount.'); return; }
    setLoading(true);
    try {
      const isUpi = from.includes('@');
      await requestMoney({
        payer_phone: isUpi ? undefined : from.trim(),
        payer_upi_id: isUpi ? from.trim() : undefined,
        amount: amt, note: note || undefined,
      });
      Alert.alert('Request sent', 'The other person has been notified.', [{ text: 'Done', onPress: () => router.replace('/(tabs)') }]);
    } catch (e) {
      Alert.alert('Request failed', apiErrorMessage(e));
    } finally { setLoading(false); }
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Request money</Text>
      {params.name ? <Text style={styles.to}>From: {params.name}</Text> : null}
      <Text style={styles.label}>Request from (phone or UPI ID)</Text>
      <TextInput style={styles.input} placeholder="e.g. +919876543210 or name@safepay" value={from} onChangeText={setFrom} autoCapitalize="none" />
      <Text style={styles.label}>Amount (₹)</Text>
      <TextInput style={[styles.input, styles.amountInput]} placeholder="0" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} />
      <Text style={styles.label}>Note (optional)</Text>
      <TextInput style={styles.input} placeholder="What's this for?" value={note} onChangeText={setNote} />
      <GradientButton title="Send request" onPress={submit} loading={loading} style={{ marginTop: 16 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.background, padding: 20, paddingTop: 64 },
  title: { fontSize: 24, fontWeight: '800', color: colors.text, marginBottom: 4 },
  to: { fontSize: 15, fontWeight: '600', color: colors.primary, marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '600', color: colors.muted, marginTop: 14, marginBottom: 6 },
  input: { backgroundColor: colors.card, borderRadius: 12, padding: 14, fontSize: 16, borderWidth: 1, borderColor: colors.border },
  amountInput: { fontSize: 28, fontWeight: '700' },
});
