import { Ionicons } from '@expo/vector-icons';
import { Tabs, useRouter } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors, fontFamily } from '../../src/theme';

/** Bottom navigation — white bar, thin top border. Order: Home, Contacts,
 * centre raised purple Scan button, Security, Activity. Active tab is
 * purple with a filled icon and bold label; inactive tabs are grey.
 * Profile is reached from the Home header avatar (and stays a tab route
 * for deep links, but has no tab button). Scan opens the existing QR
 * scan screen. */
const TAB_META: Record<string, { label: string; icon: string; iconFilled: string }> = {
  index: { label: 'Home', icon: 'home-outline', iconFilled: 'home' },
  contacts: { label: 'Contacts', icon: 'people-outline', iconFilled: 'people' },
  security: { label: 'Security', icon: 'shield-checkmark-outline', iconFilled: 'shield-checkmark' },
  activity: { label: 'Activity', icon: 'receipt-outline', iconFilled: 'receipt' },
};

const ORDER = ['index', 'contacts', 'scan', 'security', 'activity'];

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <SafePayTabBar {...props} />}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="contacts" />
      <Tabs.Screen name="activity" />
      <Tabs.Screen name="security" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}

function SafePayTabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const router = useRouter();
  const routeByName = new Map(state.routes.map((r) => [r.name, r]));

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]}>
      {ORDER.map((name) => {
        if (name === 'scan') {
          return (
            <View key="scan" style={styles.slot}>
              <TouchableOpacity
                style={styles.scanBtn}
                onPress={() => router.push('/scan')}
                accessibilityLabel="Scan and pay"
                activeOpacity={0.85}
              >
                <Ionicons name="scan-outline" size={28} color="#fff" />
              </TouchableOpacity>
            </View>
          );
        }
        const route = routeByName.get(name);
        if (!route) return null;
        const meta = TAB_META[name];
        const index = state.routes.indexOf(route);
        const focused = state.index === index;
        const color = focused ? colors.purple : colors.greyMuted;
        const onPress = () => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigateToTab(route.key);
        };
        const onLongPress = () => emitter.emit({ type: 'tabLongPress', target: route.key });
        return (
          <TouchableOpacity
            key={route.key}
            style={styles.slot}
            onPress={onPress}
            onLongPress={onLongPress}
            accessibilityRole="button"
            accessibilityState={focused ? { selected: true } : {}}
            accessibilityLabel={descriptors[route.key]?.options.title ?? meta.label}
          >
            <Ionicons name={(focused ? meta.iconFilled : meta.icon) as never} size={26} color={color} />
            <Text style={[styles.label, focused && styles.labelActive]}>{meta.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.hairline2,
    paddingTop: 8,
  },
  slot: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 12, color: colors.greyMuted, marginTop: 3, fontFamily: fontFamily.regular },
  labelActive: { color: colors.purple, fontWeight: '700', fontFamily: fontFamily.bold },
  scanBtn: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.purple,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -26,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
});
