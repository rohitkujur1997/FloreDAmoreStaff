import { appearance } from '@/src/constants/appearance';
import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { StaffPage, StaffRow, ui } from '@/src/components/StaffPage';
import { ROLE_LABELS } from '@/src/constants/roles';
import { PERMISSIONS } from '@/src/constants/permissions';
import { useRole } from '@/src/features/members/useRole';

export default function ProfileScreen() {
  const { member, hasPermission } = useRole();
  if (!member) return null;
  const initials = member.name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  return <StaffPage title="My profile">
    <View style={[ui.card, { alignItems: 'center' }]}>
      <View style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: appearance.background, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: appearance.gold, fontSize: 28, fontWeight: '700' }}>{initials}</Text></View>
      <Text style={[ui.cardTitle, { textAlign: 'center' }]}>{member.name}</Text>
      <Text style={ui.cardText}>{member.email}</Text>
      <Text style={[ui.eyebrow, { marginTop: 16 }]}>{ROLE_LABELS[member.role]} · Active</Text>
    </View>
    <Text style={ui.section}>Your account</Text>
    <StaffRow title="Settings" description="Account security and app information" onPress={() => router.push('/settings' as never)} />
    {hasPermission(PERMISSIONS.VIEW_MEMBERS) && <StaffRow title="Team members" description="Your Flore D’Amore team" onPress={() => router.push('/members')} />}
    {hasPermission(PERMISSIONS.VIEW_REDEMPTIONS) && <StaffRow title="Redemption history" description="Review customer coupon redemptions" onPress={() => router.push('/redemptions')} />}
  </StaffPage>;
}
