import LanguageSelector from "@/src/components/LanguageSelector";
import { auth, db } from "@/src/config/firebaseConfig";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { formatPhoneInput, normalizeDigits } from "@/src/utils/inputFormatters";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { sendPasswordResetEmail } from "firebase/auth";
import { doc, updateDoc } from "firebase/firestore";
import React, { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

export default function AdminProfile() {
    const { user, profile, logout } = useAuth();
    const { t } = useTranslation();
    const { isUrdu } = useLanguage();

    const textDirection = isUrdu ? "rtl" : "ltr";
    const textAlign = isUrdu ? "right" : "left";

    const [editing, setEditing] = useState(false);
    const [name, setName] = useState("");
    const [phone, setPhone] = useState("");
    const [saving, setSaving] = useState(false);

    const fillFromProfile = () => {
        setName(profile?.name || "");
        setPhone(formatPhoneInput(profile?.phone || ""));
    };

    useEffect(() => {
        fillFromProfile();
    }, [profile?.uid]);

    const toggleEdit = () => {
        if (editing) {
            fillFromProfile();
        }

        setEditing(!editing);
    };

    const save = async () => {
        if (!name.trim()) {
            return Alert.alert(
                t("admin.profile.required"),
                t("admin.profile.enterName"),
            );
        }

        setSaving(true);

        try {
            await updateDoc(doc(db, "users", user!.uid), {
                name: name.trim(),
                phone: normalizeDigits(phone),
            });

            setEditing(false);

            Alert.alert(
                t("admin.profile.saved"),
                t("admin.profile.updated"),
            );
        } catch (e: any) {
            Alert.alert(
                t("admin.profile.error"),
                e?.message || t("admin.profile.saveFailed"),
            );
        }

        setSaving(false);
    };

    const resetPassword = () => {
        Alert.alert(
            t("admin.profile.passwordReset"),
            `${t("admin.profile.resetConfirm")} ${user?.email}?`,
            [
                {
                    text: t("admin.profile.cancel"),
                    style: "cancel",
                },
                {
                    text: t("admin.profile.send"),
                    onPress: async () => {
                        try {
                            await sendPasswordResetEmail(
                                auth,
                                user!.email!,
                            );

                            Alert.alert(
                                t("admin.profile.sent"),
                                t("admin.profile.checkEmail"),
                            );
                        } catch (e: any) {
                            Alert.alert(
                                t("admin.profile.error"),
                                e?.message ||
                                t("admin.profile.resetFailed"),
                            );
                        }
                    },
                },
            ],
        );
    };

    const handleLogout = () => {
        Alert.alert(
            t("admin.profile.logout"),
            t("admin.profile.logoutConfirm"),
            [
                {
                    text: t("admin.profile.cancel"),
                    style: "cancel",
                },
                {
                    text: t("admin.profile.logout"),
                    style: "destructive",
                    onPress: async () => {
                        await logout();
                        router.replace("/(auth)/login");
                    },
                },
            ],
        );
    };

    if (!profile) {
        return (
            <View style={s.center}>
                <ActivityIndicator size="large" color="#4F46E5" />
            </View>
        );
    }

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
                    <View style={s.avatar}>
                        <Ionicons
                            name="shield-checkmark"
                            size={40}
                            color="#4F46E5"
                        />
                    </View>

                    <Text style={s.name}>{profile.name}</Text>

                    <Text
                        style={[
                            s.sub,
                            {
                                writingDirection: textDirection,
                            },
                        ]}
                    >
                        {t("admin.profile.administrator")}
                    </Text>
                </View>
                <LanguageSelector />
                <View style={s.card}>
                    <View style={s.cardHead}>
                        <Text
                            style={[
                                s.cardTitle,
                                {
                                    textAlign,
                                    writingDirection: textDirection,
                                },
                            ]}
                        >
                            {t("admin.profile.personalInfo")}
                        </Text>

                        <TouchableOpacity
                            onPress={toggleEdit}
                            hitSlop={10}
                        >
                            <Ionicons
                                name={
                                    editing
                                        ? "close"
                                        : "create-outline"
                                }
                                size={22}
                                color="#4F46E5"
                            />
                        </TouchableOpacity>
                    </View>

                    <Text
                        style={[
                            s.label,
                            { textAlign, writingDirection: textDirection },
                        ]}
                    >
                        {t("admin.profile.email")}
                    </Text>

                    <TextInput
                        value={user?.email || ""}
                        editable={false}
                        style={[
                            s.input,
                            s.disabled,
                            {
                                writingDirection: "ltr",
                                textAlign: "left",
                            },
                        ]}
                    />

                    <Text
                        style={[
                            s.label,
                            { textAlign, writingDirection: textDirection },
                        ]}
                    >
                        {t("admin.profile.fullName")}
                    </Text>

                    <TextInput
                        value={name}
                        onChangeText={setName}
                        editable={editing}
                        style={[
                            s.input,
                            !editing && s.disabled,
                            {
                                textAlign,
                                writingDirection: textDirection,
                            },
                        ]}
                    />

                    <Text
                        style={[
                            s.label,
                            { textAlign, writingDirection: textDirection },
                        ]}
                    >
                        {t("admin.profile.phone")}
                    </Text>

                    <TextInput
                        value={phone}
                        onChangeText={(value) =>
                            setPhone(formatPhoneInput(value))
                        }
                        editable={editing}
                        keyboardType="number-pad"
                        maxLength={12}
                        style={[
                            s.input,
                            !editing && s.disabled,
                            {
                                writingDirection: "ltr",
                                textAlign: "left",
                            },
                        ]}
                    />

                    {editing && (
                        <TouchableOpacity
                            style={s.save}
                            onPress={save}
                            disabled={saving}
                        >
                            {saving ? (
                                <ActivityIndicator color="#fff" />
                            ) : (
                                <Text style={s.saveT}>
                                    {t("admin.profile.save")}
                                </Text>
                            )}
                        </TouchableOpacity>
                    )}
                </View>

                <View style={s.body}>
                    <TouchableOpacity
                        style={s.outline}
                        onPress={resetPassword}
                    >
                        <Ionicons
                            name="key"
                            size={18}
                            color="#4F46E5"
                        />

                        <Text style={s.outlineT}>
                            {t("admin.profile.sendResetEmail")}
                        </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[
                            s.outline,
                            { borderColor: "#DC2626" },
                        ]}
                        onPress={handleLogout}
                    >
                        <Ionicons
                            name="log-out"
                            size={18}
                            color="#DC2626"
                        />

                        <Text
                            style={[
                                s.outlineT,
                                { color: "#DC2626" },
                            ]}
                        >
                            {t("admin.profile.logout")}
                        </Text>
                    </TouchableOpacity>
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#F8FAFC" },
    center: { flex: 1, justifyContent: "center", alignItems: "center" },
    header: {
        backgroundColor: "#4F46E5",
        paddingTop: 60,
        paddingBottom: 28,
        alignItems: "center",
        borderBottomLeftRadius: 28,
        borderBottomRightRadius: 28,
    },
    avatar: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: "#fff",
        justifyContent: "center",
        alignItems: "center",
    },
    name: {
        color: "#fff",
        fontSize: 22,
        fontWeight: "800",
        marginTop: 10,
    },
    sub: { color: "#C7D2FE", marginTop: 2 },
    card: {
        backgroundColor: "#fff",
        marginHorizontal: 15,
        marginTop: 18,
        borderRadius: 15,
        padding: 18,
        elevation: 3,
    },
    cardHead: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 6,
    },
    cardTitle: { fontSize: 17, fontWeight: "700", color: "#0F172A" },
    body: { paddingHorizontal: 15, paddingTop: 6 },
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
    disabled: { backgroundColor: "#F1F5F9", color: "#64748B" },
    save: {
        backgroundColor: "#16A34A",
        padding: 15,
        borderRadius: 12,
        alignItems: "center",
        marginTop: 22,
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
});