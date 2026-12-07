import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Contact } from '../services/api';
import { colors, radius, type } from '../theme';
import { Avatar, StatusBadge } from './ui';

interface Props {
  contact: Contact;
  onPay?: () => void;
  onRefer?: () => void;
}

export default function ContactRow({ contact, onPay, onRefer }: Props) {
  return (
    <View style={styles.row}>
      <Avatar name={contact.full_name} size={44} />
      <View style={styles.mid}>
        <Text style={styles.name}>{contact.full_name}</Text>
        <Text style={styles.meta}>
          {contact.phone}
          {!contact.is_invited && contact.upi_id ? ` · ${contact.upi_id}` : ''}
        </Text>
        {contact.is_invited ? (
          <View style={styles.badgeWrap}>
            <StatusBadge label="Invited — hasn't joined yet" tone="warning" />
          </View>
        ) : null}
        {contact.refer && contact.refer_text ? <Text style={styles.refer}>{contact.refer_text}</Text> : null}
      </View>
      {contact.is_app_user ? (
        <TouchableOpacity onPress={onPay} style={styles.payBtn}>
          <Text style={styles.payText}>Pay</Text>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity onPress={onRefer} style={styles.referBtn}>
          <Ionicons name="share-outline" size={15} color={colors.action} />
          <Text style={styles.referBtnText}>Refer now</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.divider },
  mid: { flex: 1, marginLeft: 12 },
  name: { fontSize: 15, fontWeight: '600', color: colors.ink, fontFamily: 'Inter_600SemiBold' },
  meta: { ...type.fine, marginTop: 2 },
  badgeWrap: { marginTop: 6 },
  refer: { fontSize: 12, color: colors.warning, marginTop: 4, lineHeight: 16 },
  payBtn: {
    backgroundColor: colors.action,
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderRadius: radius.pill,
    minHeight: 44,
    justifyContent: 'center',
  },
  payText: { color: '#fff', fontWeight: '600', fontSize: 14, fontFamily: 'Inter_600SemiBold' },
  referBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: colors.action,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    minHeight: 44,
  },
  referBtnText: { color: colors.action, fontWeight: '600', fontSize: 14, fontFamily: 'Inter_600SemiBold' },
});
