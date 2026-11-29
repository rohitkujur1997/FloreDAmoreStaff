import {
    createUserWithEmailAndPassword,
    sendEmailVerification,
    reload,
    getIdToken,
    sendPasswordResetEmail,
    signInWithEmailAndPassword,
    signOut,
    type UserCredential,
} from "firebase/auth";

import { FirebaseError } from "firebase/app";

import { auth } from "@/src/config/firebase";
import type { LoginCredentials } from "./auth.types";

export async function loginWithEmailAndPassword(
  credentials: LoginCredentials
): Promise<UserCredential> {
  const email = credentials.email.trim().toLowerCase();

  return signInWithEmailAndPassword(
    auth,
    email,
    credentials.password
  );
}

export async function logoutCurrentUser(): Promise<void> {
  await signOut(auth);
}

export async function sendResetPasswordEmail(
  emailAddress: string
): Promise<void> {
  const email = emailAddress.trim().toLowerCase();

  try {
    await sendPasswordResetEmail(auth, email);
  } catch (error) {
    // Keep the same response whether or not email enumeration protection is enabled.
    if (!(error instanceof FirebaseError) || error.code !== "auth/user-not-found") throw error;
  }
}

export async function createEmployeeAccount(credentials: LoginCredentials): Promise<void> {
  if (credentials.password.length < 8) throw new Error("Use a password with at least 8 characters.");
  await createUserWithEmailAndPassword(auth, credentials.email.trim().toLowerCase(), credentials.password);
}

export async function sendEmployeeVerification(): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sign in before verifying your email.");
  if (!user.emailVerified) await sendEmailVerification(user);
}

export async function refreshEmployeeVerification(): Promise<boolean> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sign in to activate your invitation.");
  await reload(user);
  await getIdToken(user, true);
  return user.emailVerified;
}
