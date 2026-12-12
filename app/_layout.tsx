import { OfflineStatus } from "@/src/features/offline/OfflineStatus";
import { appearance } from '@/src/constants/appearance';
import { CustomerNotificationDispatch } from "@/src/features/notifications/CustomerNotificationDispatch";
import {
  Stack,
} from "expo-router";

import {
  StatusBar,
} from "expo-status-bar";

import {
  AuthProvider,
} from "@/src/features/auth/AuthProvider";

import {
  RoleProvider,
} from "@/src/features/members/RoleProvider";
import { BranchProvider } from "@/src/features/branches/BranchProvider";
import { StaffPushRegistration } from "@/src/features/notifications/StaffPushRegistration";

export default function RootLayout() {
  return (
    <AuthProvider>
      <BranchProvider>
        <RoleProvider>
          <StaffPushRegistration />
          <CustomerNotificationDispatch />
          <StatusBar style="light" />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: appearance.background } }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="(auth)" />
            <Stack.Screen name="(dashboard)" />
            <Stack.Screen name="(pos)" />
            <Stack.Screen name="access-denied" />
            <Stack.Screen name="network-error" />
          </Stack>
          <OfflineStatus />
        </RoleProvider>
      </BranchProvider>
    </AuthProvider>
  );
}
