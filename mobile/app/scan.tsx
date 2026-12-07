import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { PrimaryButton } from '../src/components/ui';
import { apiErrorMessage, parseQr } from '../src/services/api';
import { colors, spacing, type } from '../src/theme';

/** Scan & Pay — camera QR scan. A scanned UPI code opens Send Money prefilled;
 * anything else is reported honestly instead of guessed. */
export default function ScanScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const router = useRouter();

  if (!permission) {
    return (
      <View style={styles.center}>
        <Text style={styles.centerText}>Requesting camera permission…</Text>
      </View>
    );
  }
  if (!permission.granted) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Camera access needed</Text>
        <Text style={styles.sub}>SafePay needs the camera to scan QR codes for payments.</Text>
        <PrimaryButton title="Allow camera" onPress={requestPermission} />
      </View>
    );
  }

  const onScan = async ({ data }: { data: string }) => {
    if (scanned) return;
    setScanned(true);
    try {
      const res = await parseQr(data);
      if (!res.is_upi || !res.parsed.upi_id) {
        Alert.alert('Not a payment QR', 'That QR code is not a UPI payment code.');
        setScanned(false);
        return;
      }
      router.push({
        pathname: '/send-money',
        params: {
          upi_id: res.parsed.upi_id,
          name: res.parsed.name ?? '',
          amount: res.parsed.amount ?? '',
        },
      } as never);
    } catch (e) {
      Alert.alert('Scan failed', apiErrorMessage(e));
    } finally {
      setScanned(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <CameraView style={styles.camera} barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={onScan} />
      <View style={styles.footer}>
        <Text style={styles.footerText}>Point the camera at a UPI QR code to pay</Text>
        <TouchableOpacity onPress={() => router.push('/my-qr')}>
          <Text style={styles.link}>Show my QR instead</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.black },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.md, backgroundColor: colors.parchment },
  centerText: { ...type.body, color: colors.muted },
  title: { ...type.section, color: colors.ink },
  sub: { ...type.caption, color: colors.muted, textAlign: 'center', marginVertical: 10 },
  camera: { flex: 1 },
  footer: { backgroundColor: colors.black, padding: spacing.md, alignItems: 'center' },
  footerText: { color: '#fff', marginBottom: 10, ...type.body },
  link: { color: colors.linkDark, fontWeight: '600', fontSize: 15, fontFamily: 'Inter_600SemiBold' },
});
