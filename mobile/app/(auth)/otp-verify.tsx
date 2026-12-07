import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, View } from 'react-native';
import GradientButton from '../../src/components/GradientButton';
import { apiErrorMessage, sendOtp, verifyOtp } from '../../src/services/api';
import { colors } from '../../src/theme';

/** OTP login via Twilio Verify. If SMS is not configured the backend returns
 * 503 and we say so plainly — we never pretend an OTP was sent. */
export default function OtpVerifyScreen() {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const send = async () => {
    if (!phone) { Alert.alert('Missing phone', 'Enter your phone number first.'); return; }
    setLoading(true);
    try {
      await sendOtp(phone.trim());
      setSent(true);
      Alert.alert('OTP sent', 'Check your phone for the verification code.');
    } catch (e) {
      Alert.alert('Could not send OTP', apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const verify = async () => {
    if (!code) return;
    setLoading(true);
    try {
      const res = await verifyOtp(phone.trim(), code.trim());
      if (res.verified) {
        Alert.alert('Verified', 'Phone verified. Please log in with your password to continue.');
        router.replace('/(auth)/login');
      } else {
        Alert.alert('Wrong code', 'That code did not match. Try again.');
      }
    } catch (e) {
      Alert.alert('Verification failed', apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Log in with OTP</Text>
      <Text style={styles.sub}>We will send a 6-digit code to your phone via SMS.</Text>
      <TextInput style={styles.input} placeholder="Phone number (+91...)" keyboardType="phone-pad" value={phone} onChangeText={setPhone} autoCapitalize="none" editable={!sent} />
      {sent ? (
        <>
          <TextInput style={styles.input} placeholder="6-digit code" keyboardType="number-pad" maxLength={8} value={code} onChangeText={setCode} />
          <GradientButton title="Verify code" onPress={verify} loading={loading} />
        </>
      ) : (
        <GradientButton title="Send OTP" onPress={send} loading={loading} />
      )}
      {!sent ? <Text style={styles.hint}>If SMS is not set up yet, this will tell you instead of faking a code.</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.background, padding: 24, paddingTop: 80 },
  title: { fontSize: 24, fontWeight: '700', color: colors.text },
  sub: { color: colors.muted, marginTop: 6, marginBottom: 20 },
  input: { backgroundColor: colors.card, borderRadius: 12, padding: 14, fontSize: 16, marginBottom: 12, borderWidth: 1, borderColor: colors.border },
  hint: { color: colors.muted, fontSize: 12, marginTop: 14, textAlign: 'center' },
});
