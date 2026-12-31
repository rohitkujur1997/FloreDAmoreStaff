import { useReducedMotion } from "react-native-reanimated";
import { appearance, controls, radius, space, textStyles } from "@/src/constants/appearance";
import { StaffPage, ui } from "@/src/components/StaffPage";
import { router } from "expo-router";
import { createCafeBranch } from "@/src/features/branches/branch.service";
import { useBranch } from "@/src/features/branches/useBranch";
import { useRole } from "@/src/features/members/useRole";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function BranchesScreen() {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { branches, branch, isLoadingBranches, selectBranch, refreshBranches } = useBranch();
  const { role, member } = useRole();
  const [visible, setVisible] = useState(false);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [saving, setSaving] = useState(false);
  async function switchBranch(nextBranch: (typeof branches)[number]) {
    if (nextBranch.businessId === branch?.businessId) return;
    try {
      await selectBranch(nextBranch);
      router.replace("/dashboard");
    } catch {
      Alert.alert("Unable to switch branch", "Please check your connection and try again.");
    }
  }
  async function addBranch() {
    if (!member) return;
    try {
      setSaving(true);
      await createCafeBranch({
        id: name,
        name,
        address,
        ownerId: member.uid,
        ownerName: member.name,
        ownerEmail: member.email,
      });
      await refreshBranches();
      setVisible(false);
      setName("");
      setAddress("");
      Alert.alert("Branch created", "You can now switch to the new branch.");
    } catch (error) {
      Alert.alert("Unable to create branch", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <StaffPage title="Branches" back>
      <Text style={styles.help}>Select a branch to see its team and orders.</Text>
      {isLoadingBranches ? (
        <ActivityIndicator color={appearance.accent} />
      ) : (
        branches.map((item) => (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: branch?.businessId === item.businessId }}
            key={item.id}
            onPress={() => void switchBranch(item)}
            style={[ui.row, branch?.businessId === item.businessId && styles.selected]}
          >
            <View style={{ flex: 1 }}>
              <Text style={ui.rowTitle}>{item.name}</Text>
              <Text style={ui.muted}>{item.address || "Flore D’Amore café branch"}</Text>
            </View>
            <Text style={styles.current}>
              {branch?.businessId === item.businessId ? "Current" : "Switch"}
            </Text>
          </Pressable>
        ))
      )}
      {!isLoadingBranches && branches.length === 0 && (
        <View style={ui.row}>
          <Text style={ui.muted}>No branches available. Ask your café manager to confirm your access.</Text>
        </View>
      )}
      {role === "owner" ? (
        <Pressable onPress={() => setVisible(true)} style={styles.add}>
          <Text style={styles.addText}>Add branch</Text>
        </Pressable>
      ) : null}
      <Modal
        visible={visible}
        transparent
        animationType={reduced ? "fade" : "slide"}
        onRequestClose={() => {
          if (!saving) setVisible(false);
        }}
      >
        <View style={styles.backdrop}>
          <View style={[styles.modal, { paddingBottom: space.xl + insets.bottom }]}>
            <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled">
              <Text style={styles.modalTitle}>New branch</Text>
              <Text style={styles.label}>Branch name</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="e.g. Flore D'Amore - Indrapuri Bhopal"
                placeholderTextColor={appearance.muted}
                style={styles.input}
              />
              <Text style={styles.label}>Address (optional)</Text>
              <TextInput
                value={address}
                onChangeText={setAddress}
                placeholder="Branch address"
                placeholderTextColor={appearance.muted}
                style={styles.input}
              />
              <Text style={styles.note}>
                Switch to the new branch and open Team members to assign staff. Each branch has its own menu
                and orders.
              </Text>
              <View style={styles.actions}>
                <Pressable disabled={saving} onPress={() => setVisible(false)} style={styles.cancel}>
                  <Text style={ui.link}>Cancel</Text>
                </Pressable>
                <Pressable disabled={saving} onPress={() => void addBranch()} style={styles.create}>
                  {saving ? (
                    <ActivityIndicator color={appearance.onAccent} />
                  ) : (
                    <Text style={styles.addText}>Create branch</Text>
                  )}
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </StaffPage>
  );
}
const styles = StyleSheet.create({
  help: { ...textStyles.detail, marginBottom: space.md },
  selected: { borderBottomColor: appearance.accent },
  current: { color: appearance.accent, fontWeight: "600" },
  add: { ...controls.primary, marginTop: space.lg },
  create: { ...controls.primary, flex: 2 },
  addText: controls.primaryText,
  backdrop: { flex: 1, backgroundColor: appearance.scrim, justifyContent: "flex-end" },
  modal: {
    maxHeight: "90%",
    backgroundColor: appearance.surface,
    padding: space.xl,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
  },
  modalTitle: { ...textStyles.title, marginBottom: space.md },
  label: { ...textStyles.body, marginBottom: space.sm, marginTop: space.md },
  input: { ...controls.field, backgroundColor: appearance.background },
  note: { ...textStyles.detail, marginTop: space.lg },
  actions: { flexDirection: "row", gap: space.md, marginTop: space.xl },
  cancel: { flex: 1, alignItems: "center", justifyContent: "center" },
});
