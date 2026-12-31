import { firebaseApp } from "@/src/config/firebase";
import { getAccountErrorMessage } from './account.errors';
import { useState } from 'react';
import { Linking, Pressable, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { ui } from '@/src/components/StaffPage';
import { appearance, radius } from '@/src/constants/appearance';
import { useAuth } from '@/src/features/auth/useAuth';
import { useRole } from '@/src/features/members/useRole';
import { listAccountDeletions, requestAccountDeletion, restoreAccount, type PendingAccountDeletion } from './account.service';

export function AccountDeletionCard() {
  const { logout } = useAuth();
  const { role, businessId } = useRole();
  const [confirming, setConfirming] = useState(false);
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [pending, setPending] = useState<PendingAccountDeletion[]>([]);
  async function perform(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true); setMessage('');
    try { await action(); }
    catch (error) { setMessage(getAccountErrorMessage(error)); }
    finally { setBusy(false); }
  }
  async function finishSignOut() {
    await logout();
    router.replace('/login');
  }
  return <View>
    <Text style={ui.section}>Delete account</Text>
    <Text style={ui.muted}>Your app access will be paused and you will be signed out. Ask the organization owner to restore access within 30 days. After 30 days, the owner must manually delete your login in Firebase Console. Deletion is not automatic. Café business records are retained.</Text>
    {role === 'owner' ? <Text style={ui.muted}>Transfer ownership before deleting an owner account.</Text> : <>
      {!confirming && !accepted && <Pressable accessibilityRole="button" disabled={busy} style={ui.row} onPress={() => setConfirming(true)}><Text style={{ color: appearance.error }}>Delete my account</Text></Pressable>}
      {confirming && !accepted && <View style={{ marginVertical: 16 }}>
        <Text style={ui.muted}>Type DELETE to confirm. You will be signed out. Your Firebase login is only disabled or deleted when the owner does so in Firebase Console.</Text>
        <TextInput accessibilityLabel="Type DELETE to confirm account deletion" value={confirmation} onChangeText={setConfirmation} editable={!busy} autoCapitalize="characters" autoCorrect={false} style={{ color: appearance.text, borderWidth: 1, borderColor: appearance.border, borderRadius: radius.control, padding: 14, marginVertical: 12 }} />
        <Pressable accessibilityRole="button" disabled={busy || confirmation !== 'DELETE'} style={[ui.row, { opacity: busy || confirmation !== 'DELETE' ? 0.5 : 1 }]} onPress={() => void perform(async () => {
          if (!businessId) throw new Error('Select your branch first.');
          await requestAccountDeletion(businessId);
          setAccepted(true); setConfirming(false);
          setMessage('App access paused. Contact the owner within 30 days to cancel your deletion request.');
          await finishSignOut();
        })}><Text style={{ color: appearance.error }}>{busy ? 'Submitting…' : 'Pause access and request deletion'}</Text></Pressable>
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => { setConfirming(false); setConfirmation(''); }}><Text style={ui.link}>Keep my account</Text></Pressable>
      </View>}
      {accepted && <Pressable accessibilityRole="button" disabled={busy} style={ui.row} onPress={() => void perform(finishSignOut)}><Text style={ui.link}>Finish signing out</Text></Pressable>}
    </>}
    {role === 'owner' && <>
      <Text style={ui.section}>Accounts awaiting deletion</Text>
      <Text style={ui.muted}>Organization owners can restore app access within 30 days. If the login was disabled in Firebase Console, re-enable it there too. After the recovery period, manually delete the login in Firebase Console. Existing branch permissions and business records are preserved.</Text>
      <Pressable accessibilityRole="button" disabled={busy} style={ui.row} onPress={() => void perform(async () => { const result = await listAccountDeletions(); setPending(result); if (!result.length) setMessage('No accounts are awaiting deletion.'); })}><Text style={ui.link}>{busy ? 'Please wait…' : 'Refresh pending deletions'}</Text></Pressable>
      <Pressable accessibilityRole="link" style={ui.row} onPress={() => void perform(async () => { await Linking.openURL(`https://console.firebase.google.com/project/${firebaseApp.options.projectId}/authentication/users`); })}><Text style={ui.link}>Open Firebase Authentication</Text></Pressable>
      {pending.map(account => <View key={`${account.kind}/${account.uid}`} style={ui.row}><View style={{ flex: 1 }}>
        <Text style={ui.rowTitle}>{account.email} · {account.kind === "customer" ? "Customer" : "Staff"}</Text>
        <Text selectable style={ui.muted}>Firebase UID: {account.uid}</Text>
        <Text style={ui.muted}>{account.deleteAt <= Date.now() ? "Recovery ended — manual deletion due" : "Recovery ends"}: {new Date(account.deleteAt).toLocaleDateString()}</Text>
        <Pressable accessibilityRole="button" disabled={busy || account.status !== 'pending' || account.deleteAt <= Date.now()} onPress={() => void perform(async () => { await restoreAccount(account.uid, account.kind); setPending(await listAccountDeletions()); setMessage('App access restored. If you disabled this login in Firebase Console, re-enable it there.'); })}><Text style={ui.link}>{account.deleteAt <= Date.now() ? "Recovery period ended" : "Restore app access"}</Text></Pressable>
      </View></View>)}
    </>}
    {!!message && <Text accessibilityLiveRegion="polite" style={ui.muted}>{message}</Text>}
  </View>;
}
