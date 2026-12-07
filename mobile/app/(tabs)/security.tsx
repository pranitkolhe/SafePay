import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Card, SectionTitle, StatusBadge } from '../../src/components/ui';
import {
  apiErrorMessage,
  getTransactionRisk,
  listFraudLabels,
  listTransactions,
  Transaction,
} from '../../src/services/api';
import { colors, radius, spacing, type } from '../../src/theme';
import { formatDate, formatINR } from '../../src/utils/format';

interface Decision {
  txn: Transaction;
  score: number | null;
  decision: string | null;
}

/** Security tab — protection status, payments waiting for verification,
 * and recent risk decisions. Uses only existing endpoints: the
 * transactions list, per-transaction risk, and the fraud-labels list. */
export default function SecurityScreen() {
  const router = useRouter();
  const [pending, setPending] = useState<Transaction[]>([]);
  const [decisions, setDecisions] = useState<Decision[]>([]);
  const [labelCount, setLabelCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [held, recent] = await Promise.all([
        listTransactions({ status: 'pending', limit: 20 }),
        listTransactions({ limit: 20 }),
      ]);
      setPending(held);
      const sends = recent.filter((t) => t.type === 'send').slice(0, 8);
      const assessed = await Promise.all(
        sends.map(async (t) => {
          try {
            const r = await getTransactionRisk(t.id);
            return { txn: t, score: r.risk_score, decision: r.decision };
          } catch {
            return { txn: t, score: null, decision: null };
          }
        }),
      );
      setDecisions(assessed);
      listFraudLabels()
        .then((labels) => setLabelCount(labels.length))
        .catch(() => setLabelCount(null));
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <ScrollView
      style={styles.wrap}
      contentContainerStyle={{ paddingHorizontal: spacing.screen, paddingTop: 64, paddingBottom: spacing.xl }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.action} />}
    >
      <SectionTitle>Security</SectionTitle>
      <Text style={styles.sub}>Behavioural checks run before every payment. Nothing moves until you confirm an unusual one.</Text>

      <View style={styles.statusTile}>
        <Ionicons name="shield-checkmark-outline" size={28} color="#fff" />
        <Text style={styles.statusTitle}>Protection is on</Text>
        <Text style={styles.statusText}>
          Every payment is checked against your usual amounts, hours, payees and places. A payment that doesn&apos;t match is held for your confirmation — never blocked automatically.
        </Text>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={colors.action} style={{ marginTop: spacing.xl }} />
      ) : error ? (
        <Text style={styles.error}>{error}</Text>
      ) : (
        <>
          <View style={styles.sectionHead}>
            <SectionTitle>Waiting for you</SectionTitle>
            {pending.length > 0 ? <StatusBadge label={`${pending.length} pending`} tone="warning" /> : null}
          </View>
          {pending.length === 0 ? (
            <Card>
              <Text style={styles.empty}>No payments are waiting for verification.</Text>
            </Card>
          ) : (
            pending.map((t) => (
              <TouchableOpacity
                key={t.id}
                onPress={() => router.push({ pathname: '/verify-payment', params: { id: String(t.id) } } as never)}
              >
                <Card style={styles.pendingCard}>
                  <View style={styles.pendingRow}>
                    <View>
                      <Text style={styles.pendingAmount}>{formatINR(t.amount)}</Text>
                      <Text style={styles.pendingMeta}>to {t.receiver_name ?? 'payee'} · {formatDate(t.created_at)}</Text>
                    </View>
                    <Text style={styles.review}>Review</Text>
                  </View>
                </Card>
              </TouchableOpacity>
            ))
          )}

          <View style={styles.sectionHead}>
            <SectionTitle>Recent decisions</SectionTitle>
          </View>
          <Card>
            {decisions.length === 0 ? (
              <Text style={styles.empty}>No payments checked yet.</Text>
            ) : (
              decisions.map((d, i) => (
                <View key={d.txn.id} style={[styles.decisionRow, i === decisions.length - 1 && styles.lastRow]}>
                  <View style={styles.decisionMid}>
                    <Text style={styles.decisionName}>{d.txn.receiver_name ?? 'Unknown'}</Text>
                    <Text style={styles.decisionMeta}>
                      {formatINR(d.txn.amount)} · {formatDate(d.txn.created_at)}
                    </Text>
                  </View>
                  {d.score == null ? (
                    <Text style={styles.noScore}>Not checked</Text>
                  ) : d.score >= 40 ? (
                    <StatusBadge label={`Held · ${Math.round(d.score)}/100`} tone="warning" />
                  ) : (
                    <StatusBadge label={`Allowed · ${Math.round(d.score)}/100`} tone="success" />
                  )}
                </View>
              ))
            )}
          </Card>

          <Card style={styles.infoCard}>
            <Text style={styles.infoTitle}>How your verdicts help</Text>
            <Text style={styles.infoText}>
              Every time you confirm or block a held payment, that verdict is recorded and used to train the fraud model, so it learns what is normal for you.
              {labelCount != null ? ` So far, ${labelCount} of your verdicts have been recorded.` : ''}
            </Text>
          </Card>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.parchment },
  sub: { ...type.caption, color: colors.muted, marginTop: 8, marginBottom: spacing.md },
  statusTile: { backgroundColor: colors.tile, borderRadius: radius.card, padding: spacing.card, marginBottom: spacing.lg },
  statusTitle: { ...type.section, color: '#fff', marginTop: 12 },
  statusText: { ...type.caption, color: colors.tileMuted, marginTop: 8, lineHeight: 20 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, marginTop: spacing.md },
  empty: { ...type.caption, color: colors.muted, textAlign: 'center', paddingVertical: 8 },
  error: { color: colors.danger, textAlign: 'center', marginTop: spacing.xl },
  pendingCard: { marginBottom: 10 },
  pendingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  pendingAmount: { fontSize: 17, fontWeight: '600', color: colors.ink, fontFamily: 'Inter_600SemiBold' },
  pendingMeta: { ...type.fine, marginTop: 4 },
  review: { color: colors.action, fontWeight: '600', fontSize: 15, fontFamily: 'Inter_600SemiBold' },
  decisionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.divider },
  lastRow: { borderBottomWidth: 0 },
  decisionMid: { flex: 1, marginRight: 12 },
  decisionName: { fontSize: 15, fontWeight: '600', color: colors.ink, fontFamily: 'Inter_600SemiBold' },
  decisionMeta: { ...type.fine, marginTop: 2 },
  noScore: { ...type.fine },
  infoCard: { marginTop: spacing.md },
  infoTitle: { fontSize: 15, fontWeight: '600', color: colors.ink, fontFamily: 'Inter_600SemiBold', marginBottom: 6 },
  infoText: { ...type.caption, color: colors.body, lineHeight: 20 },
});
