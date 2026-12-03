import BackButton from "@/src/components/BackButton";
import DocShareCard from "@/src/components/DocShareCard";
import OrderPayBox from "@/src/components/OrderPayBox";
import { db } from "@/src/config/firebaseConfig";
import { COLORS, RADIUS } from "@/src/constants/theme";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { pharmacyBillHtml } from "@/src/utils/docExport";
import {
  CANCELLABLE,
  patientCancelOrder,
  respondSubstitution,
  substitutionTotal
} from "@/src/utils/orderSubstitution";
import {
  callNumber,
  fmtDate,
  getPharmacyInfo,
  orderStatusLabel,
  orderTotal,
  orderTotalLabel,
  PharmacyInfo,
  STATUS_STYLE
} from "@/src/utils/pharmacyInfo";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { doc, getDoc, onSnapshot } from "firebase/firestore";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

export default function OrderSuccess() {
  const { orderId } = useLocalSearchParams();
  const { t } = useTranslation();
  const { isUrdu } = useLanguage();
  const textDirection = isUrdu ? "rtl" : "ltr";

  const [loading, setLoading] = useState(true);
  const [order, setOrder] = useState<any>(null);
  const [pharmacy, setPharmacy] = useState<PharmacyInfo | null>(null);
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);

  const respond = async (itemIndex: number, approve: boolean) => {
    if (busy) return;
    setBusy(true);
    try {
      await respondSubstitution(order, itemIndex, approve, user?.uid || "");
    } catch (e) {
      console.log(e);
      Alert.alert(t("common.error"), t("substitution.failed"));
    } finally {
      setBusy(false);
    }
  };

  const cancelOrder = () =>
    Alert.alert(t("substitution.cancelOrderTitle"), t("substitution.cancelOrderBody"), [
      { text: t("substitution.keepOrder"), style: "cancel" },
      {
        text: t("substitution.cancelOrder"),
        style: "destructive",
        onPress: async () => {
          try {
            await patientCancelOrder(order, user?.uid || "");
          } catch (e) {
            console.log(e);
            Alert.alert(t("common.error"), t("substitution.failed"));
          }
        },
      },
    ]);
  useEffect(() => {
    if (!orderId) {
      setLoading(false);
      return;
    }

    const unsub = onSnapshot(
      doc(db, "orders", orderId as string),
      (snap) => {
        setOrder(
          snap.exists() ? { id: snap.id, ...(snap.data() as any) } : null,
        );
        setLoading(false);
      },
      (e) => {
        console.log("ORDER LOAD ERROR:", e);
        setLoading(false);
      },
    );

    return unsub;
  }, [orderId]);

  useEffect(() => {
    getPharmacyInfo().then(setPharmacy);
  }, []);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0D9488" />
        <Text style={[styles.loadingText, { writingDirection: textDirection }]}>
          {t("orderSuccess.loading")}
        </Text>
      </View>
    );
  }

  if (!order) {
    return (
      <View style={styles.center}>
        <Ionicons name="alert-circle-outline" size={70} color="#EF4444" />
        <Text style={[styles.notFoundText, { writingDirection: textDirection }]}>
          {t("orderSuccess.notFound")}
        </Text>
        <TouchableOpacity
          style={styles.historyBtn}
          onPress={() => router.replace("/(main)/my-orders")}
        >
          <Text style={[styles.historyBtnText, { writingDirection: textDirection }]}>
            {t("orderSuccess.goToMyOrders")}
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  const st = STATUS_STYLE[order.status] || STATUS_STYLE.Placed;
  const cancelled = order.status === "Cancelled";
  const phone = pharmacy?.phone || order.pharmacyPhone;
  const items: any[] = order.dispensedItems?.length
    ? order.dispensedItems
    : order.items || [];

  const statusKey: Record<string, string> = {
    Placed: "placed",
    Processing: "processing",
    Dispensed: "dispensed",
    Delivered: "delivered",
    Cancelled: "cancelled",
    AwaitingPatient: "awaitingPatient"
  };

  const statusTranslation = statusKey[order.status] || "placed";

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.backWrap}>
        <BackButton tone="dark" />
      </View>

      <View
        style={[
          styles.successIcon,
          { backgroundColor: cancelled ? "#DC2626" : "#16A34A" },
        ]}
      >
        <Ionicons
          name={cancelled ? "close" : "checkmark"}
          size={55}
          color="#fff"
        />
      </View>

      <Text style={[styles.title, { writingDirection: textDirection }]}>
        {cancelled
          ? t("orderSuccess.cancelled")
          : t("orderSuccess.details")}
      </Text>

      <Text style={[styles.subtitle, { writingDirection: textDirection }]}>
        {t(`orderSuccess.status.${statusTranslation}` as any)}
      </Text>

      <View style={[styles.statusCard, { backgroundColor: st.bg }]}>
        <View style={styles.statusRow}>
          <View>
            <Text style={[styles.label, { writingDirection: textDirection }]}>
              {t("orderSuccess.currentStatus")}
            </Text>
            <Text
              style={[
                styles.statusText,
                { color: st.fg, writingDirection: textDirection },
              ]}
            >
              {orderStatusLabel(order.status)}
            </Text>
          </View>
          <Ionicons name={st.icon as any} size={35} color={st.fg} />
        </View>
      </View>
      {!!order.pharmacyNote && (
        <View style={styles.actionCard}>
          <Text style={[styles.cardTitle, { writingDirection: textDirection }]}>
            ✉️ {t("orderSuccess.pharmacyNote")}
          </Text>

          <Text style={[styles.hint, { writingDirection: textDirection }]}>
            {order.pharmacyNoteKey
              ? t(order.pharmacyNoteKey as any)
              : order.pharmacyNote}
          </Text>
        </View>
      )}

      {order.status === "Awaiting Patient" && (
        <View style={styles.actionCard}>
          <Text style={[styles.cardTitle, { writingDirection: textDirection }]}>
            ⚠️ {t("substitution.actionNeeded")}
          </Text>

          <Text style={[styles.hint, { writingDirection: textDirection }]}>
            {t("substitution.actionNeededSub")}
          </Text>

          {(order.substitutions || []).map((s: any) => (
            <View key={s.itemIndex} style={styles.subBox}>
              <Text style={[styles.subLine, { writingDirection: textDirection }]}>
                {t("substitution.original")}: <Text style={styles.subBold}>{s.originalName}</Text>
              </Text>

              <Text style={[styles.subLine, { writingDirection: textDirection }]}>
                {t("substitution.alternate")}:{" "}
                <Text style={styles.subBold}>
                  {s.name}
                  {s.strength ? ` (${s.strength})` : ""}
                </Text>
              </Text>

              <Text style={[styles.subLine, { writingDirection: textDirection }]}>
                {t("substitution.qty")}: {s.qty} × Rs {s.price} = Rs {(s.qty * s.price).toFixed(0)}
              </Text>

              {s.status === "pending" ? (
                <View style={styles.subActions}>
                  <TouchableOpacity
                    style={styles.declineBtn}
                    disabled={busy}
                    onPress={() => respond(s.itemIndex, false)}
                  >
                    <Text style={styles.declineText}>{t("substitution.decline")}</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.approveBtn}
                    disabled={busy}
                    onPress={() => respond(s.itemIndex, true)}
                  >
                    <Text style={styles.approveText}>{t("substitution.approve")}</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <Text
                  style={{
                    marginTop: 8,
                    fontWeight: "800",
                    color: s.status === "approved" ? "#15803D" : "#B91C1C",
                  }}
                >
                  {t(`substitution.${s.status}` as any)}
                </Text>
              )}
            </View>
          ))}

          <View style={styles.row}>
            <Text style={[styles.label, { writingDirection: textDirection }]}>
              {t("substitution.newTotal")}
            </Text>
            <Text style={styles.total}>Rs {substitutionTotal(order).toFixed(0)}</Text>
          </View>
        </View>
      )}

      {CANCELLABLE.includes(order.status) && (
        <TouchableOpacity style={styles.cancelOrderBtn} onPress={cancelOrder}>
          <Text style={styles.cancelOrderText}>{t("substitution.cancelOrder")}</Text>
        </TouchableOpacity>
      )}
      <OrderPayBox order={order} />

      {!!order.billId && (
        <DocShareCard
          style={{ marginHorizontal: 0, width: "100%", marginTop: 18 }}
          icon="receipt"
          title={t("orderSuccess.orderBill")}
          subtitle={`Rs ${orderTotal(order).toFixed(0)} • ${order.paymentStatus || ""}`}
          fileName={`Pharmacy_Bill_${order.id.slice(0, 8).toUpperCase()}`}
          build={async () => {
            const s = await getDoc(doc(db, "bills", order.billId));
            return pharmacyBillHtml({ id: s.id, ...(s.data() as any) });
          }}
        />
      )}

      <View style={styles.card}>
        <Text style={[styles.cardTitle, { writingDirection: textDirection }]}>
          📦 {t("orderSuccess.details")}
        </Text>

        <View style={styles.row}>
          <Text style={[styles.label, { writingDirection: textDirection }]}>
            {t("orderSuccess.orderId")}
          </Text>
          <Text style={styles.orderId} numberOfLines={1}>
            #{order.id.slice(0, 8).toUpperCase()}
          </Text>
        </View>

        <View style={styles.row}>
          <Text style={[styles.label, { writingDirection: textDirection }]}>
            {t("orderSuccess.placedOn")}
          </Text>
          <Text style={styles.value}>{fmtDate(order.createdAt) || "-"}</Text>
        </View>

        <View style={styles.row}>
          <Text style={[styles.label, { writingDirection: textDirection }]}>
            {orderTotalLabel(order)}
          </Text>
          <Text style={styles.total}>Rs {orderTotal(order).toFixed(0)}</Text>
        </View>

        {order.dispensedTotal == null && !cancelled && (
          <Text style={[styles.hint, { writingDirection: textDirection }]}>
            {t("orderSuccess.amountHint")}
          </Text>
        )}

        {items.map((it, idx) => (
          <View key={idx} style={styles.itemRow}>
            <Text style={[styles.itemName, { writingDirection: textDirection }]} numberOfLines={1}>
              {it.name} {it.strength ? `(${it.strength})` : ""}
            </Text>
            {it.replaced && !!it.originalName && (
              <Text style={{ color: "#0D9488", fontSize: 12 }}>
                {t("substitution.replacedFrom")}: {it.originalName}
              </Text>
            )}
            <Text style={styles.itemQty}>x{it.qty || it.quantity || 1}</Text>
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={[styles.cardTitle, { writingDirection: textDirection }]}>
          🏥 {t("orderSuccess.pharmacyContact")}
        </Text>

        <View style={styles.row}>
          <Text style={[styles.label, { writingDirection: textDirection }]}>
            {t("orderSuccess.pharmacy")}
          </Text>
          <Text style={styles.value}>
            {pharmacy?.name || order.pharmacyName || "MediCare AI Pharmacy"}
          </Text>
        </View>

        <View style={styles.row}>
          <Text style={[styles.label, { writingDirection: textDirection }]}>
            {t("orderSuccess.phone")}
          </Text>
          <Text style={styles.value}>
            {phone || t("orderSuccess.notAvailable")}
          </Text>
        </View>

        <TouchableOpacity style={styles.callBtn} onPress={() => callNumber(phone)}>
          <Ionicons name="call" size={20} color="#fff" />
          <Text style={[styles.callBtnText, { writingDirection: textDirection }]}>
            {t("orderSuccess.callPharmacy")}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.infoBtn}
          onPress={() => router.push("/(main)/pharmacy-info")}
        >
          <Ionicons name="information-circle-outline" size={20} color="#0D9488" />
          <Text style={[styles.infoBtnText, { writingDirection: textDirection }]}>
            {t("orderSuccess.viewPharmacyInfo")}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={[styles.cardTitle, { writingDirection: textDirection }]}>
          📍 {t("orderSuccess.deliveryDetails")}
        </Text>

        <View style={styles.row}>
          <Text style={[styles.label, { writingDirection: textDirection }]}>
            {t("orderSuccess.phone")}
          </Text>
          <Text style={styles.value}>
            {order.patientPhone || t("orderSuccess.notAvailable")}
          </Text>
        </View>

        <View style={styles.row}>
          <Text style={[styles.label, { writingDirection: textDirection }]}>
            {t("orderSuccess.address")}
          </Text>
          <Text style={styles.value}>
            {order.deliveryAddress || t("orderSuccess.notAvailable")}
          </Text>
        </View>
      </View>

      <TouchableOpacity
        style={styles.trackBtn}
        onPress={() => router.replace("/(main)/my-orders")}
      >
        <Ionicons name="list-outline" size={22} color="#fff" />
        <Text style={[styles.trackBtnText, { writingDirection: textDirection }]}>
          {t("orderSuccess.allMyOrders")}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.continueBtn}
        onPress={() => router.replace("/(main)")}
      >
        <Text style={[styles.continueBtnText, { writingDirection: textDirection }]}>
          {t("orderSuccess.backToHome")}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 20, paddingTop: 60, paddingBottom: 120, alignItems: "center" },
  backWrap: { position: "absolute", top: 50, left: 20, zIndex: 10 },
  center: { flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#F4F7FC", padding: 20 },
  loadingText: { marginTop: 15, fontSize: 16, color: "#64748B" },
  notFoundText: { marginTop: 15, fontSize: 18, fontWeight: "700", color: "#374151" },
  successIcon: { width: 105, height: 105, borderRadius: 55, justifyContent: "center", alignItems: "center", marginBottom: 20, elevation: 5 },
  title: { fontSize: 25, fontWeight: "800", color: "#111827", textAlign: "center" },
  subtitle: { fontSize: 15, color: "#6B7280", textAlign: "center", marginTop: 10, lineHeight: 22, paddingHorizontal: 10 },
  statusCard: {
    width: "100%", backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border, padding: 18, marginTop: 25
  },
  statusRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border, width: "100%", padding: 18, marginTop: 18, elevation: 3
  },
  cardTitle: { fontSize: 18, fontWeight: "800", color: "#111827", marginBottom: 12 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#F1F5F9" },
  label: { fontSize: 14, color: "#64748B", fontWeight: "600" },
  value: { fontSize: 14, color: "#157e75", fontWeight: "700", flexShrink: 1, textAlign: "right", maxWidth: "65%" },
  statusText: { fontSize: 20, fontWeight: "800", marginTop: 5 },
  orderId: { fontSize: 14, color: "#0D9488", fontWeight: "800" },
  total: { fontSize: 18, color: "#16A34A", fontWeight: "800" },
  hint: { fontSize: 12, color: "#94A3B8", marginTop: 8 },
  itemRow: { flexDirection: "row", justifyContent: "space-between", paddingTop: 10 },
  itemName: { flex: 1, fontSize: 14, color: "#374151" },
  itemQty: { fontSize: 14, color: "#0D9488", fontWeight: "700", marginLeft: 10 },
  callBtn: { height: 50, backgroundColor: "#16A34A", borderRadius: 12, marginTop: 18, flexDirection: "row", justifyContent: "center", alignItems: "center" },
  callBtnText: { color: "#fff", fontSize: 16, fontWeight: "700", marginLeft: 8 },
  infoBtn: { height: 48, borderRadius: 12, marginTop: 10, borderWidth: 1.5, borderColor: "#0D9488", flexDirection: "row", justifyContent: "center", alignItems: "center" },
  infoBtnText: { color: "#0D9488", fontSize: 15, fontWeight: "700", marginLeft: 8 },
  trackBtn: { width: "100%", height: 55, backgroundColor: "#0D9488", borderRadius: 14, marginTop: 22, flexDirection: "row", justifyContent: "center", alignItems: "center" },
  trackBtnText: { color: "#fff", fontSize: 17, fontWeight: "700", marginLeft: 8 },
  continueBtn: { marginTop: 18, paddingVertical: 12 },
  continueBtnText: { fontSize: 16, color: "#0D9488", fontWeight: "700" },
  historyBtn: { backgroundColor: "#0D9488", marginTop: 20, paddingHorizontal: 25, paddingVertical: 14, borderRadius: 12 },
  historyBtnText: { color: "#fff", fontWeight: "700" },
  actionCard: {
    width: "100%",
    backgroundColor: "#FFF7ED",
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    borderColor: "#FDBA74",
    padding: 18,
    marginTop: 18,
  },
  subBox: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: "#FED7AA",
  },
  subLine: { color: "#475569", marginTop: 3, fontSize: 13 },
  subBold: { color: "#0F172A", fontWeight: "800" },
  subActions: { flexDirection: "row", gap: 10, marginTop: 12 },
  approveBtn: { flex: 1, height: 44, borderRadius: 12, backgroundColor: "#16A34A", justifyContent: "center", alignItems: "center" },
  approveText: { color: "#fff", fontWeight: "800" },
  declineBtn: { flex: 1, height: 44, borderRadius: 12, borderWidth: 1.5, borderColor: "#DC2626", justifyContent: "center", alignItems: "center" },
  declineText: { color: "#DC2626", fontWeight: "800" },
  cancelOrderBtn: { width: "100%", height: 48, borderRadius: 12, borderWidth: 1.5, borderColor: "#DC2626", marginTop: 14, justifyContent: "center", alignItems: "center" },
  cancelOrderText: { color: "#DC2626", fontWeight: "800" },
});

