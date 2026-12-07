import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Chip, PillInput, PrimaryButton, Screen, ScreenHeader } from '../src/components/ui';
import { addMoney, apiErrorMessage } from '../src/services/api';
import { colors, spacing } from '../src/theme';

const QUICK_AMOUNTS = [100, 500, 1000, 2000, 5000];

export default function AddMoneyScreen() {
  const router = useRouter();
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) {
      Alert.alert('Invalid amount', 'Enter an amount greater than zero.');
      return;
    }
    setLoading(true);
    try {
      await addMoney(amt, 'Wallet top-up');
      Alert.alert('Money added', `₹${amt} was added to your wallet.`, [{ text: 'Done', onPress: () => router.replace('/(tabs)') }]);
    } catch (e) {
      Alert.alert('Could not add money', apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader title="Add money" subtitle="Top up your SafePay wallet. No payment gateway is connected yet — this updates your real wallet balance in the app." />
      <PillInput placeholder="₹ 0" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} style={styles.amountInput} />
      <View style={styles.chips}>
        {QUICK_AMOUNTS.map((a) => (
          <Chip key={a} label={`₹${a}`} selected={amount === String(a)} onPress={() => setAmount(String(a))} />
        ))}
      </View>
      <PrimaryButton title="Add money" onPress={submit} loading={loading} style={{ marginTop: spacing.sm }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  amountInput: { fontSize: 30, fontWeight: '600', fontFamily: 'Inter_600SemiBold', textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: spacing.sm },
});
