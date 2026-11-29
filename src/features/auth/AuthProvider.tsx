import { staffReadCache } from "@/src/cache/read-cache";
import {
    onAuthStateChanged,
    type User,
} from "firebase/auth";
import {
    createContext,
    useCallback,
    useEffect,
    useMemo,
    useState,
    type PropsWithChildren,
} from "react";

import { auth } from "@/src/config/firebase";

import { getAuthErrorMessage } from "./auth.errors";
import {
    loginWithEmailAndPassword,
    logoutCurrentUser,
    sendResetPasswordEmail,
} from "./auth.service";
import type {
    AuthContextValue,
    LoginCredentials,
} from "./auth.types";

export const AuthContext = createContext<AuthContextValue | null>(
  null
);

export function AuthProvider({
  children,
}: PropsWithChildren) {
  const [user, setUser] = useState<User | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(
    null
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(
      auth,
      (authenticatedUser) => {
        staffReadCache.clear();
        setUser(authenticatedUser);
        setIsInitializing(false);
      },
      (error) => {
        setErrorMessage(getAuthErrorMessage(error));
        setIsInitializing(false);
      }
    );

    return unsubscribe;
  }, []);

  const clearError = useCallback(() => {
    setErrorMessage(null);
  }, []);

  const login = useCallback(
    async (credentials: LoginCredentials) => {
      setIsSubmitting(true);
      setErrorMessage(null);

      try {
        await loginWithEmailAndPassword(credentials);
      } catch (error) {
        const message = getAuthErrorMessage(error);
        setErrorMessage(message);
        throw new Error(message);
      } finally {
        setIsSubmitting(false);
      }
    },
    []
  );

  const logout = useCallback(async () => {
    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      await logoutCurrentUser();
    } catch (error) {
      const message = getAuthErrorMessage(error);
      setErrorMessage(message);
      throw new Error(message);
    } finally {
      setIsSubmitting(false);
    }
  }, []);

  const resetPassword = useCallback(
    async (email: string) => {
      setIsSubmitting(true);
      setErrorMessage(null);

      try {
        await sendResetPasswordEmail(email);
      } catch (error) {
        const message = getAuthErrorMessage(error);
        setErrorMessage(message);
        throw new Error(message);
      } finally {
        setIsSubmitting(false);
      }
    },
    []
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isInitializing,
      isSubmitting,
      errorMessage,
      login,
      logout,
      resetPassword,
      clearError,
    }),
    [
      user,
      isInitializing,
      isSubmitting,
      errorMessage,
      login,
      logout,
      resetPassword,
      clearError,
    ]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}