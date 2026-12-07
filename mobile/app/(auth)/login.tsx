import { LinearGradient } from 'expo-linear-gradient';
import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import GradientButton from '../../src/components/GradientButton';
import { apiErrorMessage, login } from '../../src/services/api';
import { colors } from '../../src/theme';

export default function LoginScreen() {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!phone || !password) { Alert.alert('Missing details', 'Enter your phone number and password.'); return; }
    setLoading(true);
    try {
      await login(phone.trim(), password);
      router.replace('/(tabs)');
    } catch (e) {
      Alert.alert('Login failed', apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.wrap}>
      <LinearGradient colors={[...colors.gradient]} style={styles.header}>
        <Text style={styles.logo}>SafePay</Text>
        <Text style={styles.tagline}>Fast payments. Fraud protection built in.</Text>
      </LinearGradient>
      <View style={styles.card}>
        <Text style={styles.title}>Welcome back</Text>
        <Text style={styles.sub}>Log in with your phone number</Text>
        <TextInput style={styles.input} placeholder="Phone number (+91...)" keyboardType="phone-pad" value={phone} onChangeText={setPhone} autoCapitalize="none" />
        <TextInput style={styles.input} placeholder="Password" secureTextEntry value={password} onChangeText={setPassword} />
        <GradientButton title="Log in" onPress={submit} loading={loading} style={{ marginTop: 8 }} />
        <Link href="/(auth)/signup" style={styles.link}>New to SafePay? Create an account</Link>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.background },
  header: { paddingTop: 80, paddingBottom: 48, paddingHorizontal: 24, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
  logo: { color: '#fff', fontSize: 36, fontWeight: '800' },
  tagline: { color: 'rgba(255,255,255,0.85)', fontSize: 14, marginTop: 6 },
  card: { margin: 20, marginTop: -24, backgroundColor: colors.card, borderRadius: 22, padding: 20, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 12, elevation: 4 },
  title: { fontSize: 22, fontWeight: '700', color: colors.text },
  sub: { color: colors.muted, marginTop: 4, marginBottom: 16 },
  input: { backgroundColor: colors.inputBg, borderRadius: 12, padding: 14, fontSize: 16, marginBottom: 12 },
  link: { color: colors.primary, textAlign: 'center', marginTop: 16, fontWeight: '600' },
  linkMuted: { color: colors.muted, textAlign: 'center', marginTop: 10 },
});
