import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { apiErrorMessage, getMyQr } from '../src/services/api';
import { colors } from '../src/theme';

export default function MyQrScreen() {
  const [qr, setQr] = useState<{ upi_id: string; name: string; payload: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getMyQr().then(setQr).catch((e) => setError(apiErrorMessage(e)));
  }, []);

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>My QR code</Text>
      <Text style={styles.sub}>Anyone can scan this to pay you.</Text>
      {error ? (
        <Text style={styles.error}>{error}</Text>
      ) : !qr ? (
        <ActivityIndicator size="large" color={colors.primary} />
      ) : (
        <View style={styles.card}>
          <QRCode value={qr.payload} size={220} />
          <Text style={styles.name}>{qr.name}</Text>
          <Text style={styles.upi}>{qr.upi_id}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.background, padding: 20, paddingTop: 64, alignItems: 'center' },
  title: { fontSize: 24, fontWeight: '800', color: colors.text },
  sub: { color: colors.muted, marginTop: 4, marginBottom: 24 },
  card: { backgroundColor: colors.card, borderRadius: 22, padding: 28, alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 12, elevation: 4 },
  name: { fontSize: 18, fontWeight: '700', color: colors.text, marginTop: 20 },
  upi: { color: colors.primary, fontWeight: '600', marginTop: 4 },
  error: { color: colors.danger, textAlign: 'center' },
});
