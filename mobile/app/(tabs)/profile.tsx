import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import GradientButton from '../../src/components/GradientButton';
import { apiErrorMessage, getMe, logout, setUpiPin, updateProfile, User } from '../../src/services/api';
import { colors } from '../../src/theme';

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
      setUser(me); setCity(me.city ?? ''); setAddress(me.address ?? '');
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
    } finally { setSaving(false); }
  };

  const savePin = async () => {
    const changing = !!user?.has_upi_pin;
    if (changing && !/^\d{4,6}$/.test(currentPin)) { Alert.alert('Current PIN', 'Enter your current UPI PIN first.'); return; }
    if (!/^\d{4,6}$/.test(newPin)) { Alert.alert('UPI PIN', 'UPI PIN must be 4–6 digits.'); return; }
    if (changing && currentPin === newPin) { Alert.alert('Same PIN', 'The new PIN must be different from the current one.'); return; }
    try {
      await setUpiPin(newPin, changing ? currentPin : undefined);
      setNewPin('');
      setCurrentPin('');
      setUser((u) => (u ? { ...u, has_upi_pin: true } : u));
      Alert.alert(changing ? 'UPI PIN changed' : 'UPI PIN set', changing ? 'Your new PIN is active. You will need it for every payment.' : 'Your UPI PIN is ready. You will need it for every payment.');
    } catch (e) {
      Alert.alert('Could not set PIN', apiErrorMessage(e));
    }
  };

  const signOut = async () => {
    await logout();
    router.replace('/(auth)/login');
  };

  return (
    <ScrollView style={styles.wrap} contentContainerStyle={{ padding: 20, paddingTop: 64, paddingBottom: 40 }}>
      <Text style={styles.title}>Profile</Text>
      {user ? (
        <View style={styles.card}>
          <Text style={styles.name}>{user.full_name}</Text>
          <Text style={styles.meta}>{user.phone}</Text>
          <Text style={styles.meta}>{user.email}</Text>
          <Text style={styles.meta}>UPI ID: {user.upi_id}</Text>
          <Text style={styles.meta}>Member since {new Date(user.created_at).toLocaleDateString('en-IN')}</Text>
        </View>
      ) : null}
      <Text style={styles.section}>Details</Text>
      <TextInput style={styles.input} placeholder="City" value={city} onChangeText={setCity} />
      <TextInput style={styles.input} placeholder="Address" value={address} onChangeText={setAddress} />
      <GradientButton title="Save profile" onPress={saveProfile} loading={saving} />
      <Text style={styles.section}>UPI PIN</Text>
      <Text style={styles.hint}>{user?.has_upi_pin ? 'Change the PIN that confirms every payment. Your current PIN is required.' : 'Set the PIN that confirms every payment.'}</Text>
      {user?.has_upi_pin ? (
        <TextInput style={styles.input} placeholder="Current UPI PIN" keyboardType="number-pad" secureTextEntry maxLength={6} value={currentPin} onChangeText={setCurrentPin} />
      ) : null}
      <TextInput style={styles.input} placeholder="New UPI PIN (4–6 digits)" keyboardType="number-pad" secureTextEntry maxLength={6} value={newPin} onChangeText={setNewPin} />
      <GradientButton title={user?.has_upi_pin ? 'Change UPI PIN' : 'Set UPI PIN'} onPress={savePin} />
      <TouchableOpacity onPress={() => router.push('/my-qr')} style={styles.rowBtn}><Text style={styles.rowBtnText}>My QR code</Text></TouchableOpacity>
      <TouchableOpacity onPress={() => router.push('/contacts')} style={styles.rowBtn}><Text style={styles.rowBtnText}>Contacts & referrals</Text></TouchableOpacity>
      <TouchableOpacity onPress={signOut} style={[styles.rowBtn, styles.signOut]}><Text style={[styles.rowBtnText, { color: colors.danger }]}>Log out</Text></TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.background },
  title: { fontSize: 24, fontWeight: '800', color: colors.text, marginBottom: 14 },
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 18, marginBottom: 8 },
  name: { fontSize: 19, fontWeight: '700', color: colors.text },
  meta: { color: colors.muted, marginTop: 4 },
  section: { fontSize: 16, fontWeight: '700', color: colors.text, marginTop: 20, marginBottom: 10 },
  hint: { color: colors.muted, fontSize: 12, marginBottom: 8 },
  input: { backgroundColor: colors.card, borderRadius: 12, padding: 14, fontSize: 16, marginBottom: 12, borderWidth: 1, borderColor: colors.border },
  rowBtn: { backgroundColor: colors.card, borderRadius: 12, padding: 15, marginTop: 10, borderWidth: 1, borderColor: colors.border },
  rowBtnText: { fontSize: 15, fontWeight: '600', color: colors.text },
  signOut: { marginTop: 24 },
});
