import AppointmentPayBox from "@/src/components/AppointmentPayBox";
import BackButton from "@/src/components/BackButton";
import DocShareCard from "@/src/components/DocShareCard";
import OrderPayBox from "@/src/components/OrderPayBox";
import ScreenHeader from "@/src/components/ScreenHeader";
import { db } from "@/src/config/firebaseConfig";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { labReportHtml, pharmacyBillHtml } from "@/src/utils/docExport";
import { notifKind, patientOf, routeFor } from "@/src/utils/notificationService";
import { orderAmount, orderPayLabel } from "@/src/utils/orderPayment";
import { apptPayLabel, copyText } from "@/src/utils/paymentService";
import { orderStatusLabel } from "@/src/utils/pharmacyInfo";
import { apptStatusLabel, labStatusLabel } from "@/src/utils/statusLabels";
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

const COL: Record<string, string> = {
    appointment: "appointments",
    order: "orders",
    labOrder: "labOrders",
    prescription: "prescriptions",
};

const KIND_STYLE = {
    paid: { bg: "#DCFCE7", fg: "#15803D", icon: "checkmark-circle" },
    rejected: { bg: "#FEE2E2", fg: "#B91C1C", icon: "close-circle" },
    pending: { bg: "#DBEAFE", fg: "#1D4ED8", icon: "time" },
    info: { bg: "#E0F2FE", fg: "#0369A1", icon: "notifications" },
} as const;

const when = (ts: any) => {
    try {
        return ts?.toDate ? ts.toDate().toLocaleString() : "";
    } catch {
        return "";
    }
};

