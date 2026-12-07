import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, FlatList, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import PaymentSuccess from '../src/components/PaymentSuccess';
import PinPad from '../src/components/PinPad';
import { PillInput, PrimaryButton, TextButton } from '../src/components/ui';
import {
  apiErrorMessage,
  Contact,
  getBalance,
  getMe,
  listContacts,
  listTransactions,
  searchContacts,
  sendMoney,
  Transaction,
} from '../src/services/api';
import { colors, fontFamily, spacing } from '../src/theme';
import { formatINR, initials } from '../src/utils/format';

/** Send Money — contact picker in the PhonePe-style reference layout
 * (design only; SafePay name and real SafePay data throughout).
 *
 * Big bold title, pale lavender search bar (functional, over real
 * contacts — no voice search), contact rows with circular initial
 * avatars and a real last-transaction subtitle from the transactions
 * list, and a purple "+ New Payment" floating button. Tapping a contact
 * (or the button) opens the existing send-money form as a sheet, with
 * the UPI PIN step and the animated success screen unchanged. Paying a
 * number that is not on SafePay yet still goes through: the money waits
 * in a wallet for that number until they join. */
export default function SendMoneyScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ phone?: string; upi_id?: string; name?: string; amount?: string; openForm?: string }>();
  const [meId, setMeId] = useState(0);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [lastByName, setLastByName] = useState<Map<string, Transaction>>(new Map());
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [reloading, setReloading] = useState(false);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  // --- payment form state (sheet) ---
  const [formOpen, setFormOpen] = useState(false);
  const [payeeName, setPayeeName] = useState('');
  const [to, setTo] = useState(params.upi_id ?? params.phone ?? '');
  const [amount, setAmount] = useState(params.amount ?? '');
  const [note, setNote] = useState('');
  const [balance, setBalance] = useState<number | null>(null);
  const [pinOpen, setPinOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [success, setSuccess] = useState<Transaction | null>(null);
  const [location, setLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const locationRequested = useRef(false);
  const autoOpened = useRef(false);

  const load = useCallback(async () => {
    try {
      const [me, list, recent] = await Promise.all([getMe(), listContacts(), listTransactions({ limit: 100 })]);
      setMeId(me.id);
      setContacts(list);
      // Latest transaction per other party, by name.
      const map = new Map<string, Transaction>();
      for (const t of recent) {
        const other = t.sender_id === me.id ? t.receiver_name : t.sender_name;
        if (other && !map.has(other)) map.set(other, t);
      }
      setLastByName(map);
    } catch (e) {
      Alert.alert('Could not load contacts', apiErrorMessage(e));
    } finally {
      setLoading(false);
      setReloading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  useEffect(() => {
    getBalance().then((w) => setBalance(w.balance)).catch(() => undefined);
  }, []);

  // Opened from Contacts ("Pay") or from Home ("To Bank & Self"): open
  // the payment form straight away, prefilled. Runs once per mount.
  useEffect(() => {
    if (autoOpened.current) return;
    if (params.openForm === '1' || params.phone) {
      autoOpened.current = true;
      if (params.name) setPayeeName(params.name);
      openForm();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => () => { if (debounce.current) clearTimeout(debounce.current); }, []);

  const openForm = (contact?: Contact) => {
    if (contact) {
      setPayeeName(contact.full_name);
      setTo(contact.upi_id ?? contact.phone);
    }
    if (!locationRequested.current) {
      locationRequested.current = true;
      (async () => {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          const pos = await Location.getCurrentPositionAsync({});
          setLocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
        }
      })();
    }
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setSuccess(null);
    setPinOpen(false);
    setPayeeName('');
    setTo('');
    setAmount('');
    setNote('');
  };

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

  const startPay = () => {
    const amt = parseFloat(amount);
    if (!to.trim()) {
      Alert.alert('Missing payee', 'Enter a phone number or UPI ID.');
      return;
    }
    if (!amt || amt <= 0) {
      Alert.alert('Invalid amount', 'Enter an amount greater than zero.');
      return;
    }
    if (balance != null && amt > balance) {
      Alert.alert('Insufficient balance', `Your balance is ${formatINR(balance)}.`);
      return;
    }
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
        setFormOpen(false);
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
    setFormOpen(false);
    router.replace('/(tabs)');
  };

  const subtitleFor = (c: Contact): string => {
    const t = lastByName.get(c.full_name);
    if (!t) return c.phone;
    if (t.type === 'request') return `${formatINR(t.amount)} · Requested`;
    if (t.sender_id === meId) return `${formatINR(t.amount)} · Sent`;
    return `${formatINR(t.amount)} · Received`;
  };

  const dateFor = (c: Contact): string => {
    const t = lastByName.get(c.full_name);
    if (!t) return '';
    return new Date(t.created_at).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit' });
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <View style={styles.headRow}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} hitSlop={8} accessibilityLabel="Back">
            <Ionicons name="arrow-back" size={26} color={colors.ink} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => { setReloading(true); load(); }}
            style={styles.reloadBtn}
            hitSlop={8}
            accessibilityLabel="Reload contacts"
          >
            <Ionicons name="refresh-outline" size={24} color={colors.ink} />
          </TouchableOpacity>
        </View>
        <Text style={styles.title}>Send Money</Text>
        <Text style={styles.subtitle}>to any mobile number</Text>
      </View>

      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={22} color={colors.ink} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search any contact / name"
          placeholderTextColor={colors.greyMuted}
          value={q}
          onChangeText={search}
          autoCapitalize="none"
          returnKeyType="search"
        />
      </View>

      <Text style={styles.sectionLabel}>CONTACTS</Text>

      {loading || reloading ? (
        <Text style={styles.empty}>Loading contacts…</Text>
      ) : (
        <FlatList
          data={contacts}
          keyExtractor={(c) => c.phone}
          contentContainerStyle={{ paddingBottom: 110 }}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={<Text style={styles.empty}>No contacts found. Search a phone number to invite someone.</Text>}
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.row} onPress={() => openForm(item)} activeOpacity={0.7}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials(item.full_name)}</Text>
              </View>
              <View style={styles.rowMid}>
                <Text style={styles.rowName} numberOfLines={1}>{item.full_name}</Text>
                <Text style={styles.rowSub} numberOfLines={1}>{subtitleFor(item)}</Text>
              </View>
              <Text style={styles.rowDate}>{dateFor(item)}</Text>
            </TouchableOpacity>
          )}
        />
      )}

      <TouchableOpacity style={styles.fab} onPress={() => openForm()} activeOpacity={0.85}>
        <Ionicons name="add" size={24} color="#fff" />
        <Text style={styles.fabText}>New Payment</Text>
      </TouchableOpacity>

      {/* Payment form sheet */}
      <Modal visible={formOpen} animationType="slide" onRequestClose={closeForm}>
        <View style={styles.sheet}>
          {success ? (
            <PaymentSuccess
              txn={success}
              onDone={done}
              onViewDetails={() => { setFormOpen(false); router.replace({ pathname: '/transaction-detail', params: { id: String(success.id) } } as never); }}
            />
          ) : (
            <ScrollView contentContainerStyle={styles.sheetContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <View style={styles.sheetHead}>
                <TouchableOpacity onPress={closeForm} style={styles.closeBtn} hitSlop={8} accessibilityLabel="Close">
                  <Ionicons name="close" size={26} color={colors.ink} />
                </TouchableOpacity>
                <Text style={styles.sheetTitle}>Send money</Text>
                <Text style={styles.sheetSub}>Fast payments. Fraud protection built in.</Text>
              </View>
              {payeeName ? (
                <View style={styles.payee}>
                  <Text style={styles.payeeLabel}>Paying</Text>
                  <Text style={styles.payeeName}>{payeeName}</Text>
                </View>
              ) : null}
              <Text style={styles.label}>Pay to (phone or UPI ID)</Text>
              <PillInput placeholder="e.g. +919876543210 or name@safepay" value={to} onChangeText={setTo} autoCapitalize="none" style={styles.input} />
              <Text style={styles.hint}>Not on SafePay yet? No problem — the money waits safely in their wallet until they join.</Text>
              <Text style={styles.label}>Amount (₹)</Text>
              <PillInput placeholder="0" keyboardType="decimal-pad" value={amount} onChangeText={setAmount} style={[styles.input, styles.amountInput]} />
              {balance != null ? <Text style={styles.balance}>Wallet balance: {formatINR(balance)}</Text> : null}
              <Text style={styles.label}>Note (optional)</Text>
              <PillInput placeholder="What's this for?" value={note} onChangeText={setNote} style={styles.input} />
              <PrimaryButton title="Pay now" onPress={startPay} loading={sending} style={styles.payBtn} />
            </ScrollView>
          )}
          <Modal visible={pinOpen} animationType="slide" transparent>
            <View style={styles.pinWrap}>
              <View style={styles.pinSheet}>
                <Text style={styles.pinTitle}>Enter UPI PIN</Text>
                <Text style={styles.pinSub}>
                  Confirm payment of {formatINR(parseFloat(amount) || 0)} to {to.trim() || 'payee'}
                </Text>
                <PinPad onComplete={confirmPin} confirmLabel="Pay" />
                <TextButton title="Cancel" onPress={() => setPinOpen(false)} />
              </View>
            </View>
          </Modal>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.white, paddingHorizontal: spacing.screen },
  head: { paddingTop: 60, marginBottom: 20 },
  headRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  backBtn: { width: 44, height: 44, justifyContent: 'center', marginLeft: -12 },
  reloadBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 30, fontWeight: '800', color: colors.ink, fontFamily: fontFamily.extrabold, letterSpacing: -0.5 },
  subtitle: { fontSize: 16, color: colors.greyMuted, marginTop: 6, fontFamily: fontFamily.regular },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.lavender,
    borderRadius: 999,
    height: 56,
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  searchInput: { flex: 1, fontSize: 16, color: colors.ink, fontFamily: fontFamily.regular },
  sectionLabel: { fontSize: 13, fontWeight: '600', color: colors.greyMuted, letterSpacing: 1.5, marginBottom: 8, fontFamily: fontFamily.semibold },
  empty: { fontSize: 14, color: colors.greyMuted, textAlign: 'center', marginTop: spacing.xl, fontFamily: fontFamily.regular },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14 },
  avatar: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.lavender, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 17, fontWeight: '700', color: colors.purple, fontFamily: fontFamily.bold },
  rowMid: { flex: 1, marginLeft: 14 },
  rowName: { fontSize: 16, fontWeight: '600', color: colors.ink, fontFamily: fontFamily.semibold },
  rowSub: { fontSize: 13, color: colors.greyMuted, marginTop: 3, fontFamily: fontFamily.regular },
  rowDate: { fontSize: 13, color: colors.greyMuted, fontFamily: fontFamily.regular },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 28,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.purple,
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 20,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  fabText: { color: '#fff', fontSize: 16, fontWeight: '700', fontFamily: fontFamily.bold },
  sheet: { flex: 1, backgroundColor: colors.white },
  sheetContent: { paddingHorizontal: spacing.screen, paddingTop: 60, paddingBottom: spacing.xl },
  sheetHead: { marginBottom: spacing.md },
  closeBtn: { width: 44, height: 44, justifyContent: 'center', marginLeft: -12, marginBottom: 4 },
  sheetTitle: { fontSize: 28, fontWeight: '800', color: colors.ink, fontFamily: fontFamily.extrabold, letterSpacing: -0.5 },
  sheetSub: { fontSize: 16, color: colors.greyMuted, marginTop: 6, fontFamily: fontFamily.regular },
  payee: { backgroundColor: colors.lavender, borderRadius: 12, padding: 12, marginBottom: 6 },
  payeeLabel: { fontSize: 12, color: colors.greyMuted, fontFamily: fontFamily.regular },
  payeeName: { fontSize: 16, fontWeight: '600', color: colors.ink, marginTop: 2, fontFamily: fontFamily.semibold },
  label: { fontSize: 13, fontWeight: '600', color: colors.greyMuted, marginTop: 14, marginBottom: 6, fontFamily: fontFamily.semibold },
  hint: { fontSize: 12, color: colors.greyMuted, marginTop: 6, lineHeight: 17, fontFamily: fontFamily.regular },
  input: { backgroundColor: colors.lavender, borderColor: colors.lavender },
  amountInput: { fontSize: 28, fontWeight: '700', fontFamily: fontFamily.bold },
  balance: { fontSize: 14, color: colors.greyMuted, marginTop: 6, fontFamily: fontFamily.regular },
  payBtn: { backgroundColor: colors.purple, marginTop: spacing.sm },
  pinWrap: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  pinSheet: { backgroundColor: colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: spacing.screen, paddingBottom: spacing.xl },
  pinTitle: { fontSize: 21, fontWeight: '700', color: colors.ink, textAlign: 'center', fontFamily: fontFamily.bold },
  pinSub: { fontSize: 14, color: colors.greyMuted, textAlign: 'center', marginTop: 4, marginBottom: 8, fontFamily: fontFamily.regular },
});
