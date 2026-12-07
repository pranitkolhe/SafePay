import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import ContactRow from '../../src/components/ContactRow';
import { PillInput, Screen, SectionTitle } from '../../src/components/ui';
import { apiErrorMessage, Contact, listContacts, referContact, searchContacts } from '../../src/services/api';
import { colors, spacing, type } from '../../src/theme';

/** Contacts tab — everyone on SafePay, plus search. Numbers not on SafePay
 * get a "Refer now" button; tapping it sends an SMS invite (503 if SMS
 * is off). Search is debounced so typing does not fire an API call per
 * keystroke. */
export default function ContactsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ phone?: string }>();
  const [q, setQ] = useState('');
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  const loadAll = useCallback(async () => {
    try {
      setContacts(await listContacts());
    } catch (e) {
      Alert.alert('Could not load contacts', apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { loadAll(); }, [loadAll]));

  useEffect(() => {
    if (params.phone) setQ(params.phone);
  }, [params.phone]);

  const search = (text: string) => {
    setQ(text);
    if (debounce.current) clearTimeout(debounce.current);
    if (!text.trim()) {
      debounce.current = setTimeout(() => { listContacts().then(setContacts).catch(() => undefined); }, 300);
      return;
    }
    debounce.current = setTimeout(() => {
      searchContacts(text.trim()).then(setContacts).catch(() => undefined);
    }, 400);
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
    <Screen>
      <View style={styles.head}>
        <SectionTitle>Contacts</SectionTitle>
      </View>
      <PillInput placeholder="Search name, phone or UPI ID" value={q} onChangeText={search} autoCapitalize="none" />
      {loading ? (
        <Text style={styles.empty}>Loading contacts…</Text>
      ) : (
        <FlatList
          data={contacts}
          keyExtractor={(c) => c.phone}
          contentContainerStyle={{ paddingBottom: spacing.xl }}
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
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { paddingTop: 64, marginBottom: spacing.sm },
  empty: { ...type.caption, color: colors.muted, textAlign: 'center', marginTop: spacing.xl },
});
