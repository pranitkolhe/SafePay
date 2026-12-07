import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors } from '../theme';
import { formatINR } from '../utils/format';

interface Props {
  balance: number | null;
  name: string;
  onAddMoney: () => void;
  onMyQr: () => void;
}

export default function BalanceCard({ balance, name, onAddMoney, onMyQr }: Props) {
  const [hidden, setHidden] = useState(false);
  return (
    <LinearGradient colors={[...colors.gradient]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
      <View style={styles.row}>
        <View>
          <Text style={styles.greet}>Hello, {name.split(' ')[0]}</Text>
          <Text style={styles.label}>Total Balance</Text>
          <Text style={styles.balance}>{balance == null ? '—' : hidden ? '₹ ••••••' : formatINR(balance)}</Text>
        </View>
        <TouchableOpacity onPress={() => setHidden(!hidden)} style={styles.eye}>
          <Ionicons name={hidden ? 'eye-off-outline' : 'eye-outline'} size={22} color="#fff" />
        </TouchableOpacity>
      </View>
      <View style={styles.actions}>
        <TouchableOpacity onPress={onAddMoney} style={styles.actionBtn}>
          <Ionicons name="add-circle-outline" size={18} color="#fff" />
          <Text style={styles.actionText}>Add Money</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onMyQr} style={styles.actionBtn}>
          <Ionicons name="qr-code-outline" size={18} color="#fff" />
          <Text style={styles.actionText}>My QR</Text>
        </TouchableOpacity>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 22, padding: 20, marginBottom: 16 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  greet: { color: 'rgba(255,255,255,0.85)', fontSize: 14 },
  label: { color: 'rgba(255,255,255,0.75)', fontSize: 13, marginTop: 10 },
  balance: { color: '#fff', fontSize: 34, fontWeight: '800', marginTop: 2 },
  eye: { padding: 6 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.22)', paddingVertical: 9, paddingHorizontal: 14, borderRadius: 20 },
  actionText: { color: '#fff', fontWeight: '600', fontSize: 13 },
});
