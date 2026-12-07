import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { apiErrorMessage, listNotifications, markNotificationRead, NotificationItem } from '../src/services/api';
import { colors } from '../src/theme';
import { formatDate } from '../src/utils/format';

export default function NotificationsScreen() {
  const router = useRouter();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setItems(await listNotifications());
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally { setLoading(false); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const open = async (n: NotificationItem) => {
    if (!n.is_read) {
      await markNotificationRead(n.id).catch(() => undefined);
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
    }
    if (n.transaction_id) {
      if (n.type === 'verification') {
        router.push({ pathname: '/verify-payment', params: { id: String(n.transaction_id) } } as never);
      } else {
        router.push({ pathname: '/transaction-detail', params: { id: String(n.transaction_id) } } as never);
      }
    }
  };

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>;

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Notifications</Text>
      {error ? <Text style={styles.error}>{error}</Text> : items.length === 0 ? (
        <Text style={styles.empty}>No notifications yet. Payment and fraud alerts will appear here.</Text>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(n) => String(n.id)}
          renderItem={({ item }) => (
            <TouchableOpacity onPress={() => open(item)} style={[styles.card, !item.is_read && styles.unread]}>
              <Text style={styles.cardTitle}>{item.title}</Text>
              <Text style={styles.cardBody}>{item.body}</Text>
              <Text style={styles.cardDate}>{formatDate(item.created_at)}</Text>
            </TouchableOpacity>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.background, padding: 20, paddingTop: 64 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  title: { fontSize: 24, fontWeight: '800', color: colors.text, marginBottom: 14 },
  card: { backgroundColor: colors.card, borderRadius: 14, padding: 15, marginBottom: 10, borderWidth: 1, borderColor: colors.border },
  unread: { borderColor: colors.primary, borderLeftWidth: 4 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  cardBody: { color: colors.muted, marginTop: 4, fontSize: 14 },
  cardDate: { color: colors.muted, fontSize: 11, marginTop: 6 },
  empty: { color: colors.muted, textAlign: 'center', marginTop: 40 },
  error: { color: colors.danger, textAlign: 'center', marginTop: 40 },
});
