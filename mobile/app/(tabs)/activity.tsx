import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, SectionList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { apiErrorMessage, getMe, listTransactions, Transaction } from '../../src/services/api';
import { colors, fontFamily, spacing, type } from '../../src/theme';
import { formatINR } from '../../src/utils/format';

const FILTERS = [
  { key: '', label: 'All' },
  { key: 'send', label: 'Sent' },
  { key: 'add_money', label: 'Added' },
  { key: 'bill', label: 'Bills' },
  { key: 'recharge', label: 'Recharge' },
] as const;

interface MonthSection {
  key: string;
  label: string;
  totalOut: number;
  data: Transaction[];
}

/** Activity — restyled to the PhonePe-style History reference (design
 * only; SafePay name and real SafePay data throughout).
 *
 * Pale lavender search bar with a filter affordance wired to the
 * existing search and type filters, a month summary row with the real
 * outgoing total for that month (tap to collapse/expand), and
 * transaction rows with circular arrow icons (up-right sent, down-left
 * received), "Paid to"/"Received from" grey labels, bold names, black
 * amounts for sent and green "+ ₹" for received. No "My Statements"
 * button — SafePay has no statements feature. */
export default function ActivityScreen() {
  const router = useRouter();
  const [meId, setMeId] = useState(0);
  const [txns, setTxns] = useState<Transaction[]>([]);
  const [filter, setFilter] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [me, rows] = await Promise.all([
        getMe(),
        listTransactions({ type: filter || undefined, search: appliedSearch || undefined, limit: 100 }),
      ]);
      setMeId(me.id);
      setTxns(rows);
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [filter, appliedSearch]);

  useFocusEffect(useCallback(() => { setLoading(true); load(); }, [load]));

  // Debounced search: typing no longer fires an API call per keystroke.
  const onSearchChange = (text: string) => {
    setSearch(text);
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(() => setAppliedSearch(text.trim()), 500);
  };
  useEffect(() => () => { if (debounce.current) clearTimeout(debounce.current); }, []);

  const sections = useMemo<MonthSection[]>(() => {
    const byMonth = new Map<string, MonthSection>();
    for (const t of txns) {
      const d = new Date(t.created_at);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      let s = byMonth.get(key);
      if (!s) {
        s = {
          key,
          label: d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
          totalOut: 0,
          data: [],
        };
        byMonth.set(key, s);
      }
      s.data.push(t);
      if (t.sender_id === meId && t.status === 'success' && (t.type === 'send' || t.type === 'bill' || t.type === 'recharge')) {
        s.totalOut += t.amount;
      }
    }
    return [...byMonth.values()];
  }, [txns, meId]);

  const visibleSections = sections.map((s) => (collapsed.has(s.key) ? { ...s, data: [] } : s));

  const toggleMonth = (key: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Activity</Text>
      <View style={styles.searchBar}>
        <Ionicons name="search-outline" size={22} color={colors.ink} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search"
          placeholderTextColor={colors.greyMuted}
          value={search}
          onChangeText={onSearchChange}
          returnKeyType="search"
        />
        <View style={styles.searchDivider} />
        <TouchableOpacity
          onPress={() => setFiltersOpen((v) => !v)}
          hitSlop={8}
          accessibilityLabel="Toggle filters"
        >
          <Ionicons name="options-outline" size={22} color={filter ? colors.purple : colors.ink} />
        </TouchableOpacity>
      </View>
      {filtersOpen || filter !== '' ? (
        <View style={styles.filters}>
          {FILTERS.map((f) => (
            <TouchableOpacity
              key={f.key}
              onPress={() => setFilter(f.key)}
              style={[styles.chip, filter === f.key && styles.chipSelected]}
            >
              <Text style={[styles.chipText, filter === f.key && styles.chipTextSelected]}>{f.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
      {loading ? (
        <ActivityIndicator size="large" color={colors.purple} style={{ marginTop: spacing.xl }} />
      ) : error ? (
        <Text style={styles.error}>{error}</Text>
      ) : txns.length === 0 ? (
        <Text style={styles.empty}>No transactions match.</Text>
      ) : (
        <SectionList
          sections={visibleSections}
          keyExtractor={(t) => String(t.id)}
          contentContainerStyle={{ paddingBottom: spacing.xl }}
          showsVerticalScrollIndicator={false}
          renderSectionHeader={({ section }) => (
            <TouchableOpacity
              style={styles.monthRow}
              onPress={() => toggleMonth(section.key)}
              activeOpacity={0.7}
            >
              <Text style={styles.monthLabel}>{section.label}</Text>
              <View style={styles.monthRight}>
                <Text style={styles.monthTotal}>{formatINR(section.totalOut)}</Text>
                <Ionicons
                  name={collapsed.has(section.key) ? 'chevron-down' : 'chevron-up'}
                  size={18}
                  color={colors.greyMuted}
                />
              </View>
            </TouchableOpacity>
          )}
          renderItem={({ item }) => (
            <ActivityRow
              txn={item}
              meId={meId}
              onPress={() => router.push({ pathname: '/transaction-detail', params: { id: String(item.id) } } as never)}
            />
          )}
        />
      )}
    </View>
  );
}

function ActivityRow({ txn, meId, onPress }: { txn: Transaction; meId: number; onPress: () => void }) {
  const isOut = txn.sender_id === meId && txn.receiver_id !== meId;
  const isAdd = txn.type === 'add_money';
  const isRequest = txn.type === 'request';
  const iRequested = isRequest && txn.sender_id === meId;
  const name = isOut
    ? txn.receiver_name ?? 'Unknown'
    : txn.sender_name ?? (isAdd ? 'Wallet Top-up' : 'Unknown');
  const label = isAdd
    ? 'Added to Wallet'
    : isRequest
      ? iRequested
        ? 'Requested from'
        : 'Payment requested'
      : isOut
        ? 'Paid to'
        : 'Received from';
  const amountText = isRequest ? formatINR(txn.amount) : isOut ? formatINR(txn.amount) : `+ ${formatINR(txn.amount)}`;
  const amountStyle = isRequest || isOut ? styles.amountOut : styles.amountIn;
  const walletLine = isAdd || !isOut ? 'Credited to Wallet' : 'Debited from Wallet';
  return (
    <TouchableOpacity style={styles.row} onPress={onPress} activeOpacity={0.7}>
      <View style={styles.iconCircle}>
        {isRequest ? (
          <Ionicons name="hand-left-outline" size={24} color={colors.ink} />
        ) : isOut ? (
          <Ionicons name="arrow-up-outline" size={24} color={colors.ink} style={styles.arrowUpRight} />
        ) : (
          <Ionicons name="arrow-down-outline" size={24} color={colors.ink} style={styles.arrowDownLeft} />
        )}
      </View>
      <View style={styles.rowMid}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowName} numberOfLines={1}>{name}</Text>
        <Text style={styles.rowDate}>{relativeDay(txn.created_at)}</Text>
        {txn.status === 'pending' ? (
          <Text style={styles.pending}>Waiting for verification</Text>
        ) : txn.status === 'failed' ? (
          <Text style={styles.failed}>Failed</Text>
        ) : null}
      </View>
      <View style={styles.rowRight}>
        <Text style={[styles.amount, amountStyle]}>{amountText}</Text>
        <Text style={styles.wallet}>{isRequest ? (txn.status === 'pending' ? 'Pending request' : 'Request') : walletLine}</Text>
      </View>
    </TouchableOpacity>
  );
}

function relativeDay(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((startOf(now) - startOf(d)) / 86400000);
  if (diff <= 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff < 7) return `${diff} days ago`;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.white, paddingHorizontal: spacing.screen },
  title: { fontSize: 30, fontWeight: '800', color: colors.ink, paddingTop: 60, marginBottom: 20, fontFamily: fontFamily.extrabold, letterSpacing: -0.5 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.lavender,
    borderRadius: 999,
    height: 56,
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  searchInput: { flex: 1, fontSize: 16, color: colors.ink, fontFamily: fontFamily.regular },
  searchDivider: { width: 1, height: 24, backgroundColor: colors.hairline2 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: {
    backgroundColor: colors.white,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.hairline2,
    paddingVertical: 9,
    paddingHorizontal: 18,
    minHeight: 44,
    justifyContent: 'center',
  },
  chipSelected: { borderWidth: 2, borderColor: colors.purple },
  chipText: { fontSize: 14, fontWeight: '400', color: colors.ink, fontFamily: fontFamily.regular },
  chipTextSelected: { color: colors.purple, fontWeight: '600', fontFamily: fontFamily.semibold },
  monthRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.white,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline2,
  },
  monthLabel: { fontSize: 16, color: colors.greyMuted, fontFamily: fontFamily.regular },
  monthRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  monthTotal: { fontSize: 17, fontWeight: '700', color: colors.ink, fontFamily: fontFamily.bold },
  row: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: colors.hairline2 },
  iconCircle: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.iconBg, alignItems: 'center', justifyContent: 'center' },
  arrowUpRight: { transform: [{ rotate: '45deg' }] },
  arrowDownLeft: { transform: [{ rotate: '-45deg' }] },
  rowMid: { flex: 1, marginLeft: 14 },
  rowLabel: { fontSize: 13, color: colors.greyMuted, fontFamily: fontFamily.regular },
  rowName: { fontSize: 16, fontWeight: '700', color: colors.ink, marginTop: 2, fontFamily: fontFamily.bold },
  rowDate: { fontSize: 13, color: colors.greyMuted, marginTop: 4, fontFamily: fontFamily.regular },
  pending: { fontSize: 12, color: colors.warning, marginTop: 4, fontWeight: '600', fontFamily: fontFamily.semibold },
  failed: { fontSize: 12, color: colors.danger, marginTop: 4, fontWeight: '600', fontFamily: fontFamily.semibold },
  rowRight: { alignItems: 'flex-end', marginLeft: 12 },
  amount: { fontSize: 16, fontWeight: '700', fontFamily: fontFamily.bold },
  amountOut: { color: colors.ink },
  amountIn: { color: colors.success },
  wallet: { fontSize: 12, color: colors.greyMuted, marginTop: 6, fontFamily: fontFamily.regular },
  empty: { ...type.caption, color: colors.greyMuted, textAlign: 'center', marginTop: spacing.xl },
  error: { color: colors.danger, textAlign: 'center', marginTop: spacing.xl },
});
