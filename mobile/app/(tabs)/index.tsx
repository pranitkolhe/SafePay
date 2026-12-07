import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { apiErrorMessage, getBalance, getMe, listNotifications, listTransactions, User } from '../../src/services/api';
import { colors, fontFamily, spacing } from '../../src/theme';
import { formatINR, initials } from '../../src/utils/format';
import { TextButton } from '../../src/components/ui';

/** Home — front page in the PhonePe-style reference layout (design only;
 * SafePay name, colours and real SafePay data throughout).
 *
 * Warm amber header band: profile avatar (opens Profile) top-left, help
 * icon (opens Notifications) top-right, wallet balance below. Then
 * "Money Transfers" with four large purple circular actions, a horizontal
 * promo strip built only from real SafePay features (protection status,
 * refer), and a "Recharge & Bills" grid of SafePay's real bill
 * categories, all opening the existing bills screen. No gradients,
 * no pink, no fake data. */
export default function HomeScreen() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [balance, setBalance] = useState<number | null>(null);
  const [unread, setUnread] = useState(0);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [me, wallet, notes, held] = await Promise.all([
        getMe(),
        getBalance(),
        listNotifications().catch(() => []),
        listTransactions({ status: 'pending', limit: 20 }).catch(() => []),
      ]);
      setUser(me);
      setBalance(wallet.balance);
      setUnread(notes.filter((n) => !n.is_read).length);
      setPendingCount(held.length);
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.purple} />
      </View>
    );
  }
  if (error && !user) {
    return (
      <View style={styles.center}>
        <Ionicons name="cloud-offline-outline" size={48} color={colors.greyMuted} />
        <Text style={styles.errorTitle}>Could not load SafePay</Text>
        <Text style={styles.errorText}>{error}</Text>
        <TextButton title="Try again" onPress={() => { setLoading(true); load(); }} />
      </View>
    );
  }

  const firstName = (user?.full_name ?? '').split(' ')[0] || 'there';

  return (
    <ScrollView
      style={styles.wrap}
      contentContainerStyle={{ paddingBottom: spacing.xl }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.purple} />}
      showsVerticalScrollIndicator={false}
    >
      {/* Amber header band */}
      <View style={styles.band}>
        <View style={styles.bandRow}>
          <TouchableOpacity
            onPress={() => router.push('/(tabs)/profile')}
            style={styles.avatar}
            accessibilityLabel="Open profile"
            hitSlop={8}
          >
            <Text style={styles.avatarText}>{initials(user?.full_name ?? 'S')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.push('/notifications')}
            style={styles.helpBtn}
            accessibilityLabel="Open notifications"
            hitSlop={8}
          >
            <Ionicons name="help" size={24} color={colors.purple} />
            {unread > 0 ? <View style={styles.helpDot} /> : null}
          </TouchableOpacity>
        </View>
        <TouchableOpacity onPress={() => router.push('/add-money')} activeOpacity={0.7}>
          <Text style={styles.greeting}>Hello, {firstName}</Text>
          <Text style={styles.balanceLabel}>Wallet Balance</Text>
          <Text style={styles.balance}>{balance != null ? formatINR(balance) : '—'}</Text>
        </TouchableOpacity>
      </View>

      {/* Money Transfers */}
      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>Money Transfers</Text>
          <TouchableOpacity
            style={styles.referPill}
            onPress={() => router.push('/(tabs)/contacts')}
            hitSlop={8}
          >
            <Text style={styles.referRupee}>₹</Text>
            <Text style={styles.referText}>Refer</Text>
            <Ionicons name="arrow-forward" size={14} color={colors.ink} />
          </TouchableOpacity>
        </View>
        <View style={styles.transferRow}>
          <TransferAction
            lines={['To Mobile', 'Number']}
            onPress={() => router.push('/send-money')}
          >
            <Ionicons name="call-outline" size={30} color="#fff" />
          </TransferAction>
          <TransferAction
            lines={['To Bank &', 'Self A/c']}
            onPress={() => router.push({ pathname: '/send-money', params: { openForm: '1' } } as never)}
          >
            <Ionicons name="business-outline" size={30} color="#fff" />
          </TransferAction>
          <TransferAction
            lines={['SafePay', 'Wallet']}
            onPress={() => router.push('/add-money')}
          >
            <Ionicons name="wallet-outline" size={30} color="#fff" />
          </TransferAction>
          <TransferAction
            lines={['Check', 'Balance']}
            onPress={() => router.push('/add-money')}
          >
            <Text style={styles.rupeeIcon}>₹</Text>
          </TransferAction>
        </View>
      </View>

      {/* Promo strip — only real SafePay features */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.promoStrip}
      >
        <TouchableOpacity style={[styles.promoCard, styles.promoLavender]} onPress={() => router.push('/(tabs)/security')}>
          <Ionicons name="shield-checkmark" size={26} color={colors.purple} />
          <View style={styles.promoText}>
            <Text style={styles.promoTitle}>Protection is on</Text>
            <Text style={styles.promoSub} numberOfLines={2}>
              {pendingCount > 0
                ? `${pendingCount} payment${pendingCount === 1 ? '' : 's'} waiting for your check`
                : 'No payments waiting for verification'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.greyMuted} />
        </TouchableOpacity>
        <TouchableOpacity style={[styles.promoCard, styles.promoAmber]} onPress={() => router.push('/(tabs)/contacts')}>
          <Ionicons name="gift" size={26} color={colors.purple} />
          <View style={styles.promoText}>
            <Text style={styles.promoTitle}>Refer SafePay</Text>
            <Text style={styles.promoSub} numberOfLines={2}>Invite friends to join SafePay</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.greyMuted} />
        </TouchableOpacity>
      </ScrollView>

      {/* Recharge & Bills — SafePay's real bill categories */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Recharge &amp; Bills</Text>
        <View style={styles.billGrid}>
          <BillTile
            label="Mobile Recharge"
            icon={<Ionicons name="phone-portrait-outline" size={30} color={colors.purple} />}
            onPress={() => router.push('/bills')}
          />
          <BillTile
            label="Electricity Bill"
            icon={<Ionicons name="bulb-outline" size={30} color={colors.warning} />}
            onPress={() => router.push('/bills')}
          />
          <BillTile
            label="DTH"
            icon={<Ionicons name="tv-outline" size={30} color={colors.iconBlue} />}
            onPress={() => router.push('/bills')}
          />
          <BillTile
            label="Broadband"
            icon={<Ionicons name="wifi-outline" size={30} color={colors.success} />}
            onPress={() => router.push('/bills')}
          />
        </View>
      </View>
    </ScrollView>
  );
}

