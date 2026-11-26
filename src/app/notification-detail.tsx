import AppointmentPayBox from "@/src/components/AppointmentPayBox";
import BackButton from "@/src/components/BackButton";
import DocShareCard from "@/src/components/DocShareCard";
import OrderPayBox from "@/src/components/OrderPayBox";
import ScreenHeader from "@/src/components/ScreenHeader";
import { db } from "@/src/config/firebaseConfig";
import { useAuth } from "@/src/context/AuthContext";
import { labReportHtml, pharmacyBillHtml } from "@/src/utils/docExport";
import { notifKind, patientOf, routeFor } from "@/src/utils/notificationService";
import { orderAmount } from "@/src/utils/orderPayment";
import { copyText } from "@/src/utils/paymentService";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { doc, onSnapshot } from "firebase/firestore";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
const COL: Record<string, string> = {
    appointment: "appointments", order: "orders", labOrder: "labOrders", prescription: "prescriptions",
};

const KIND: Record<string, { bg: string; fg: string; icon: any; label: string }> = {
    paid: { bg: "#DCFCE7", fg: "#15803D", icon: "checkmark-circle", label: "Paid / Complete" },
    rejected: { bg: "#FEE2E2", fg: "#B91C1C", icon: "close-circle", label: "Payment Rejected" },
    pending: { bg: "#DBEAFE", fg: "#1D4ED8", icon: "time", label: "Verification baqi" },
    info: { bg: "#E0F2FE", fg: "#0369A1", icon: "notifications", label: "Update" },
};

const when = (ts: any) => {
    try { return ts?.toDate ? ts.toDate().toLocaleString() : ""; } catch { return ""; }
};

const Row = ({ k, v, copy }: { k: string; v?: any; copy?: boolean }) =>
    v === undefined || v === null || v === "" ? null : (
        <View style={s.row}>
            <Text style={s.k}>{k}</Text>
            <Text style={s.v} selectable>{String(v)}</Text>
            {copy && (
                <TouchableOpacity onPress={() => copyText(String(v), `${k} copied`)} hitSlop={8} style={{ marginLeft: 8 }}>
                    <Ionicons name="copy-outline" size={16} color="#0D9488" />
                </TouchableOpacity>
            )}
        </View>
    );

const Btn = ({ icon, text, onPress, ghost }: { icon: any; text: string; onPress: () => void; ghost?: boolean }) => (
    <TouchableOpacity style={[s.btn, ghost && s.btnGhost]} onPress={onPress}>
        <Ionicons name={icon} size={18} color={ghost ? "#0D9488" : "#fff"} />
        <Text style={[s.btnT, ghost && { color: "#0D9488" }]}>{text}</Text>
    </TouchableOpacity>
);

