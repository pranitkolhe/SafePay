import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { PillInput, PrimaryButton, Screen, ScreenHeader } from '../src/components/ui';
import { apiErrorMessage, requestMoney } from '../src/services/api';
import { colors, spacing, type } from '../src/theme';

export default function RequestMoneyScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ phone?: string; upi_id?: string; name?: string }>();
  const [from, setFrom] = useState(params.upi_id ?? params.phone ?? '');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    const amt = parseFloat(amount);
    if (!from.trim() || !amt || amt <= 0) {
      Alert.alert('Missing details', 'Enter who to request from and an amount.');
      return;
    }
    setLoading(true);
    try {
      const isUpi = from.includes('@');
      await requestMoney({
        payer_phone: isUpi ? undefined : from.trim(),
        payer_upi_id: isUpi ? from.trim() : undefined,
        amount: amt,
        note: note || undefined,
      });
      Alert.alert('Request sent', 'The other person has been notified.', [{ text: 'Done', onPress: () => router.replace('/(tabs)') }]);
    } catch (e) {
      Alert.alert('Request failed', apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader title="Request money" />
      {params.name ? <Text style={styles.to}>From: {params.name}</Text> : null}
      <Text style={styles.label}>Request from (phone or UPI ID)</Text>
      <PillInput placeholder="e.g. +919876543210 or name@safepay" value={from} onChangeText={setFrom} autoCapitalize="none" />
      <Text style={styles.label}>Amount (₹)</Text>
      <PillInput placeholder="0" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} style={styles.amountInput} />
      <Text style={styles.label}>Note (optional)</Text>
      <PillInput placeholder="What's this for?" value={note} onChangeText={setNote} />
      <PrimaryButton title="Send request" onPress={submit} loading={loading} style={{ marginTop: spacing.sm }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  to: { fontSize: 15, fontWeight: '600', color: colors.action, marginBottom: 12, fontFamily: 'Inter_600SemiBold' },
  label: { fontSize: 13, fontWeight: '600', color: colors.muted, marginTop: 14, marginBottom: 6, fontFamily: 'Inter_600SemiBold' },
  amountInput: { fontSize: 28, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
});
