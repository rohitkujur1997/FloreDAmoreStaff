import { SupportLinks } from "@/src/components/SupportLinks";
import { CafeMark } from "@/src/components/CafeMark";
import { appearance } from "@/src/constants/appearance";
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
  const {
    login,
    resetPassword,
    isSubmitting,
    errorMessage,
    clearError,
  } = useAuth();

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
      setFeedback("Please enter your password.");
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

      setFeedback("If an account exists for this email, a password reset link has been sent. Check your inbox and spam folder, reset your password, then sign in. New invitation? Create your account using the activation option below first.");
    } catch {
      // Error is already displayed through errorMessage.
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={[styles.container, { paddingTop: Math.max(insets.top, 48), paddingBottom: Math.max(insets.bottom, 32) }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.logoContainer}>
          <CafeMark size={88} />

          <Text style={styles.brand}>FLORE D’AMORE</Text>
          <Text style={styles.subtitle}>STAFF OPERATIONS</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>Welcome back</Text>

          <Text style={styles.description}>
            A thoughtful service starts here. Sign in to your café workspace.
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
            placeholder="staff@floredamore.com"
            placeholderTextColor="#7A817C"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="emailAddress"
            editable={!isSubmitting}
            style={styles.input}
          />

          <Text style={styles.label}>Password</Text>

          <TextInput
            accessibilityLabel="Password"
            autoComplete="current-password"
            value={password}
            onChangeText={(value) => {
              setPassword(value);
              clearError();
            }}
            placeholder="Enter your password"
            placeholderTextColor="#7A817C"
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
            textContentType="password"
            editable={!isSubmitting}
            onSubmitEditing={handleLogin}
            style={styles.input}
          />

          {feedback ? <Text accessibilityLiveRegion="polite" style={styles.description}>{feedback}</Text> : null}

          {errorMessage ? (
            <View style={styles.errorContainer}>
              <Text style={styles.errorText}>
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
              <ActivityIndicator color={appearance.background} />
            ) : (
              <Text style={styles.loginButtonText}>
                Sign in
              </Text>
            )}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={handleForgotPassword}
            disabled={isSubmitting}
            style={styles.forgotButton}
          >
            <Text style={styles.forgotText}>
              Forgot password?
            </Text>
          </Pressable>
        </View>

        <Pressable accessibilityRole="button" style={styles.forgotButton} disabled={isSubmitting} onPress={() => router.push({ pathname: "/activate", params: { email: email.trim() } })}><Text style={styles.forgotText}>Invited employee? Activate your account</Text></Pressable>

        <SupportLinks />
        <Text style={styles.footer}>
          Authorised Flore D’Amore staff only
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: appearance.background,
  },

  container: {
    flexGrow: 1,
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    justifyContent: "center",
    paddingHorizontal: 22,
    paddingVertical: 48,
  },

  logoContainer: {
    alignItems: "center",
    marginBottom: 34,
  },

  logoCircle: {
    width: 74,
    height: 74,
    borderRadius: 37,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "#C99A43",
    backgroundColor: "#0D281C",
  },

  logoLetter: {
    color: appearance.gold,
    fontSize: 42,
    fontWeight: "600",
  },

  brand: {
    color: appearance.cream,
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: 2.5,
    marginTop: 18,
  },

  subtitle: {
    color: "#C99A43",
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 3,
    marginTop: 8,
  },

  card: {
    backgroundColor: appearance.surface,
    borderWidth: 1,
    borderColor: appearance.border,
    borderRadius: 24,
    padding: 22,
  },

  heading: {
    color: appearance.cream,
    fontSize: 32,
    fontFamily: appearance.displayFont,
    fontWeight: "400",
  },

  description: {
    color: "#B7B9B5",
    fontSize: 14,
    lineHeight: 21,
    marginTop: 8,
    marginBottom: 24,
  },

  label: {
    color: "#E8DDC9",
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 8,
  },

  input: {
    height: 54,
    color: "#FFFFFF",
    fontSize: 16,
    backgroundColor: "#091D14",
    borderWidth: 1,
    borderColor: appearance.border,
    borderRadius: 14,
    paddingHorizontal: 16,
    marginBottom: 18,
  },

  errorContainer: {
    backgroundColor: "#42201E",
    borderWidth: 1,
    borderColor: "#7D3730",
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },

  errorText: {
    color: "#FFCAC4",
    fontSize: 13,
    lineHeight: 19,
  },

  loginButton: {
    height: 54,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: appearance.gold,
    borderRadius: 14,
    marginTop: 4,
  },

  loginButtonText: {
    color: appearance.background,
    fontSize: 16,
    fontWeight: "800",
  },

  buttonPressed: {
    opacity: 0.85,
  },

  buttonDisabled: {
    opacity: 0.65,
  },

  forgotButton: {
    alignItems: "center",
    paddingVertical: 16,
  },

  forgotText: {
    color: appearance.gold,
    fontSize: 14,
    fontWeight: "600",
  },

  footer: {
    color: "#78877D",
    fontSize: 12,
    textAlign: "center",
    marginTop: 28,
  },
});