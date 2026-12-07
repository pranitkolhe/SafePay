import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { PillInput, PrimaryButton, TextButton } from '../../src/components/ui';
import { apiErrorMessage, login } from '../../src/services/api';
import { colors, spacing, type } from '../../src/theme';

export default function LoginScreen() {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!phone || !password) {
      Alert.alert('Missing details', 'Enter your phone number and password.');
      return;
    }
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
      <View style={styles.content}>
        <Text style={styles.logo}>SafePay</Text>
        <Text style={styles.tagline}>Fast payments. Fraud protection built in.</Text>
        <View style={styles.card}>
          <Text style={styles.title}>Welcome back</Text>
          <Text style={styles.sub}>Log in with your phone number</Text>
          <PillInput
            placeholder="Phone number (+91...)"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
            autoCapitalize="none"
            style={styles.input}
          />
          <PillInput
            placeholder="Password"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            style={styles.input}
          />
          <PrimaryButton title="Log in" onPress={submit} loading={loading} style={{ marginTop: spacing.sm }} />
          <TextButton title="New to SafePay? Create an account" onPress={() => router.push('/(auth)/signup')} />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.parchment },
  content: { flex: 1, paddingHorizontal: spacing.screen, paddingTop: 96, justifyContent: 'flex-start' },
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
  title: { ...type.section, color: colors.ink },
  sub: { ...type.caption, color: colors.muted, marginTop: 4, marginBottom: spacing.sm },
  input: { marginBottom: 12 },
});
