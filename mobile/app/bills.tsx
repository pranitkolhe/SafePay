import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Card, PillInput, PrimaryButton, Screen, ScreenHeader } from '../src/components/ui';
import { apiErrorMessage, Biller, listBillers, payBill, recharge } from '../src/services/api';
import { colors, radius, spacing, type } from '../src/theme';

export default function BillsScreen() {
  const router = useRouter();
  const [billers, setBillers] = useState<Biller[]>([]);
  const [selected, setSelected] = useState<Biller | null>(null);
  const [amount, setAmount] = useState('');
  const [account, setAccount] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    listBillers().then(setBillers).catch((e) => Alert.alert('Could not load billers', apiErrorMessage(e)));
  }, []);

  const submit = async () => {
    if (!selected) {
      Alert.alert('Choose a biller', 'Pick a biller or recharge first.');
      return;
    }
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) {
      Alert.alert('Invalid amount', 'Enter an amount greater than zero.');
      return;
    }
    setLoading(true);
    try {
      if (selected.category === 'Mobile') await recharge(selected.id, amt, account || undefined);
      else await payBill(selected.id, amt, account || undefined);
      Alert.alert('Payment done', `₹${amt} paid to ${selected.name}.`, [{ text: 'Done', onPress: () => router.replace('/(tabs)') }]);
    } catch (e) {
      Alert.alert('Payment failed', apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader title="Bills & Recharge" subtitle="Pay from your wallet. No payment gateway is connected yet — the debit and transaction record are real." />
      <FlatList
        data={billers}
        keyExtractor={(b) => b.id}
        contentContainerStyle={{ paddingBottom: spacing.xl }}
        renderItem={({ item }) => (
          <TouchableOpacity onPress={() => setSelected(item)} style={[styles.biller, selected?.id === item.id && styles.selected]}>
            <View>
              <Text style={styles.billerName}>{item.name}</Text>
              <Text style={styles.billerCat}>{item.category}</Text>
            </View>
            {selected?.id === item.id ? <Ionicons name="checkmark-circle-outline" size={24} color={colors.action} /> : null}
          </TouchableOpacity>
        )}
      />
      {selected ? (
        <View style={styles.form}>
          <PillInput placeholder="Account / mobile number" value={account} onChangeText={setAccount} keyboardType="phone-pad" style={styles.input} />
          <PillInput placeholder="Amount (₹)" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} style={styles.input} />
          <PrimaryButton title={`Pay ₹${amount || '0'} to ${selected.name}`} onPress={submit} loading={loading} />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  biller: {
    backgroundColor: colors.white,
    borderRadius: radius.card,
    padding: spacing.sm,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.hairline,
  },
  selected: { borderColor: colors.focus, borderWidth: 2 },
  billerName: { fontSize: 15, fontWeight: '600', color: colors.ink, fontFamily: 'Inter_600SemiBold' },
  billerCat: { ...type.fine, marginTop: 2 },
  form: { marginTop: 8 },
  input: { marginBottom: 12 },
});
