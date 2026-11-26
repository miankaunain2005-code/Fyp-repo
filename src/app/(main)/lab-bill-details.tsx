import DocActions from "@/src/components/DocActions";
import { db } from "@/src/config/firebaseConfig";
import { COLORS, RADIUS } from "@/src/constants/theme";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { labBillHtml } from "@/src/utils/docExport";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { doc, onSnapshot } from "firebase/firestore";
import React, { useEffect, useState } from "react";
import {
    ActivityIndicator,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";

export default function LabBillDetails() {
    const { orderId } = useLocalSearchParams<{ orderId: string }>();
    const { t } = useTranslation();
    const { isUrdu } = useLanguage();
    const textDirection = isUrdu ? { writingDirection: "rtl" as const } : {};

    const [o, setO] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!orderId) return;

        return onSnapshot(
            doc(db, "labOrders", orderId),
            (s) => {
                setO(s.exists() ? { id: s.id, ...(s.data() as any) } : null);
                setLoading(false);
            },
            () => setLoading(false),
        );
    }, [orderId]);

    if (loading) {
        return (
            <View style={s.center}>
                <ActivityIndicator size="large" color="#0D9488" />
            </View>
        );
    }

    if (!o) {
        return (
            <View style={s.center}>
                <Text style={textDirection}>{t("labBill.notFound")}</Text>
            </View>
        );
    }

    const ready = o.status === "Report Ready" || o.status === "Delivered";
    const when = o.createdAt?.seconds
        ? new Date(o.createdAt.seconds * 1000).toLocaleString(
            isUrdu ? "ur-PK" : "en-GB",
        )
        : "";

    const reportStatus =
        o.status === "Report Ready"
            ? t("labBill.reportReady")
            : o.status === "Delivered"
                ? t("labBill.delivered")
                : o.status;

    return (
        <ScrollView style={{ flex: 1, backgroundColor: COLORS.background }}>
            <View style={s.header}>
                <TouchableOpacity style={s.back} onPress={() => router.back()}>
                    <Ionicons name="arrow-back" size={22} color="#fff" />
                </TouchableOpacity>

                <Text style={[s.title, textDirection]}>
                    🧪 {t("labBill.title")}
                </Text>

                <DocActions
                    style={{ marginLeft: "auto" }}
                    title={`${t("labBill.title")} ${o.orderNo || ""}`.trim()}
                    build={() => labBillHtml(o)}
                />
            </View>

            <View style={s.card}>
                <Text style={s.h}>{o.orderNo}</Text>
                <Text style={[s.i, textDirection]}>
                    {t("labBill.patient")}: {o.patientName} ({o.patientId})
                </Text>
                <Text style={[s.i, textDirection]}>
                    {t("labBill.date")}: {when}
                </Text>
                {!!o.doctorName && (
                    <Text style={s.i}>Dr. {o.doctorName}</Text>
                )}
                <Text style={[s.i, textDirection]}>
                    {t("labBill.report")}: {reportStatus}
                </Text>
            </View>

            <View style={s.card}>
                <Text style={[s.h, textDirection]}>{t("labBill.tests")}</Text>

                {(o.tests || []).map((test: any, i: number) => (
                    <View key={i} style={s.row}>
                        <Text style={[{ flex: 1 }, textDirection]}>
                            {test.name}
                        </Text>
                        <Text style={{ fontWeight: "700" }}>
                            Rs {test.price}
                        </Text>
                    </View>
                ))}

                <View style={[s.row, { borderTopWidth: 2 }]}>
                    <Text style={[{ flex: 1, fontWeight: "800" }, textDirection]}>
                        {t("labBill.total")}
                    </Text>
                    <Text style={{ fontWeight: "800", color: "#0D9488" }}>
                        Rs {Number(o.total || 0)}
                    </Text>
                </View>

                <Text
                    style={{
                        marginTop: 8,
                        fontWeight: "700",
                        color: o.paid ? COLORS.success : COLORS.warning,
                    }}
                >
                    {o.paid ? t("labBill.paid") : t("labBill.unpaid")}
                </Text>
            </View>

            <TouchableOpacity
                style={[s.btn, !ready && { opacity: 0.5 }]}
                disabled={!ready}
                onPress={() =>
                    router.push({
                        pathname: "/(main)/lab-report-details",
                        params: { orderId: o.id },
                    })
                }
            >
                <Text style={{ color: "#fff", fontWeight: "700" }}>
                    {ready
                        ? t("labBill.viewReport")
                        : t("labBill.reportNotReady")}
                </Text>
            </TouchableOpacity>

            <View style={{ height: 120 }} />
        </ScrollView>
    );
}

const s = StyleSheet.create({
    center: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    header: {
        backgroundColor: COLORS.primary,
        paddingTop: 55,
        paddingBottom: 22,
        paddingHorizontal: 20,
        flexDirection: "row",
        alignItems: "center",
        borderBottomLeftRadius: 25,
        borderBottomRightRadius: 25,
    },
    back: {
        width: 42,
        height: 42,
        borderRadius: 21,
        backgroundColor: "#ffffff30",
        justifyContent: "center",
        alignItems: "center",
    },
    title: {
        color: "#fff",
        fontSize: 20,
        fontWeight: "700",
        marginLeft: 14,
    },
    card: {
        backgroundColor: COLORS.surface,
        marginHorizontal: 15,
        marginTop: 14,
        borderRadius: RADIUS.lg,
        padding: 15,
        borderWidth: 1,
        borderColor: COLORS.border,
    },
    h: {
        fontSize: 17,
        fontWeight: "800",
        marginBottom: 6,
    },
    i: {
        color: "#64748B",
        marginTop: 3,
    },
    row: {
        flexDirection: "row",
        paddingVertical: 8,
        borderTopWidth: 1,
        borderTopColor: "#F1F5F9",
    },
    btn: {
        backgroundColor: COLORS.primary,
        marginHorizontal: 15,
        marginTop: 16,
        height: 50,
        borderRadius: 12,
        justifyContent: "center",
        alignItems: "center",
    },
});