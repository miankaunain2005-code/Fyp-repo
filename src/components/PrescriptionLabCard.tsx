import { db } from "@/src/config/firebaseConfig";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { doc, onSnapshot } from "firebase/firestore";
import React, { useEffect, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { COLORS, RADIUS } from "../constants/theme";

export default function PrescriptionLabCard({
    rx,
    viewer,
}: {
    rx: any;
    viewer: "patient" | "doctor";
}) {
    const { t } = useTranslation();
    const { isUrdu } = useLanguage();

    const [order, setOrder] = useState<any>(null);

    const rtl = isUrdu
        ? { writingDirection: "rtl" as const, textAlign: "right" as const }
        : {};

    useEffect(() => {
        if (!rx?.labOrderId) return;

        return onSnapshot(
            doc(db, "labOrders", rx.labOrderId),
            (s) => setOrder(s.exists() ? { id: s.id, ...(s.data() as any) } : null),
            () => setOrder(null),
        );
    }, [rx?.labOrderId]);

    const tests: any[] = rx?.labTests || [];

    if (tests.length === 0 && !rx?.labNotes) return null;

    const status = order?.status || "Requested";
    const ready = status === "Report Ready" || status === "Delivered";

    const getStatusLabel = () => {
        if (status === "Requested") return t("prescriptionLab.requested");
        if (status === "Report Ready") {
            return isUrdu ? "رپورٹ تیار ہے" : "Report Ready";
        }
        if (status === "Delivered") {
            return isUrdu ? "موصول ہو گئی" : "Delivered";
        }
        return status;
    };

    const openReport = () => {
        if (!order) return;

        if (viewer === "patient") {
            router.push({
                pathname: "/(main)/lab-report-details",
                params: { orderId: order.id },
            } as any);
        } else {
            router.push({
                pathname: "/(doctor)/lab-report-view",
                params: { orderId: order.id },
            } as any);
        }
    };

    return (
        <View style={s.card}>
            <View style={s.top}>
                <Text style={[s.h, rtl]}>
                    🧪 {t("prescriptionLab.title")}
                </Text>

                <View
                    style={[
                        s.badge,
                        { backgroundColor: ready ? "#DCFCE7" : "#FEF3C7" },
                    ]}
                >
                    <Text
                        style={{
                            color: ready ? "#16A34A" : "#D97706",
                            fontWeight: "700",
                            fontSize: 11,
                        }}
                    >
                        {getStatusLabel()}
                    </Text>
                </View>
            </View>

            {!!order?.orderNo && (
                <Text style={[s.order, rtl]}>
                    {t("prescriptionLab.order")}: {order.orderNo}
                </Text>
            )}

            {tests.map((test, i) => (
                <View key={i} style={s.row}>
                    <Ionicons name="flask-outline" size={18} color="#0D9488" />
                    <Text style={[s.name, rtl]}>{test.name}</Text>
                </View>
            ))}

            {!!rx?.labNotes && (
                <View style={s.note}>
                    <Text style={[{ fontWeight: "700", color: "#334155" }, rtl]}>
                        {t("prescriptionLab.notes")}
                    </Text>
                    <Text
                        style={[
                            { color: "#475569", marginTop: 2 },
                            rtl,
                        ]}
                    >
                        {rx.labNotes}
                    </Text>
                </View>
            )}

            {ready && (
                <TouchableOpacity style={s.btn} onPress={openReport}>
                    <Ionicons name="document-text" size={18} color="#fff" />
                    <Text style={s.btnT}>
                        {t("prescriptionLab.viewReport")}
                    </Text>
                </TouchableOpacity>
            )}
        </View>
    );
}

const s = StyleSheet.create({
    card: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.lg,
        borderWidth: 1,
        borderColor: COLORS.border,
        marginHorizontal: 15,
        marginTop: 18,
        padding: 18,
        elevation: 4,
    },
    top: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 6,
    },
    h: {
        fontSize: 18,
        fontWeight: "800",
        color: "#111827",
        flex: 1,
    },
    badge: {
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 12,
    },
    order: {
        color: "#0D9488",
        fontWeight: "700",
        marginBottom: 8,
    },
    row: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 8,
        borderTopWidth: 1,
        borderTopColor: "#F1F5F9",
    },
    name: {
        marginLeft: 10,
        flex: 1,
        fontWeight: "600",
        color: "#0F172A",
    },
    note: {
        backgroundColor: "#F8FAFC",
        borderRadius: 10,
        padding: 10,
        marginTop: 8,
    },
    btn: {
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#0D9488",
        height: 46,
        borderRadius: 12,
        marginTop: 12,
    },
    btnT: {
        color: "#fff",
        fontWeight: "800",
        marginLeft: 8,
    },
});