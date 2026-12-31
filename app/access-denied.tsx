import { appearance, controls, layout, space, textStyles } from '@/src/constants/appearance';
import { router } from "expo-router";
import { useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View, ScrollView,
} from "react-native";
import { useBranch } from "@/src/features/branches/useBranch";
import { useRole } from "@/src/features/members/useRole";

import {
  SafeAreaView,
} from "react-native-safe-area-context";

export default function AccessDeniedScreen() {
  const { branches, branch, selectBranch, refreshBranches } = useBranch();
  const { memberError, refreshMember } = useRole();
  const [refreshing, setRefreshing] = useState(false);
  const recover = async () => {
    try {
      setRefreshing(true);
      await refreshBranches();
      await refreshMember();
      router.replace("/dashboard");
    } finally {
      setRefreshing(false);
    }
  };
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Access denied</Text>

        <Text style={styles.message}>{memberError || "Your role does not have permission to open this section."}</Text>

        <Text style={styles.help}>If you work at another location, choose your assigned branch and refresh access.</Text>

        <View style={styles.branchList}>
          {branches.map((item) => (
            <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ selected: branch?.businessId === item.businessId }} onPress={() => void selectBranch(item)} style={[styles.branch, branch?.businessId === item.businessId && styles.branchSelected]}>
              <Text style={styles.branchText}>{item.name}</Text>
            </Pressable>
          ))}
        </View>

        <Pressable
          disabled={refreshing}
          onPress={() => void recover()}
          style={styles.button}
        >
          <Text style={styles.buttonText}>
            {refreshing ? "Checking access..." : "Refresh access"}
          </Text>
        </Pressable>

        <Pressable onPress={() => router.push("/activate")} style={styles.secondaryButton}><Text style={styles.secondaryText}>Activate an employee invitation</Text></Pressable>

        <Pressable onPress={() => router.replace("/dashboard")} style={styles.secondaryButton}>
          <Text style={styles.secondaryText}>Return to dashboard</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: controls.page,
  container: { flexGrow: 1, justifyContent: "center", padding: space.xl, gap: space.md, alignSelf: "center", width: "100%", maxWidth: layout.form },
  title: textStyles.title,
  message: textStyles.body,
  help: textStyles.detail,
  branchList: { gap: space.sm },
  branch: { ...controls.field, justifyContent: "center" },
  branchSelected: { borderColor: appearance.accent, backgroundColor: appearance.surfaceRaised },
  branchText: textStyles.body,
  button: controls.primary,
  buttonText: controls.primaryText,
  secondaryButton: { minHeight: layout.target, alignItems: "center", justifyContent: "center" },
  secondaryText: { ...textStyles.body, color: appearance.accent },
});
