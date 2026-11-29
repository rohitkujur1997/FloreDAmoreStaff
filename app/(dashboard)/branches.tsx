import { appearance } from '@/src/constants/appearance';
import { StaffPage, ui } from "@/src/components/StaffPage";
import { router } from "expo-router";
import { createCafeBranch } from "@/src/features/branches/branch.service";
import { useBranch } from "@/src/features/branches/useBranch";
import { useRole } from "@/src/features/members/useRole";
import { useState } from "react";
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function BranchesScreen() {
  const { branches, branch, isLoadingBranches, selectBranch, refreshBranches } = useBranch();
  const { role, member } = useRole();
  const [visible, setVisible] = useState(false); const [name, setName] = useState(""); const [address, setAddress] = useState(""); const [saving, setSaving] = useState(false);
  async function switchBranch(nextBranch: typeof branches[number]) {
    if (nextBranch.businessId === branch?.businessId) return;
    try { await selectBranch(nextBranch); router.replace("/(dashboard)/dashboard"); }
    catch { Alert.alert("Unable to switch branch", "Please check your connection and try again."); }
  }
  async function addBranch() { if (!member) return; try { setSaving(true); await createCafeBranch({ id: name, name, address, ownerId: member.uid, ownerName: member.name, ownerEmail: member.email }); await refreshBranches(); setVisible(false); setName(""); setAddress(""); Alert.alert("Branch created", "You can now switch to the new branch."); } catch (error) { Alert.alert("Unable to create branch", error instanceof Error ? error.message : "Please try again."); } finally { setSaving(false); } }
  return <StaffPage title="Branches" back>
    <Text style={styles.help}>Your café, your workspace. Select a branch to see its team and orders.</Text>
    {isLoadingBranches ? <ActivityIndicator color={appearance.gold} /> : branches.map((item) => <Pressable accessibilityRole="button" accessibilityState={{ selected: branch?.businessId === item.businessId }} key={item.id} onPress={() => void switchBranch(item)} style={[ui.row, branch?.businessId === item.businessId && styles.selected]}><View style={{ flex: 1 }}><Text style={ui.rowTitle}>{item.name}</Text><Text style={ui.muted}>{item.address || "Flore D’Amore café branch"}</Text></View><Text style={styles.current}>{branch?.businessId === item.businessId ? "Current" : "Switch"}</Text></Pressable>)}
    {!isLoadingBranches && branches.length === 0 && <View style={ui.row}><Text style={ui.muted}>No branches available. Ask your café manager to confirm your access.</Text></View>}
    {role === "owner" ? <Pressable onPress={() => setVisible(true)} style={styles.add}><Text style={styles.addText}>Add branch</Text></Pressable> : null}
    <Modal visible={visible} transparent animationType="slide" onRequestClose={() => setVisible(false)}><View style={styles.backdrop}><View style={styles.modal}><ScrollView keyboardShouldPersistTaps="handled"><Text style={styles.modalTitle}>New branch</Text><Text style={styles.label}>Branch name</Text><TextInput value={name} onChangeText={setName} placeholder="e.g. Flore D'Amore - Indrapuri Bhopal" placeholderTextColor="#66756B" style={styles.input}/><Text style={styles.label}>Address (optional)</Text><TextInput value={address} onChangeText={setAddress} placeholder="Branch address" placeholderTextColor="#66756B" style={styles.input}/><Text style={styles.note}>A clean branch starts with its own menu, orders, and employees. Assign employees from Café Employees after switching to it.</Text><View style={styles.actions}><Pressable onPress={() => setVisible(false)} style={styles.cancel}><Text style={ui.link}>Cancel</Text></Pressable><Pressable disabled={saving} onPress={() => void addBranch()} style={styles.add}>{saving ? <ActivityIndicator color={appearance.background}/> : <Text style={styles.addText}>Create branch</Text>}</Pressable></View></ScrollView></View></View></Modal>
  </StaffPage>;
}
const styles = StyleSheet.create({ screen:{flex:1,backgroundColor:appearance.background}, help:{color:appearance.muted,lineHeight:22,marginBottom:18}, selected:{borderColor:appearance.gold,borderWidth:1.5}, current:{color:appearance.gold,fontWeight:'800'}, add:{backgroundColor:appearance.gold,borderRadius:16,alignItems:'center',justifyContent:'center',minHeight:52,paddingHorizontal:18,marginTop:8}, addText:{color:appearance.background,fontWeight:'800',fontSize:16}, backdrop:{flex:1,backgroundColor:'rgba(0,0,0,.65)',justifyContent:'flex-end'}, modal:{backgroundColor:appearance.surface,padding:24,borderTopLeftRadius:28,borderTopRightRadius:28}, modalTitle:{color:appearance.cream,fontSize:25,fontWeight:'800',marginBottom:20}, label:{color:appearance.gold,fontWeight:'700',marginBottom:8,marginTop:12}, input:{backgroundColor:appearance.background,borderColor:appearance.border,borderWidth:1,borderRadius:13,color:appearance.cream,padding:14}, note:{color:appearance.muted,lineHeight:20,marginTop:18}, actions:{flexDirection:'row',gap:12,marginTop:24}, cancel:{flex:1,borderWidth:1,borderColor:appearance.border,borderRadius:16,alignItems:'center',justifyContent:'center',minHeight:52} });
