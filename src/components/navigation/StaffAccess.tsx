import { Redirect, Stack } from "expo-router";
import type { PropsWithChildren } from "react";
import { useReducedMotion } from "react-native-reanimated";
import { appearance } from "@/src/constants/appearance";
import { useAuth } from "@/src/features/auth/useAuth";
import { useRole } from "@/src/features/members/useRole";
import { isNetworkError } from "@/src/utils/network-error";
import LoadingScreen from "../LoadingScreen";

export function StaffAccess({ children }: PropsWithChildren) {
  const { user, isInitializing } = useAuth();
  const { member, isLoadingMember, memberError, serviceError } = useRole();
  if (isInitializing || isLoadingMember) return <LoadingScreen message="Loading your staff profile…" />;
  if (!user) return <Redirect href="/login" />;
  if (serviceError || (memberError && isNetworkError(memberError))) return <Redirect href="/network-error" />;
  if (!member) return <Redirect href="/activate" />;
  if (memberError) return <Redirect href="/access-denied" />;
  return children;
}

export function StaffStack() {
  const reduced = useReducedMotion();
  return (
    <StaffAccess>
      <Stack
        screenOptions={{
          animation: reduced ? "fade" : "default",
          headerShown: false,
          contentStyle: { backgroundColor: appearance.background },
        }}
      />
    </StaffAccess>
  );
}
