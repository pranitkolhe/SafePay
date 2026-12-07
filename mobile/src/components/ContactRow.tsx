import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Contact } from '../services/api';
import { colors } from '../theme';
import { initials } from '../utils/format';

interface Props {
  contact: Contact;
  onPay?: () => void;
  onRefer?: () => void;
}

export default function ContactRow({ contact, onPay, onRefer }: Props) {
  return (
    <View style={styles.row}>
      <View style={[styles.avatar, { backgroundColor: contact.is_app_user ? '#EEF2FF' : colors.warningBg }]}>
        <Text style={[styles.avatarText, { color: contact.is_app_user ? colors.primary : colors.warning }]}>
          {initials(contact.full_name)}
        </Text>
      </View>
      <View style={styles.mid}>
        <Text style={styles.name}>{contact.full_name}</Text>
        <Text style={styles.meta}>{contact.phone}{!contact.is_invited && contact.upi_id ? ` · ${contact.upi_id}` : ''}</Text>
        {contact.is_invited ? <Text style={styles.invited}>Invited — hasn&apos;t joined yet, money already sent</Text> : null}
        {contact.refer && contact.refer_text ? <Text style={styles.refer}>{contact.refer_text}</Text> : null}
      </View>
      {contact.is_app_user ? (
        <TouchableOpacity onPress={onPay} style={styles.payBtn}>
          <Text style={styles.payText}>Pay</Text>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity onPress={onRefer} style={styles.referBtn}>
          <Ionicons name="share-outline" size={15} color={colors.warning} />
          <Text style={styles.referBtnText}>Refer now</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  avatarText: { fontWeight: '700', fontSize: 14 },
  mid: { flex: 1 },
  name: { fontSize: 15, fontWeight: '600', color: colors.text },
  meta: { fontSize: 12, color: colors.muted, marginTop: 2 },
  refer: { fontSize: 12, color: colors.warning, marginTop: 2 },
  invited: { fontSize: 12, color: colors.warning, marginTop: 2 },
  payBtn: { backgroundColor: colors.primary, paddingVertical: 8, paddingHorizontal: 16, borderRadius: 20 },
  payText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  referBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.warningBg, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 20 },
  referBtnText: { color: colors.warning, fontWeight: '700', fontSize: 13 },
});
