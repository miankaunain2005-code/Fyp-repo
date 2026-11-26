
import SideDrawer from "@/src/components/SideDrawer";
import { db } from "@/src/config/firebaseConfig";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { useUnread } from "@/src/hooks/useUnread";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { collection, getDocs, query, where } from "firebase/firestore";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

export default function PharmacyDashboard() {
  const { user, profile } = useAuth();
  const { t } = useTranslation();
  const { isUrdu } = useLanguage();

  const rtlText = isUrdu
    ? { writingDirection: "rtl" as const, textAlign: "right" as const }
    : {};

  const pharmacyName =
    profile?.name ||
    user?.displayName ||
    user?.email?.split("@")[0] ||
    "Pharmacist";

  const [drawerVisible, setDrawerVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState<any[]>([]);
  const [results, setResults] = useState<any[] | null>(null);
  const [search, setSearch] = useState("");
  const [todayBills, setTodayBills] = useState(0);
  const [inventoryCount, setInventoryCount] = useState(0);

  const unread = useUnread({ role: "pharmacy" });

  const loadDashboard = async () => {
    setLoading(true);

    try {
      const prescriptionQuery = query(
        collection(db, "prescriptions"),
        where("dispensedAtPharmacy", "==", false),
      );

      const prescriptionSnap = await getDocs(prescriptionQuery);

      const pendingData = prescriptionSnap.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

      setPending(pendingData);

      try {
        const billSnap = await getDocs(collection(db, "bills"));
        setTodayBills(billSnap.size);
      } catch { }

      try {
        const medSnap = await getDocs(collection(db, "medicines"));
        setInventoryCount(medSnap.size);
      } catch { }
    } catch (error) {
      console.log(error);
    }

    setLoading(false);
  };

  useFocusEffect(
    useCallback(() => {
      loadDashboard();
    }, []),
  );

  const searchPatient = () => {
    if (!search.trim()) {
      setResults(null);
      return;
    }

    const term = search.toLowerCase();

    setResults(
      pending.filter(
        (item: any) =>
          item.patientId?.toLowerCase().includes(term) ||
          item.patientName?.toLowerCase().includes(term) ||
          item.phone?.includes(search),
      ),
    );
  };

  const list = results !== null ? results : pending;

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.logo}>MediCare AI</Text>
          <Text style={[styles.subtitle, rtlText]}>
            {t("pharmacy.dashboard.subtitle")}
          </Text>
        </View>

        <View style={styles.headerIcons}>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => router.push("/(pharmacy)/notifications")}
          >
            <Ionicons name="notifications" size={24} color="#0D9488" />
            {unread > 0 && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {unread > 99 ? "99+" : unread}
                </Text>
              </View>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => setDrawerVisible(true)}
          >
            <Ionicons name="menu" size={24} color="#0D9488" />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.welcomeCard}>
        <View>
          <Text style={[styles.welcome, rtlText]}>
            {t("pharmacy.dashboard.welcome")}
          </Text>

          <Text style={styles.pharmacyName}>
            {t("pharmacy.dashboard.pharmacist")}. {pharmacyName}
          </Text>

          <Text style={[styles.pendingText, rtlText]}>
            {pending.length} {t("pharmacy.dashboard.pendingPrescriptions")}
          </Text>
        </View>

        <MaterialCommunityIcons name="pill" size={70} color="#ffffff55" />
      </View>

      <View style={styles.searchBox}>
        <Ionicons name="search" size={20} color="#64748B" />

        <TextInput
          value={search}
          onChangeText={(value) => {
            setSearch(value);
            if (!value.trim()) setResults(null);
          }}
          placeholder={t("pharmacy.dashboard.searchPlaceholder")}
          style={styles.input}
          placeholderTextColor="#94A3B8"
        />

        <TouchableOpacity onPress={searchPatient}>
          <Ionicons name="arrow-forward-circle" size={34} color="#0D9488" />
        </TouchableOpacity>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Ionicons name="document-text" size={30} color="#2563EB" />
          <Text style={styles.statNumber}>{pending.length}</Text>
          <Text style={styles.statTitle}>
            {t("pharmacy.dashboard.pending")}
          </Text>
        </View>

        <View style={styles.statCard}>
          <Ionicons name="receipt" size={30} color="#16A34A" />
          <Text style={styles.statNumber}>{todayBills}</Text>
          <Text style={styles.statTitle}>
            {t("pharmacy.dashboard.bills")}
          </Text>
        </View>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <MaterialCommunityIcons name="pill" size={30} color="#F59E0B" />
          <Text style={styles.statNumber}>{inventoryCount}</Text>
          <Text style={styles.statTitle}>
            {t("pharmacy.dashboard.medicines")}
          </Text>
        </View>

        <View style={styles.statCard}>
          <Ionicons name="people" size={30} color="#8B5CF6" />
          <Text style={styles.statNumber}>{pending.length}</Text>
          <Text style={styles.statTitle}>
            {t("pharmacy.dashboard.patients")}
          </Text>
        </View>
      </View>

      <Text style={[styles.sectionTitle, rtlText]}>
        {t("pharmacy.dashboard.quickActions")}
      </Text>

      <View style={styles.actionRow}>
        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => router.push("/(pharmacy)/bill-history")}
        >
          <Ionicons name="receipt-outline" size={28} color="#2563EB" />
          <Text style={styles.actionText}>
            {t("pharmacy.dashboard.billHistory")}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => router.push("/(pharmacy)/prescription-history")}
        >
          <Ionicons name="document-text-outline" size={28} color="#16A34A" />
          <Text style={styles.actionText}>
            {t("pharmacy.dashboard.prescriptions")}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.actionRow}>
        <TouchableOpacity
          style={styles.actionCard}
          onPress={() => router.push("/(pharmacy)/inventory")}
        >
          <MaterialCommunityIcons name="pill" size={28} color="#F59E0B" />
          <Text style={styles.actionText}>
            {t("pharmacy.dashboard.inventory")}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionCard} onPress={loadDashboard}>
          <Ionicons name="refresh" size={28} color="#8B5CF6" />
          <Text style={styles.actionText}>
            {t("pharmacy.dashboard.refresh")}
          </Text>
        </TouchableOpacity>
      </View>

      <Text style={[styles.sectionTitle, rtlText]}>
        {t("pharmacy.dashboard.pendingPrescriptions")}
      </Text>

      {loading ? (
        <ActivityIndicator
          size="large"
          color="#0D9488"
          style={{ marginTop: 40 }}
        />
      ) : list.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="document-text-outline" size={70} color="#CBD5E1" />

          <Text style={[styles.emptyTitle, rtlText]}>
            {t("pharmacy.dashboard.noPendingPrescriptions")}
          </Text>

          <Text style={[styles.emptySub, rtlText]}>
            {t("pharmacy.dashboard.allDispensed")}
          </Text>
        </View>
      ) : (
        list.map((item: any) => (
          <TouchableOpacity
            key={item.id}
            style={styles.card}
            onPress={() =>
              router.push({
                pathname: "/(pharmacy)/prescription-detail",
                params: { prescriptionId: item.id },
              })
            }
          >
            <View style={styles.avatar}>
              <Ionicons name="person" size={26} color="#0D9488" />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.patientName}</Text>
              <Text style={styles.info}>
                {t("pharmacy.dashboard.patientId")}: {item.patientId}
              </Text>
              <Text style={styles.info}>
                {t("pharmacy.dashboard.phone")}: {item.phone}
              </Text>
              <Text style={styles.info}>
                {t("pharmacy.dashboard.doctor")}: {item.doctorName}
              </Text>
            </View>

            <Ionicons name="chevron-forward" size={24} color="#94A3B8" />
          </TouchableOpacity>
        ))
      )}

      <View style={{ height: 90 }} />

      <SideDrawer
        visible={drawerVisible}
        onClose={() => setDrawerVisible(false)}
        name={pharmacyName}
        roleLabel={t("pharmacy.dashboard.pharmacy")}
        accentColor="#0D9488"
        menuItems={[
          {
            label: t("pharmacy.dashboard.updateStock"),
            icon: "pencil-outline",
            onPress: () => router.push("/(pharmacy)/edit-medicine"),
          },
          {
            icon: "bag-add-outline",
            label: t("pharmacy.dashboard.addMedicine"),
            onPress: () => router.push("/(pharmacy)/add-medicine"),
          },
          {
            icon: "receipt-outline",
            label: t("pharmacy.dashboard.billHistory"),
            onPress: () => router.push("/(pharmacy)/bill-history"),
          },
          {
            icon: "time-outline",
            label: t("pharmacy.dashboard.prescriptionHistory"),
            onPress: () => router.push("/(pharmacy)/prescription-history"),
          },
          {
            icon: "person-circle-outline",
            label: t("pharmacy.dashboard.myProfile"),
            onPress: () => router.push("/(pharmacy)/profile"),
          },
          {
            icon: "medkit-outline",
            label: t("pharmacy.dashboard.medicineInventory"),
            onPress: () => router.push("/(pharmacy)/inventory"),
          },
          {
            icon: "bag-handle-outline",
            label: t("pharmacy.dashboard.onlineOrders"),
            onPress: () => router.push("/(pharmacy)/online-orders"),
          },
        ]}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8FAFC",
    paddingHorizontal: 20,
  },
  header: {
    marginTop: 60,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  logo: { fontSize: 28, fontWeight: "700", color: "#157e75" },
  subtitle: { color: "#64748B", marginTop: 3, fontSize: 15 },
  headerIcons: { flexDirection: "row", gap: 10, marginLeft: 12 },
  iconBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
    elevation: 4,
  },
  badge: {
    position: "absolute",
    top: -2,
    right: -2,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    backgroundColor: "#DC2626",
    borderWidth: 2,
    borderColor: "#EEF5FF",
    justifyContent: "center",
    alignItems: "center",
  },
  badgeText: { color: "#fff", fontSize: 10, fontWeight: "800" },
  menuBtn: {
    width: 52,
    height: 52,
    backgroundColor: "#fff",
    borderRadius: 26,
    justifyContent: "center",
    alignItems: "center",
    elevation: 5,
  },
  welcomeCard: {
    backgroundColor: "#0D9488",
    borderRadius: 24,
    padding: 22,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 22,
  },
  welcome: { color: "#fff", fontSize: 16 },
  pharmacyName: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "700",
    marginTop: 4,
  },
  pendingText: { color: "#DBEAFE", marginTop: 10, fontSize: 15 },
  searchBox: {
    height: 58,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    elevation: 4,
  },
  input: {
    flex: 1,
    marginLeft: 12,
    fontSize: 15,
    backgroundColor: "#F8FAFC",
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 18,
  },
  statCard: {
    width: "48%",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    alignItems: "center",
    paddingVertical: 22,
    elevation: 4,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: "700",
    marginTop: 10,
    color: "#0F172A",
  },
  statTitle: { color: "#64748B", marginTop: 6 },
  sectionTitle: {
    fontSize: 21,
    fontWeight: "700",
    color: "#0F172A",
    marginTop: 28,
    marginBottom: 14,
  },
  actionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  actionCard: {
    width: "48%",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    alignItems: "center",
    paddingVertical: 20,
    elevation: 4,
  },
  actionText: {
    marginTop: 10,
    fontWeight: "600",
    color: "#334155",
    textAlign: "center",
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
    elevation: 4,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#DBEAFE",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
  },
  name: { fontSize: 17, fontWeight: "700", color: "#0F172A" },
  info: { marginTop: 4, color: "#64748B", fontSize: 13 },
  emptyContainer: { alignItems: "center", marginTop: 70 },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#475569",
    marginTop: 15,
  },
  emptySub: {
    marginTop: 8,
    color: "#94A3B8",
    textAlign: "center",
    paddingHorizontal: 25,
  },
});
