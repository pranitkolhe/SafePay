import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, TextInput, View } from 'react-native';
import ContactRow from '../src/components/ContactRow';
import { apiErrorMessage, Contact, listContacts, referContact, searchContacts } from '../src/services/api';
import { colors } from '../src/theme';

/** Contacts — everyone on SafePay, plus search. Numbers not on SafePay get a
 * "Refer now" card; tapping it sends a Twilio SMS invite (503 if SMS is off). */
export default function ContactsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ phone?: string }>();
  const [q, setQ] = useState('');
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listContacts().then(setContacts).catch((e) => Alert.alert('Could not load contacts', apiErrorMessage(e))).finally(() => setLoading(false));
    if (params.phone) setQ(params.phone);
  }, [params.phone]);

  const search = async (text: string) => {
    setQ(text);
    if (!text.trim()) { listContacts().then(setContacts).catch(() => undefined); return; }
    try { setContacts(await searchContacts(text.trim())); } catch { /* keep list */ }
  };

  const refer = async (c: Contact) => {
    try {
      await referContact(c.phone, c.full_name);
      Alert.alert('Invite sent', `An SMS invite was sent to ${c.phone}.`);
    } catch (e) {
      Alert.alert('Could not send invite', apiErrorMessage(e));
    }
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Contacts</Text>
      <TextInput style={styles.search} placeholder="Search name, phone or UPI ID" value={q} onChangeText={search} autoCapitalize="none" />
      {loading ? <Text style={styles.empty}>Loading contacts…</Text> : (
        <FlatList
          data={contacts}
          keyExtractor={(c) => c.phone}
          renderItem={({ item }) => (
            <ContactRow
              contact={item}
              onPay={() => router.push({ pathname: '/send-money', params: { phone: item.phone, upi_id: item.upi_id ?? '', name: item.full_name } } as never)}
              onRefer={() => refer(item)}
            />
          )}
          ListEmptyComponent={<Text style={styles.empty}>No contacts found. Search a phone number to invite someone.</Text>}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.background, padding: 20, paddingTop: 64 },
  title: { fontSize: 24, fontWeight: '800', color: colors.text, marginBottom: 12 },
  search: { backgroundColor: colors.card, borderRadius: 12, padding: 13, fontSize: 15, borderWidth: 1, borderColor: colors.border, marginBottom: 8 },
  empty: { color: colors.muted, textAlign: 'center', marginTop: 40 },
});
