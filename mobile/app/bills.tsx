import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import GradientButton from '../src/components/GradientButton';
import { apiErrorMessage, Biller, listBillers, payBill, recharge } from '../src/services/api';
import { colors } from '../src/theme';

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
    if (!selected) { Alert.alert('Choose a biller', 'Pick a biller or recharge first.'); return; }
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) { Alert.alert('Invalid amount', 'Enter an amount greater than zero.'); return; }
    setLoading(true);
    try {
      if (selected.category === 'Mobile') await recharge(selected.id, amt, account || undefined);
      else await payBill(selected.id, amt, account || undefined);
      Alert.alert('Payment done', `₹${amt} paid to ${selected.name}.`, [{ text: 'Done', onPress: () => router.replace('/(tabs)') }]);
    } catch (e) {
      Alert.alert('Payment failed', apiErrorMessage(e));
    } finally { setLoading(false); }
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Bills & Recharge</Text>
      <Text style={styles.sub}>Pay from your wallet. No payment gateway is connected yet — the debit and transaction record are real.</Text>
      <FlatList
        data={billers}
        keyExtractor={(b) => b.id}
        renderItem={({ item }) => (
          <TouchableOpacity onPress={() => setSelected(item)} style={[styles.biller, selected?.id === item.id && styles.selected]}>
            <View>
              <Text style={styles.billerName}>{item.name}</Text>
              <Text style={styles.billerCat}>{item.category}</Text>
            </View>
            {selected?.id === item.id ? <Text style={styles.check}>✓</Text> : null}
          </TouchableOpacity>
        )}
      />
      {selected ? (
        <View style={styles.form}>
          <TextInput style={styles.input} placeholder="Account / mobile number" value={account} onChangeText={setAccount} keyboardType="phone-pad" />
          <TextInput style={styles.input} placeholder="Amount (₹)" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} />
          <GradientButton title={`Pay ₹${amount || '0'} to ${selected.name}`} onPress={submit} loading={loading} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.background, padding: 20, paddingTop: 64 },
  title: { fontSize: 24, fontWeight: '800', color: colors.text },
  sub: { color: colors.muted, marginTop: 4, marginBottom: 14 },
  biller: { backgroundColor: colors.card, borderRadius: 14, padding: 15, marginBottom: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  selected: { borderColor: colors.primary, borderWidth: 2 },
  billerName: { fontSize: 15, fontWeight: '600', color: colors.text },
  billerCat: { color: colors.muted, fontSize: 12, marginTop: 2 },
  check: { color: colors.primary, fontSize: 18, fontWeight: '800' },
  form: { marginTop: 8 },
  input: { backgroundColor: colors.card, borderRadius: 12, padding: 14, fontSize: 16, marginBottom: 12, borderWidth: 1, borderColor: colors.border },
});
