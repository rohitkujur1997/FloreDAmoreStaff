import { appearance } from '@/src/constants/appearance';
import { getTeamDirectory } from "@/src/features/members/member-directory.service";
import {
  router,
  useFocusEffect,
} from "expo-router";

import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  SafeAreaView,
} from "react-native-safe-area-context";

import {
  useCallback,
  useState,
  useRef,
} from "react";

import PermissionGuard from "@/src/components/PermissionGuard";

import {
  PERMISSIONS,
} from "@/src/constants/permissions";

import {
  ROLE_LABELS,
} from "@/src/constants/roles";

import {
  useRole,
} from "@/src/features/members/useRole";

import type {
  BusinessMember,
} from "@/src/features/members/member.types";

import {
  setBusinessMemberActive,
  updateBusinessMember,
} from "@/src/features/members/member.service";

import {
  createBusinessInvitation,
  cancelBusinessInvitation,
} from "@/src/features/members/invitation.service";


import type { BusinessInvitation } from "@/src/features/members/invitation.types";
import { useBranch } from "@/src/features/branches/useBranch";

type EditableRole =
  | "manager"
  | "staff";


function MembersContent() {
  const { branch } = useBranch();
  const loadVersion = useRef(0);
  const [invitations, setInvitations] = useState<BusinessInvitation[]>([]);
  const {
    member: currentMember,
    businessId,
    hasPermission,
  } = useRole();
  const canManageMembers = hasPermission(PERMISSIONS.MANAGE_MEMBERS);


  /*
   * =====================================================
   * EMPLOYEE LIST
   * =====================================================
   */

  const [
    members,
    setMembers,
  ] = useState<BusinessMember[]>([]);

  const [
    loading,
    setLoading,
  ] = useState(true);

  const [
    saving,
    setSaving,
  ] = useState(false);


  /*
   * =====================================================
   * ADD / EDIT MODAL
   * =====================================================
   */

  const [
    modalVisible,
    setModalVisible,
  ] = useState(false);

  const [
    editingMember,
    setEditingMember,
  ] =
    useState<BusinessMember | null>(
      null
    );

  const [
    name,
    setName,
  ] = useState("");

  const [
    email,
    setEmail,
  ] = useState("");

  const [
    role,
    setRole,
  ] =
    useState<EditableRole>(
      "staff"
    );


  /*
   * =====================================================
   * LOAD EMPLOYEES
   * =====================================================
   */

  const loadMembers = useCallback(async () => {
    const version = ++loadVersion.current;
    setMembers([]);
    setInvitations([]);
    if (!businessId) { setLoading(false); return; }
    setLoading(true);
    try {
      const { members: result, invitations: pending } = await getTeamDirectory(businessId, canManageMembers);
      if (version !== loadVersion.current) return;
      setMembers(result);
      setInvitations(pending);
    } catch (error) {
      if (version !== loadVersion.current) return;
      Alert.alert("Unable to load employees", error instanceof Error ? error.message : "Please try again.");
    } finally {
      if (version === loadVersion.current) setLoading(false);
    }
  }, [businessId, canManageMembers]);

  useFocusEffect(useCallback(() => { void loadMembers(); return () => { loadVersion.current++; }; }, [loadMembers]));


  /*
   * =====================================================
   * ADD EMPLOYEE
   * =====================================================
   */

  function openAddEmployee() {
    if (!canManageMembers) return;
    setEditingMember(null);

    setName("");

    setEmail("");

    setRole("staff");

    setModalVisible(true);
  }


  /*
   * =====================================================
   * EDIT EMPLOYEE
   * =====================================================
   */

  function openEditEmployee(
    employee: BusinessMember
  ) {
    if (!canManageMembers) return;
    if (
      employee.role ===
      "owner"
    ) {
      Alert.alert(
        "Owner account",
        "The café owner cannot be modified from this screen."
      );

      return;
    }

    setEditingMember(
      employee
    );

    setName(
      employee.name
    );

    setEmail(
      employee.email
    );

    setRole(
      employee.role
    );

    setModalVisible(
      true
    );
  }


  /*
   * =====================================================
   * CLOSE MODAL
   * =====================================================
   */

  function closeModal() {
    if (saving) {
      return;
    }

    setModalVisible(false);
  }


  /*
   * =====================================================
   * SAVE EMPLOYEE / INVITATION
   * =====================================================
   */

  async function handleSave() {
    if (!canManageMembers) return;
    if (
      !businessId ||
      !currentMember
    ) {
      Alert.alert(
        "Profile unavailable",
        "Unable to determine your café account."
      );

      return;
    }


    const trimmedName =
      name.trim();

    const normalizedEmail =
      email
        .trim()
        .toLowerCase();


    if (!trimmedName) {
      Alert.alert(
        "Name required",
        "Enter the employee's name."
      );

      return;
    }


    if (!normalizedEmail) {
      Alert.alert(
        "Email required",
        "Enter the employee's email."
      );

      return;
    }


    /*
     * Small email sanity check.
     */

    if (
      !normalizedEmail.includes(
        "@"
      )
    ) {
      Alert.alert(
        "Invalid email",
        "Enter a valid email address."
      );

      return;
    }


    try {
      setSaving(true);


      /*
       * =================================================
       * EDIT EXISTING EMPLOYEE
       * =================================================
       */

      if (editingMember) {
        await updateBusinessMember(
          {
            businessId,

            uid:
              editingMember.uid,

            name:
              trimmedName,

            email:
              normalizedEmail,

            role,

            active:
              editingMember.active,
          }
        );
      }


      /*
       * =================================================
       * INVITE NEW EMPLOYEE
       * =================================================
       */

      else {
        await createBusinessInvitation(
          {
            businessId,

            name:
              trimmedName,

            email:
              normalizedEmail,

            role,

            createdBy:
              currentMember.uid,
          }
        );
      }


      setModalVisible(false);


      // Show the pending invitation immediately; accepted employees appear after activation.

      await loadMembers();


      Alert.alert(
        editingMember
          ? "Employee updated"
          : "Invitation ready",

        editingMember
          ? `${trimmedName}'s employee details were updated.`
          : `${trimmedName}'s invitation is ready. Share the activation instructions from Pending invitations. They must use ${normalizedEmail}, create or sign into their account, and verify their email. They appear in the employee list after activation.`
      );


      /*
       * Clear form.
       */

      setEditingMember(null);

      setName("");

      setEmail("");

      setRole("staff");
    } catch (error) {
      console.error(
        "Employee save failed:",
        error
      );

      Alert.alert(
        editingMember
          ? "Unable to save employee"
          : "Unable to create invitation",

        error instanceof Error
          ? error.message
          : "Please try again."
      );
    } finally {
      setSaving(false);
    }
  }


  /*
   * =====================================================
   * ENABLE / DISABLE EMPLOYEE
   * =====================================================
   */

  function confirmToggleEmployee(
    employee: BusinessMember
  ) {
    if (!canManageMembers) return;
    if (
      employee.role ===
      "owner"
    ) {
      return;
    }

    const nextActive =
      !employee.active;

    Alert.alert(
      nextActive
        ? "Enable employee?"
        : "Disable employee?",

      nextActive
        ? `${employee.name} will regain access to café staff tools.`
        : `${employee.name} will no longer have access to café staff tools.`,

      [
        {
          text: "Cancel",
          style: "cancel",
        },

        {
          text:
            nextActive
              ? "Enable"
              : "Disable",

          style:
            nextActive
              ? "default"
              : "destructive",

          onPress: () => {
            void toggleEmployee(
              employee,
              nextActive
            );
          },
        },
      ]
    );
  }


  async function toggleEmployee(
    employee: BusinessMember,
    active: boolean
  ) {
    if (!businessId || !canManageMembers) {
      return;
    }

    try {
      await setBusinessMemberActive(
        businessId,
        employee.uid,
        active
      );

      await loadMembers();
    } catch (error) {
      console.error(
        "Employee status update failed:",
        error
      );

      Alert.alert(
        "Unable to update employee",
        error instanceof Error
          ? error.message
          : "Please try again."
      );
    }
  }


  /*
   * =====================================================
   * RENDER
   * =====================================================
   */

  return (
    <SafeAreaView
      style={
        styles.screen
      }
    >
      <ScrollView
        contentContainerStyle={
          styles.container
        }

        showsVerticalScrollIndicator={
          false
        }
      >

        {/* BACK */}

        <Pressable
          onPress={() =>
            router.back()
          }
        >
          <Text
            style={
              styles.back
            }
          >
            ‹ Back
          </Text>
        </Pressable>


        {/* HEADER */}

        <Text
          style={
            styles.eyebrow
          }
        >
          TEAM
        </Text>

        <Text
          style={
            styles.title
          }
        >
          Café Employees
        </Text>

        <Text
          style={
            styles.subtitle
          }
        >
          {canManageMembers ? "Invite employees, assign roles and control access to the Flore D’Amore staff app." : "View your branch’s team and their roles. Contact the owner for invitations or access changes."}
        </Text>


        {/* ADD EMPLOYEE */}

        {canManageMembers && <Pressable
          onPress={
            openAddEmployee
          }

          style={
            styles.addButton
          }
        >
          <Text
            style={
              styles.addButtonText
            }
          >
            + Invite Employee
          </Text>
        </Pressable>}


        {/* LOADING */}

        {loading ? (
          <View
            style={
              styles.loading
            }
          >
            <ActivityIndicator
              color={appearance.gold}
            />

            <Text
              style={
                styles.loadingText
              }
            >
              Loading employees...
            </Text>
          </View>
        ) : null}


        {!loading && <Pressable accessibilityRole="button" onPress={() => void loadMembers()} style={{ paddingVertical: 14 }}><Text style={styles.back}>Refresh team</Text></Pressable>}
        {!loading && canManageMembers && <>
          <Text style={[styles.employeeName, { marginTop: 18, marginBottom: 12 }]}>Pending invitations ({invitations.length})</Text>
          {!invitations.length && <Text style={styles.subtitle}>No invitations waiting for activation.</Text>}
          {invitations.map(invitation => <View key={invitation.id} style={[styles.employeeCard, { marginBottom: 12 }]}>
            <Text style={styles.employeeName}>{invitation.name}</Text>
            <Text style={styles.email}>{invitation.email}</Text>
            <Text style={styles.subtitle}>{ROLE_LABELS[invitation.role]} · Awaiting employee activation</Text>
            <Pressable accessibilityRole="button" style={{ paddingVertical: 14 }} onPress={() => void Share.share({ message: `You are invited to ${branch?.name ?? "Flore D'Amore"} as ${ROLE_LABELS[invitation.role]}. Open the Flore D'Amore Staff app and tap “Invited employee? Activate your account” on the sign-in screen. Use ${invitation.email}. Create an account if needed, verify your email, then tap “Activate branch access”. If you already have an account, sign in or use “Forgot password?”. Choose ${branch?.name ?? "the invited branch"} in the branch picker if needed.` }).catch(() => Alert.alert("Unable to share", "Ask the employee to activate their invitation in the staff app using the email shown here."))}>
              <Text style={styles.back}>Share activation instructions</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => Alert.alert("Cancel invitation?", `${invitation.name} will no longer be able to activate this branch invitation. Their login account is not deleted.`, [
              { text: "Keep invitation", style: "cancel" },
              { text: "Cancel invitation", style: "destructive", onPress: () => { void (async () => {
                try { await cancelBusinessInvitation(businessId!, invitation.id); await loadMembers(); }
                catch (error) { Alert.alert("Unable to cancel", error instanceof Error ? error.message : "Please retry."); }
              })(); } },
            ])}><Text style={{ color: "#E7A0A0", paddingVertical: 10 }}>Cancel invitation</Text></Pressable>
          </View>)}
        </>}

        {/* EMPLOYEE LIST */}

        {!loading ? (
          <View
            style={
              styles.employeeList
            }
          >
            {members.map(
              (employee) => {
                const isOwner =
                  employee.role ===
                  "owner";

                return (
                  <View
                    key={
                      employee.uid
                    }

                    style={[
                      styles.employeeCard,

                      !employee.active &&
                        styles.employeeDisabled,
                    ]}
                  >

                    <View
                      style={
                        styles.employeeHeader
                      }
                    >

                      {/* AVATAR */}

                      <View
                        style={
                          styles.avatar
                        }
                      >
                        <Text
                          style={
                            styles.avatarText
                          }
                        >
                          {
                            employee.name
                              .trim()
                              .charAt(0)
                              .toUpperCase() ||
                            "?"
                          }
                        </Text>
                      </View>


                      {/* DETAILS */}

                      <View
                        style={
                          styles.employeeMain
                        }
                      >

                        <View
                          style={
                            styles.nameRow
                          }
                        >
                          <Text
                            style={
                              styles.employeeName
                            }
                          >
                            {
                              employee.name
                            }
                          </Text>


                          {!employee.active ? (
                            <View
                              style={
                                styles.disabledBadge
                              }
                            >
                              <Text
                                style={
                                  styles.disabledBadgeText
                                }
                              >
                                DISABLED
                              </Text>
                            </View>
                          ) : null}
                        </View>


                        <Text
                          style={
                            styles.email
                          }
                        >
                          {
                            employee.email
                          }
                        </Text>


                        <View
                          style={[
                            styles.roleBadge,

                            employee.role ===
                              "owner" &&
                              styles.ownerBadge,

                            employee.role ===
                              "manager" &&
                              styles.managerBadge,
                          ]}
                        >
                          <Text
                            style={
                              styles.roleText
                            }
                          >
                            {
                              ROLE_LABELS[
                                employee.role
                              ]
                            }
                          </Text>
                        </View>

                      </View>

                    </View>


                    {/* OWNER */}

                    {isOwner ? (
                      <Text
                        style={
                          styles.ownerHint
                        }
                      >
                        Primary café owner
                      </Text>
                    ) : null}


                    {/* ACTIONS */}

                    {canManageMembers && !isOwner ? (
                      <View
                        style={
                          styles.actions
                        }
                      >
                        <Pressable
                          onPress={() =>
                            openEditEmployee(
                              employee
                            )
                          }

                          style={
                            styles.secondaryButton
                          }
                        >
                          <Text
                            style={
                              styles.secondaryButtonText
                            }
                          >
                            Edit
                          </Text>
                        </Pressable>


                        <Pressable
                          onPress={() =>
                            confirmToggleEmployee(
                              employee
                            )
                          }

                          style={[
                            styles.secondaryButton,

                            !employee.active &&
                              styles.enableButton,
                          ]}
                        >
                          <Text
                            style={[
                              styles.secondaryButtonText,

                              !employee.active &&
                                styles.enableText,
                            ]}
                          >
                            {
                              employee.active
                                ? "Disable"
                                : "Enable"
                            }
                          </Text>
                        </Pressable>
                      </View>
                    ) : null}

                  </View>
                );
              }
            )}
          </View>
        ) : null}


        {!loading &&
        members.length === 0 ? (
          <View
            style={
              styles.emptyCard
            }
          >
            <Text
              style={
                styles.emptyTitle
              }
            >
              No employees found
            </Text>
          </View>
        ) : null}

      </ScrollView>


      {/* =================================================
          ADD / EDIT MODAL
      ================================================= */}

      <Modal
        visible={
          modalVisible && canManageMembers
        }

        transparent

        animationType="slide"

        onRequestClose={
          closeModal
        }
      >
        <View
          style={
            styles.modalBackdrop
          }
        >
          <View
            style={
              styles.modal
            }
          >
            <ScrollView
              showsVerticalScrollIndicator={
                false
              }

              keyboardShouldPersistTaps="handled"
            >

              <Text
                style={
                  styles.modalTitle
                }
              >
                {
                  editingMember
                    ? "Edit Employee"
                    : "Assign employee"
                }
              </Text>


              {!editingMember ? (
                <View
                  style={
                    styles.inviteInfo
                  }
                >
                  <Text
                    style={
                      styles.inviteInfoTitle
                    }
                  >
                    Create a branch assignment
                  </Text>

                  <Text
                    style={
                      styles.inviteInfoText
                    }
                  >
                    The employee creates or signs into their account and verifies this email to activate branch access. Saving does not send an email or create a login account. After saving, use Share activation instructions in Pending invitations.
                  </Text>
                </View>
              ) : null}


              {/* NAME */}

              <Text
                style={
                  styles.inputLabel
                }
              >
                Name
              </Text>

              <TextInput
                value={
                  name
                }

                editable={
                  !saving
                }

                onChangeText={
                  setName
                }

                placeholder="Employee name"

                placeholderTextColor="#66756B"

                style={
                  styles.input
                }
              />


              {/* EMAIL */}

              <Text
                style={
                  styles.inputLabel
                }
              >
                Email
              </Text>

              <TextInput
                value={
                  email
                }

                editable={
                  !saving
                }

                onChangeText={
                  setEmail
                }

                keyboardType="email-address"

                autoCapitalize="none"

                autoCorrect={
                  false
                }

                placeholder="employee@example.com"

                placeholderTextColor="#66756B"

                style={
                  styles.input
                }
              />


              {/* ROLE */}

              <Text
                style={
                  styles.inputLabel
                }
              >
                Role
              </Text>

              <View
                style={
                  styles.roleOptions
                }
              >

                <RoleButton
                  label="Manager"

                  selected={
                    role ===
                    "manager"
                  }

                  onPress={() =>
                    setRole(
                      "manager"
                    )
                  }
                />


                <RoleButton
                  label="Staff"

                  selected={
                    role ===
                    "staff"
                  }

                  onPress={() =>
                    setRole(
                      "staff"
                    )
                  }
                />

              </View>


              {/* ROLE DESCRIPTION */}

              <View
                style={
                  styles.roleDescription
                }
              >
                <Text
                  style={
                    styles.roleDescriptionTitle
                  }
                >
                  {
                    role ===
                    "manager"
                      ? "Manager"
                      : "Staff"
                  }
                </Text>

                <Text
                  style={
                    styles.roleDescriptionText
                  }
                >
                  {
                    role ===
                    "manager"
                      ? "Can manage campaigns, generate coupons, create flyers and redeem coupons."
                      : "Can scan and redeem customer coupons."
                  }
                </Text>
              </View>


              {/* ACTIONS */}

              <View
                style={
                  styles.modalActions
                }
              >
                <Pressable
                  disabled={
                    saving
                  }

                  onPress={
                    closeModal
                  }

                  style={
                    styles.cancelButton
                  }
                >
                  <Text
                    style={
                      styles.cancelButtonText
                    }
                  >
                    Cancel
                  </Text>
                </Pressable>


                <Pressable
                  disabled={
                    saving
                  }

                  onPress={() =>
                    void handleSave()
                  }

                  style={[
                    styles.saveButton,

                    saving &&
                      styles.disabled,
                  ]}
                >
                  {saving ? (
                    <ActivityIndicator
                      color={appearance.background}
                    />
                  ) : (
                    <Text
                      style={
                        styles.saveButtonText
                      }
                    >
                      {
                        editingMember
                          ? "Save Changes"
                          : "Save assignment"
                      }
                    </Text>
                  )}
                </Pressable>

              </View>

            </ScrollView>
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}


