import { appearance } from '@/src/constants/appearance';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRole } from '@/src/features/members/useRole';
import { useAuth } from '@/src/features/auth/useAuth';
import { useBranch } from '@/src/features/branches/useBranch';
import BranchPicker from '@/src/features/branches/BranchPicker';
import { describeServiceError } from '@/src/utils/service-error';

export default function ServiceErrorScreen() {
  const { member, serviceError, memberError, isLoadingMember, refreshMember } = useRole();
  const { logout } = useAuth();
  const { branch } = useBranch();
  const [retrying, setRetrying] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [lastProblem, setLastProblem] = useState(serviceError ?? describeServiceError('network unavailable'));
  const problem = serviceError ?? lastProblem;
  useEffect(() => { if (serviceError) setLastProblem(serviceError); }, [serviceError]);
  useEffect(() => {
    if (member && !isLoadingMember && !serviceError) router.replace('/dashboard');
  }, [member, isLoadingMember, serviceError]);
  async function retry() {
    if (retrying || isLoadingMember) return;
    setRetrying(true); setFeedback('');
    try { await refreshMember(); }
    catch { setFeedback('The service is still unavailable. Please try again later.'); }
    finally { setRetrying(false); }
  }
  const busy = retrying || isLoadingMember;
  return <SafeAreaView style={styles.screen}><ScrollView contentContainerStyle={styles.content}>
    <View style={styles.badge}><Text style={styles.symbol}>!</Text></View>
    <Text accessibilityRole="header" style={styles.title}>{problem.title}</Text>
    {!!branch && <Text style={styles.branch}>{branch.name}</Text>}
    <Text style={styles.body}>{problem.message}</Text>
    <View style={styles.card}><Text style={styles.label}>What to do</Text><Text style={styles.body}>{problem.action}</Text></View>
    <Text selectable style={styles.reference}>Support reference: {problem.reference}</Text>
    {problem.kind === 'access' && <BranchPicker disabled={busy} />}
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy, busy }} disabled={busy} style={[styles.button, busy && { opacity: 0.6 }]} onPress={() => void retry()}>
      {busy ? <ActivityIndicator color={appearance.background} /> : <Text style={styles.buttonText}>{problem.kind === 'quota' ? 'Check availability again' : 'Try again'}</Text>}
    </Pressable>
    {!!feedback && <Text accessibilityRole="alert" style={styles.body}>{feedback}</Text>}
    {!busy && !serviceError && !member && !!memberError && <Pressable accessibilityRole="button" onPress={() => router.replace('/access-denied')}><Text style={styles.link}>Review branch access</Text></Pressable>}
    <Pressable accessibilityRole="button" disabled={busy} onPress={async () => { try { await logout(); router.replace('/login'); } catch { setFeedback('Unable to sign out. Please try again.'); } }}><Text style={styles.link}>Sign out</Text></Pressable>
  </ScrollView></SafeAreaView>;
}
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: appearance.background }, content: { flexGrow: 1, justifyContent: 'center', padding: 28, gap: 18, maxWidth: 560, width: '100%', alignSelf: 'center' },
  badge: { alignSelf: 'center', backgroundColor: '#173E2A', width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' }, symbol: { color: '#E7C56A', fontSize: 38, fontWeight: '700' },
  title: { color: '#F7EBCB', fontSize: 27, fontWeight: '700', textAlign: 'center' }, branch: { color: '#E7C56A', textAlign: 'center' },
  body: { color: '#A8B7AD', fontSize: 16, lineHeight: 24 }, card: { backgroundColor: '#0E2B1C', borderRadius: 20, padding: 20, gap: 10 }, label: { color: '#F7EBCB', fontSize: 17, fontWeight: '600' },
  reference: { color: '#A8B7AD', fontSize: 12 }, button: { backgroundColor: '#E7C56A', padding: 17, borderRadius: 14, alignItems: 'center' }, buttonText: { color: appearance.background, fontWeight: '700', fontSize: 16 }, link: { color: '#E7C56A', textAlign: 'center', padding: 12 },
});
