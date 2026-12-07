import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import GradientButton from '../src/components/GradientButton';
import { addMoney, apiErrorMessage } from '../src/services/api';
import { colors } from '../src/theme';

const QUICK_AMOUNTS = [100, 500, 1000, 2000, 5000];

export default function AddMoneyScreen() {
  const router = useRouter();
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) { Alert.alert('Invalid amount', 'Enter an amount greater than zero.'); return; }
    setLoading(true);
    try {
      await addMoney(amt, 'Wallet top-up');
      Alert.alert('Money added', `₹${amt} was added to your wallet.`, [{ text: 'Done', onPress: () => router.replace('/(tabs)') }]);
    } catch (e) {
      Alert.alert('Could not add money', apiErrorMessage(e));
    } finally { setLoading(false); }
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Add money</Text>
      <Text style={styles.sub}>Top up your SafePay wallet. No payment gateway is connected yet — this updates your real wallet balance in the app.</Text>
      <TextInput style={styles.amountInput} placeholder="₹ 0" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} />
      <View style={styles.chips}>
        {QUICK_AMOUNTS.map((a) => (
          <TouchableOpacity key={a} onPress={() => setAmount(String(a))} style={[styles.chip, amount === String(a) && styles.chipActive]}>
            <Text style={[styles.chipText, amount === String(a) && styles.chipTextActive]}>₹{a}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <GradientButton title="Add money" onPress={submit} loading={loading} style={{ marginTop: 16 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.background, padding: 20, paddingTop: 64 },
  title: { fontSize: 24, fontWeight: '800', color: colors.text },
  sub: { color: colors.muted, marginTop: 6, marginBottom: 20 },
  amountInput: { backgroundColor: colors.card, borderRadius: 16, padding: 18, fontSize: 30, fontWeight: '700', borderWidth: 1, borderColor: colors.border },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 },
  chip: { paddingVertical: 9, paddingHorizontal: 18, borderRadius: 20, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontWeight: '700', color: colors.text },
  chipTextActive: { color: '#fff' },
});
