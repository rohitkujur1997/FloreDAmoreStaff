import { appearance } from '@/src/constants/appearance';
import { ROLE_LABELS } from '@/src/constants/roles';
import { router } from 'expo-router';
import type { PropsWithChildren } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRole } from '../features/members/useRole';
import { CafeMark } from './CafeMark';
import { StaffIcon } from './navigation/StaffNavigation';

export function StaffPage({ title, children, back = false, settings = true, allowWithoutMember = false }: PropsWithChildren<{ title: string; back?: boolean; settings?: boolean; allowWithoutMember?: boolean }>) {
  const { member } = useRole();
  if (!member && !allowWithoutMember) return null;
  return <SafeAreaView edges={['top', 'left', 'right']} style={ui.screen}>
    <ScrollView contentContainerStyle={ui.container} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
      <View style={ui.header}>
        <View style={ui.headerSide}>
          {back ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Go back"
              onPress={() => router.canGoBack() ? router.back() : router.replace('/profile')}
              style={ui.settings}
            >
              <Text style={ui.chevron}>‹</Text>
            </Pressable>
          ) : <CafeMark size={40} />}
        </View>
        <View style={ui.heading}>
          <Text style={ui.brand}>FLORE D’AMORE</Text>
          <Text accessibilityRole="header" style={ui.title}>{title}</Text>
          <Text style={ui.tagline}>{member ? ROLE_LABELS[member.role] : "STAFF ACCOUNT SETUP"}</Text>
        </View>
        <View style={ui.headerSide}>
          {!back && settings && member && (
            <Pressable accessibilityRole="button" accessibilityLabel="Settings" onPress={() => router.push('/settings')} style={ui.settings}>
              <StaffIcon name="settings" size={22} />
            </Pressable>
          )}
        </View>
      </View>
      {children}
    </ScrollView>
  </SafeAreaView>;
}
export function StaffRow({ title, description, onPress }: { title: string; description?: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [ui.row, pressed && { opacity: 0.65 }]}>
    <View style={{ flex: 1 }}><Text style={ui.rowTitle}>{title}</Text>{description && <Text style={ui.muted}>{description}</Text>}</View><Text style={ui.chevron}>›</Text>
  </Pressable>;
}
export const ui = StyleSheet.create({
  screen: { flex: 1, backgroundColor: appearance.background }, container: { padding: 20, paddingBottom: 28, width: '100%', maxWidth: 760, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 18, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: appearance.border },
  headerSide: { width: 44, alignItems: 'center' },
  heading: { flex: 1, alignItems: 'center', gap: 4 },
  brand: { color: appearance.gold, fontSize: 10, fontWeight: '700', letterSpacing: 2.4 }, title: { color: appearance.cream, fontSize: 30, fontFamily: appearance.displayFont, fontWeight: '400', textAlign: 'center' },
  tagline: { color: appearance.muted, fontSize: 12, textAlign: 'center' },
  settings: { width: 44, height: 44, borderRadius: 12, borderWidth: 1, borderColor: appearance.border, backgroundColor: appearance.surface, alignItems: 'center', justifyContent: 'center' },
  section: { color: appearance.cream, fontFamily: appearance.displayFont, fontWeight: '400', fontSize: 19, marginTop: 23, marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: appearance.surface, borderRadius: 14, padding: 14, minHeight: 64, marginBottom: 10, borderWidth: 1, borderColor: appearance.surfaceRaised },
  rowTitle: { color: appearance.cream, fontSize: 16, fontWeight: '600' }, muted: { color: appearance.muted, fontSize: 14, lineHeight: 21, marginTop: 5 },
  chevron: { color: appearance.gold, fontSize: 28 }, link: { color: appearance.gold, fontSize: 16, fontWeight: '700' },
  card: { padding: 24, borderRadius: 24, backgroundColor: appearance.cream, borderWidth: 1, borderColor: appearance.gold }, eyebrow: { color: '#43502C', fontSize: 13, fontWeight: '800', letterSpacing: 1 },
  cardTitle: { color: appearance.background, fontSize: 32, fontFamily: appearance.displayFont, fontWeight: '400', marginTop: 12 }, cardText: { color: '#43502C', fontSize: 16, lineHeight: 24, marginTop: 10 },
});
