import { appearance } from '@/src/constants/appearance';
import { View } from "react-native";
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


export default function PosLayout() {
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


  /*
   * =====================================================
   * LOADING
   * =====================================================
   */

  if (
    isInitializing ||
    isLoadingMember
  ) {
    return (
      <LoadingScreen
        message="Loading café operations..."
      />
    );
  }


  /*
   * =====================================================
   * AUTH
   * =====================================================
   */

  if (!user) {
    return (
      <Redirect
        href="/login"
      />
    );
  }


  /*
   * =====================================================
   * NETWORK
   * =====================================================
   */

  if (serviceError) return <Redirect href="/network-error" />;

  if (
    memberError &&
    isNetworkError(
      memberError
    )
  ) {
    return (
      <Redirect
        href="/network-error"
      />
    );
  }


  /*
   * =====================================================
   * ACCESS
   * =====================================================
   */

  if (!member && !isLoadingMember) return <Redirect href="/activate" />;

  if (
    !member ||
    memberError
  ) {
    return (
      <Redirect
        href="/access-denied"
      />
    );
  }


  /*
   * =====================================================
   * POS ROUTES
   * =====================================================
   */

  return (
    <StaffNavigation>
    <View style={{ flex: 1, width: "100%", maxWidth: 760, alignSelf: "center" }}>
    <Stack
      screenOptions={{
        headerShown:
          false,

        contentStyle: {
          backgroundColor:
            appearance.background,
        },
      }}
    />
    </View>
    </StaffNavigation>
  );
}