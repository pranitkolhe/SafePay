import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Card, Screen, SectionTitle } from '../src/components/ui';
import { apiErrorMessage, listNotifications, markNotificationRead, NotificationItem } from '../src/services/api';
import { colors, spacing, type } from '../src/theme';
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
    } finally {
      setLoading(false);
    }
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

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.action} />
      </View>
    );
  }

  return (
    <Screen>
      <View style={styles.head}>
        <SectionTitle>Notifications</SectionTitle>
      </View>
      {error ? (
        <Text style={styles.error}>{error}</Text>
      ) : items.length === 0 ? (
        <Text style={styles.empty}>No notifications yet. Payment and fraud alerts will appear here.</Text>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(n) => String(n.id)}
          contentContainerStyle={{ paddingBottom: spacing.xl }}
          renderItem={({ item }) => (
            <TouchableOpacity onPress={() => open(item)}>
              <Card style={[styles.card, !item.is_read && styles.unread]}>
                <Text style={[styles.cardTitle, !item.is_read && styles.unreadTitle]}>{item.title}</Text>
                <Text style={styles.cardBody}>{item.body}</Text>
                <Text style={styles.cardDate}>{formatDate(item.created_at)}</Text>
              </Card>
            </TouchableOpacity>
          )}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.parchment },
  head: { paddingTop: 64, marginBottom: spacing.sm },
  card: { marginBottom: 10 },
  unread: { borderColor: colors.focus, borderWidth: 2 },
  cardTitle: { fontSize: 15, fontWeight: '400', color: colors.ink, fontFamily: 'Inter_400Regular' },
  unreadTitle: { fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  cardBody: { ...type.caption, color: colors.muted, marginTop: 4, lineHeight: 20 },
  cardDate: { ...type.fine, marginTop: 6 },
  empty: { ...type.caption, color: colors.muted, textAlign: 'center', marginTop: spacing.xl },
  error: { color: colors.danger, textAlign: 'center', marginTop: spacing.xl },
});
