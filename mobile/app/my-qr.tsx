import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { Card, Screen, ScreenHeader } from '../src/components/ui';
import { apiErrorMessage, getMyQr } from '../src/services/api';
import { colors, spacing, type } from '../src/theme';

export default function MyQrScreen() {
  const [qr, setQr] = useState<{ upi_id: string; name: string; payload: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getMyQr().then(setQr).catch((e) => setError(apiErrorMessage(e)));
  }, []);

  return (
    <Screen>
      <ScreenHeader title="My QR code" subtitle="Anyone can scan this to pay you." />
      {error ? (
        <Text style={styles.error}>{error}</Text>
      ) : !qr ? (
        <ActivityIndicator size="large" color={colors.action} />
      ) : (
        <View style={styles.center}>
          <Card style={styles.card}>
            <QRCode value={qr.payload} size={220} />
            <Text style={styles.name}>{qr.name}</Text>
            <Text style={styles.upi}>{qr.upi_id}</Text>
          </Card>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center' },
  card: { alignItems: 'center', padding: 28 },
  name: { fontSize: 18, fontWeight: '600', color: colors.ink, marginTop: spacing.md, fontFamily: 'Inter_600SemiBold' },
  upi: { color: colors.action, fontWeight: '600', marginTop: 4, fontFamily: 'Inter_600SemiBold' },
  error: { color: colors.danger, textAlign: 'center', ...type.body },
});
