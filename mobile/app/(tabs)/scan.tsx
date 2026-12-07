import { CameraView, useCameraPermissions } from 'expo-camera';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import GradientButton from '../../src/components/GradientButton';
import { apiErrorMessage, parseQr } from '../../src/services/api';
import { colors } from '../../src/theme';

/** Scan & Pay — camera QR scan. A scanned UPI code opens Send Money prefilled;
 * anything else is reported honestly instead of guessed. */
export default function ScanScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const router = useRouter();

  if (!permission) return <View style={styles.center}><Text>Requesting camera permission…</Text></View>;
  if (!permission.granted) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Camera access needed</Text>
        <Text style={styles.sub}>SafePay needs the camera to scan QR codes for payments.</Text>
        <GradientButton title="Allow camera" onPress={requestPermission} />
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
        <TouchableOpacity onPress={() => router.push('/my-qr')}><Text style={styles.link}>Show my QR instead</Text></TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#000' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.background },
  title: { fontSize: 20, fontWeight: '700', color: colors.text },
  sub: { color: colors.muted, textAlign: 'center', marginVertical: 10 },
  camera: { flex: 1 },
  footer: { backgroundColor: '#000', padding: 24, alignItems: 'center' },
  footerText: { color: '#fff', marginBottom: 10 },
  link: { color: '#A5B4FC', fontWeight: '600' },
});