export default function NotificationDetail() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { role } = useAuth();
    const { t } = useTranslation();
    const { isUrdu } = useLanguage();

    const rtl = isUrdu
        ? { writingDirection: "rtl" as const, textAlign: "right" as const }
        : {};

    const [n, setN] = useState<any>(null);
    const [ref, setRef] = useState<any>(null);
    const [bill, setBill] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!id) return;

        return onSnapshot(
            doc(db, "notifications", String(id)),
            (sn) => {
                setN(sn.exists() ? { id: sn.id, ...(sn.data() as any) } : null);
                setLoading(false);
            },
            (e) => {
                console.log("[notif-detail]", e.code);
                setLoading(false);
            },
        );
    }, [id]);

    useEffect(() => {
        setRef(null);

        const col = COL[String(n?.refType)];
        if (!col || !n?.refId) return;

        return onSnapshot(
            doc(db, col, n.refId),
            (sn) => setRef(sn.exists() ? { id: sn.id, ...(sn.data() as any) } : null),
            () => setRef(null),
        );
    }, [n?.refType, n?.refId]);

    const billId = n?.billId || ref?.billId || "";

    useEffect(() => {
        setBill(null);
        if (!billId) return;

        return onSnapshot(
            doc(db, "bills", billId),
            (sn) => setBill(sn.exists() ? { id: sn.id, ...(sn.data() as any) } : null),
            () => setBill(null),
        );
    }, [billId]);

    const Row = ({ k, v, copy }: { k: string; v?: any; copy?: boolean }) =>
        v === undefined || v === null || v === "" ? null : (
            <View style={s.row}>
                <Text style={[s.k, rtl]}>{k}</Text>
                <Text style={[s.v, rtl]} selectable>
                    {String(v)}
                </Text>
                {copy && (
                    <TouchableOpacity
                        onPress={() => copyText(String(v), `${k} ${t("payment.copied")}`)}
                        hitSlop={8}
                        style={{ marginLeft: 8 }}
                    >
                        <Ionicons name="copy-outline" size={16} color="#0D9488" />
                    </TouchableOpacity>
                )}
            </View>
        );

    const Btn = ({
        icon,
        text,
        onPress,
        ghost,
    }: {
        icon: any;
        text: string;
        onPress: () => void;
        ghost?: boolean;
    }) => (
        <TouchableOpacity style={[s.btn, ghost && s.btnGhost]} onPress={onPress}>
            <Ionicons name={icon} size={18} color={ghost ? "#0D9488" : "#fff"} />
            <Text style={[s.btnT, ghost && { color: "#0D9488" }]}>{text}</Text>
        </TouchableOpacity>
    );

    if (loading) {
        return (
            <View style={s.center}>
                <ActivityIndicator size="large" color="#0D9488" />
            </View>
        );
    }

    if (!n) {
        return (
            <View style={s.center}>
                <Text style={[{ color: "#64748B", fontWeight: "700" }, rtl]}>
                    {t("notificationDetail.notFound")}
                </Text>
                <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 14 }}>
                    <Text style={{ color: "#0D9488", fontWeight: "800" }}>{t("common.back")}</Text>
                </TouchableOpacity>
            </View>
        );
    }

    const kind = notifKind(n);
    const k = KIND_STYLE[kind];

    const kindLabel = {
        paid: t("notificationDetail.statusPaid"),
        rejected: t("notificationDetail.statusRejected"),
        pending: t("notificationDetail.statusPending"),
        info: t("notificationDetail.statusInfo"),
    }[kind];

    const type = String(n.refType || "");
    const who = patientOf(n);
    const viewer: "patient" | "reception" | "doctor" =
        role === "patient" ? "patient" : role === "reception" ? "reception" : "doctor";

    const original = routeFor(n, role || "");
    const items: any[] = ref?.dispensedItems?.length ? ref.dispensedItems : ref?.items || [];

    const payLabel =
        type === "order" ? orderPayLabel(ref)?.label : apptPayLabel(ref)?.label;

    const stale = kind === "rejected" && !!ref?.paymentStatus && ref.paymentStatus !== "Rejected";

    const methodText =
        ref?.paymentMethod === "cod"
            ? t("orderPay.cashOnDelivery")
            : ref?.paymentMethod === "cash"
                ? t("payment.cash")
                : ref?.paymentMethod === "online"
                    ? t("payment.online")
                    : ref?.paymentMethod;

    const resultText =
        n.result === "Paid"
            ? t("notifications.paid")
            : n.result === "Rejected"
                ? t("notifications.rejected")
                : n.result;

    const doneBy = n.doneBy
        ? `${n.doneBy}${n.doneByRole ? ` (${n.doneByRole})` : ""}`
        : "";

    return (
        <View style={{ flex: 1, backgroundColor: "#F8FAFC" }}>
            <ScreenHeader style={s.header}>
                <BackButton />
                <View style={{ marginLeft: 14, flex: 1 }}>
                    <Text style={[s.hTitle, rtl]} numberOfLines={2}>
                        {n.title}
                    </Text>
                    <Text style={s.hSub}>{when(n.createdAt)}</Text>
                </View>
            </ScreenHeader>

            <ScrollView
                contentContainerStyle={{ padding: 16, paddingBottom: 60 }}
                showsVerticalScrollIndicator={false}
            >
                <View style={[s.status, { backgroundColor: k.bg }]}>
                    <Ionicons name={k.icon as any} size={30} color={k.fg} />
                    <View style={{ marginLeft: 12, flex: 1 }}>
                        <Text style={[s.statusT, { color: k.fg }, rtl]}>{kindLabel}</Text>
                        <Text style={[{ color: k.fg, fontSize: 12, marginTop: 2 }, rtl]}>
                            {t("notificationDetail.snapshotNote")}
                        </Text>
                    </View>
                </View>

                {stale && (
                    <View style={s.stale}>
                        <Ionicons name="information-circle" size={20} color="#92400E" />
                        <Text style={[s.staleT, rtl]}>
                            {t("notificationDetail.staleAlert").replace(
                                "{status}",
                                String(payLabel || ref.paymentStatus),
                            )}
                        </Text>
                    </View>
                )}

                <View style={s.card}>
                    <Text style={[s.cardH, rtl]}>📩 {t("notificationDetail.alertDetails")}</Text>
                    <Text style={[s.body, rtl]}>{n.body}</Text>

                    <Row k={t("notifications.patient")} v={who} />
                    <Row k={t("payment.amount")} v={n.amount ? `Rs ${n.amount}` : ""} />
                    <Row k={t("notificationDetail.gateway")} v={n.method} />
                    <Row k={t("payment.tid")} v={n.txnId} copy />
                    <Row k={t("notifications.sender")} v={n.sender} />
                    <Row k={t("notifications.token")} v={n.token} />
                    <Row k={t("notificationDetail.result")} v={resultText} />
                    <Row k={t("appointmentPay.reason")} v={n.reason} />
                    <Row
                        k={n.result === "Rejected" ? t("notifications.rejectedBy") : t("notifications.verifiedBy")}
                        v={doneBy}
                    />
                    <Row k={t("notificationDetail.time")} v={when(n.doneAt)} />
                </View>

                {!!ref && (type === "appointment" || type === "order") && (
                    <View style={s.card}>
                        <Text style={[s.cardH, rtl]}>💳 {t("notificationDetail.paymentRecord")}</Text>
                        <Row
                            k={t("payment.amount")}
                            v={`Rs ${type === "order" ? orderAmount(ref) : Number(ref.fee || 0)}`}
                        />
                        <Row k={t("notificationDetail.method")} v={methodText} />
                        <Row k={t("notificationDetail.gateway")} v={ref.paymentGateway} />
                        <Row k={t("payment.tid")} v={ref.paymentTxnId} copy />
                        <Row k={t("notifications.sender")} v={ref.paymentSender} />
                        <Row k={t("notificationDetail.status")} v={payLabel} />
                        <Row
                            k={t("notifications.verifiedBy")}
                            v={
                                ref.paymentVerifiedByName
                                    ? `${ref.paymentVerifiedByName}${ref.paymentVerifiedByRole ? ` (${ref.paymentVerifiedByRole})` : ""}`
                                    : ""
                            }
                        />
                        <Row
                            k={t("appointmentPay.reason")}
                            v={ref.paymentStatus === "Rejected" ? ref.paymentRejectReason : ""}
                        />
                    </View>
                )}

                {!!ref && type === "appointment" && (
                    <View style={s.card}>
                        <Text style={[s.cardH, rtl]}>📅 {t("notificationDetail.appointment")}</Text>
                        <Row k={t("notifications.token")} v={ref.token} />
                        <Row k={t("notifications.patient")} v={`${ref.name || ""} (${ref.patientId || ""})`} />
                        <Row k={t("slip.doctor")} v={ref.doctorName ? `Dr. ${ref.doctorName}` : ""} />
                        <Row k={t("appointment.date")} v={`${ref.date || ""} ${ref.time || ""}`} />
                        <Row k={t("notificationDetail.status")} v={apptStatusLabel(ref.status)} />
                        <AppointmentPayBox a={ref} viewer={viewer} />
                    </View>
                )}

                {!!ref && type === "order" && (
                    <>
                        <View style={s.card}>
                            <Text style={[s.cardH, rtl]}>💊 {t("notificationDetail.orderMedicines")}</Text>
                            <Row k={t("notifications.order")} v={`#${String(ref.id).slice(0, 8).toUpperCase()}`} />
                            <Row k={t("notificationDetail.status")} v={orderStatusLabel(ref.status)} />

                            {items.length === 0 && (
                                <Text style={[{ color: "#94A3B8" }, rtl]}>{t("notificationDetail.noItems")}</Text>
                            )}

                            {items.map((it, i) => {
                                const price = Number(it.price ?? it.requestedPrice ?? 0);
                                const qty = Number(it.qty || 1);

                                return (
                                    <View key={i} style={s.item}>
                                        <View style={{ flex: 1 }}>
                                            <Text style={[{ fontWeight: "700", color: "#0F172A" }, rtl]}>
                                                {it.name}
                                                {it.strength ? ` (${it.strength})` : ""}
                                            </Text>
                                            <Text style={[{ color: "#64748B", fontSize: 12 }, rtl]}>
                                                {t("cart.quantity")} {qty} × Rs {price}
                                            </Text>
                                        </View>
                                        <Text style={{ fontWeight: "800", color: "#16A34A" }}>
                                            Rs {(qty * price).toFixed(0)}
                                        </Text>
                                    </View>
                                );
                            })}

                            <View style={s.totalRow}>
                                <Text style={[{ fontWeight: "800" }, rtl]}>
                                    {ref.dispensedTotal != null
                                        ? t("notificationDetail.finalTotal")
                                        : t("notificationDetail.estimatedTotal")}
                                </Text>
                                <Text style={{ fontWeight: "800", color: "#0D9488", fontSize: 17 }}>
                                    Rs {Number(ref.dispensedTotal ?? ref.requestedTotal ?? 0).toFixed(0)}
                                </Text>
                            </View>

                            <Row k={t("notificationDetail.deliveryAddress")} v={ref.deliveryAddress} />
                            <Row k={t("slip.phone")} v={ref.patientPhone} />
                        </View>

                        {role === "patient" && <OrderPayBox order={ref} />}
                    </>
                )}

                {!!ref && type === "labOrder" && (
                    <View style={s.card}>
                        <Text style={[s.cardH, rtl]}>🧪 {t("notificationDetail.labOrder")}</Text>
                        <Row k={t("notifications.order")} v={ref.orderNo} />
                        <Row k={t("notificationDetail.status")} v={labStatusLabel(ref.status)} />

                        {(ref.tests || []).map((test: any, i: number) => (
                            <View key={i} style={s.item}>
                                <Text style={[{ flex: 1, fontWeight: "700" }, rtl]}>{test.name}</Text>
                                <Text style={{ fontWeight: "800" }}>Rs {test.price}</Text>
                            </View>
                        ))}

                        <View style={s.totalRow}>
                            <Text style={[{ fontWeight: "800" }, rtl]}>{t("notificationDetail.total")}</Text>
                            <Text style={{ fontWeight: "800", color: "#0D9488" }}>
                                Rs {Number(ref.total || 0)} •{" "}
                                {ref.paid ? `${t("appointmentPay.paid")} ✅` : t("appointmentPay.unpaid")}
                            </Text>
                        </View>
                    </View>
                )}

                {!!ref && type === "prescription" && (
                    <View style={s.card}>
                        <Text style={[s.cardH, rtl]}>📋 {t("notificationDetail.prescription")}</Text>
                        <Row k={t("notifications.patient")} v={ref.patientName} />
                        <Row k={t("slip.doctor")} v={ref.doctorName ? `Dr. ${ref.doctorName}` : ""} />
                        <Row k={t("notificationDetail.diagnosis")} v={ref.diagnosis} />
                        <Row k={t("notificationDetail.medicines")} v={`${(ref.medicines || []).length}`} />
                    </View>
                )}

                {!ref && !!n.refType && (
                    <View style={s.card}>
                        <Text style={[{ color: "#94A3B8" }, rtl]}>{t("notificationDetail.recordMissing")}</Text>
                    </View>
                )}

                {type === "order" && !!bill && (
                    <DocShareCard
                        style={{ marginHorizontal: 0 }}
                        icon="receipt"
                        title={t("notificationDetail.orderBill")}
                        subtitle={`Rs ${Number(bill.total || 0).toFixed(0)}`}
                        fileName={`Pharmacy_Bill_${String(ref?.id || "").slice(0, 8).toUpperCase()}`}
                        build={() => pharmacyBillHtml(bill)}
                    />
                )}

                {type === "labOrder" &&
                    !!ref &&
                    (ref.status === "Report Ready" || ref.status === "Delivered") && (
                        <DocShareCard
                            style={{ marginHorizontal: 0 }}
                            icon="flask"
                            title={t("notificationDetail.labReport")}
                            subtitle={ref.orderNo}
                            fileName={`Lab_Report_${ref.orderNo}`}
                            build={() => labReportHtml(ref)}
                        />
                    )}

                <View style={{ marginTop: 6, gap: 10 }}>
                    {role === "patient" && type === "order" && !!billId && (
                        <Btn
                            icon="receipt"
                            text={t("notificationDetail.viewBill")}
                            onPress={() => router.push({ pathname: "/(main)/bill-details", params: { billId } } as any)}
                        />
                    )}
                    {role === "pharmacy" && type === "order" && !!billId && (
                        <Btn
                            icon="receipt"
                            text={t("notificationDetail.viewBill")}
                            onPress={() => router.push({ pathname: "/(pharmacy)/bill-detail", params: { billId } } as any)}
                        />
                    )}
                    {role === "patient" && (type === "order" || type === "labOrder") && (
                        <Btn
                            icon="time"
                            text={t("notificationDetail.billHistory")}
                            ghost
                            onPress={() => router.push("/(main)/bill-history" as any)}
                        />
                    )}
                    {role === "patient" && type === "labOrder" && !!ref && (
                        <Btn
                            icon="flask"
                            text={t("notificationDetail.labBill")}
                            ghost
                            onPress={() =>
                                router.push({ pathname: "/(main)/lab-bill-details", params: { orderId: ref.id } } as any)
                            }
                        />
                    )}
                    {!!original && (
                        <Btn
                            icon="open-outline"
                            text={t("notificationDetail.openOriginal")}
                            ghost
                            onPress={() => router.push(original as any)}
                        />
                    )}
                </View>
            </ScrollView>
        </View>
    );
}

