import { appearance } from '@/src/constants/appearance';
import { Redirect, Stack } from "expo-router";

import LoadingScreen from "@/src/components/LoadingScreen";
import { useAuth } from "@/src/features/auth/useAuth";

export default function AuthLayout() {
  const { user, isInitializing } = useAuth();

  if (isInitializing) {
    return <LoadingScreen />;
  }

  if (user) {
    return <Redirect href="/activate" />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: {
          backgroundColor: appearance.background,
        },
      }}
    />
  );
}