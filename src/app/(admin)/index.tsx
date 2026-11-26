import { db } from "@/src/config/firebaseConfig";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { roleMeta, STAFF_ROLES } from "@/src/utils/adminService";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { collection, onSnapshot } from "firebase/firestore";
import React, { useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";

export default function AdminHome() {
    const { profile } = useAuth();
    const { t } = useTranslation();
    const { isUrdu } = useLanguage();

    const textDirection = isUrdu ? "rtl" : "ltr";
    const textAlign = isUrdu ? "right" : "left";

    const [users, setUsers] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    const getRoleLabel = (role: string) => {
        switch (role) {
            case "doctor":
                return isUrdu ? "ڈاکٹر" : "Doctor";
            case "pharmacy":
                return isUrdu ? "فارمیسی" : "Pharmacy";
            case "reception":
                return isUrdu ? "استقبالیہ" : "Reception";
            case "lab":
                return isUrdu ? "لیبارٹری" : "Lab";
            default:
                return roleMeta(role as any).label;
        }
    };

    useEffect(() => {
        const unsub = onSnapshot(
            collection(db, "users"),
            (snapshot) => {
                setUsers(
                    snapshot.docs.map((d) => ({
                        id: d.id,
                        ...d.data(),
                    })),
                );
                setLoading(false);
            },
            (error) => {
                console.log(error);
                setLoading(false);
            },
        );

        return unsub;
    }, []);

    const stats = useMemo(() => {
        const by: Record<string, { total: number; active: number }> = {};

        STAFF_ROLES.forEach((r) => {
            by[r.key] = { total: 0, active: 0 };
        });

        let patients = 0;

        users.forEach((u) => {
            if (u.replacedBy) return;

            if (u.role === "patient") {
                patients++;
            } else if (by[u.role]) {
                by[u.role].total++;

                if (u.active !== false) {
                    by[u.role].active++;
                }
            }
        });

        return { by, patients };
    }, [users]);

    const recent = useMemo(
        () =>
            users
                .filter((u) => STAFF_ROLES.some((r) => r.key === u.role))
                .sort(
                    (a, b) =>
                        (b.createdAt?.seconds || 0) -
                        (a.createdAt?.seconds || 0),
                )
                .slice(0, 5),
        [users],
    );

    if (loading) {
        return (
            <View style={s.center}>
                <ActivityIndicator size="large" color="#4F46E5" />
            </View>
        );
    }

    return (
        <ScrollView
            style={s.container}
            contentContainerStyle={{ paddingBottom: 120 }}
        >
            <View style={s.header}>
                <Text style={[s.hi, { textAlign }]}>
                    {t("admin.dashboard.title")}
                </Text>

                <Text style={[s.name, { textAlign }]}>
                    {profile?.name || t("admin.dashboard.admin")}
                </Text>

                <Text style={[s.sub, { textAlign }]}>
                    {t("admin.dashboard.staffManagement")}
                </Text>
            </View>

            <View style={s.grid}>
                {STAFF_ROLES.map((r) => (
                    <TouchableOpacity
                        key={r.key}
                        style={s.stat}
                        onPress={() => router.push("/(admin)/staff")}
                    >
                        <View
                            style={[
                                s.iconBox,
                                { backgroundColor: r.color + "22" },
                            ]}
                        >
                            <Ionicons
                                name={r.icon}
                                size={22}
                                color={r.color}
                            />
                        </View>

                        <Text style={s.num}>
                            {stats.by[r.key].total}
                        </Text>

                        <Text style={[s.lbl, { textAlign }]}>
                            {getRoleLabel(r.key)}
                        </Text>

                        <Text style={[s.small, { textAlign }]}>
                            {stats.by[r.key].active}{" "}
                            {t("admin.dashboard.active")}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>

            <View style={s.patientCard}>
                <Ionicons
                    name="people-circle"
                    size={34}
                    color="#4F46E5"
                />

                <View
                    style={{
                        marginLeft: 12,
                        alignItems: isUrdu ? "flex-end" : "flex-start",
                    }}
                >
                    <Text style={s.num}>{stats.patients}</Text>

                    <Text style={[s.lbl, { textAlign }]}>
                        {t("admin.dashboard.registeredPatients")}
                    </Text>
                </View>
            </View>

            <TouchableOpacity
                style={s.addBtn}
                onPress={() => router.push("/(admin)/add-staff")}
            >
                <Ionicons name="person-add" size={20} color="#fff" />

                <Text style={s.addT}>
                    {t("admin.dashboard.addStaff")}
                </Text>
            </TouchableOpacity>

            <Text style={[s.section, { textAlign }]}>
                {t("admin.dashboard.recentlyAdded")}
            </Text>

            {recent.length === 0 && (
                <Text
                    style={[
                        {
                            color: "#94A3B8",
                            marginHorizontal: 20,
                            textAlign,
                            writingDirection: textDirection,
                        },
                    ]}
                >
                    {t("admin.dashboard.noStaff")}
                </Text>
            )}

            {recent.map((u) => {
                const m = roleMeta(u.role);

                return (
                    <TouchableOpacity
                        key={u.id}
                        style={s.row}
                        onPress={() =>
                            router.push({
                                pathname: "/(admin)/staff-detail",
                                params: { uid: u.id },
                            })
                        }
                    >
                        <View
                            style={[
                                s.iconBox,
                                { backgroundColor: m.color + "22" },
                            ]}
                        >
                            <Ionicons
                                name={m.icon}
                                size={20}
                                color={m.color}
                            />
                        </View>

                        <View
                            style={{
                                flex: 1,
                                marginLeft: 12,
                                alignItems: isUrdu ? "flex-end" : "flex-start",
                            }}
                        >
                            <Text
                                style={[
                                    s.rowName,
                                    {
                                        textAlign,
                                        writingDirection: textDirection,
                                    },
                                ]}
                            >
                                {u.name}
                            </Text>

                            <Text
                                style={[
                                    s.rowSub,
                                    {
                                        textAlign,
                                        writingDirection: textDirection,
                                    },
                                ]}
                            >
                                {getRoleLabel(u.role)} • {u.email}
                            </Text>
                        </View>

                        <Text
                            style={{
                                color:
                                    u.active === false
                                        ? "#DC2626"
                                        : "#16A34A",
                                fontWeight: "700",
                                fontSize: 12,
                            }}
                        >
                            {u.active === false
                                ? t("admin.staff.inactive")
                                : t("admin.staff.active")}
                        </Text>
                    </TouchableOpacity>
                );
            })}
        </ScrollView>
    );
}

const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#F8FAFC" },
    center: { flex: 1, justifyContent: "center", alignItems: "center" },
    header: {
        backgroundColor: "#4F46E5",
        paddingTop: 60,
        paddingBottom: 28,
        paddingHorizontal: 22,
        borderBottomLeftRadius: 28,
        borderBottomRightRadius: 28,
    },
    hi: { color: "#C7D2FE", fontWeight: "700" },
    name: {
        color: "#fff",
        fontSize: 26,
        fontWeight: "800",
        marginTop: 4,
    },
    sub: { color: "#E0E7FF", marginTop: 6 },
    grid: { flexDirection: "row", flexWrap: "wrap", padding: 14 },
    stat: {
        width: "46%",
        margin: "2%",
        backgroundColor: "#fff",
        borderRadius: 16,
        padding: 14,
        elevation: 2,
    },
    iconBox: {
        width: 40,
        height: 40,
        borderRadius: 12,
        justifyContent: "center",
        alignItems: "center",
    },
    num: {
        fontSize: 26,
        fontWeight: "800",
        color: "#0F172A",
        marginTop: 8,
    },
    lbl: { color: "#334155", fontWeight: "700" },
    small: { color: "#94A3B8", fontSize: 12, marginTop: 2 },
    patientCard: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#fff",
        borderRadius: 16,
        padding: 16,
        marginHorizontal: 16,
        elevation: 2,
    },
    addBtn: {
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#4F46E5",
        margin: 16,
        padding: 15,
        borderRadius: 14,
    },
    addT: { color: "#fff", fontWeight: "800", marginLeft: 8 },
    section: {
        fontWeight: "800",
        fontSize: 16,
        color: "#0F172A",
        marginHorizontal: 20,
        marginBottom: 10,
        marginTop: 6,
    },
    row: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#fff",
        borderRadius: 14,
        padding: 12,
        marginHorizontal: 16,
        marginBottom: 10,
        elevation: 1,
    },
    rowName: { fontWeight: "800", color: "#0F172A" },
    rowSub: { color: "#64748B", fontSize: 12, marginTop: 2 },
});