const s = StyleSheet.create({
    center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#F8FAFC" },
    header: {
        backgroundColor: "#0D9488",
        paddingBottom: 20,
        paddingHorizontal: 18,
        flexDirection: "row",
        alignItems: "center",
        borderBottomLeftRadius: 28,
        borderBottomRightRadius: 28,
    },
    hTitle: { color: "#fff", fontSize: 18, fontWeight: "800" },
    hSub: { color: "#CCFBF1", fontSize: 12, marginTop: 3 },
    status: { flexDirection: "row", alignItems: "center", borderRadius: 16, padding: 14 },
    statusT: { fontSize: 16, fontWeight: "800" },
    stale: { flexDirection: "row", backgroundColor: "#FEF3C7", borderRadius: 12, padding: 12, marginTop: 12 },
    staleT: { flex: 1, marginLeft: 8, color: "#92400E", fontSize: 13, lineHeight: 19 },
    card: { backgroundColor: "#fff", borderRadius: 16, padding: 16, marginTop: 14, elevation: 2 },
    cardH: { fontSize: 16, fontWeight: "800", color: "#0F172A", marginBottom: 8 },
    body: { color: "#475569", marginBottom: 6, lineHeight: 20 },
    row: { flexDirection: "row", alignItems: "center", paddingVertical: 7, borderTopWidth: 1, borderTopColor: "#F1F5F9" },
    k: { width: "34%", color: "#64748B", fontSize: 13 },
    v: { flex: 1, fontWeight: "700", color: "#0F172A", fontSize: 13 },
    item: { flexDirection: "row", alignItems: "center", paddingVertical: 9, borderTopWidth: 1, borderTopColor: "#F1F5F9" },
    totalRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 10, borderTopWidth: 2, borderTopColor: "#E2E8F0", marginTop: 4 },
    btn: { flexDirection: "row", justifyContent: "center", alignItems: "center", backgroundColor: "#0D9488", height: 50, borderRadius: 14, borderWidth: 1.5, borderColor: "#0D9488" },
    btnGhost: { backgroundColor: "#fff" },
    btnT: { color: "#fff", fontWeight: "800", marginLeft: 8 },
});