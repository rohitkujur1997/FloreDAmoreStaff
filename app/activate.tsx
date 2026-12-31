import { ACCOUNT_PAUSED_MESSAGE } from "@/src/features/account/account.service";
import { appearance, controls, radius, space } from '@/src/constants/appearance';
import { FirebaseError } from "firebase/app";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { StaffPage, ui } from "@/src/components/StaffPage";
import { useAuth } from "@/src/features/auth/useAuth";
import { useRole } from "@/src/features/members/useRole";
import BranchPicker from "@/src/features/branches/BranchPicker";
import { getAuthErrorMessage } from "@/src/features/auth/auth.errors";
import { createEmployeeAccount, refreshEmployeeVerification, sendEmployeeVerification } from "@/src/features/auth/auth.service";

export default function ActivateEmployeeScreen() {
  const { user, isInitializing, logout, resetPassword } = useAuth();
  const { member, isLoadingMember, memberError, serviceError, refreshMember } = useRole();
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(typeof params.email === "string" ? params.email : "");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function perform(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true); setError(null); setMessage(null);
    try { await action(); }
    catch (error) { setError(error instanceof FirebaseError ? getAuthErrorMessage(error) : error instanceof Error ? error.message : "Please try again."); }
    finally { setBusy(false); }
  }

  if (isInitializing || isLoadingMember) return <StaffPage title="Activate invitation" settings={false} allowWithoutMember><ActivityIndicator color={appearance.accent} /></StaffPage>;
  if (serviceError) return <Redirect href="/network-error" />;
  if (member?.active) return <Redirect href="/dashboard" />;

  if (user && memberError === ACCOUNT_PAUSED_MESSAGE) return <StaffPage title="Account access paused" settings={false} allowWithoutMember>
    <Text style={ui.rowTitle}>{user.email}</Text>
    <Text style={ui.muted}>{ACCOUNT_PAUSED_MESSAGE}</Text>
    <Pressable accessibilityRole="button" disabled={busy} style={styles.button} onPress={() => void perform(refreshMember)}><Text style={styles.buttonText}>Owner restored access? Check again</Text></Pressable>
    <Pressable accessibilityRole="button" disabled={busy} style={styles.link} onPress={() => void perform(async () => { await logout(); router.replace('/login'); })}><Text style={ui.link}>Sign out</Text></Pressable>
    {error && <Text accessibilityRole="alert" style={ui.muted}>{error}</Text>}
  </StaffPage>;

  return <StaffPage title="Activate invitation" settings={false} allowWithoutMember>
    {!user ? <>
      <Text style={ui.muted}>Use the email on your invitation. One account works across your assigned branches.</Text>
      <Pressable accessibilityRole="button" disabled={busy} style={styles.link} onPress={() => router.replace({ pathname: "/login", params: { email: email.trim() } })}><Text style={ui.link}>Already registered? Sign in</Text></Pressable>
      <Text style={styles.label}>Invited email address</Text>
      <TextInput accessibilityLabel="Invited email address" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" editable={!busy} style={styles.input} />
      <Text style={styles.label}>Choose a password</Text>
      <TextInput accessibilityLabel="Choose a password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" autoCapitalize="none" editable={!busy} style={styles.input} />
      <Text style={styles.label}>Confirm password</Text>
      <TextInput accessibilityLabel="Confirm password" value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry autoComplete="new-password" autoCapitalize="none" editable={!busy} style={styles.input} />
      <Pressable accessibilityRole="button" disabled={busy} style={styles.button} onPress={() => void perform(async () => {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) throw new Error("Enter your invited email address.");
        if (password !== confirmPassword) throw new Error("Passwords do not match.");
        await createEmployeeAccount({ email, password });
        setPassword(""); setConfirmPassword("");
        try {
          await sendEmployeeVerification();
          setMessage("Account created. Check your inbox and spam folder for the verification email, then return here.");
        } catch {
          setMessage("Your account was created, but the verification email could not be sent. Use Send verification email to retry.");
        }
      })}><Text style={styles.buttonText}>Create my account</Text></Pressable>
      <Text style={ui.muted}>Already used Google to sign in? You can set a password for that account.</Text>
      <Pressable accessibilityRole="button" disabled={busy} style={styles.link} onPress={() => void perform(async () => {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) throw new Error("Enter a valid email address first.");
        await resetPassword(email);
        setMessage("If an account exists for this email, check your inbox and spam folder for the password setup link. Then sign in.");
      })}><Text style={ui.link}>Reset password for an existing account</Text></Pressable>
    </> : <>
      <Text style={ui.rowTitle}>{user.email}</Text>
      <BranchPicker disabled={busy} />
      <Text style={ui.muted}>{user.emailVerified ? "Your email is verified. Activate your pending branch invitation below." : "Verify this email before activating employee access. Open the verification link in your email, then return to this screen."}</Text>
      {!user.emailVerified && <Pressable accessibilityRole="button" disabled={busy} style={styles.button} onPress={() => void perform(async () => {
        await sendEmployeeVerification();
        setMessage("Verification email sent. Check your inbox and spam folder.");
      })}><Text style={styles.buttonText}>Send verification email</Text></Pressable>}
      <Pressable accessibilityRole="button" disabled={busy || isLoadingMember} style={styles.button} onPress={() => void perform(async () => {
        if (!await refreshEmployeeVerification()) throw new Error("Your email is not verified yet. Open the link in your verification email first.");
        await refreshMember();
        setMessage("Access refreshed. If the invitation is still unavailable, confirm the email and branch with the owner.");
      })}><Text style={styles.buttonText}>{user.emailVerified ? "Activate branch access" : "I verified my email"}</Text></Pressable>
      {memberError && <Text style={ui.muted}>{memberError}</Text>}
      <Pressable accessibilityRole="button" disabled={busy} style={styles.link} onPress={() => void perform(async () => { await logout(); router.replace("/login"); })}><Text style={ui.link}>Use another email</Text></Pressable>
    </>}
    {(busy || isLoadingMember) && <ActivityIndicator color={appearance.accent} />}
    {message && <Text accessibilityLiveRegion="polite" style={ui.muted}>{message}</Text>}
    {error && <View style={styles.error}><Text accessibilityRole="alert" style={{ color: appearance.error }}>{error}</Text></View>}
  </StaffPage>;
}

const styles = StyleSheet.create({
  label: { color: appearance.text, marginTop: 18, marginBottom: 8 },
  input: controls.field,
  button: { ...controls.primary, marginVertical: space.lg },
  buttonText: controls.primaryText,
  link: { paddingVertical: 14 },
  error: { backgroundColor: appearance.errorSurface, padding: 14, borderRadius: radius.control, marginTop: 12 },
});
