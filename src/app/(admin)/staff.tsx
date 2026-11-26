import BackButton from "@/src/components/BackButton";
import { db } from "@/src/config/firebaseConfig";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { roleMeta, STAFF_ROLES } from "@/src/utils/adminService";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import React, { useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    FlatList,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

export default function StaffList() {
    const { t } = useTranslation();
    const { isUrdu } = useLanguage();

    const textDirection = isUrdu ? "rtl" : "ltr";
    const textAlign = isUrdu ? "right" : "left";

    const [list, setList] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState<string>("all");
    const [search, setSearch] = useState("");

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
        const q = query(
            collection(db, "users"),
            where("role", "in", STAFF_ROLES.map((r) => r.key)),
        );

        const unsub = onSnapshot(
            q,
            (snapshot) => {
                setList(
                    snapshot.docs
                        .map((d) => ({ id: d.id, ...d.data() }))
                        .filter((u: any) => !u.replacedBy),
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

    const data = useMemo(() => {
        const searchText = search.trim().toLowerCase();

        return list
            .filter((u) => filter === "all" || u.role === filter)
            .filter(
                (u) =>
                    !searchText ||
                    `${u.name} ${u.email} ${u.phone}`
                        .toLowerCase()
                        .includes(searchText),
            )
            .sort((a, b) =>
                String(a.name).localeCompare(String(b.name)),
            );
    }, [list, filter, search]);

    return (
        <View style={s.container}>
            <View style={s.header}>
                <BackButton />

                <Text style={s.title}>
                    {t("admin.staff.title")} ({list.length})
                </Text>
            </View>

            <View style={s.searchBox}>
                <Ionicons name="search" size={18} color="#94A3B8" />

                <TextInput
                    value={search}
                    onChangeText={setSearch}
                    placeholder={t("admin.staff.search")}
                    style={[
                        s.searchInput,
                        {
                            textAlign,
                            writingDirection: textDirection,
                        },
                    ]}
                    autoCapitalize="none"
                />
            </View>

            <View style={s.chips}>
                {[
                    { key: "all", label: t("admin.staff.all") },
                    ...STAFF_ROLES.map((r) => ({
                        key: r.key,
                        label: getRoleLabel(r.key),
                    })),
                ].map((r) => (
                    <TouchableOpacity
                        key={r.key}
                        onPress={() => setFilter(r.key)}
                        style={[
                            s.chip,
                            filter === r.key && s.chipOn,
                        ]}
                    >
                        <Text
                            style={[
                                s.chipT,
                                filter === r.key && { color: "#fff" },
                            ]}
                        >
                            {r.label}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>

            {loading ? (
                <ActivityIndicator
                    style={{ marginTop: 40 }}
                    color="#4F46E5"
                />
            ) : (
                <FlatList
                    data={data}
                    keyExtractor={(item) => item.id}
                    contentContainerStyle={{
                        padding: 16,
                        paddingBottom: 120,
                    }}
                    ListEmptyComponent={
                        <Text
                            style={{
                                textAlign: "center",
                                color: "#94A3B8",
                                marginTop: 40,
                                writingDirection: textDirection,
                            }}
                        >
                            {t("admin.staff.notFound")}
                        </Text>
                    }
                    renderItem={({ item }) => {
                        const m = roleMeta(item.role);
                        const inactive = item.active === false;

                        return (
                            <TouchableOpacity
                                style={[
                                    s.card,
                                    inactive && { opacity: 0.6 },
                                ]}
                                onPress={() =>
                                    router.push({
                                        pathname: "/(admin)/staff-detail",
                                        params: { uid: item.id },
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
                                        size={22}
                                        color={m.color}
                                    />
                                </View>

                                <View
                                    style={{
                                        flex: 1,
                                        marginLeft: 12,
                                        alignItems: isUrdu
                                            ? "flex-end"
                                            : "flex-start",
                                    }}
                                >
                                    <Text
                                        style={[
                                            s.name,
                                            {
                                                textAlign,
                                                writingDirection: textDirection,
                                            },
                                        ]}
                                    >
                                        {item.role === "doctor" ? "Dr. " : ""}
                                        {item.name}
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
                                        {getRoleLabel(item.role)}
                                        {item.specialization
                                            ? ` • ${item.specialization}`
                                            : item.designation
                                                ? ` • ${item.designation}`
                                                : ""}
                                    </Text>

                                    <Text style={s.sub}>{item.email}</Text>

                                    {item.mustChangePassword === true && (
                                        <Text
                                            style={{
                                                color: "#B45309",
                                                fontSize: 11,
                                                marginTop: 3,
                                                writingDirection: textDirection,
                                                textAlign,
                                            }}
                                        >
                                            ⏳{" "}
                                            {t("admin.staff.firstLoginPending")}
                                        </Text>
                                    )}
                                </View>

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
                                            fontWeight: "700",
                                            fontSize: 11,
                                        }}
                                    >
                                        {inactive
                                            ? t("admin.staff.inactive")
                                            : t("admin.staff.active")}
                                    </Text>
                                </View>
                            </TouchableOpacity>
                        );
                    }}
                />
            )}
        </View>
    );
}

const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#F8FAFC" },
    header: {
        backgroundColor: "#4F46E5",
        paddingTop: 58,
        paddingBottom: 18,
        paddingHorizontal: 18,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
    },
    title: { color: "#fff", fontSize: 22, fontWeight: "800" },
    searchBox: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#fff",
        borderColor: "#4F46E5",
        borderWidth: 1,
        margin: 15,
        borderRadius: 12,
        paddingHorizontal: 12,
        height: 44,
    },
    searchInput: { flex: 1, marginLeft: 8, color: "#111827" },
    chips: {
        flexDirection: "row",
        flexWrap: "wrap",
        paddingHorizontal: 14,
        paddingTop: 12,
        gap: 8,
    },
    chip: {
        paddingHorizontal: 14,
        paddingVertical: 7,
        borderRadius: 20,
        backgroundColor: "#E2E8F0",
    },
    chipOn: { backgroundColor: "#4F46E5" },
    chipT: { fontWeight: "700", color: "#334155", fontSize: 12 },
    card: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#fff",
        borderRadius: 14,
        padding: 12,
        marginBottom: 10,
        elevation: 1,
    },
    iconBox: {
        width: 46,
        height: 46,
        borderRadius: 14,
        justifyContent: "center",
        alignItems: "center",
    },
    name: { fontWeight: "800", color: "#0F172A", fontSize: 15 },
    sub: { color: "#64748B", fontSize: 12, marginTop: 2 },
    badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
});