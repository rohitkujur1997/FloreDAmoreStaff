import { appearance } from '@/src/constants/appearance';
import StaffNavigation from "@/src/components/navigation/StaffNavigation";
import {
  Redirect,
  Stack,
} from "expo-router";

import LoadingScreen from "@/src/components/LoadingScreen";

import {
  useAuth,
} from "@/src/features/auth/useAuth";

import {
  useRole,
} from "@/src/features/members/useRole";

import {
  isNetworkError,
} from "@/src/utils/network-error";

export default function DashboardLayout() {
  const {
    user,
    isInitializing,
  } = useAuth();

  const {
    member,
    isLoadingMember,
    memberError,
    serviceError,
  } = useRole();

  if (
    isInitializing ||
    isLoadingMember
  ) {
    return (
      <LoadingScreen
        message="Loading your staff profile..."
      />
    );
  }

  if (!user) {
    return <Redirect href="/login" />;
  }

  if (serviceError) return <Redirect href="/network-error" />;

  if (
    memberError &&
    isNetworkError(memberError)
  ) {
    return (
      <Redirect href="/network-error" />
    );
  }

  if (!member && !isLoadingMember) return <Redirect href="/activate" />;

  if (
    !member ||
    memberError
  ) {
    return (
      <Redirect href="/access-denied" />
    );
  }

  return (
    <StaffNavigation>
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: {
          backgroundColor: appearance.background,
        },
      }}
    />
    </StaffNavigation>
  );
}