import { Redirect } from "expo-router";

import LoadingScreen from "@/src/components/LoadingScreen";
import { useAuth } from "@/src/features/auth/useAuth";

export default function IndexScreen() {
  const { user, isInitializing } = useAuth();

  if (isInitializing) {
    return <LoadingScreen />;
  }

  if (!user) {
    return <Redirect href="/login" />;
  }

  return <Redirect href="/dashboard" />;
}