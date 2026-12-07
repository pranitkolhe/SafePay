import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Avatar, Card, PillInput, PrimaryButton, Screen, SectionTitle, TextButton } from '../../src/components/ui';
import { apiErrorMessage, getMe, logout, setUpiPin, updateProfile, User } from '../../src/services/api';
import { colors, spacing, type } from '../../src/theme';

export default function ProfileScreen() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [newPin, setNewPin] = useState('');
  const [currentPin, setCurrentPin] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const me = await getMe();
      setUser(me);
      setCity(me.city ?? '');
      setAddress(me.address ?? '');
    } catch (e) {
      Alert.alert('Could not load profile', apiErrorMessage(e));
    }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const saveProfile = async () => {
    setSaving(true);
    try {
      const updated = await updateProfile({ city: city || undefined, address: address || undefined });
      setUser(updated);
      Alert.alert('Saved', 'Your profile was updated.');
    } catch (e) {
      Alert.alert('Save failed', apiErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const savePin = async () => {
    const changing = !!user?.has_upi_pin;
    if (changing && !/^\d{4,6}$/.test(currentPin)) {
      Alert.alert('Current PIN', 'Enter your current UPI PIN first.');
      return;
    }
    if (!/^\d{4,6}$/.test(newPin)) {
      Alert.alert('UPI PIN', 'UPI PIN must be 4–6 digits.');
      return;
    }
    if (changing && currentPin === newPin) {
      Alert.alert('Same PIN', 'The new PIN must be different from the current one.');
      return;
    }
    try {
      await setUpiPin(newPin, changing ? currentPin : undefined);
      setNewPin('');
      setCurrentPin('');
      setUser((u) => (u ? { ...u, has_upi_pin: true } : u));
      Alert.alert(
        changing ? 'UPI PIN changed' : 'UPI PIN set',
        changing ? 'Your new PIN is active. You will need it for every payment.' : 'Your UPI PIN is ready. You will need it for every payment.',
      );
    } catch (e) {
      Alert.alert('Could not set PIN', apiErrorMessage(e));
    }
  };

  const signOut = async () => {
    await logout();
    router.replace('/(auth)/login');
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingTop: 64, paddingBottom: spacing.xl }} showsVerticalScrollIndicator={false}>
        <SectionTitle>Profile</SectionTitle>
        {user ? (
          <Card style={styles.identity}>
            <Avatar name={user.full_name} size={64} />
            <View style={styles.identityText}>
              <Text style={styles.name}>{user.full_name}</Text>
              <Text style={styles.meta}>{user.phone}</Text>
              <Text style={styles.meta}>{user.email}</Text>
              <Text style={styles.meta}>UPI ID: {user.upi_id}</Text>
              <Text style={styles.meta}>Member since {new Date(user.created_at).toLocaleDateString('en-IN')}</Text>
            </View>
          </Card>
        ) : null}

        <Text style={styles.section}>Details</Text>
        <PillInput placeholder="City" value={city} onChangeText={setCity} style={styles.input} />
        <PillInput placeholder="Address" value={address} onChangeText={setAddress} style={styles.input} />
        <PrimaryButton title="Save profile" onPress={saveProfile} loading={saving} />

        <Text style={styles.section}>UPI PIN</Text>
        <Text style={styles.hint}>
          {user?.has_upi_pin
            ? 'Change the PIN that confirms every payment. Your current PIN is required.'
            : 'Set the PIN that confirms every payment.'}
        </Text>
        {user?.has_upi_pin ? (
          <PillInput placeholder="Current UPI PIN" keyboardType="number-pad" secureTextEntry maxLength={6} value={currentPin} onChangeText={setCurrentPin} style={styles.input} />
        ) : null}
        <PillInput placeholder="New UPI PIN (4–6 digits)" keyboardType="number-pad" secureTextEntry maxLength={6} value={newPin} onChangeText={setNewPin} style={styles.input} />
        <PrimaryButton title={user?.has_upi_pin ? 'Change UPI PIN' : 'Set UPI PIN'} onPress={savePin} />

        <Text style={styles.section}>More</Text>
        <Card style={styles.links}>
          <TouchableOpacity onPress={() => router.push('/my-qr')} style={styles.rowBtn}>
            <Text style={styles.rowBtnText}>My QR code</Text>
            <Ionicons name="chevron-forward" size={20} color={colors.muted} />
          </TouchableOpacity>
          <View style={styles.rowDivider} />
          <TouchableOpacity onPress={() => router.push('/(tabs)/contacts')} style={styles.rowBtn}>
            <Text style={styles.rowBtnText}>Contacts & referrals</Text>
            <Ionicons name="chevron-forward" size={20} color={colors.muted} />
          </TouchableOpacity>
          <View style={styles.rowDivider} />
          <TouchableOpacity onPress={() => router.push('/(tabs)/security')} style={styles.rowBtn}>
            <Text style={styles.rowBtnText}>Security</Text>
            <Ionicons name="chevron-forward" size={20} color={colors.muted} />
          </TouchableOpacity>
        </Card>
        <TextButton title="Log out" danger onPress={signOut} style={{ marginTop: spacing.md }} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', marginTop: spacing.sm },
  identityText: { flex: 1, marginLeft: spacing.sm },
  name: { fontSize: 19, fontWeight: '600', color: colors.ink, fontFamily: 'Inter_600SemiBold' },
  meta: { ...type.caption, color: colors.muted, marginTop: 2 },
  section: { ...type.section, fontSize: 21, color: colors.ink, marginTop: spacing.lg, marginBottom: 12 },
  hint: { ...type.fine, marginBottom: 12 },
  input: { marginBottom: 12 },
  links: { paddingVertical: 4, paddingHorizontal: spacing.card },
  rowBtn: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, minHeight: 44 },
  rowBtnText: { fontSize: 15, fontWeight: '400', color: colors.ink, fontFamily: 'Inter_400Regular' },
  rowDivider: { height: 1, backgroundColor: colors.divider },
});
