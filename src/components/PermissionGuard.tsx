import { Redirect } from "expo-router";

import type {
  PropsWithChildren,
} from "react";

import type {
  Permission,
} from "@/src/constants/permissions";

import {
  useRole,
} from "@/src/features/members/useRole";

import {
  isNetworkError,
} from "@/src/utils/network-error";

import LoadingScreen from "./LoadingScreen";

interface PermissionGuardProps
  extends PropsWithChildren {
  permission: Permission;
}

export default function PermissionGuard({
  permission,
  children,
}: PermissionGuardProps) {
  const {
    member,
    isLoadingMember,
    memberError,
    serviceError,
    hasPermission,
  } = useRole();

  if (isLoadingMember) {
    return (
      <LoadingScreen
        message="Checking your permissions..."
      />
    );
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

  if (
    !member ||
    memberError ||
    !hasPermission(permission)
  ) {
    return (
      <Redirect href="/access-denied" />
    );
  }

  return children;
}