export default function NotificationDetail() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { role } = useAuth();
    const [n, setN] = useState<any>(null);
    const [ref, setRef] = useState<any>(null);
    const [bill, setBill] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    // 1) Notification (jaisi us waqt thi)
    useEffect(() => {
        if (!id) return;
        return onSnapshot(
            doc(db, "notifications", String(id)),
            (sn) => { setN(sn.exists() ? { id: sn.id, ...(sn.data() as any) } : null); setLoading(false); },
            (e) => { console.log("[notif-detail]", e.code); setLoading(false); },
        );
    }, [id]);

    // 2) Us se jura hua appointment / order / lab / prescription (abhi ki halat)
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

    // 3) Bill (online order)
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

    if (loading) return <View style={s.center}><ActivityIndicator size="large" color="#0D9488" /></View>;
    if (!n) {
        return (
            <View style={s.center}>
                <Text style={{ color: "#64748B", fontWeight: "700" }}>Notification nahi mili.</Text>
                <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 14 }}>
                    <Text style={{ color: "#0D9488", fontWeight: "800" }}>Wapas</Text>
                </TouchableOpacity>
            </View>
        );
    }

    const kind = notifKind(n);
    const k = KIND[kind];
    const cur = ref?.paymentStatus;
    const type = String(n.refType || "");
    const who = patientOf(n);
    const viewer: "patient" | "reception" | "doctor" =
        role === "patient" ? "patient" : role === "reception" ? "reception" : "doctor";
    const original = routeFor(n, role || "");
    const items: any[] = ref?.dispensedItems?.length ? ref.dispensedItems : ref?.items || [];
    const stale = kind === "rejected" && !!cur && cur !== "Rejected";

    return (
        <View style={{ flex: 1, backgroundColor: "#F0FDFA" }}>
            <ScreenHeader style={s.header}>
                <BackButton />
                <View style={{ marginLeft: 14, flex: 1 }}>
                    <Text style={s.hTitle} numberOfLines={2}>{n.title}</Text>
                    <Text style={s.hSub}>{when(n.createdAt)}</Text>
                </View>
            </ScreenHeader>

            <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }} showsVerticalScrollIndicator={false}>
                {/* Status */}
                <View style={[s.status, { backgroundColor: k.bg }]}>
                    <Ionicons name={k.icon} size={30} color={k.fg} />
                    <View style={{ marginLeft: 12, flex: 1 }}>
                        <Text style={[s.statusT, { color: k.fg }]}>{k.label}</Text>
                        <Text style={{ color: k.fg, fontSize: 12, marginTop: 2 }}>Ye alert ke waqt ki halat hai</Text>
                    </View>
                </View>

                {stale && (
                    <View style={s.stale}>
                        <Ionicons name="information-circle" size={20} color="#92400E" />
                        <Text style={s.staleT}>
                            Ye alert purana hai. Us waqt payment reject hui thi, lekin ab payment ki halat: {cur}. Neeche Abhi ki halat dekhein.
                        </Text>
                    </View>
                )}

                {/* Is alert ki maloomat (snapshot) */}
                <View style={s.card}>
                    <Text style={s.cardH}>📩 Alert ki tafseel</Text>
                    <Text style={s.body}>{n.body}</Text>
                    <Row k="Patient" v={who} />
                    <Row k="Amount" v={n.amount ? `Rs ${n.amount}` : ""} />
                    <Row k="Gateway" v={n.method} />
                    <Row k="TID" v={n.txnId} copy />
                    <Row k="Sender" v={n.sender} />
                    <Row k="Token" v={n.token} />
                    <Row k="Natija" v={n.result} />
                    <Row k="Reject wajah" v={n.reason} />
                    <Row k={n.result === "Rejected" ? "Reject karne wala" : "Verify karne wala"} v={n.doneBy ? `${n.doneBy}${n.doneByRole ? ` (${n.doneByRole})` : ""}` : ""} />
                    <Row k="Waqt" v={when(n.doneAt)} />
                </View>

                {/* Abhi ki halat (live) */}
                {!!ref && (type === "appointment" || type === "order") && (
                    <View style={s.card}>
                        <Text style={s.cardH}>💳 Payment record (abhi ki halat)</Text>
                        <Row k="Amount" v={`Rs ${type === "order" ? orderAmount(ref) : Number(ref.fee || 0)}`} />
                        <Row k="Tareeqa" v={ref.paymentMethod === "cod" ? "Cash on Delivery" : ref.paymentMethod === "cash" ? "Cash" : ref.paymentMethod === "online" ? "Online" : ref.paymentMethod} />
                        <Row k="Gateway" v={ref.paymentGateway} />
                        <Row k="TID" v={ref.paymentTxnId} copy />
                        <Row k="Sender" v={ref.paymentSender} />
                        <Row k="Status" v={ref.paymentStatus} />
                        <Row k="Verified by" v={ref.paymentVerifiedByName ? `${ref.paymentVerifiedByName}${ref.paymentVerifiedByRole ? ` (${ref.paymentVerifiedByRole})` : ""}` : ""} />
                        <Row k="Reject wajah" v={ref.paymentStatus === "Rejected" ? ref.paymentRejectReason : ""} />
                    </View>
                )}

                {!!ref && type === "appointment" && (
                    <View style={s.card}>
                        <Text style={s.cardH}>📅 Appointment</Text>
                        <Row k="Token" v={ref.token} />
                        <Row k="Patient" v={`${ref.name || ""} (${ref.patientId || ""})`} />
                        <Row k="Doctor" v={ref.doctorName ? `Dr. ${ref.doctorName}` : ""} />
                        <Row k="Date" v={`${ref.date || ""} ${ref.time || ""}`} />
                        <Row k="Status" v={ref.status} />
                        <AppointmentPayBox a={ref} viewer={viewer} />
                    </View>
                )}

                {!!ref && type === "order" && (
                    <>
                        <View style={s.card}>
                            <Text style={s.cardH}>💊 Order ki medicines</Text>
                            <Row k="Order" v={`#${String(ref.id).slice(0, 8).toUpperCase()}`} />
                            <Row k="Status" v={ref.status} />
                            {items.length === 0 && <Text style={{ color: "#94A3B8" }}>Koi item nahi.</Text>}
                            {items.map((it, i) => {
                                const price = Number(it.price ?? it.requestedPrice ?? 0);
                                const qty = Number(it.qty || 1);
                                return (
                                    <View key={i} style={s.item}>
                                        <View style={{ flex: 1 }}>
                                            <Text style={{ fontWeight: "700", color: "#0F172A" }}>{it.name}{it.strength ? ` (${it.strength})` : ""}</Text>
                                            <Text style={{ color: "#64748B", fontSize: 12 }}>Qty {qty} × Rs {price}</Text>
                                        </View>
                                        <Text style={{ fontWeight: "800", color: "#16A34A" }}>Rs {(qty * price).toFixed(0)}</Text>
                                    </View>
                                );
                            })}
                            <View style={s.totalRow}>
                                <Text style={{ fontWeight: "800" }}>{ref.dispensedTotal != null ? "Final Total" : "Estimated Total"}</Text>
                                <Text style={{ fontWeight: "800", color: "#0D9488", fontSize: 17 }}>Rs {Number(ref.dispensedTotal ?? ref.requestedTotal ?? 0).toFixed(0)}</Text>
                            </View>
                            <Row k="Delivery address" v={ref.deliveryAddress} />
                            <Row k="Phone" v={ref.patientPhone} />
                        </View>
                        {role === "patient" && <OrderPayBox order={ref} />}
                    </>
                )}

                {!!ref && type === "labOrder" && (
                    <View style={s.card}>
                        <Text style={s.cardH}>🧪 Lab Order</Text>
                        <Row k="Order" v={ref.orderNo} />
                        <Row k="Status" v={ref.status} />
                        {(ref.tests || []).map((t: any, i: number) => (
                            <View key={i} style={s.item}>
                                <Text style={{ flex: 1, fontWeight: "700" }}>{t.name}</Text>
                                <Text style={{ fontWeight: "800" }}>Rs {t.price}</Text>
                            </View>
                        ))}
                        <View style={s.totalRow}>
                            <Text style={{ fontWeight: "800" }}>Total</Text>
                            <Text style={{ fontWeight: "800", color: "#0D9488" }}>Rs {Number(ref.total || 0)} {ref.paid ? "• Paid ✅" : "• Unpaid"}</Text>
                        </View>
                    </View>
                )}

                {!!ref && type === "prescription" && (
                    <View style={s.card}>
                        <Text style={s.cardH}>📋 Prescription</Text>
                        <Row k="Patient" v={ref.patientName} />
                        <Row k="Doctor" v={ref.doctorName ? `Dr. ${ref.doctorName}` : ""} />
                        <Row k="Diagnosis" v={ref.diagnosis} />
                        <Row k="Medicines" v={`${(ref.medicines || []).length}`} />
                    </View>
                )}

                {!ref && !!n.refType && (
                    <View style={s.card}><Text style={{ color: "#94A3B8" }}>Jura hua record load nahi ho saka (ya delete ho chuka hai).</Text></View>
                )}
                {type === "order" && !!bill && (
                    <DocShareCard
                        style={{ marginHorizontal: 0 }}
                        icon="receipt"
                        title="Order Bill"
                        subtitle={`Rs ${Number(bill.total || 0).toFixed(0)}`}
                        fileName={`Pharmacy_Bill_${String(ref?.id || "").slice(0, 8).toUpperCase()}`}
                        build={() => pharmacyBillHtml(bill)}
                    />
                )}
                {type === "labOrder" && !!ref && (ref.status === "Report Ready" || ref.status === "Delivered") && (
                    <DocShareCard
                        style={{ marginHorizontal: 0 }}
                        icon="flask"
                        title="Lab Report"
                        subtitle={ref.orderNo}
                        fileName={`Lab_Report_${ref.orderNo}`}
                        build={() => labReportHtml(ref)}
                    />
                )}
                {/* Buttons */}
                <View style={{ marginTop: 6, gap: 10 }}>
                    {role === "patient" && type === "order" && !!billId && (
                        <Btn icon="receipt" text="Bill dekhein" onPress={() => router.push({ pathname: "/(main)/bill-details", params: { billId } } as any)} />
                    )}
                    {role === "pharmacy" && type === "order" && !!billId && (
                        <Btn icon="receipt" text="Bill dekhein" onPress={() => router.push({ pathname: "/(pharmacy)/bill-detail", params: { billId } } as any)} />
                    )}
                    {role === "patient" && (type === "order" || type === "labOrder") && (
                        <Btn icon="time" text="Bill History kholein" ghost onPress={() => router.push("/(main)/bill-history" as any)} />
                    )}
                    {role === "patient" && type === "labOrder" && !!ref && (
                        <Btn icon="flask" text="Lab Bill" ghost onPress={() => router.push({ pathname: "/(main)/lab-bill-details", params: { orderId: ref.id } } as any)} />
                    )}
                    {!!original && (
                        <Btn icon="open-outline" text="Asal screen kholein" ghost onPress={() => router.push(original as any)} />
                    )}
                </View>
            </ScrollView>
        </View>
    );
}

const s = StyleSheet.create({
    center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#F0FDFA" },
    header: { backgroundColor: "#0D9488", paddingBottom: 20, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", borderBottomLeftRadius: 25, borderBottomRightRadius: 25 },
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