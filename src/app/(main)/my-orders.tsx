import BackButton from "@/src/components/BackButton";
import { db } from "@/src/config/firebaseConfig";
import { COLORS, RADIUS } from "@/src/constants/theme";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { orderPayLabel } from "@/src/utils/orderPayment";
import {
    callNumber,
    fmtDate,
    orderTotal,
    STATUS_STYLE
} from "@/src/utils/pharmacyInfo";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import React, { useEffect, useState } from "react";
import {
    FlatList,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

export default function MyOrders() {
    const { user } = useAuth();
    const { t } = useTranslation();
    const { isUrdu } = useLanguage();

    const textDirection = isUrdu ? "rtl" : "ltr";

    const [orders, setOrders] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [selectedStatus, setSelectedStatus] = useState("All");

    useEffect(() => {
        if (!user) return;

        const q = query(
            collection(db, "orders"),
            where("userId", "==", user.uid),
        );

        const unsub = onSnapshot(
            q,
            (snap) => {
                const list = snap.docs.map((d) => ({
                    id: d.id,
                    ...(d.data() as any),
                }));

                list.sort(
                    (a, b) =>
                        (b.createdAt?.toMillis?.() || 0) -
                        (a.createdAt?.toMillis?.() || 0),
                );

                setOrders(list);
                setLoading(false);
            },
            (e) => {
                console.log("MY ORDERS ERROR:", e);
                setLoading(false);
            },
        );

        return unsub;
    }, [user?.uid]);

    const statusFilters = [
        "All",
        "Placed",
        "Processing",
        "Dispensed",
        "Delivered",
        "Cancelled",
        "Awaiting Patient"
    ];

    const getStatusLabel = (status: string) => {
        switch (status.toLowerCase()) {
            case "placed":
                return t("myOrders.status.placed");

            case "processing":
                return t("myOrders.status.processing");

            case "dispensed":
                return t("myOrders.status.dispensed");

            case "delivered":
                return t("myOrders.status.delivered");

            case "cancelled":
                return t("myOrders.status.cancelled");
            case "awaiting patient":
                return t("myOrders.status.awaitingPatient");
            default:
                return status;
        }
    };

    const filteredOrders = orders.filter((order) => {
        const matchesStatus =
            selectedStatus === "All" ||
            String(order.status || "Placed").toLowerCase() ===
            selectedStatus.toLowerCase();

        const searchText = search.trim().toLowerCase();

        if (!searchText) return matchesStatus;

        const orderId = order.id?.toLowerCase() || "";
        const items = (order.items || [])
            .map((i: any) => i.name || "")
            .join(" ")
            .toLowerCase();

        const pharmacy = order.pharmacyName?.toLowerCase() || "";

        return (
            matchesStatus &&
            (orderId.includes(searchText) ||
                items.includes(searchText) ||
                pharmacy.includes(searchText))
        );
    });

    const renderItem = ({ item }: { item: any }) => {
        const st = STATUS_STYLE[item.status] || STATUS_STYLE.Placed;
        const payment = orderPayLabel(item);

        return (
            <TouchableOpacity
                style={styles.card}
                activeOpacity={0.85}
                onPress={() =>
                    router.push({
                        pathname: "/(main)/order-success",
                        params: { orderId: item.id },
                    })
                }
            >
                <View style={styles.topRow}>
                    <Text style={styles.orderId}>
                        #{item.id.slice(0, 8).toUpperCase()}
                    </Text>

                    <View style={[styles.badge, { backgroundColor: st.bg }]}>
                        <Ionicons name={st.icon as any} size={14} color={st.fg} />
                        <Text style={[styles.badgeText, { color: st.fg }]}>
                            {getStatusLabel(item.status || "Placed")}
                        </Text>
                    </View>
                </View>

                <Text style={styles.date}>{fmtDate(item.createdAt)}</Text>

                {!!payment && (
                    <View
                        style={{
                            alignSelf: "flex-start",
                            backgroundColor: payment.bg,
                            paddingHorizontal: 10,
                            paddingVertical: 4,
                            borderRadius: 12,
                            marginTop: 8,
                        }}
                    >
                        <Text
                            style={{
                                color: payment.fg,
                                fontWeight: "800",
                                fontSize: 11,
                            }}
                        >
                            💳 {payment.label}
                        </Text>
                    </View>
                )}

                <Text style={styles.items} numberOfLines={2}>
                    {(item.items || []).map((i: any) => i.name).join(", ") ||
                        t("myOrders.noItems")}
                </Text>

                <View style={styles.bottomRow}>
                    <View>
                        <Text style={styles.totalLabel}>
                            {t("myOrders.totalAmount")}
                        </Text>
                        <Text style={styles.total}>
                            Rs {orderTotal(item).toFixed(0)}
                        </Text>
                    </View>

                    <TouchableOpacity
                        style={styles.callBtn}
                        onPress={() => callNumber(item.pharmacyPhone)}
                    >
                        <Ionicons name="call" size={16} color="#fff" />
                        <Text style={styles.callText}>{t("myOrders.call")}</Text>
                    </TouchableOpacity>
                </View>
            </TouchableOpacity>
        );
    };

    return (
        <View style={{ flex: 1, backgroundColor: COLORS.background }}>
            <View style={styles.header}>
                <BackButton tone="light" />

                <View style={{ marginLeft: 15, flex: 1 }}>
                    <Text style={styles.headerTitle}>
                        {t("myOrders.title")}
                    </Text>
                    <Text style={styles.headerSub}>
                        {t("myOrders.subtitle")}
                    </Text>
                </View>

                <TouchableOpacity
                    style={styles.backBtn}
                    onPress={() => router.push("/(main)/pharmacy-info")}
                >
                    <Ionicons
                        name="information-circle-outline"
                        size={24}
                        color="#fff"
                    />
                </TouchableOpacity>
            </View>

            <FlatList
                data={filteredOrders}
                keyExtractor={(i) => i.id}
                renderItem={renderItem}
                contentContainerStyle={{ padding: 20, paddingBottom: 120 }}
                ListHeaderComponent={
                    <View style={styles.searchSection}>
                        <View style={styles.searchBox}>
                            <Ionicons
                                name="search-outline"
                                size={20}
                                color="#64748B"
                            />

                            <TextInput
                                style={[
                                    styles.searchInput,
                                    {
                                        writingDirection: textDirection,
                                        textAlign: isUrdu ? "right" : "left",
                                    },
                                ]}
                                placeholder={t("myOrders.searchPlaceholder")}
                                placeholderTextColor="#94A3B8"
                                value={search}
                                onChangeText={setSearch}
                            />

                            {search.length > 0 && (
                                <TouchableOpacity onPress={() => setSearch("")}>
                                    <Ionicons
                                        name="close-circle"
                                        size={20}
                                        color="#94A3B8"
                                    />
                                </TouchableOpacity>
                            )}
                        </View>

                        <FlatList
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            data={statusFilters}
                            keyExtractor={(item) => item}
                            contentContainerStyle={styles.filterContent}
                            renderItem={({ item }) => {
                                const active = selectedStatus === item;

                                return (
                                    <TouchableOpacity
                                        onPress={() => setSelectedStatus(item)}
                                        style={[
                                            styles.filterChip,
                                            active && styles.filterChipActive,
                                        ]}
                                    >
                                        <Text
                                            style={[
                                                styles.filterText,
                                                active && styles.filterTextActive,
                                            ]}
                                        >
                                            {item === "All"
                                                ? t("myOrders.status.all")
                                                : getStatusLabel(item)}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            }}
                        />
                    </View>
                }
                ListEmptyComponent={
                    <View style={styles.center}>
                        <Ionicons
                            name="cube-outline"
                            size={70}
                            color="#94A3B8"
                        />

                        <Text
                            style={[
                                styles.empty,
                                {
                                    writingDirection: textDirection,
                                    textAlign: "center",
                                },
                            ]}
                        >
                            {search || selectedStatus !== "All"
                                ? t("myOrders.noMatchingOrders")
                                : t("myOrders.noOrders")}
                        </Text>
                    </View>
                }
            />
        </View>
    );
}

const styles = StyleSheet.create({
    searchSection: { marginBottom: 18 },
    searchBox: {
        height: 50,
        backgroundColor: COLORS.surface,
        borderColor: COLORS.border,
        borderWidth: 1,
        borderRadius: RADIUS.md,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 14,
        marginBottom: 12,
    },
    searchInput: {
        flex: 1,
        marginLeft: 9,
        fontSize: 14,
        color: "#0F172A",
    },
    filterContent: { paddingRight: 10 },
    filterChip: {
        paddingHorizontal: 16,
        paddingVertical: 9,
        borderRadius: 20,
        backgroundColor: "#fff",
        borderWidth: 1,
        borderColor: "#E2E8F0",
        marginRight: 8,
    },
    filterChipActive: {
        backgroundColor: "#0D9488",
        borderColor: "#0D9488",
    },
    filterText: {
        color: "#64748B",
        fontSize: 13,
        fontWeight: "700",
    },
    filterTextActive: { color: "#fff" },
    center: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        paddingTop: 80,
    },
    empty: {
        marginTop: 12,
        color: "#64748B",
        fontSize: 16,
        fontWeight: "600",
    },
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
    backBtn: {
        width: 42,
        height: 42,
        borderRadius: 21,
        backgroundColor: "#ffffff30",
        justifyContent: "center",
        alignItems: "center",
    },
    headerTitle: { color: "#fff", fontSize: 22, fontWeight: "800" },
    headerSub: { color: "#D1FAE5", marginTop: 2 },
    card: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.lg,
        borderWidth: 1,
        borderColor: COLORS.border,
        padding: 16,
        marginBottom: 14,
        elevation: 3,
    },
    topRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    orderId: { fontSize: 15, fontWeight: "800", color: "#0D9488" },
    badge: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 20,
    },
    badgeText: { fontSize: 12, fontWeight: "700", marginLeft: 4 },
    date: { fontSize: 12, color: "#94A3B8", marginTop: 4 },
    items: { fontSize: 14, color: "#374151", marginTop: 10 },
    bottomRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginTop: 14,
    },
    totalLabel: { fontSize: 11, color: "#64748B", fontWeight: "600" },
    total: { fontSize: 18, fontWeight: "800", color: COLORS.primary },
    callBtn: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#16A34A",
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 12,
    },
    callText: { color: "#fff", fontWeight: "700", marginLeft: 6 },
});