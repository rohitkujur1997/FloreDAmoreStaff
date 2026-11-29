import { AccountDeletionCard } from "@/src/features/account/AccountDeletionCard";
import { PrinterSettingsCard } from '@/src/features/printers/PrinterSettingsCard';
import { appearance } from '@/src/constants/appearance';
import { staffReadCache } from "@/src/cache/read-cache";
import { SupportLinks } from "@/src/components/SupportLinks";
import { useState } from 'react';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import { Alert, Pressable, Text, View } from 'react-native';
import { StaffPage, ui } from '@/src/components/StaffPage';
import { useAuth } from '@/src/features/auth/useAuth';

export default function SettingsScreen() {
  const { user, resetPassword, logout, isSubmitting } = useAuth();
  const [message, setMessage] = useState('');
  async function sendReset() {
    if (!user?.email || isSubmitting) return;
    setMessage('');
    try { await resetPassword(user.email); setMessage('Password reset email sent. Check your inbox.'); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Unable to send reset email. Please try again.'); }
  }
  async function signOut() {
    try { await logout(); router.replace('/login'); }
    catch { Alert.alert('Sign out failed', 'Please try again.'); }
  }
  return <StaffPage title="Settings" back>
    <Text style={ui.section}>Account & security</Text>
    <View style={ui.row}><View style={{ flex: 1 }}><Text style={ui.rowTitle}>Signed in as</Text><Text style={ui.muted}>{user?.email}</Text></View></View>
    <Pressable accessibilityRole="button" disabled={isSubmitting || !user?.email} onPress={sendReset} style={[ui.row, isSubmitting && { opacity: 0.5 }]}><View style={{ flex: 1 }}><Text style={ui.rowTitle}>Reset password</Text><Text style={ui.muted}>Send a reset link to your email address</Text></View><Text style={ui.chevron}>›</Text></Pressable>
    {!!message && <Text accessibilityLiveRegion="polite" style={ui.muted}>{message}</Text>}
    <AccountDeletionCard />
    <Text style={ui.section}>Storage & data</Text>
    <Pressable accessibilityRole="button" onPress={() => { staffReadCache.clear(); setMessage('Menu cache cleared. Your account and orders are unchanged.'); }} style={ui.row}><View style={{ flex: 1 }}><Text style={ui.rowTitle}>Clear cache</Text><Text style={ui.muted}>Menu browsing is cached for one minute during this session. POS prices, orders and payments stay current.</Text></View><Text style={ui.chevron}>›</Text></Pressable>
    <Text style={ui.muted}>Menu requests reused this session: {staffReadCache.stats().hits}. This is a local counter, not Firebase usage.</Text>
    <Text style={ui.section}>Receipt printer</Text>
    <PrinterSettingsCard />
    <SupportLinks />
    <Text style={ui.section}>About</Text>
    <View style={ui.row}><View><Text style={ui.rowTitle}>Flore D’Amore Staff</Text><Text style={ui.muted}>Version {Constants.expoConfig?.version ?? '1.0.0'}</Text><Text style={ui.muted}>Made for your everyday café operations.</Text></View></View>
    <Pressable accessibilityRole="button" disabled={isSubmitting} onPress={signOut} style={[ui.row, { justifyContent: 'center', marginTop: 24, borderColor: appearance.gold, opacity: isSubmitting ? 0.5 : 1 }]}><Text style={ui.link}>{isSubmitting ? 'Please wait…' : 'Sign out'}</Text></Pressable>
  </StaffPage>;
}
