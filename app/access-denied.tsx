import { appearance } from '@/src/constants/appearance';
import { router } from "expo-router";
import { useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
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
      <View style={styles.container}>
        <View style={styles.iconContainer}>
          <Text style={styles.icon}>!</Text>
        </View>

        <Text style={styles.title}>Access denied</Text>

        <Text style={styles.message}>{memberError || "Your role does not have permission to open this section."}</Text>

        <Text style={styles.help}>If you work at another location, choose your assigned branch and refresh access.</Text>

        <View style={styles.branchList}>
          {branches.map((item) => (
            <Pressable key={item.id} onPress={() => void selectBranch(item)} style={[styles.branch, branch?.businessId === item.businessId && styles.branchSelected]}>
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
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: appearance.background,
  },

  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
  },

  iconContainer: {
    width: 76,
    height: 76,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 38,
    backgroundColor: "#42201E",
    borderWidth: 1,
    borderColor: "#8A423A",
  },

  icon: {
    color: "#FFCAC4",
    fontSize: 38,
    fontWeight: "800",
  },

  title: {
      fontFamily: appearance.displayFont,
    color: appearance.cream,
    fontSize: 28,
    fontWeight: '400',
    marginTop: 24,
  },

  message: {
    maxWidth: 320,
    color: "#B7BDB9",
    fontSize: 15,
    lineHeight: 23,
    textAlign: "center",
    marginTop: 10,
  },
  help: { maxWidth: 330, color: "#A9B8B0", fontSize: 14, lineHeight: 21, textAlign: "center", marginTop: 20 },
  branchList: { width: "100%", maxWidth: 340, flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8, marginTop: 14 },
  branch: { borderWidth: 1, borderColor: appearance.border, borderRadius: 14, paddingHorizontal: 13, paddingVertical: 9 },
  branchSelected: { borderColor: appearance.gold, backgroundColor: appearance.surface },
  branchText: { color: appearance.cream, fontSize: 13, fontWeight: "700" },

  button: {
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: appearance.gold,
    borderRadius: 14,
    paddingHorizontal: 24,
    marginTop: 28,
  },

  buttonText: {
    color: appearance.background,
    fontSize: 15,
    fontWeight: "800",
  },
  secondaryButton: { marginTop: 14, padding: 12 },
  secondaryText: { color: appearance.gold, fontWeight: "700" },
});
