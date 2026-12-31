import { appearance, controls, layout, space, textStyles } from '@/src/constants/appearance';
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
    <Text accessibilityRole="header" style={styles.title}>{problem.title}</Text>
    {!!branch && <Text style={styles.branch}>{branch.name}</Text>}
    <Text style={styles.body}>{problem.message}</Text>
    <View style={styles.card}><Text style={styles.body}>{problem.action}</Text></View>
    <Text selectable style={styles.reference}>Support reference: {problem.reference}</Text>
    {problem.kind === 'access' && <BranchPicker disabled={busy} />}
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy, busy }} disabled={busy} style={[styles.button, busy && { opacity: 0.6 }]} onPress={() => void retry()}>
      {busy ? <ActivityIndicator color={appearance.onAccent} /> : <Text style={styles.buttonText}>{problem.kind === 'quota' ? 'Check availability again' : 'Try again'}</Text>}
    </Pressable>
    {!!feedback && <Text accessibilityRole="alert" style={styles.body}>{feedback}</Text>}
    {!busy && !serviceError && !member && !!memberError && <Pressable accessibilityRole="button" onPress={() => router.replace('/access-denied')}><Text style={styles.link}>Review branch access</Text></Pressable>}
    <Pressable accessibilityRole="button" disabled={busy} onPress={async () => { try { await logout(); router.replace('/login'); } catch { setFeedback('Unable to sign out. Please try again.'); } }}><Text style={styles.link}>Sign out</Text></Pressable>
  </ScrollView></SafeAreaView>;
}
const styles = StyleSheet.create({
  screen: controls.page,
  content: { flexGrow: 1, justifyContent: 'center', padding: space.xl, gap: space.lg, maxWidth: layout.form, width: '100%', alignSelf: 'center' },
  title: textStyles.title, branch: { ...textStyles.body, color: appearance.accent },
  body: textStyles.body, card: { ...controls.divider, paddingBottom: space.lg },
  reference: textStyles.detail, button: controls.primary, buttonText: controls.primaryText,
  link: { ...textStyles.body, color: appearance.accent, textAlign: 'center', padding: space.md },
});
