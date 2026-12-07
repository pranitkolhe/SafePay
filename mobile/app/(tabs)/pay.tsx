import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, View } from 'react-native';
import ContactRow from '../../src/components/ContactRow';
import GradientButton from '../../src/components/GradientButton';
import { apiErrorMessage, Contact, searchContacts } from '../../src/services/api';
import { colors } from '../../src/theme';

/** Pay tab — search a person by name/phone/UPI, pay them, or refer them. */
export default function PayScreen() {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Contact[]>([]);
  const [searched, setSearched] = useState(false);

  const search = async () => {
    if (!q.trim()) return;
    try {
      const res = await searchContacts(q.trim());
      setResults(res); setSearched(true);
    } catch (e) {
      Alert.alert('Search failed', apiErrorMessage(e));
    }
  };

  const goSend = (c: Contact) =>
    router.push({ pathname: '/send-money', params: { phone: c.phone, upi_id: c.upi_id ?? '', name: c.full_name } } as never);

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Pay anyone</Text>
      <Text style={styles.sub}>Search by name, phone number or UPI ID.</Text>
      <View style={styles.searchRow}>
        <TextInput style={styles.input} placeholder="Name, phone or UPI ID" value={q} onChangeText={setQ} autoCapitalize="none" onSubmitEditing={search} returnKeyType="search" />
        <GradientButton title="Search" onPress={search} style={{ flex: 0.35 }} />
      </View>
      {searched && results.length === 0 ? <Text style={styles.empty}>No one matched that search.</Text> : null}
      {results.map((c) => (
        <ContactRow key={c.phone} contact={c} onPay={() => goSend(c)} onRefer={() => router.push({ pathname: '/contacts', params: { phone: c.phone } } as never)} />
      ))}
      <Text style={styles.hint}>Tip: open Contacts to see everyone on SafePay, and Refer now for people who are not using the app yet.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.background, padding: 20, paddingTop: 64 },
  title: { fontSize: 24, fontWeight: '800', color: colors.text },
  sub: { color: colors.muted, marginTop: 4, marginBottom: 16 },
  searchRow: { flexDirection: 'row', gap: 10, alignItems: 'center', marginBottom: 8 },
  input: { flex: 1, backgroundColor: colors.card, borderRadius: 12, padding: 14, fontSize: 16, borderWidth: 1, borderColor: colors.border },
  empty: { color: colors.muted, textAlign: 'center', marginTop: 24 },
  hint: { color: colors.muted, fontSize: 12, marginTop: 24 },
});
