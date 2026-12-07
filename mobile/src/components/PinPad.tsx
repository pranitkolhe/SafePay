import { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors } from '../theme';
import { PrimaryButton } from './ui';

/** Numeric PIN pad for the 4–6 digit UPI PIN. Dots show up to 6 digits; the
 * Confirm button submits once at least 4 digits are entered. */
interface Props {
  onComplete: (pin: string) => void;
  confirmLabel?: string;
}

export default function PinPad({ onComplete, confirmLabel = 'Confirm' }: Props) {
  const [pin, setPin] = useState('');
  const press = (d: string) => {
    if (pin.length >= 6) return;
    setPin(pin + d);
  };
  const back = () => setPin(pin.slice(0, -1));
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];
  return (
    <View>
      <View style={styles.dots}>
        {Array.from({ length: 6 }).map((_, i) => (
          <View key={i} style={[styles.dot, i < pin.length && styles.dotFilled]} />
        ))}
      </View>
      <View style={styles.grid}>
        {keys.map((k, i) => (
          <TouchableOpacity
            key={i}
            style={styles.key}
            onPress={() => (k === '⌫' ? back() : k !== '' && press(k))}
            disabled={k === ''}
          >
            <Text style={styles.keyText}>{k}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <PrimaryButton title={confirmLabel} onPress={() => onComplete(pin)} disabled={pin.length < 4} />
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 10, marginVertical: 18 },
  dot: { width: 13, height: 13, borderRadius: 7, borderWidth: 2, borderColor: colors.action },
  dotFilled: { backgroundColor: colors.action },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  key: { width: '30%', aspectRatio: 1.6, alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  keyText: { fontSize: 26, fontWeight: '600', color: colors.ink, fontFamily: 'Inter_600SemiBold' },
});
