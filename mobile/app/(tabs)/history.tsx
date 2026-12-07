import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import TransactionRow from '../../src/components/TransactionRow';
import { apiErrorMessage, getMe, listTransactions, Transaction } from '../../src/services/api';
import { colors } from '../../src/theme';

const FILTERS = [
  { key: '', label: 'All' },
  { key: 'send', label: 'Sent' },
  { key: 'add_money', label: 'Added' },
  { key: 'bill', label: 'Bills' },
  { key: 'recharge', label: 'Recharge' },
];

export default function HistoryScreen() {
  const router = useRouter();
  const [meId, setMeId] = useState(0);
  const [txns, setTxns] = useState<Transaction[]>([]);
  const [filter, setFilter] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [me, rows] = await Promise.all([getMe(), listTransactions({ type: filter || undefined, search: search || undefined, limit: 100 })]);
      setMeId(me.id); setTxns(rows);
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [filter, search]);

  useFocusEffect(useCallback(() => { setLoading(true); load(); }, [load]));

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>History</Text>
      <TextInput style={styles.search} placeholder="Search transactions…" value={search} onChangeText={setSearch} onSubmitEditing={load} returnKeyType="search" />
      <View style={styles.filters}>
        {FILTERS.map((f) => (
          <TouchableOpacity key={f.key} onPress={() => setFilter(f.key)} style={[styles.chip, filter === f.key && styles.chipActive]}>
            <Text style={[styles.chipText, filter === f.key && styles.chipTextActive]}>{f.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      {loading ? (
        <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
      ) : error ? (
        <Text style={styles.error}>{error}</Text>
      ) : txns.length === 0 ? (
        <Text style={styles.empty}>No transactions match.</Text>
      ) : (
        <FlatList
          data={txns}
          keyExtractor={(t) => String(t.id)}
          renderItem={({ item }) => (
            <TransactionRow txn={item} meId={meId} onPress={() => router.push({ pathname: '/transaction-detail', params: { id: String(item.id) } } as never)} />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.background, padding: 20, paddingTop: 64 },
  title: { fontSize: 24, fontWeight: '800', color: colors.text, marginBottom: 12 },
  search: { backgroundColor: colors.card, borderRadius: 12, padding: 13, fontSize: 15, borderWidth: 1, borderColor: colors.border, marginBottom: 12 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: { paddingVertical: 7, paddingHorizontal: 14, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.text, fontWeight: '600', fontSize: 13 },
  chipTextActive: { color: '#fff' },
  empty: { color: colors.muted, textAlign: 'center', marginTop: 40 },
  error: { color: colors.danger, textAlign: 'center', marginTop: 40 },
});
