
import BackButton from "@/src/components/BackButton";
import DocActions from "@/src/components/DocActions";
import { db } from "@/src/config/firebaseConfig";
import { COLORS, RADIUS, SHADOW } from "@/src/constants/theme";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { pharmacyBillHtml } from "@/src/utils/docExport";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import { doc, getDoc } from "firebase/firestore";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View
} from "react-native";

export default function PatientBillDetails() {
  const { billId } = useLocalSearchParams();
  const { t } = useTranslation();
  const { isUrdu } = useLanguage();

  const textDirection = {
    textAlign: isUrdu ? "right" as const : "left" as const,
    writingDirection: isUrdu ? "rtl" as const : "ltr" as const,
  };

  const [loading, setLoading] = useState(true);
  const [bill, setBill] = useState<any>(null);

  useEffect(() => {
    load();
  }, [billId]);

  const load = async () => {
    try {
      const snap = await getDoc(doc(db, "bills", billId as string));
      if (snap.exists()) setBill({ id: snap.id, ...snap.data() });
    } catch (error) {
      console.log(error);
    }
    setLoading(false);
  };

  const formatDateTime = (timestamp: any) => {
    if (!timestamp?.seconds) return t("billDetails.notAvailable");

    const date = new Date(timestamp.seconds * 1000);

    return (
      date.toLocaleDateString(isUrdu ? "ur-PK" : "en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }) +
      ", " +
      date.toLocaleTimeString(isUrdu ? "ur-PK" : "en-GB", {
        hour: "2-digit",
        minute: "2-digit",
      })
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0D9488" />
      </View>
    );
  }

  if (!bill) {
    return (
      <View style={styles.center}>
        <Ionicons name="receipt-outline" size={70} color={COLORS.textMuted} />
        <Text style={[styles.notFound, textDirection]}>
          {t("billDetails.notFound")}
        </Text>
      </View>
    );
  }

  const isOnline = bill.source === "online";

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <BackButton />
        <View style={{ marginLeft: 15, flex: 1 }}>
          <Text style={styles.headerTitle}>
            🧾 {t("billDetails.title")}
          </Text>
        </View>

        <DocActions
          title={`${t("billDetails.pharmacyBill")} ${bill.billNumber || ""}`.trim()}
          build={() => pharmacyBillHtml(bill)}
        />
      </View>

      {/* SOURCE BADGE */}
      <View
        style={[
          styles.sourceCard,
          { backgroundColor: isOnline ? "#EFF6FF" : "#F0FDF4" },
        ]}
      >
        <Ionicons
          name={isOnline ? "bicycle" : "storefront"}
          size={28}
          color={isOnline ? "#2563EB" : "#16A34A"}
        />
        <View style={{ marginLeft: 12, flex: 1 }}>
          <Text style={[styles.sourceTitle, textDirection]}>
            {isOnline
              ? t("billDetails.onlineOrder")
              : t("billDetails.hospitalPharmacy")}
          </Text>
          <Text style={[styles.sourceSub, textDirection]}>
            {isOnline
              ? `${t("billDetails.deliveredTo")}: ${bill.deliveryAddress || t("billDetails.notAvailable")}`
              : t("billDetails.dispensedAtCounter")}
          </Text>
        </View>
      </View>

      {/* PURCHASE TIME */}
      <View style={styles.timeCard}>
        <Ionicons name="time-outline" size={24} color="#2563EB" />
        <View style={{ marginLeft: 12 }}>
          <Text style={[styles.timeLabel, textDirection]}>
            {t("billDetails.purchasedOn")}
          </Text>
          <Text style={[styles.timeValue, textDirection]}>
            {formatDateTime(bill.createdAt)}
          </Text>
        </View>
      </View>

      {/* MEDICINES */}
      <View style={styles.card}>
        <Text style={[styles.cardHeading, textDirection]}>
          💊 {t("billDetails.medicines")}
        </Text>

        {(bill.items || []).map((item: any, index: number) => {
          const qty = Number(item.qty) || 0;
          const price = Number(item.price) || 0;

          return (
            <View key={index} style={styles.medRow}>
              <View style={styles.medRowTop}>
                <Text style={[styles.medName, textDirection]}>
                  {item.selectedName || item.name}
                </Text>
                <Text style={styles.medSubtotal}>
                  Rs {(qty * price).toFixed(0)}
                </Text>
              </View>

              <Text style={[styles.medInfo, textDirection]}>
                {t("billDetails.quantity")}: {qty} × Rs {price}
              </Text>
              {item.replaced && !!item.originalName && (
                <Text style={[styles.medInfo, textDirection]}>
                  {t("substitution.replacedFrom")}: {item.originalName} ({t("substitution.replacedNote")})
                </Text>
              )}
            </View>
          );
        })}
      </View>

      {/* TOTAL */}
      <View style={styles.totalCard}>
        <Text style={[styles.totalLabel, textDirection]}>
          {t("billDetails.totalAmount")}
        </Text>
        <Text style={styles.totalValue}>
          Rs {Number(bill.total || 0).toFixed(0)}
        </Text>
      </View>

      {/* DISPENSED BY */}
      <View style={styles.card}>
        <Text style={[styles.cardHeading, textDirection]}>
          🧑‍⚕️ {t("billDetails.dispensedBy")}
        </Text>
        <Text style={[styles.value, textDirection]}>
          {bill.pharmacistName || t("billDetails.notAvailable")}
        </Text>
      </View>

      <View style={{ height: 120 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F4F7FC",
  },
  notFound: {
    marginTop: 15,
    fontSize: 16,
    color: "#6B7280",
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
  headerTitle: { color: "#fff", fontSize: 22, fontWeight: "800" },
  sourceCard: {
    marginHorizontal: 15,
    marginTop: 18,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
  },
  sourceTitle: { fontSize: 15, fontWeight: "800", color: COLORS.text },
  sourceSub: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 3,
    maxWidth: 250,
  },
  timeCard: {
    marginHorizontal: 15,
    marginTop: 12,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    ...SHADOW.card,
  },
  timeLabel: { color: COLORS.textSecondary, fontSize: 12 },
  timeValue: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
    marginTop: 2,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginHorizontal: 15,
    marginTop: 15,
    padding: 15,
    elevation: 3,
  },
  cardHeading: {
    fontSize: 17,
    fontWeight: "700",
    marginBottom: 10,
    color: "#1F2937",
  },
  medRow: {
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    paddingTop: 10,
    marginTop: 10,
  },
  medRowTop: { flexDirection: "row", justifyContent: "space-between" },
  medName: { fontSize: 15, fontWeight: "700", color: "#111827", flex: 1 },
  medSubtotal: { fontSize: 15, fontWeight: "800", color: COLORS.primary },
  medInfo: { color: "#6B7280", fontSize: 13, marginTop: 3 },
  totalCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginHorizontal: 15,
    marginTop: 15,
    padding: 18,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    elevation: 4,
  },
  totalLabel: { fontSize: 16, fontWeight: "700", color: COLORS.text },
  totalValue: { fontSize: 24, fontWeight: "800", color: COLORS.primary },
  value: { color: "#111827", fontWeight: "700" },
});