function TransferAction({ lines, onPress, children }: { lines: string[]; onPress: () => void; children: React.ReactNode }) {
  return (
    <TouchableOpacity style={styles.transfer} onPress={onPress} activeOpacity={0.8}>
      <View style={styles.transferCircle}>{children}</View>
      <Text style={styles.transferLabel}>{lines.join('\n')}</Text>
    </TouchableOpacity>
  );
}

function BillTile({ label, icon, onPress }: { label: string; icon: React.ReactNode; onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.billTile} onPress={onPress} activeOpacity={0.8}>
      <View style={styles.billIcon}>{icon}</View>
      <Text style={styles.billLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.white },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.md, backgroundColor: colors.white },
  errorTitle: { fontSize: 21, fontWeight: '700', color: colors.ink, marginTop: 12, fontFamily: fontFamily.bold },
  errorText: { fontSize: 14, color: colors.greyMuted, textAlign: 'center', marginTop: 6, fontFamily: fontFamily.regular },
  band: {
    backgroundColor: colors.amber,
    paddingHorizontal: spacing.screen,
    paddingTop: 60,
    paddingBottom: 28,
  },
  bandRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.white,
  },
  avatarText: { fontSize: 18, fontWeight: '700', color: colors.purple, fontFamily: fontFamily.bold },
  helpBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  helpDot: { position: 'absolute', top: 8, right: 8, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.purple },
  greeting: { fontSize: 17, fontWeight: '600', color: colors.ink, fontFamily: fontFamily.semibold },
  balanceLabel: { fontSize: 13, fontWeight: '600', color: colors.greyMuted, marginTop: 14, fontFamily: fontFamily.semibold },
  balance: { fontSize: 34, fontWeight: '800', color: colors.ink, marginTop: 2, fontFamily: fontFamily.extrabold, letterSpacing: -0.5 },
  section: { paddingHorizontal: spacing.screen, marginTop: 28 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  sectionTitle: { fontSize: 20, fontWeight: '800', color: colors.ink, fontFamily: fontFamily.extrabold, letterSpacing: -0.3 },
  referPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.amberSoft,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  referRupee: { fontSize: 15, fontWeight: '800', color: colors.purple, fontFamily: fontFamily.extrabold },
  referText: { fontSize: 14, fontWeight: '600', color: colors.ink, fontFamily: fontFamily.semibold },
  transferRow: { flexDirection: 'row', justifyContent: 'space-between' },
  transfer: { alignItems: 'center', width: '23%' },
  transferCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.purple,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rupeeIcon: { fontSize: 30, fontWeight: '800', color: '#fff', fontFamily: fontFamily.extrabold },
  transferLabel: { marginTop: 10, fontSize: 13, fontWeight: '600', color: colors.ink, textAlign: 'center', lineHeight: 17, fontFamily: fontFamily.semibold },
  promoStrip: { paddingLeft: spacing.screen, paddingRight: spacing.screen, gap: 12, marginTop: 28 },
  promoCard: {
    width: 272,
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  promoLavender: { backgroundColor: colors.lavender },
  promoAmber: { backgroundColor: colors.amberSoft },
  promoText: { flex: 1 },
  promoTitle: { fontSize: 15, fontWeight: '700', color: colors.ink, fontFamily: fontFamily.bold },
  promoSub: { fontSize: 13, color: colors.greyMuted, marginTop: 3, lineHeight: 17, fontFamily: fontFamily.regular },
  billGrid: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 20 },
  billTile: { alignItems: 'center', width: '23%' },
  billIcon: {
    width: 72,
    height: 72,
    borderRadius: 16,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.hairline2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  billLabel: { marginTop: 10, fontSize: 12, fontWeight: '600', color: colors.ink, textAlign: 'center', lineHeight: 16, fontFamily: fontFamily.semibold },
});
