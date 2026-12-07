import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PillInput, PrimaryButton, TextButton } from '../../src/components/ui';
import { apiErrorMessage, register } from '../../src/services/api';
import { colors, spacing, type } from '../../src/theme';

export default function SignupScreen() {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [upiPin, setUpiPin] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!fullName || !phone || !email || !password) {
      Alert.alert('Missing details', 'Fill in all required fields.');
      return;
    }
    if (upiPin && !/^\d{4,6}$/.test(upiPin)) {
      Alert.alert('UPI PIN', 'UPI PIN must be 4–6 digits.');
      return;
    }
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
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.logo}>Create your account</Text>
        <Text style={styles.tagline}>One wallet. Every payment protected.</Text>
        <View style={styles.card}>
          <PillInput placeholder="Full name *" value={fullName} onChangeText={setFullName} style={styles.input} />
          <PillInput placeholder="Phone number (+91...) *" keyboardType="phone-pad" value={phone} onChangeText={setPhone} autoCapitalize="none" style={styles.input} />
          <PillInput placeholder="Email *" keyboardType="email-address" value={email} onChangeText={setEmail} autoCapitalize="none" style={styles.input} />
          <PillInput placeholder="Password (min 8 characters) *" secureTextEntry value={password} onChangeText={setPassword} style={styles.input} />
          <PillInput placeholder="UPI PIN (4–6 digits, optional now)" keyboardType="number-pad" secureTextEntry maxLength={6} value={upiPin} onChangeText={setUpiPin} style={styles.input} />
          <Text style={styles.hint}>Your UPI PIN confirms every payment. You can also set it later from Profile.</Text>
          <PrimaryButton title="Create account" onPress={submit} loading={loading} style={{ marginTop: spacing.sm }} />
          <TextButton title="Already have an account? Log in" onPress={() => router.push('/(auth)/login')} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.parchment },
  content: { paddingHorizontal: spacing.screen, paddingTop: 96, paddingBottom: spacing.xl },
  logo: { ...type.hero, color: colors.ink },
  tagline: { ...type.body, color: colors.muted, marginTop: 8 },
  card: {
    backgroundColor: colors.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.hairline,
    padding: spacing.card,
    marginTop: spacing.xxl,
  },
  input: { marginBottom: 12 },
  hint: { ...type.fine, marginBottom: 8 },
});
