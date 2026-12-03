import { db } from "@/src/config/firebaseConfig";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import {
    createLabOrder,
    getLabTests,
    orderTotal,
    toOrderTest,
} from "@/src/utils/labService";
import { notify } from "@/src/utils/notificationService";
import { labStatusLabel } from "@/src/utils/statusLabels";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import {
    collection,
    doc,
    onSnapshot,
    query,
    where,
} from "firebase/firestore";
import React, { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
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

    const { user, profile } = useAuth();

    const [order, setOrder] = useState<any>(null);
    const [sending, setSending] = useState(false);

    const rtl = isUrdu
        ? { writingDirection: "rtl" as const, textAlign: "right" as const }
        : {};

    // The lab only gets an order after the patient orders it.
    // Old prescriptions already have labOrderId; new ones are matched by prescriptionId.
    useEffect(() => {
        if (!rx?.id && !rx?.labOrderId) return;

        if (rx?.labOrderId) {
            return onSnapshot(
                doc(db, "labOrders", rx.labOrderId),
                (s) =>
                    setOrder(s.exists() ? { id: s.id, ...(s.data() as any) } : null),
                () => setOrder(null),
            );
        }

        if (!user?.uid) return;

        const q =
            viewer === "doctor"
                ? query(collection(db, "labOrders"), where("doctorId", "==", user.uid))
                : profile?.patientId && rx?.patientId === profile.patientId
                    ? query(
                        collection(db, "labOrders"),
                        where("patientId", "==", profile.patientId),
                    )
                    : query(collection(db, "labOrders"), where("userId", "==", user.uid));

        return onSnapshot(
            q,
            (s) => {
                const hit = s.docs
                    .map((d) => ({ id: d.id, ...(d.data() as any) }))
                    .find((o: any) => o.prescriptionId === rx.id);
                setOrder(hit || null);
            },
            () => setOrder(null),
        );
    }, [rx?.id, rx?.labOrderId, rx?.patientId, user?.uid, profile?.patientId, viewer]);

    const tests: any[] = rx?.labTests || [];

    if (tests.length === 0 && !rx?.labNotes) return null;

    const status = order?.status || "";
    const ready = status === "Report Ready" || status === "Delivered";

    const getStatusLabel = () =>
        order ? labStatusLabel(status) : t("prescriptionLab.notOrdered");

    const sendOrder = async () => {
        if (sending || order || !user?.uid) return;

        setSending(true);

        // Fail hone par pata chale ke kaun sa step tha (catalog / order / notify)
        let step = "catalog";

        try {
            // Take the full test definitions (parameters/ranges) from the catalog.
            // Catalog na parha jaye to nuskhe ke apne test (naam, qeemat) se order chalta rahe.
            let catalog: any[] = [];

            try {
                catalog = await getLabTests();
            } catch (e) {
                console.log("[order-lab] catalog read failed", e);
            }

            const picked = tests.map((x) => {
                const full = catalog.find((c: any) => c.id === x.testId);
                return full
                    ? toOrderTest(full)
                    : toOrderTest({ id: x.testId || "", name: x.name, price: x.price });
            });
            const total = orderTotal(picked);

            step = "order";

            const created = await createLabOrder({
                patientId: String(rx.patientId || ""),
                userId: user.uid,
                patientName: String(rx.patientName || ""),
                phone: String(rx.phone || ""),
                gender: String(rx.gender || ""),
                age: String(rx.age || ""),
                DOB: "",
                doctorId: String(rx.doctorId || ""),
                doctorName: String(rx.doctorName || ""),
                source: "doctor",
                prescriptionId: rx.id,
                requestedNotes: String(rx.labNotes || ""),
                tests: picked,
                total,
                paid: false,
                status: "Requested",
                remarks: "",
                appointmentId: String(rx.appointmentId || ""),
            });

            step = "notify";

            await notify(
                {
                    patientName: String(rx.patientName || ""),
                    patientId: String(rx.patientId || ""),
                    phone: String(rx.phone || ""),
                    toRole: "lab",
                    titleKey: "prescriptionLab.labOrderedTitle",
                    bodyKey: "prescriptionLab.labOrderedBody",
                    params: {
                        name: String(rx.patientName || ""),
                        count: picked.length,
                        amount: total,
                    },
                    refType: "labOrder",
                    refId: created.id,
                },
                user.uid,
            );

            Alert.alert(t("common.success"), t("prescriptionLab.orderSent"));
        } catch (e: any) {
            console.log("[order-lab]", step, e?.code, e?.message);
            Alert.alert(
                t("common.error"),
                `${t("prescriptionLab.orderFailed")}\n(${step}: ${e?.code || e?.message || ""})`,
            );
        } finally {
            setSending(false);
        }
    };

    const confirmOrder = () => {
        const total = orderTotal(tests);

        Alert.alert(
            t("prescriptionLab.confirmTitle"),
            t("prescriptionLab.confirmBody", { count: tests.length, amount: total }),
            [
                { text: t("common.cancel"), style: "cancel" },
                { text: t("prescriptionLab.orderTests"), onPress: sendOrder },
            ],
        );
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
                        {
                            backgroundColor: ready
                                ? "#DCFCE7"
                                : order
                                    ? "#FEF3C7"
                                    : "#E2E8F0",
                        },
                    ]}
                >
                    <Text
                        style={{
                            color: ready ? "#16A34A" : order ? "#D97706" : "#475569",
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

            {!order && viewer === "patient" && (
                <>
                    <Text style={[s.hint, rtl]}>{t("prescriptionLab.orderHint")}</Text>

                    <TouchableOpacity
                        style={[s.btn, sending && { opacity: 0.6 }]}
                        onPress={confirmOrder}
                        disabled={sending}
                    >
                        {sending ? (
                            <ActivityIndicator color="#fff" />
                        ) : (
                            <>
                                <Ionicons name="flask" size={18} color="#fff" />
                                <Text style={s.btnT}>
                                    {t("prescriptionLab.orderTests")}
                                </Text>
                            </>
                        )}
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={s.btnAlt}
                        onPress={() => router.push("/(main)/lab-info" as any)}
                    >
                        <Ionicons name="call-outline" size={18} color="#0D9488" />
                        <Text style={s.btnAltT}>{t("prescriptionLab.contactLab")}</Text>
                    </TouchableOpacity>
                </>
            )}

            {!order && viewer === "doctor" && (
                <Text style={[s.hint, rtl]}>{t("prescriptionLab.patientNotOrdered")}</Text>
            )}

            {!!order && !ready && viewer === "patient" && (
                <Text style={[s.hint, rtl]}>{t("prescriptionLab.visitLab")}</Text>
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
    hint: {
        color: "#64748B",
        fontSize: 12,
        lineHeight: 18,
        marginTop: 10,
    },
    btnAlt: {
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        height: 44,
        borderRadius: 12,
        marginTop: 8,
        borderWidth: 1,
        borderColor: "#0D9488",
    },
    btnAltT: {
        color: "#0D9488",
        fontWeight: "700",
        marginLeft: 8,
    },
    btnT: {
        color: "#fff",
        fontWeight: "800",
        marginLeft: 8,
    },
});
