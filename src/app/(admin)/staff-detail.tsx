import { auth, db } from "@/src/config/firebaseConfig";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import {
    cancelEmailChange,
    deleteStaffAccount,
    friendlyAuthError,
    generatePassword,
    isValidEmail,
    reissueStaffAccount,
    requestEmailChange,
    roleMeta,
    STAFF_ROLES,
    staffFields,
    validateStaff,
} from "@/src/utils/adminService";
import {
    formatPhoneInput,
    normalizeDigits,
} from "@/src/utils/inputFormatters";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { sendPasswordResetEmail } from "firebase/auth";
import {
    deleteField,
    doc,
    onSnapshot,
    serverTimestamp,
    updateDoc,
} from "firebase/firestore";
import React, { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Modal,
    Platform,
    ScrollView,
    Share,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

export default function StaffDetail() {
    const { uid } = useLocalSearchParams<{ uid: string }>();
    const { user } = useAuth();
    const { t } = useTranslation();
    const { isUrdu } = useLanguage();

    const textDirection = isUrdu ? "rtl" : "ltr";
    const textAlign = isUrdu ? "right" : "left";

    const [data, setData] = useState<any>(null);
    const [vals, setVals] = useState<Record<string, string>>({});
    const [gender, setGender] = useState("");
    const [role, setRole] = useState("");
    const [saving, setSaving] = useState(false);
    const filled = useRef(false);

    const [emailOpen, setEmailOpen] = useState(false);
    const [newEmail, setNewEmail] = useState("");
    const [newPass, setNewPass] = useState(generatePassword());
    const [emailBusy, setEmailBusy] = useState(false);

    const [issued, setIssued] = useState<null | {
        email: string;
        password: string;
        name: string;
        role: string;
    }>(null);

    const getRoleLabel = (value: string) => {
        switch (value) {
            case "doctor":
                return isUrdu ? "ڈاکٹر" : "Doctor";
            case "pharmacy":
                return isUrdu ? "فارمیسی" : "Pharmacy";
            case "reception":
                return isUrdu ? "استقبالیہ" : "Reception";
            case "lab":
                return isUrdu ? "لیبارٹری" : "Lab";
            default:
                return roleMeta(value as any).label;
        }
    };

    const getGenderLabel = (value: string) => {
        if (value === "Male") return isUrdu ? "مرد" : "Male";
        if (value === "Female") return isUrdu ? "عورت" : "Female";
        return isUrdu ? "دیگر" : "Other";
    };

    const getFieldLabel = (key: string, fallback: string) => {
        if (!isUrdu) return fallback;

        const labels: Record<string, string> = {
            name: "پورا نام",
            phone: "فون نمبر",
            specialization: "خصوصیت",
            designation: "عہدہ",
            qualification: "تعلیم",
            cnic: "شناختی کارڈ نمبر",
            address: "پتہ",
            experience: "تجربہ",
        };

        return labels[key] || fallback;
    };

    const getFieldPlaceholder = (key: string, fallback: string) => {
        if (!isUrdu) return fallback;

        const placeholders: Record<string, string> = {
            name: "پورا نام درج کریں",
            phone: "فون نمبر درج کریں",
            specialization: "خصوصیت درج کریں",
            designation: "عہدہ درج کریں",
            qualification: "تعلیم درج کریں",
            cnic: "شناختی کارڈ نمبر درج کریں",
            address: "پتہ درج کریں",
            experience: "تجربہ درج کریں",
        };

        return placeholders[key] || fallback;
    };

    useEffect(() => {
        if (!uid) return;

        filled.current = false;

        const unsub = onSnapshot(
            doc(db, "users", String(uid)),
            (snap) => {
                const d = snap.data();

                setData(d || null);

                if (d && !d.deleted && !filled.current) {
                    filled.current = true;

                    const values: Record<string, string> = {};

                    staffFields(d.role).forEach((field) => {
                        values[field.key] = String(
                            d[field.key] ?? "",
                        );
                    });

                    values.phone = formatPhoneInput(
                        values.phone || "",
                    );

                    setVals(values);
                    setGender(d.gender || "");
                    setRole(d.role);
                }
            },
        );

        return unsub;
    }, [uid]);

    if (!data) {
        return (
            <View style={s.center}>
                <ActivityIndicator size="large" color="#4F46E5" />
            </View>
        );
    }

    if (data.deleted) {
        return (
            <View style={s.center}>
                <Text
                    style={{
                        color: "#64748B",
                        fontWeight: "700",
                        writingDirection: textDirection,
                    }}
                >
                    {t("admin.staffDetail.deleted")}
                </Text>

                <TouchableOpacity
                    onPress={() => router.replace("/(admin)/staff")}
                    style={{ marginTop: 14 }}
                >
                    <Text style={{ color: "#4F46E5", fontWeight: "800" }}>
                        {t("admin.staffDetail.goToStaff")}
                    </Text>
                </TouchableOpacity>
            </View>
        );
    }

    const m = roleMeta(data.role);
    const currentRole = role || data.role;
    const roleChanged = currentRole !== data.role;
    const fields = staffFields(currentRole);
    const inactive = data.active === false;
    const neverLoggedIn = data.mustChangePassword === true;

    // ---------------- Save staff details ----------------

    const doSave = async () => {
        setSaving(true);

        try {
            const patch: Record<string, any> = {
                gender,
                role: currentRole,
                updatedAt: serverTimestamp(),
                updatedBy: user!.uid,
            };

            fields.forEach((field) => {
                const value = (vals[field.key] || "").trim();

                patch[field.key] =
                    field.key === "phone"
                        ? normalizeDigits(value)
                        : value;
            });

            const keep = new Set(
                fields.map((field) => field.key),
            );

            staffFields(data.role).forEach((field) => {
                if (!keep.has(field.key)) {
                    patch[field.key] = deleteField();
                }
            });

            if (roleChanged) {
                patch.roleChangedAt = serverTimestamp();
            }

            await updateDoc(
                doc(db, "users", String(uid)),
                patch,
            );

            Alert.alert(
                t("admin.staffDetail.saved"),
                roleChanged
                    ? t("admin.staffDetail.roleChanged")
                    : t("admin.staffDetail.infoUpdated"),
            );
        } catch (e: any) {
            Alert.alert(
                t("admin.profile.error"),
                friendlyAuthError(e),
            );
        }

        setSaving(false);
    };

    const save = () => {
        const err = validateStaff(fields, vals);

        if (err) {
            Alert.alert(
                t("admin.addStaff.pleaseCheck"),
                err,
            );
            return;
        }

        if (roleChanged) {
            Alert.alert(
                t("admin.staffDetail.confirm"),
                `${getRoleLabel(data.role)}  →  ${getRoleLabel(currentRole)}\n\n${data.name} ${isUrdu
                    ? `کو اب ${getRoleLabel(currentRole)} کی اسکرینز تک رسائی حاصل ہوگی۔`
                    : `will now have access to the ${getRoleLabel(currentRole)} screens.`
                }`,
                [
                    {
                        text: t("admin.staffDetail.goBack"),
                        style: "cancel",
                    },
                    {
                        text: t("admin.staffDetail.yesChange"),
                        style: "destructive",
                        onPress: doSave,
                    },
                ],
            );
        } else {
            doSave();
        }
    };

    // ---------------- Activate / Deactivate ----------------

    const toggleActive = () => {
        Alert.alert(
            inactive
                ? t("admin.staffDetail.activateConfirm")
                : t("admin.staffDetail.deactivateConfirm"),
            inactive
                ? `${data.name} ${t("admin.staffDetail.activateMessage")}`
                : `${data.name} ${t("admin.staffDetail.deactivateMessage")}`,
            [
                {
                    text: t("admin.staffDetail.cancel"),
                    style: "cancel",
                },
                {
                    text: inactive
                        ? t("admin.staffDetail.activate")
                        : t("admin.staffDetail.deactivate"),
                    style: inactive ? "default" : "destructive",
                    onPress: async () => {
                        try {
                            await updateDoc(
                                doc(db, "users", String(uid)),
                                {
                                    active: inactive,
                                    updatedAt: serverTimestamp(),
                                    updatedBy: user!.uid,
                                },
                            );
                        } catch (e: any) {
                            Alert.alert(
                                t("admin.profile.error"),
                                friendlyAuthError(e),
                            );
                        }
                    },
                },
            ],
        );
    };

    // ---------------- Delete staff ----------------

    const removeStaff = () => {
        const doctorNote =
            data.role === "doctor"
                ? `\n\n${t("admin.staffDetail.doctorNote")}`
                : "";

        Alert.alert(
            t("admin.staffDetail.deleteConfirm"),
            `${data.name} (${getRoleLabel(data.role)})\n\n` +
            `• ${t("admin.staffDetail.deleteLine1")}\n` +
            `• ${t("admin.staffDetail.deleteLine2")}\n` +
            `• ${t("admin.staffDetail.deleteLine3")}\n` +
            `• ${t("admin.staffDetail.deleteLine4")}` +
            doctorNote +
            `\n\n${t("admin.staffDetail.deleteWarning")}`,
            [
                {
                    text: t("admin.staffDetail.goBack"),
                    style: "cancel",
                },
                {
                    text: t("admin.staffDetail.delete"),
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await deleteStaffAccount(
                                String(uid),
                                user!.uid,
                            );

                            router.replace("/(admin)/staff");
                        } catch (e: any) {
                            Alert.alert(
                                t("admin.profile.error"),
                                friendlyAuthError(e),
                            );
                        }
                    },
                },
            ],
        );
    };

    // ---------------- Password reset ----------------

    const sendReset = () => {
        Alert.alert(
            t("admin.staffDetail.passwordReset"),
            `${t("admin.staffDetail.resetConfirm")} ${data.email}?`,
            [
                {
                    text: t("admin.staffDetail.cancel"),
                    style: "cancel",
                },
                {
                    text: t("admin.staffDetail.send"),
                    onPress: async () => {
                        try {
                            await sendPasswordResetEmail(
                                auth,
                                data.email,
                            );

                            Alert.alert(
                                t("admin.staffDetail.send"),
                                t("admin.staffDetail.resetSent"),
                            );
                        } catch (e: any) {
                            Alert.alert(
                                t("admin.profile.error"),
                                friendlyAuthError(e),
                            );
                        }
                    },
                },
            ],
        );
    };

    // ---------------- Email change ----------------

    const submitEmail = () => {
        const clean = newEmail.trim().toLowerCase();

        if (!isValidEmail(clean)) {
            return Alert.alert(
                t("admin.staffDetail.loginEmail"),
                t("admin.staffDetail.emailInvalid"),
            );
        }

        if (clean === String(data.email).toLowerCase()) {
            return Alert.alert(
                t("admin.staffDetail.sameEmailTitle"),
                t("admin.staffDetail.sameEmail"),
            );
        }

        if (neverLoggedIn) {
            if (newPass.length < 8) {
                return Alert.alert(
                    t("admin.addStaff.temporaryPassword"),
                    t("admin.staffDetail.passwordLength"),
                );
            }

            Alert.alert(
                t("admin.staffDetail.changeEmail"),
                `${t("admin.staffDetail.oldEmail")}\n${data.email}\n\n${t("admin.staffDetail.newEmail")}\n${clean}\n\n${t("admin.staffDetail.notLoggedIn")}`,
                [
                    {
                        text: t("admin.staffDetail.goBack"),
                        style: "cancel",
                    },
                    {
                        text: t("admin.staffDetail.yesChange"),
                        style: "destructive",
                        onPress: async () => {
                            setEmailBusy(true);

                            try {
                                await reissueStaffAccount(
                                    String(uid),
                                    clean,
                                    newPass,
                                    user!.uid,
                                );

                                setEmailOpen(false);

                                setIssued({
                                    email: clean,
                                    password: newPass,
                                    name: data.name,
                                    role: data.role,
                                });
                            } catch (e: any) {
                                Alert.alert(
                                    t("admin.staffDetail.failed"),
                                    friendlyAuthError(e),
                                );
                            }

                            setEmailBusy(false);
                        },
                    },
                ],
            );
        } else {
            Alert.alert(
                t("admin.staffDetail.emailRequest"),
                `${t("admin.staffDetail.newEmail")} ${clean}\n\n${data.name} ${isUrdu
                    ? t("admin.staffDetail.requestMessage")
                    : t("admin.staffDetail.requestMessage")
                }`,
                [
                    {
                        text: t("admin.staffDetail.goBack"),
                        style: "cancel",
                    },
                    {
                        text: t("admin.staffDetail.sendRequest"),
                        onPress: async () => {
                            setEmailBusy(true);

                            try {
                                await requestEmailChange(
                                    String(uid),
                                    clean,
                                    user!.uid,
                                );

                                setEmailOpen(false);

                                Alert.alert(
                                    t("admin.staffDetail.requestSubmitted"),
                                    t("admin.staffDetail.requestSubmittedMessage"),
                                );
                            } catch (e: any) {
                                Alert.alert(
                                    t("admin.profile.error"),
                                    friendlyAuthError(e),
                                );
                            }

                            setEmailBusy(false);
                        },
                    },
                ],
            );
        }
    };

    // ---------------- Cancel pending email change ----------------

    const cancelPending = () => {
        Alert.alert(
            t("admin.staffDetail.cancelRequest"),
            `${t("admin.staffDetail.cancelRequestMessage")} ${data.pendingEmail}?`,
            [
                {
                    text: t("admin.staffDetail.no"),
                    style: "cancel",
                },
                {
                    text: t("admin.staffDetail.yesCancel"),
                    onPress: async () => {
                        try {
                            await cancelEmailChange(String(uid));
                        } catch (e: any) {
                            Alert.alert(
                                t("admin.profile.error"),
                                friendlyAuthError(e),
                            );
                        }
                    },
                },
            ],
        );
    };

    // ---------------- Share credentials ----------------

    const shareCreds = () => {
        if (!issued) return;

        Share.share({
            message:
                `MediCare AI - ${getRoleLabel(issued.role)} Account\n\n` +
                `Login Email: ${issued.email}\n` +
                `Temporary Password: ${issued.password}\n\n` +
                `1) ${t("admin.addStaff.loginStep")}\n` +
                `2) ${t("admin.addStaff.verifyStep")}\n` +
                `3) ${t("admin.addStaff.passwordStep")}\n\n` +
                t("admin.addStaff.doNotShare"),
        });
    };

    return (
        <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
            <ScrollView
                style={s.container}
                contentContainerStyle={{ paddingBottom: 140 }}
                keyboardShouldPersistTaps="handled"
            >
                <View style={s.header}>
                    <TouchableOpacity
                        style={s.back}
                        onPress={() => router.back()}
                    >
                        <Ionicons
                            name="arrow-back"
                            size={22}
                            color="#fff"
                        />
                    </TouchableOpacity>

                    <View
                        style={{
                            marginLeft: 14,
                            flex: 1,
                            alignItems: isUrdu ? "flex-end" : "flex-start",
                        }}
                    >
                        <Text
                            style={[
                                s.title,
                                {
                                    textAlign,
                                    writingDirection: textDirection,
                                },
                            ]}
                        >
                            {data.role === "doctor" ? "Dr. " : ""}
                            {data.name}
                        </Text>

                        <Text
                            style={[
                                s.sub,
                                {
                                    textAlign,
                                    writingDirection: textDirection,
                                },
                            ]}
                        >
                            {getRoleLabel(data.role)} • {data.email}
                        </Text>
                    </View>
                </View>

                <View style={s.body}>
                    <View style={s.statusRow}>
                        <View
                            style={[
                                s.badge,
                                {
                                    backgroundColor: inactive
                                        ? "#FEE2E2"
                                        : "#DCFCE7",
                                },
                            ]}
                        >
                            <Text
                                style={{
                                    color: inactive
                                        ? "#DC2626"
                                        : "#16A34A",
                                    fontWeight: "800",
                                }}
                            >
                                {inactive
                                    ? t("admin.staffDetail.inactive")
                                    : t("admin.staffDetail.active")}
                            </Text>
                        </View>

                        <View
                            style={[
                                s.badge,
                                {
                                    backgroundColor: neverLoggedIn
                                        ? "#FEF3C7"
                                        : "#E0E7FF",
                                },
                            ]}
                        >
                            <Text
                                style={{
                                    color: neverLoggedIn
                                        ? "#B45309"
                                        : "#4338CA",
                                    fontWeight: "700",
                                    fontSize: 12,
                                }}
                            >
                                {neverLoggedIn
                                    ? `⏳ ${t("admin.staffDetail.firstLogin")}`
                                    : `✔ ${t("admin.staffDetail.passwordSet")}`}
                            </Text>
                        </View>
                    </View>

                    {/* ROLE */}

                    <Text
                        style={[
                            s.label,
                            { textAlign, writingDirection: textDirection },
                        ]}
                    >
                        {t("admin.staffDetail.role")}
                    </Text>

                    <View style={{ flexDirection: "row", gap: 8 }}>
                        {STAFF_ROLES.map((r) => (
                            <TouchableOpacity
                                key={r.key}
                                onPress={() => setRole(r.key)}
                                style={[
                                    s.gBtn,
                                    currentRole === r.key && {
                                        backgroundColor: r.color,
                                        borderColor: r.color,
                                    },
                                ]}
                            >
                                <Text
                                    style={[
                                        s.gT,
                                        currentRole === r.key && {
                                            color: "#fff",
                                        },
                                    ]}
                                >
                                    {getRoleLabel(r.key)}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>

                    {roleChanged && (
                        <Text
                            style={[
                                s.warn,
                                {
                                    textAlign,
                                    writingDirection: textDirection,
                                },
                            ]}
                        >
                            ⚠ {t("admin.staffDetail.roleChangedWarning")}
                        </Text>
                    )}

                    {/* EMAIL */}

                    <Text
                        style={[
                            s.label,
                            { textAlign, writingDirection: textDirection },
                        ]}
                    >
                        {t("admin.staffDetail.loginEmail")}
                    </Text>

                    <View style={{ flexDirection: "row" }}>
                        <TextInput
                            value={data.email}
                            editable={false}
                            style={[
                                s.input,
                                {
                                    flex: 1,
                                    backgroundColor: "#F1F5F9",
                                    writingDirection: "ltr",
                                    textAlign: "left",
                                },
                            ]}
                        />

                        <TouchableOpacity
                            style={s.editBtn}
                            onPress={() => {
                                setNewEmail("");
                                setNewPass(generatePassword());
                                setEmailOpen(true);
                            }}
                        >
                            <Ionicons
                                name="create-outline"
                                size={20}
                                color="#fff"
                            />
                        </TouchableOpacity>
                    </View>

                    {!!data.pendingEmail && (
                        <View style={s.pending}>
                            <Text
                                style={{
                                    color: "#B45309",
                                    fontWeight: "700",
                                    flex: 1,
                                    fontSize: 12,
                                    writingDirection: textDirection,
                                    textAlign,
                                }}
                            >
                                ⏳ {t("admin.staffDetail.emailPending")}{" "}
                                {data.pendingEmail}
                                {"\n"}
                                {t("admin.staffDetail.waitingConfirmation")}
                            </Text>

                            <TouchableOpacity onPress={cancelPending}>
                                <Text
                                    style={{
                                        color: "#DC2626",
                                        fontWeight: "800",
                                    }}
                                >
                                    {t("admin.staffDetail.cancel")}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    )}

                    {/* GENDER */}

                    <Text
                        style={[
                            s.label,
                            { textAlign, writingDirection: textDirection },
                        ]}
                    >
                        {t("admin.staffDetail.gender")}
                    </Text>

                    <View style={{ flexDirection: "row", gap: 8 }}>
                        {["Male", "Female", "Other"].map((g) => (
                            <TouchableOpacity
                                key={g}
                                onPress={() => setGender(g)}
                                style={[
                                    s.gBtn,
                                    gender === g && s.gOn,
                                ]}
                            >
                                <Text
                                    style={[
                                        s.gT,
                                        gender === g && { color: "#fff" },
                                    ]}
                                >
                                    {getGenderLabel(g)}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>

                    {/* DYNAMIC STAFF FIELDS */}

                    {fields.map((field) => (
                        <View key={field.key}>
                            <Text
                                style={[
                                    s.label,
                                    {
                                        textAlign,
                                        writingDirection: textDirection,
                                    },
                                ]}
                            >
                                {getFieldLabel(field.key, field.label)}
                                {field.required ? " *" : ""}
                            </Text>

                            <TextInput
                                value={vals[field.key] || ""}
                                onChangeText={(value) =>
                                    setVals((previous) => ({
                                        ...previous,
                                        [field.key]:
                                            field.key === "phone"
                                                ? formatPhoneInput(value)
                                                : value,
                                    }))
                                }
                                placeholder={getFieldPlaceholder(
                                    field.key,
                                    field.placeholder ?? "",
                                )}
                                keyboardType={field.keyboard || "default"}
                                multiline={field.multiline}
                                maxLength={
                                    field.key === "cnic"
                                        ? 15
                                        : field.key === "phone"
                                            ? 12
                                            : undefined
                                }
                                style={[
                                    s.input,
                                    {
                                        textAlign:
                                            field.key === "phone" ||
                                                field.key === "cnic"
                                                ? "left"
                                                : textAlign,
                                        writingDirection:
                                            field.key === "phone" ||
                                                field.key === "cnic"
                                                ? "ltr"
                                                : textDirection,
                                    },
                                    field.multiline && {
                                        minHeight: 70,
                                        textAlignVertical: "top",
                                    },
                                ]}
                            />
                        </View>
                    ))}

                    <TouchableOpacity
                        style={s.save}
                        onPress={save}
                        disabled={saving}
                    >
                        {saving ? (
                            <ActivityIndicator color="#fff" />
                        ) : (
                            <Text style={s.saveT}>
                                {t("admin.staffDetail.save")}
                            </Text>
                        )}
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={s.outline}
                        onPress={sendReset}
                    >
                        <Ionicons
                            name="mail"
                            size={18}
                            color="#4F46E5"
                        />

                        <Text style={s.outlineT}>
                            {t("admin.staffDetail.sendPasswordReset")}
                        </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[
                            s.outline,
                            {
                                borderColor: inactive
                                    ? "#16A34A"
                                    : "#EA580C",
                            },
                        ]}
                        onPress={toggleActive}
                    >
                        <Ionicons
                            name={
                                inactive
                                    ? "checkmark-circle"
                                    : "pause-circle"
                            }
                            size={18}
                            color={inactive ? "#16A34A" : "#EA580C"}
                        />

                        <Text
                            style={[
                                s.outlineT,
                                {
                                    color: inactive
                                        ? "#16A34A"
                                        : "#EA580C",
                                },
                            ]}
                        >
                            {inactive
                                ? t("admin.staffDetail.activateAccount")
                                : t("admin.staffDetail.deactivateTemporary")}
                        </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[
                            s.outline,
                            {
                                borderColor: "#DC2626",
                                backgroundColor: "#FEF2F2",
                            },
                        ]}
                        onPress={removeStaff}
                    >
                        <Ionicons
                            name="trash"
                            size={18}
                            color="#DC2626"
                        />

                        <Text
                            style={[
                                s.outlineT,
                                { color: "#DC2626" },
                            ]}
                        >
                            {t("admin.staffDetail.deleteAccount")}
                        </Text>
                    </TouchableOpacity>
                </View>
            </ScrollView>

            {/* EMAIL EDIT MODAL */}

            <Modal
                visible={emailOpen}
                transparent
                animationType="fade"
                onRequestClose={() => setEmailOpen(false)}
            >
                <View style={s.overlay}>
                    <View style={s.modal}>
                        <Text style={s.mTitle}>
                            {t("admin.staffDetail.changeLoginEmail")}
                        </Text>

                        <Text
                            style={[
                                s.mSub,
                                {
                                    writingDirection: textDirection,
                                },
                            ]}
                        >
                            {neverLoggedIn
                                ? t("admin.staffDetail.newAccountInfo")
                                : t("admin.staffDetail.activeAccountInfo")}
                        </Text>

                        <Text
                            style={[
                                s.label,
                                {
                                    textAlign,
                                    writingDirection: textDirection,
                                },
                            ]}
                        >
                            {t("admin.staffDetail.validNewEmail")}
                        </Text>

                        <TextInput
                            value={newEmail}
                            onChangeText={setNewEmail}
                            autoCapitalize="none"
                            keyboardType="email-address"
                            placeholder="staff@gmail.com"
                            style={[
                                s.input,
                                {
                                    writingDirection: "ltr",
                                    textAlign: "left",
                                },
                            ]}
                        />

                        {neverLoggedIn && (
                            <>
                                <Text
                                    style={[
                                        s.label,
                                        {
                                            textAlign,
                                            writingDirection: textDirection,
                                        },
                                    ]}
                                >
                                    {t("admin.staffDetail.newTemporaryPassword")}
                                </Text>

                                <View style={{ flexDirection: "row" }}>
                                    <TextInput
                                        value={newPass}
                                        onChangeText={setNewPass}
                                        autoCapitalize="none"
                                        style={[
                                            s.input,
                                            {
                                                flex: 1,
                                                fontWeight: "700",
                                                writingDirection: "ltr",
                                                textAlign: "left",
                                            },
                                        ]}
                                    />

                                    <TouchableOpacity
                                        style={s.editBtn}
                                        onPress={() =>
                                            setNewPass(generatePassword())
                                        }
                                    >
                                        <Ionicons
                                            name="refresh"
                                            size={20}
                                            color="#fff"
                                        />
                                    </TouchableOpacity>
                                </View>
                            </>
                        )}

                        <TouchableOpacity
                            style={s.save}
                            onPress={submitEmail}
                            disabled={emailBusy}
                        >
                            {emailBusy ? (
                                <ActivityIndicator color="#fff" />
                            ) : (
                                <Text style={s.saveT}>
                                    {neverLoggedIn
                                        ? t("admin.staffDetail.createNewAccount")
                                        : t("admin.staffDetail.sendRequest")}
                                </Text>
                            )}
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={() => setEmailOpen(false)}
                            style={{
                                padding: 14,
                                alignItems: "center",
                            }}
                        >
                            <Text
                                style={{
                                    color: "#64748B",
                                    fontWeight: "700",
                                }}
                            >
                                {t("admin.staffDetail.cancelButton")}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            {/* NEW ACCOUNT CREDENTIALS MODAL */}

            <Modal
                visible={!!issued}
                transparent
                animationType="fade"
                onRequestClose={() =>
                    router.replace("/(admin)/staff")
                }
            >
                <View style={s.overlay}>
                    <View style={s.modal}>
                        <Text style={{ fontSize: 44, textAlign: "center" }}>
                            ✅
                        </Text>

                        <Text style={s.mTitle}>
                            {t("admin.staffDetail.createdNewAccount")}
                        </Text>

                        <Text style={s.mSub}>{issued?.name}</Text>

                        <View style={s.credBox}>
                            <Text style={s.credL}>
                                {t("admin.addStaff.email")}
                            </Text>

                            <Text style={s.credV} selectable>
                                {issued?.email}
                            </Text>

                            <Text
                                style={[
                                    s.credL,
                                    { marginTop: 10 },
                                ]}
                            >
                                {t("admin.addStaff.temporaryPassword")}
                            </Text>

                            <Text style={s.credV} selectable>
                                {issued?.password}
                            </Text>
                        </View>

                        <Text
                            style={[
                                s.warn,
                                {
                                    textAlign,
                                    writingDirection: textDirection,
                                },
                            ]}
                        >
                            {t("admin.staffDetail.shareNow")}
                        </Text>

                        <TouchableOpacity
                            style={s.shareBtn}
                            onPress={shareCreds}
                        >
                            <Ionicons
                                name="share-social"
                                size={18}
                                color="#fff"
                            />

                            <Text style={s.shareT}>
                                {t("admin.staffDetail.shareCredentials")}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={() => {
                                setIssued(null);
                                router.replace("/(admin)/staff");
                            }}
                            style={{
                                padding: 14,
                                alignItems: "center",
                            }}
                        >
                            <Text
                                style={{
                                    color: "#4F46E5",
                                    fontWeight: "800",
                                }}
                            >
                                {t("admin.staffDetail.goToStaffList")}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </KeyboardAvoidingView>
    );
}

const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#F8FAFC" },
    center: { flex: 1, justifyContent: "center", alignItems: "center" },
    header: {
        backgroundColor: "#4F46E5",
        paddingTop: 58,
        paddingBottom: 22,
        paddingHorizontal: 18,
        flexDirection: "row",
        alignItems: "center",
    },
    back: {
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: "rgba(255,255,255,0.2)",
        justifyContent: "center",
        alignItems: "center",
    },
    title: { color: "#fff", fontSize: 20, fontWeight: "800" },
    sub: { color: "#E0E7FF", marginTop: 3, fontSize: 12 },
    body: { padding: 18 },
    statusRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
    badge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
    label: {
        color: "#334155",
        fontWeight: "700",
        marginTop: 14,
        marginBottom: 6,
    },
    input: {
        borderWidth: 1,
        borderColor: "#E2E8F0",
        borderRadius: 10,
        padding: 12,
        backgroundColor: "#fff",
        color: "#111827",
    },
    gBtn: {
        flex: 1,
        padding: 11,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: "#CBD5E1",
        alignItems: "center",
        backgroundColor: "#fff",
    },
    gOn: { backgroundColor: "#4F46E5", borderColor: "#4F46E5" },
    gT: { fontWeight: "700", color: "#334155", fontSize: 12 },
    warn: { color: "#B45309", fontSize: 12, marginTop: 8, lineHeight: 18 },
    editBtn: {
        backgroundColor: "#4F46E5",
        width: 48,
        marginLeft: 8,
        borderRadius: 10,
        justifyContent: "center",
        alignItems: "center",
    },
    pending: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#FEF3C7",
        borderRadius: 10,
        padding: 10,
        marginTop: 8,
    },
    save: {
        backgroundColor: "#16A34A",
        padding: 15,
        borderRadius: 12,
        alignItems: "center",
        marginTop: 24,
    },
    saveT: { color: "#fff", fontWeight: "800" },
    outline: {
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        borderWidth: 1.5,
        borderColor: "#4F46E5",
        padding: 14,
        borderRadius: 12,
        marginTop: 12,
    },
    outlineT: {
        color: "#4F46E5",
        fontWeight: "800",
        marginLeft: 8,
    },
    overlay: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.55)",
        justifyContent: "center",
        padding: 22,
    },
    modal: { backgroundColor: "#fff", borderRadius: 20, padding: 20 },
    mTitle: {
        fontSize: 19,
        fontWeight: "800",
        textAlign: "center",
        color: "#0F172A",
        marginTop: 6,
    },
    mSub: {
        textAlign: "center",
        color: "#64748B",
        marginTop: 4,
        lineHeight: 19,
    },
    credBox: {
        backgroundColor: "#EEF2FF",
        borderRadius: 12,
        padding: 14,
        marginTop: 16,
    },
    credL: { color: "#64748B", fontSize: 12, fontWeight: "700" },
    credV: {
        color: "#0F172A",
        fontSize: 17,
        fontWeight: "800",
        marginTop: 2,
    },
    shareBtn: {
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#4F46E5",
        padding: 14,
        borderRadius: 12,
        marginTop: 14,
    },
    shareT: { color: "#fff", fontWeight: "800", marginLeft: 8 },
});