interface RoleButtonProps {
  label: string;

  selected: boolean;

  onPress: () => void;
}


function RoleButton({
  label,
  selected,
  onPress,
}: RoleButtonProps) {
  return (
    <Pressable
      onPress={
        onPress
      }

      style={[
        styles.roleOption,

        selected &&
          styles.roleOptionSelected,
      ]}
    >
      <Text
        style={[
          styles.roleOptionText,

          selected &&
            styles.roleOptionTextSelected,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}


/*
 * =====================================================
 * TEAM DIRECTORY (OWNER / MANAGER)
 * =====================================================
 */

export default function MembersScreen() {
  return (
    <PermissionGuard
      permission={
        PERMISSIONS.VIEW_MEMBERS
      }
    >
      <MembersContent />
    </PermissionGuard>
  );
}


const styles =
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: appearance.background,
    },

    container: {
      padding: 22,
      paddingBottom: 60,
    },

    back: {
      color: appearance.gold,
      fontSize: 16,
      fontWeight: "700",
      paddingVertical: 10,
    },

    eyebrow: {
      color: appearance.gold,
      fontSize: 11,
      fontWeight: "700",
      letterSpacing: 2,
      marginTop: 17,
    },

    title: {
      fontFamily: appearance.displayFont,
      color: appearance.cream,
      fontSize: 30,
      fontWeight: '400',
      marginTop: 8,
    },

    subtitle: {
      color: appearance.muted,
      fontSize: 14,
      lineHeight: 21,
      marginTop: 7,
    },

    addButton: {
      height: 52,
      backgroundColor: appearance.gold,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 24,
    },

    addButtonText: {
      color: appearance.background,
      fontSize: 15,
      fontWeight: "800",
    },

    loading: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 30,
    },

    loadingText: {
      color: appearance.muted,
      marginLeft: 10,
    },

    employeeList: {
      gap: 11,
      marginTop: 22,
    },

    employeeCard: {
      backgroundColor: appearance.surface,
      borderWidth: 1,
      borderColor: appearance.border,
      borderRadius: 16,
      padding: 16,
    },

    employeeDisabled: {
      opacity: 0.58,
    },

    employeeHeader: {
      flexDirection: "row",
      alignItems: "flex-start",
    },

    avatar: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: appearance.gold,
      alignItems: "center",
      justifyContent: "center",
      marginRight: 13,
    },

    avatarText: {
      color: appearance.background,
      fontSize: 18,
      fontWeight: "900",
    },

    employeeMain: {
      flex: 1,
    },

    nameRow: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
      gap: 8,
    },

    employeeName: {
      color: appearance.cream,
      fontSize: 16,
      fontWeight: "800",
    },

    email: {
      color: appearance.muted,
      fontSize: 12,
      marginTop: 4,
    },

    roleBadge: {
      alignSelf: "flex-start",
      backgroundColor: appearance.border,
      borderRadius: 20,
      paddingHorizontal: 9,
      paddingVertical: 4,
      marginTop: 9,
    },

    ownerBadge: {
      backgroundColor: "#725A29",
    },

    managerBadge: {
      backgroundColor: "#315544",
    },

    roleText: {
      color: appearance.cream,
      fontSize: 10,
      fontWeight: "800",
      textTransform: "uppercase",
    },

    disabledBadge: {
      borderWidth: 1,
      borderColor: "#A65B50",
      borderRadius: 20,
      paddingHorizontal: 7,
      paddingVertical: 3,
    },

    disabledBadgeText: {
      color: "#C8786D",
      fontSize: 8,
      fontWeight: "800",
    },

    ownerHint: {
      color: "#776B58",
      fontSize: 10,
      marginTop: 12,
    },

    actions: {
      flexDirection: "row",
      gap: 9,
      marginTop: 15,
    },

    secondaryButton: {
      flex: 1,
      borderWidth: 1,
      borderColor: appearance.gold,
      borderRadius: 11,
      alignItems: "center",
      paddingVertical: 10,
    },

    secondaryButtonText: {
      color: appearance.gold,
      fontWeight: "700",
      fontSize: 12,
    },

    enableButton: {
      borderColor: "#63A579",
    },

    enableText: {
      color: "#76BF8B",
    },

    emptyCard: {
      backgroundColor: appearance.surface,
      borderRadius: 15,
      alignItems: "center",
      padding: 24,
      marginTop: 20,
    },

    emptyTitle: {
      fontFamily: appearance.displayFont,
      color: appearance.cream,
      fontWeight: '400',
    },

    modalBackdrop: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.68)",
      justifyContent: "flex-end",
    },

    modal: {
      maxHeight: "90%",
      backgroundColor: "#0B2418",
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      padding: 22,
      paddingBottom: 35,
    },

    modalTitle: {
      color: appearance.cream,
      fontSize: 22,
      fontWeight: "800",
      marginBottom: 18,
    },

    inviteInfo: {
      backgroundColor: appearance.surface,
      borderWidth: 1,
      borderColor: appearance.border,
      borderRadius: 12,
      padding: 13,
      marginBottom: 5,
    },

    inviteInfoTitle: {
      color: appearance.gold,
      fontSize: 12,
      fontWeight: "800",
    },

    inviteInfoText: {
      color: appearance.muted,
      fontSize: 11,
      lineHeight: 17,
      marginTop: 5,
    },

    inputLabel: {
      color: "#D4C8B5",
      fontSize: 12,
      fontWeight: "700",
      marginTop: 14,
      marginBottom: 7,
    },

    input: {
      height: 52,
      borderWidth: 1,
      borderColor: appearance.border,
      borderRadius: 12,
      backgroundColor: appearance.surface,
      color: "#FFFFFF",
      paddingHorizontal: 14,
      fontSize: 14,
    },

    roleOptions: {
      flexDirection: "row",
      gap: 10,
    },

    roleOption: {
      flex: 1,
      borderWidth: 1,
      borderColor: appearance.border,
      borderRadius: 12,
      alignItems: "center",
      paddingVertical: 13,
    },

    roleOptionSelected: {
      borderColor: appearance.gold,
      backgroundColor: "#173523",
    },

    roleOptionText: {
      color: appearance.muted,
      fontWeight: "700",
    },

    roleOptionTextSelected: {
      color: appearance.gold,
    },

    roleDescription: {
      backgroundColor: appearance.surface,
      borderRadius: 12,
      padding: 13,
      marginTop: 12,
    },

    roleDescriptionTitle: {
      color: appearance.cream,
      fontSize: 12,
      fontWeight: "800",
    },

    roleDescriptionText: {
      color: appearance.muted,
      fontSize: 11,
      lineHeight: 16,
      marginTop: 4,
    },

    modalActions: {
      flexDirection: "row",
      gap: 10,
      marginTop: 28,
    },

    cancelButton: {
      flex: 1,
      height: 50,
      borderWidth: 1,
      borderColor: "#53645A",
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },

    cancelButtonText: {
      color: appearance.muted,
      fontWeight: "700",
    },

    saveButton: {
      flex: 1,
      height: 50,
      backgroundColor: appearance.gold,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
    },

    saveButtonText: {
      color: appearance.background,
      fontWeight: "800",
    },

    disabled: {
      opacity: 0.4,
    },
  });
