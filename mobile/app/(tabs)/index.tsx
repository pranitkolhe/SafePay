import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import BalanceCard from '../../src/components/BalanceCard';
import TransactionRow from '../../src/components/TransactionRow';
import { apiErrorMessage, getBalance, getMe, listTransactions, Transaction, User } from '../../src/services/api';
import { colors } from '../../src/theme';

const QUICK = [
  { key: 'send', label: 'Send', icon: 'arrow-up-outline', route: '/send-money' },
  { key: 'scan', label: 'Scan', icon: 'scan-outline', route: '/(tabs)/scan' },
  { key: 'request', label: 'Request', icon: 'hand-left-outline', route: '/request-money' },
  { key: 'bills', label: 'Bills', icon: 'receipt-outline', route: '/bills' },
] as const;

export default function HomeScreen() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [txns, setTxns] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [me, wallet, recent] = await Promise.all([getMe(), getBalance(), listTransactions({ limit: 8 })]);
      setUser(me); setBalance(wallet.balance); setTxns(recent);
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setLoading(false); setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>;
  }
  if (error && !user) {
    return (
      <View style={styles.center}>
        <Ionicons name="cloud-offline-outline" size={48} color={colors.muted} />
        <Text style={styles.errorTitle}>Could not load SafePay</Text>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity onPress={() => { setLoading(true); load(); }} style={styles.retry}><Text style={styles.retryText}>Try again</Text></TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.wrap}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
    >
      <View style={styles.topRow}>
        <Text style={styles.hello}>SafePay</Text>
        <TouchableOpacity onPress={() => router.push('/notifications')}>
          <Ionicons name="notifications-outline" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>
      <BalanceCard balance={balance} name={user?.full_name ?? ''} onAddMoney={() => router.push('/add-money')} onMyQr={() => router.push('/my-qr')} />
      <View style={styles.quickRow}>
        {QUICK.map((q) => (
          <TouchableOpacity key={q.key} style={styles.quick} onPress={() => router.push(q.route as never)}>
            <View style={styles.quickIcon}><Ionicons name={q.icon} size={22} color={colors.primary} /></View>
            <Text style={styles.quickLabel}>{q.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>Recent transactions</Text>
        <TouchableOpacity onPress={() => router.push('/(tabs)/history')}><Text style={styles.seeAll}>See all</Text></TouchableOpacity>
      </View>
      <View style={styles.card}>
        {txns.length === 0 ? (
          <Text style={styles.empty}>No transactions yet. Send your first payment to get started.</Text>
        ) : (
          txns.map((t) => (
            <TransactionRow key={t.id} txn={t} meId={user?.id ?? 0} onPress={() => router.push({ pathname: '/transaction-detail', params: { id: String(t.id) } } as never)} />
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.background },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 48, marginBottom: 14 },
  hello: { fontSize: 24, fontWeight: '800', color: colors.text },
  quickRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 18 },
  quick: { alignItems: 'center', flex: 1 },
  quickIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, elevation: 2 },
  quickLabel: { marginTop: 6, fontSize: 12, fontWeight: '600', color: colors.text },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: colors.text },
  seeAll: { color: colors.primary, fontWeight: '600' },
  card: { backgroundColor: colors.card, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 4 },
  empty: { color: colors.muted, textAlign: 'center', paddingVertical: 24 },
  errorTitle: { fontSize: 18, fontWeight: '700', marginTop: 12, color: colors.text },
  errorText: { color: colors.muted, textAlign: 'center', marginTop: 6 },
  retry: { marginTop: 16, backgroundColor: colors.primary, paddingVertical: 10, paddingHorizontal: 22, borderRadius: 20 },
  retryText: { color: '#fff', fontWeight: '700' },
});
