import { LinearGradient } from 'expo-linear-gradient';
import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import GradientButton from '../../src/components/GradientButton';
import { apiErrorMessage, register } from '../../src/services/api';
import { colors } from '../../src/theme';

export default function SignupScreen() {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [upiPin, setUpiPin] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!fullName || !phone || !email || !password) { Alert.alert('Missing details', 'Fill in all required fields.'); return; }
    if (upiPin && !/^\d{4,6}$/.test(upiPin)) { Alert.alert('UPI PIN', 'UPI PIN must be 4–6 digits.'); return; }
    setLoading(true);
    try {
      await register({ full_name: fullName.trim(), phone: phone.trim(), email: email.trim(), password, upi_pin: upiPin || undefined });
      router.replace('/(tabs)');
    } catch (e) {
      Alert.alert('Signup failed', apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.wrap}>
      <ScrollView>
        <LinearGradient colors={[...colors.gradient]} style={styles.header}>
          <Text style={styles.logo}>Create your account</Text>
          <Text style={styles.tagline}>One wallet. Every payment protected.</Text>
        </LinearGradient>
        <View style={styles.card}>
          <TextInput style={styles.input} placeholder="Full name *" value={fullName} onChangeText={setFullName} />
          <TextInput style={styles.input} placeholder="Phone number (+91...) *" keyboardType="phone-pad" value={phone} onChangeText={setPhone} autoCapitalize="none" />
          <TextInput style={styles.input} placeholder="Email *" keyboardType="email-address" value={email} onChangeText={setEmail} autoCapitalize="none" />
          <TextInput style={styles.input} placeholder="Password (min 8 characters) *" secureTextEntry value={password} onChangeText={setPassword} />
          <TextInput style={styles.input} placeholder="UPI PIN (4–6 digits, optional now)" keyboardType="number-pad" secureTextEntry maxLength={6} value={upiPin} onChangeText={setUpiPin} />
          <Text style={styles.hint}>Your UPI PIN confirms every payment. You can also set it later from Profile.</Text>
          <GradientButton title="Create account" onPress={submit} loading={loading} style={{ marginTop: 8 }} />
          <Link href="/(auth)/login" style={styles.link}>Already have an account? Log in</Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.background },
  header: { paddingTop: 80, paddingBottom: 48, paddingHorizontal: 24, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  logo: { color: '#fff', fontSize: 30, fontWeight: '800' },
  tagline: { color: 'rgba(255,255,255,0.85)', fontSize: 14, marginTop: 6 },
  card: { margin: 20, marginTop: -24, backgroundColor: colors.card, borderRadius: 22, padding: 20, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 12, elevation: 4 },
  input: { backgroundColor: colors.inputBg, borderRadius: 12, padding: 14, fontSize: 16, marginBottom: 12 },
  hint: { color: colors.muted, fontSize: 12, marginBottom: 8 },
  link: { color: colors.primary, textAlign: 'center', marginTop: 16, fontWeight: '600' },
});
