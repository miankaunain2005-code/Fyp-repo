
import BackButton from "@/src/components/BackButton";
import { db } from "@/src/config/firebaseConfig";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { collection, getDocs } from "firebase/firestore";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

export default function PharmacyBillHistory() {
  const { t } = useTranslation();
  const { isUrdu } = useLanguage();

  const rtlText = isUrdu
    ? { writingDirection: "rtl" as const, textAlign: "right" as const }
    : {};

  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [bills, setBills] = useState<any[]>([]);

  useEffect(() => {
    load();
  }, []);

  const load = async () => {
    try {
      const snap = await getDocs(collection(db, "bills"));

      const data = snap.docs
        .map((doc) => ({ id: doc.id, ...doc.data() }))
        .sort(
          (a: any, b: any) =>
            (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0),
        );

      setBills(data);
    } catch (error) {
      console.log(error);
    }

    setLoading(false);
  };

  const filteredBills = useMemo(() => {
    if (!search.trim()) return bills;

    const term = search.trim().toLowerCase();

    return bills.filter(
      (item: any) =>
        item.patientId?.toLowerCase().includes(term) ||
        item.patientName?.toLowerCase().includes(term) ||
        item.phone?.includes(search.trim()),
    );
  }, [search, bills]);

  const formatDate = (timestamp: any) => {
    if (!timestamp?.seconds) return "";

    const date = new Date(timestamp.seconds * 1000);

    return (
      date.toLocaleDateString() +
      " " +
      date.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    );
  };

  if (loading)
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0D9488" />
      </View>
    );

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <BackButton />

        <View style={styles.headerText}>
          <Text style={[styles.headerTitle, rtlText]}>
            🧾 {t("pharmacy.billHistory.title")}
          </Text>

          <Text style={[styles.headerSub, rtlText]}>
            {filteredBills.length}{" "}
            {filteredBills.length === 1
              ? t("pharmacy.billHistory.bill")
              : t("pharmacy.billHistory.bills")}
          </Text>
        </View>
      </View>

      <View style={styles.searchBox}>
        <Ionicons name="search" size={20} color="#64748B" />

        <TextInput
          placeholder={t("pharmacy.billHistory.searchPlaceholder")}
          placeholderTextColor="#94A3B8"
          value={search}
          onChangeText={setSearch}
          style={styles.searchInput}
        />
      </View>

      {filteredBills.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="receipt-outline" size={70} color="#CBD5E1" />

          <Text style={[styles.emptyTitle, rtlText]}>
            {search.trim()
              ? t("pharmacy.billHistory.noMatchingBills")
              : t("pharmacy.billHistory.noBillsYet")}
          </Text>

          <Text style={[styles.emptySub, rtlText]}>
            {search.trim()
              ? t("pharmacy.billHistory.tryDifferentSearch")
              : t("pharmacy.billHistory.emptyMessage")}
          </Text>
        </View>
      ) : (
        filteredBills.map((bill: any) => (
          <TouchableOpacity
            key={bill.id}
            style={styles.card}
            onPress={() =>
              router.push({
                pathname: "/(pharmacy)/bill-detail",
                params: { billId: bill.id },
              })
            }
          >
            <View style={styles.row}>
              <Ionicons name="person" size={20} color="#0D9488" />

              <Text style={styles.name}>{bill.patientName}</Text>

              <View
                style={[
                  styles.sourceBadge,
                  {
                    backgroundColor:
                      bill.source === "online" ? "#DBEAFE" : "#DCFCE7",
                  },
                ]}
              >
                <Text
                  style={{
                    color: bill.source === "online" ? "#0D9488" : "#16A34A",
                    fontWeight: "700",
                    fontSize: 11,
                  }}
                >
                  {bill.source === "online"
                    ? `🚚 ${t("pharmacy.billHistory.onlineOrder")}`
                    : `🏥 ${t("pharmacy.billHistory.pharmacyCounter")}`}
                </Text>
              </View>
            </View>

            <Text style={styles.info}>
              {t("pharmacy.billHistory.id")}: {bill.patientId} • {bill.phone}
            </Text>

            <Text style={[styles.info, rtlText]}>
              {t("pharmacy.billHistory.doctor")}: {bill.doctorName || "N/A"}
            </Text>

            <Text style={[styles.info, rtlText]}>
              {t("pharmacy.billHistory.items")}: {bill.items?.length || 0}
            </Text>

            <Text style={styles.date}>{formatDate(bill.createdAt)}</Text>

            <View style={styles.footerRow}>
              <Text style={styles.total}>
                Rs {Number(bill.total || 0).toFixed(0)}
              </Text>

              <Text style={styles.pharmacist}>
                {t("pharmacy.billHistory.by")}: {bill.pharmacistName || "N/A"}
              </Text>
            </View>

            <View
              style={{
                flexDirection: "row",
                justifyContent: "flex-end",
                marginTop: 8,
              }}
            >
              <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
            </View>
          </TouchableOpacity>
        ))
      )}

      <View style={{ height: 120 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#EEF5FF" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: {
    backgroundColor: "#0D9488",
    paddingTop: 55,
    flexDirection: "row",
    paddingBottom: 25,
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 25,
    borderBottomRightRadius: 25,
  },
  headerText: {
    flex: 1,
    flexDirection: "column",
    justifyContent: "center",
  },
  headerTitle: {
    color: "#fff",
    fontSize: 22,
    fontWeight: "700",
  },
  headerSub: {
    color: "#DBEAFE",
    marginTop: 4,
  },
  searchBox: {
    marginHorizontal: 15,
    marginTop: 18,
    backgroundColor: "#fff",
    borderRadius: 16,
    height: 54,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    elevation: 4,
  },
  searchInput: {
    flex: 1,
    marginLeft: 12,
    fontSize: 15,
    color: "#111827",
  },
  emptyContainer: {
    alignItems: "center",
    marginTop: 60,
    paddingHorizontal: 30,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#334155",
    marginTop: 14,
  },
  emptySub: {
    marginTop: 8,
    color: "#94A3B8",
    textAlign: "center",
    lineHeight: 21,
  },
  card: {
    backgroundColor: "#fff",
    marginHorizontal: 15,
    marginTop: 15,
    borderRadius: 15,
    padding: 15,
    elevation: 3,
  },
  row: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  name: {
    fontSize: 16,
    fontWeight: "700",
    marginLeft: 8,
    color: "#0F172A",
  },
  info: { color: "#6B7280", marginBottom: 3 },
  date: { color: "#94A3B8", fontSize: 12, marginTop: 4 },
  footerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    paddingTop: 10,
  },
  sourceBadge: {
    marginLeft: "auto",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  total: { fontSize: 18, fontWeight: "800", color: "#0D9488" },
  pharmacist: { color: "#6B7280", fontSize: 13 },
});
