import BackButton from "@/src/components/BackButton";
import LanguageSelector from "@/src/components/LanguageSelector";
import { db } from "@/src/config/firebaseConfig";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import React, { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

export default function LabProfile() {
    const { user, logout } = useAuth();
    const { isUrdu } = useLanguage();
    const { t } = useTranslation();

    const rtlText = isUrdu
        ? { writingDirection: "rtl" as const, textAlign: "right" as const }
        : {};

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [editing, setEditing] = useState(false);

    const [name, setName] = useState("");
    const [labName, setLabName] = useState("");
    const [phone, setPhone] = useState("");
    const [phone2, setPhone2] = useState("");
    const [whatsapp, setWhatsapp] = useState("");
    const [timings, setTimings] = useState("");
    const [address, setAddress] = useState("");
    const [sampleInfo, setSampleInfo] = useState("");

    useEffect(() => {
        loadProfile();
    }, []);

    const loadProfile = async () => {
        try {
            if (!user) return;

            const snap = await getDoc(doc(db, "users", user.uid));
            const data = snap.data();

            setName(data?.name || user.displayName || "");

            const ls = await getDoc(doc(db, "settings", "hospital"));
            const lab: any = ls.exists() ? ls.data() : {};

            setLabName(lab.name || "MediCare AI Laboratory");
            setPhone(lab.phone || data?.phone || "");
            setPhone2(lab.phone2 || "");
            setWhatsapp(lab.whatsapp || "");
            setTimings(lab.timings || "");
            setAddress(lab.address || "");
            setSampleInfo(lab.sampleInfo || "");
        } catch (error) {
            console.log(error);
        }

        setLoading(false);
    };

    const handleSave = async () => {
        if (!name.trim()) {
            Alert.alert(t("lab.profile.required"), t("lab.profile.nameRequired"));
            return;
        }

        if (!labName.trim()) {
            Alert.alert(t("lab.profile.required"), t("lab.profile.labNameRequired"));
            return;
        }

        if (!phone.trim()) {
            Alert.alert(t("lab.profile.required"), t("lab.profile.phoneRequired"));
            return;
        }

        setSaving(true);

        try {
            await updateDoc(doc(db, "users", user!.uid), {
                name: name.trim(),
                phone: phone.trim(),
            });

            await setDoc(
                doc(db, "settings", "hospital"),
                {
                    name: labName.trim(),
                    phone: phone.trim(),
                    phone2: phone2.trim(),
                    whatsapp: whatsapp.trim(),
                    timings: timings.trim(),
                    address: address.trim(),
                    sampleInfo: sampleInfo.trim(),
                    email: user?.email || "",
                },
                { merge: true },
            );

            setEditing(false);

            Alert.alert(
                t("lab.profile.success"),
                t("lab.profile.profileUpdated"),
            );
        } catch (error) {
            console.log(error);

            Alert.alert(
                t("lab.profile.error"),
                t("lab.profile.updateFailed"),
            );
        }

        setSaving(false);
    };

    const handleLogout = () => {
        Alert.alert(
            t("lab.profile.logout"),
            t("lab.profile.areYouSureLogout"),
            [
                {
                    text: t("lab.profile.cancel"),
                    style: "cancel",
                },
                {
                    text: t("lab.profile.logout"),
                    style: "destructive",
                    onPress: async () => {
                        await logout();
                        router.replace("/(auth)/login");
                    },
                },
            ],
        );
    };

    if (loading) {
        return (
            <View style={styles.center}>
                <ActivityIndicator size="large" color="#0D9488" />
            </View>
        );
    }

    const field = (
        label: string,
        value: string,
        setter: (value: string) => void,
        extra: any = {},
    ) => (
        <>
            <Text style={[styles.label, rtlText]}>{label}</Text>

            <TextInput
                value={value}
                onChangeText={setter}
                editable={editing}
                style={[
                    styles.input,
                    extra.multiline && styles.textArea,
                    !editing && styles.inputDisabled,
                    rtlText,
                ]}
                {...extra}
            />
        </>
    );

    return (
        <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
            <View style={styles.header}>
                <BackButton />

                <View style={{ marginLeft: 15 }}>
                    <Text style={styles.headerTitle}>
                        {t("lab.profile.title")}
                    </Text>

                    <Text style={styles.headerSub}>
                        {t("lab.profile.subtitle")}
                    </Text>
                </View>
            </View>

            <View style={styles.avatarSection}>
                <View style={styles.avatar}>
                    <Ionicons name="flask" size={46} color="#0D9488" />
                </View>

                <Text style={styles.labTitle}>{labName}</Text>

                <Text style={[styles.labSub, rtlText]}>
                    {t("lab.profile.managedBy")}: {name}
                </Text>
            </View>

            <LanguageSelector />

            <View style={styles.card}>
                <View style={styles.cardHeaderRow}>
                    <Text style={[styles.cardHeading, rtlText]}>
                        {t("lab.profile.labInformation")}
                    </Text>

                    <TouchableOpacity onPress={() => setEditing(!editing)}>
                        <Ionicons
                            name={editing ? "close" : "create-outline"}
                            size={22}
                            color="#0D9488"
                        />
                    </TouchableOpacity>
                </View>

                {field(t("lab.profile.technicianName"), name, setName)}
                {field(t("lab.profile.labName"), labName, setLabName)}
                {field(t("lab.profile.phone"), phone, setPhone, { keyboardType: "phone-pad" })}
                {field(t("lab.profile.alternatePhone"), phone2, setPhone2, { keyboardType: "phone-pad" })}
                {field(t("lab.profile.whatsapp"), whatsapp, setWhatsapp, { keyboardType: "phone-pad" })}
                {field(t("lab.profile.timings"), timings, setTimings, {
                    placeholder: "Mon - Sat: 8:00 AM - 9:00 PM",
                })}
                {field(t("lab.profile.address"), address, setAddress, { multiline: true })}
                {field(t("lab.profile.sampleReportInfo"), sampleInfo, setSampleInfo, {
                    multiline: true,
                    placeholder: t("lab.profile.sampleReportPlaceholder"),
                })}

                {editing && (
                    <TouchableOpacity
                        style={styles.saveBtn}
                        onPress={handleSave}
                        disabled={saving}
                    >
                        {saving ? (
                            <ActivityIndicator color="#fff" />
                        ) : (
                            <Text style={styles.saveBtnText}>
                                {t("lab.profile.saveChanges")}
                            </Text>
                        )}
                    </TouchableOpacity>
                )}
            </View>

            <View style={styles.card}>
                <Text style={[styles.cardHeading, rtlText]}>
                    {t("lab.profile.account")}
                </Text>

                <View style={styles.row}>
                    <Text style={styles.label}>{t("lab.profile.email")}</Text>
                    <Text style={styles.value}>{user?.email}</Text>
                </View>
            </View>

            <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
                <Ionicons name="log-out-outline" size={20} color="#fff" />

                <Text style={styles.logoutText}>
                    {t("lab.profile.logout")}
                </Text>
            </TouchableOpacity>

            <View style={{ height: 120 }} />
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#EEF5FF" },
    center: { flex: 1, justifyContent: "center", alignItems: "center" },
    header: {
        backgroundColor: "#0D9488",
        paddingTop: 55,
        paddingBottom: 25,
        paddingHorizontal: 20,
        flexDirection: "row",
        alignItems: "center",
        borderBottomLeftRadius: 25,
        borderBottomRightRadius: 25,
    },
    headerTitle: { color: "#fff", fontSize: 22, fontWeight: "700" },
    headerSub: { color: "#b8e7e3", marginTop: 3 },
    avatarSection: { alignItems: "center", marginTop: 25, marginBottom: 5 },
    avatar: {
        width: 90,
        height: 90,
        borderRadius: 45,
        backgroundColor: "#b8e7e3",
        justifyContent: "center",
        alignItems: "center",
        marginBottom: 12,
    },
    labTitle: { fontSize: 20, fontWeight: "800", color: "#0F172A" },
    labSub: { color: "#64748B", marginTop: 4 },
    card: {
        backgroundColor: "#fff",
        marginHorizontal: 15,
        marginTop: 18,
        borderRadius: 15,
        padding: 18,
        elevation: 3,
    },
    cardHeaderRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 15,
    },
    cardHeading: { fontSize: 17, fontWeight: "700", color: "#0F172A" },
    label: {
        color: "#6B7280",
        fontSize: 13,
        fontWeight: "600",
        marginBottom: 5,
        marginTop: 10,
    },
    value: { color: "#111827", fontWeight: "700" },
    input: {
        borderWidth: 1,
        borderColor: "#E5E7EB",
        borderRadius: 10,
        padding: 12,
        color: "#111827",
    },
    textArea: { minHeight: 70, textAlignVertical: "top" },
    inputDisabled: { backgroundColor: "#F9FAFB", color: "#6B7280" },
    saveBtn: {
        backgroundColor: "#0D9488",
        height: 50,
        borderRadius: 10,
        justifyContent: "center",
        alignItems: "center",
        marginTop: 18,
    },
    saveBtnText: { color: "#fff", fontWeight: "700" },
    row: { flexDirection: "row", justifyContent: "space-between" },
    logoutBtn: {
        backgroundColor: "#EF4444",
        marginHorizontal: 15,
        marginTop: 20,
        height: 50,
        borderRadius: 12,
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
    },
    logoutText: { color: "#fff", fontWeight: "700", marginLeft: 8 },
});