import { SupportLinks } from "@/src/components/SupportLinks";
import { Image } from "expo-image";
import { appearance, controls, layout, space, textStyles, fontSize } from "@/src/constants/appearance";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { useAuth } from "@/src/features/auth/useAuth";

export default function LoginScreen() {
  const { login, resetPassword, isSubmitting, errorMessage, clearError } = useAuth();

  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(typeof params.email === "string" ? params.email : "");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [password, setPassword] = useState("");

  useEffect(() => {
    clearError();
  }, [clearError]);

  async function handleLogin() {
    if (isSubmitting) return;
    setFeedback(null);
    clearError();
    const normalizedEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setFeedback("Enter a valid email address.");
      return;
    }

    if (!password) {
      setFeedback("Enter your password.");
      return;
    }

    try {
      await login({
        email: normalizedEmail,
        password,
      });

      router.replace("/activate");
    } catch {
      // Error is already displayed through errorMessage.
    }
  }

  async function handleForgotPassword() {
    if (isSubmitting) return;
    setFeedback(null);
    clearError();
    const normalizedEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setFeedback("Enter your registered email address first.");
      return;
    }

    try {
      await resetPassword(normalizedEmail);

      setFeedback(
        "If you have an account, check your inbox and spam folder for the reset link. New staff should activate their invitation first.",
      );
    } catch {
      // Error is already displayed through errorMessage.
    }
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        contentContainerStyle={[
          styles.container,
          { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.logoContainer}>
          <Image
            source={require("../../assets/images/caffe.webp")}
            style={styles.art}
            contentFit="contain"
            accessible={false}
          />
          <Text style={styles.brand}>Flore D’Amore</Text>
        </View>

        <View style={styles.card}>
          <Text accessibilityRole="header" style={styles.heading}>
            Staff sign in
          </Text>

          <Text style={styles.label}>Email address</Text>

          <TextInput
            accessibilityLabel="Email address"
            autoComplete="email"
            value={email}
            onChangeText={(value) => {
              setEmail(value);
              clearError();
            }}
            placeholder="Your work email"
            placeholderTextColor={appearance.muted}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
            editable={!isSubmitting}
            style={styles.input}
          />

          <View style={styles.passwordRow}>
            <Text style={styles.passwordLabel}>Password</Text>
            <Pressable
              accessibilityRole="button"
              onPress={handleForgotPassword}
              disabled={isSubmitting}
              style={styles.forgotButton}
            >
              <Text style={styles.forgotText}>Forgot password?</Text>
            </Pressable>
          </View>

          <TextInput
            accessibilityLabel="Password"
            autoComplete="current-password"
            value={password}
            onChangeText={(value) => {
              setPassword(value);
              clearError();
            }}
            placeholder="Enter your password"
            placeholderTextColor={appearance.muted}
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
            textContentType="password"
            editable={!isSubmitting}
            onSubmitEditing={handleLogin}
            style={styles.input}
          />

          {feedback ? (
            <Text accessibilityLiveRegion="polite" style={styles.description}>
              {feedback}
            </Text>
          ) : null}

          {errorMessage ? (
            <View style={styles.errorContainer}>
              <Text accessibilityRole="alert" style={styles.errorText}>
                {errorMessage}
              </Text>
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Sign in"
            accessibilityState={{ disabled: isSubmitting, busy: isSubmitting }}
            onPress={handleLogin}
            disabled={isSubmitting}
            style={({ pressed }) => [
              styles.loginButton,
              pressed && styles.buttonPressed,
              isSubmitting && styles.buttonDisabled,
            ]}
          >
            {isSubmitting ? (
              <ActivityIndicator color={appearance.onAccent} />
            ) : (
              <Text style={styles.loginButtonText}>Sign in</Text>
            )}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            style={styles.forgotButton}
            disabled={isSubmitting}
            onPress={() => router.push({ pathname: "/activate", params: { email: email.trim() } })}
          >
            <Text style={styles.forgotText}>Activate an invitation</Text>
          </Pressable>
        </View>
        <SupportLinks />
        <Text style={styles.footer}>Authorised Flore D’Amore staff only</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: appearance.background },
  container: {
    flexGrow: 1,
    justifyContent: "center",
    width: "100%",
    alignSelf: "center",
    maxWidth: layout.form,
    paddingHorizontal: space.xl,
  },
  logoContainer: { alignItems: "center", marginBottom: space.xl },
  art: { width: "50%", maxWidth: layout.art, aspectRatio: 1 },
  brand: { ...textStyles.title, fontSize: fontSize.display, marginTop: space.sm },
  card: { paddingTop: space.gutter, borderTopWidth: 1, borderColor: appearance.border },
  heading: textStyles.section,
  label: {
    ...textStyles.detail,
    color: appearance.text,
    fontWeight: "600",
    marginTop: space.lg,
    marginBottom: space.sm,
  },
  passwordRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    columnGap: space.sm,
  },
  passwordLabel: { ...textStyles.detail, color: appearance.text, fontWeight: "600" },
  input: controls.field,
  description: { ...textStyles.detail, marginTop: space.md },
  errorContainer: { marginTop: space.md },
  errorText: { ...textStyles.detail, color: appearance.error },
  loginButton: { ...controls.primary, marginTop: space.xl, marginBottom: space.sm },
  loginButtonText: controls.primaryText,
  buttonPressed: controls.pressed,
  buttonDisabled: { opacity: 0.5 },
  forgotButton: { minHeight: layout.target, justifyContent: "center", alignItems: "center" },
  forgotText: { ...textStyles.detail, color: appearance.accent, fontWeight: "600" },
  footer: { ...textStyles.detail, fontSize: fontSize.caption, textAlign: "center" },
});
