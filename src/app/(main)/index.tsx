import SideDrawer from "@/src/components/SideDrawer";
import { db } from "@/src/config/firebaseConfig";
import { COLORS, RADIUS } from "@/src/constants/theme";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { useUnread } from "@/src/hooks/useUnread";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import LottieView from "lottie-react-native";
import React, { useEffect, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

export default function HomeScreen() {
  const { user, profile } = useAuth();
  const { t } = useTranslation();
  const { isUrdu } = useLanguage();
  const textDirection = isUrdu ? { writingDirection: "rtl" as const } : {};

  const [drawerVisible, setDrawerVisible] = useState(false);
  const unread = useUnread({ role: "patient" });

  const userName =
    profile?.name ||
    user?.displayName ||
    user?.email?.split("@")[0] ||
    "Patient";

  const [appointment, setAppointment] = useState<any>(null);

  useEffect(() => {
    if (!user?.uid) return;

    const q = query(
      collection(db, "appointments"),
      where("userId", "==", user.uid),
    );

    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const all = snapshot.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        }));

        const active = all.filter(
          (item: any) => item.status !== "Completed",
        );

        active.sort((a: any, b: any) => {
          const aTime = a.createdAt?.seconds || 0;
          const bTime = b.createdAt?.seconds || 0;
          return bTime - aTime;
        });

        setAppointment(active[0] || null);
      },
      (e) => console.log("[patient-home] error:", e.code),
    );

    return () => unsub();
  }, [user?.uid]);

  return (
    <ScrollView
      style={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.topBar}>
        <View>
          <Text style={styles.logo}>MediCare AI</Text>
          <Text style={styles.subLogo}>Smart OPD & Pharmacy</Text>
        </View>

        <View style={styles.headerIcons}>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => router.push("/(main)/notifications")}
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
            style={styles.bell}
            onPress={() => setDrawerVisible(true)}
          >
            <Ionicons name="menu" size={26} color="#0D9488" />
          </TouchableOpacity>
        </View>
      </View>

      <View style={{ justifyContent: "center", alignItems: "center" }}>
        <LottieView
          source={require("../../assets/lottie/AI application in healthcare.json")}
          autoPlay
          loop
          style={{ width: 150, height: 150 }}
        />
      </View>

      <View style={styles.userSection}>
        <View style={styles.avatar}>
          <Ionicons name="person" size={50} color="#0D9488" />
        </View>
        <View style={{ marginLeft: 15 }}>
          <Text style={[styles.welcome, textDirection]}>
            {t("patientHome.welcome")}
          </Text>
          <Text style={styles.userName}>{userName}</Text>
        </View>
      </View>

      <View style={styles.buttonRow}>
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => router.push("/(main)/lab-reports")}
        >
          <Text style={[styles.primaryText, textDirection]}>
            {t("patientHome.viewReports")}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => router.push("/(main)/profile")}
        >
          <Text style={[styles.secondaryText, textDirection]}>
            {t("patientHome.viewProfile")}
          </Text>
        </TouchableOpacity>
      </View>

      {appointment ? (
        <TouchableOpacity
          style={styles.appointmentCard}
          onPress={() => router.push("/my-appointments")}
        >
          <View style={styles.appointmentIcon}>
            <Ionicons name="calendar" size={34} color="#3B82F6" />
          </View>

          <View style={{ flex: 1 }}>
            <Text style={[styles.appointmentText, textDirection]}>
              {t("patientHome.nextAppointment")}
            </Text>
            <Text style={[styles.dayText, textDirection]}>
              {t("patientHome.token")}: {appointment.token}
            </Text>
            <Text style={{ color: "#334155", marginTop: 4, fontSize: 13 }}>
              Dr. {appointment.doctorName}
            </Text>
            <Text style={{ color: "#64748B", marginTop: 2, fontSize: 12 }}>
              {t("patientHome.for")}: {appointment.name}
            </Text>
          </View>

          <View>
            <Text style={styles.dateText}>📅 {appointment.date}</Text>
            <Text style={styles.timeText}>🕓 {appointment.time}</Text>
          </View>
        </TouchableOpacity>
      ) : (
        <TouchableOpacity
          style={styles.noAppointmentCard}
          onPress={() => router.push("/(main)/consult")}
        >
          <Ionicons name="calendar-outline" size={30} color="#94A3B8" />
          <View style={{ marginLeft: 15, flex: 1 }}>
            <Text style={[styles.noAppointmentTitle, textDirection]}>
              {t("patientHome.noAppointment")}
            </Text>
            <Text style={[styles.noAppointmentSub, textDirection]}>
              {t("patientHome.bookConsultation")}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={22} color="#94A3B8" />
        </TouchableOpacity>
      )}

      <Text style={[styles.sectionTitle, textDirection]}>
        {t("patientHome.whatNeed")}
      </Text>

      <View style={styles.grid}>
        <TouchableOpacity
          style={styles.card}
          onPress={() => router.push("/(main)/consult")}
        >
          <View style={[styles.iconCircle, { backgroundColor: "#DBEAFE" }]}>
            <Ionicons name="medical" size={32} color="#3B82F6" />
          </View>
          <Text style={[styles.cardTitle, textDirection]}>
            {t("patientHome.consultDoctor")}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.card}
          onPress={() => router.push("/(main)/prescriptionhistory")}
        >
          <View style={[styles.iconCircle, { backgroundColor: "#DCFCE7" }]}>
            <Ionicons name="document-text" size={32} color="#16A34A" />
          </View>
          <Text style={[styles.cardTitle, textDirection]}>
            {t("patientHome.prescriptionHistory")}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.card}
          onPress={() => router.push("/ai")}
        >
          <View style={[styles.iconCircle, { backgroundColor: "#EDE9FE" }]}>
            <MaterialCommunityIcons
              name="face-agent"
              size={32}
              color="#0D9488"
            />
          </View>
          <Text style={[styles.cardTitle, textDirection]}>
            {t("patientHome.aiChatbot")}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.card}
          onPress={() => router.push("/pharmacy")}
        >
          <View style={[styles.iconCircle, { backgroundColor: "#FEF3C7" }]}>
            <Ionicons name="medkit" size={32} color="#F59E0B" />
          </View>
          <Text style={[styles.cardTitle, textDirection]}>
            {t("patientHome.pharmacy")}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.card}
          onPress={() => router.push("/(main)/lab-reports")}
        >
          <View style={[styles.iconCircle, { backgroundColor: "#FEE2E2" }]}>
            <Ionicons name="flask" size={32} color="#DC2626" />
          </View>
          <Text style={[styles.cardTitle, textDirection]}>
            {t("patientHome.myReports")}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.card}
          onPress={() => router.push("/(main)/lab-tests")}
        >
          <View style={[styles.iconCircle, { backgroundColor: "#CCFBF1" }]}>
            <Ionicons name="flask-outline" size={32} color="#0D9488" />
          </View>
          <Text style={[styles.cardTitle, textDirection]}>
            {t("patientHome.labTestsPrices")}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.card}
          onPress={() => router.push("/(main)/cart")}
        >
          <View style={[styles.iconCircle, { backgroundColor: "#E0F2FE" }]}>
            <Ionicons name="cart" size={32} color="#0284C7" />
          </View>
          <Text style={[styles.cardTitle, textDirection]}>
            {t("patientHome.myCart")}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={{ height: 120 }} />

      <SideDrawer
        visible={drawerVisible}
        onClose={() => setDrawerVisible(false)}
        name={userName}
        roleLabel={t("patientHome.patient")}
        accentColor="#3B82F6"
        menuItems={[
          {
            icon: "person-circle-outline",
            label: t("patientHome.myProfile"),
            onPress: () => router.push("/(main)/profile"),
          },
          {
            icon: "document-text-outline",
            label: t("patientHome.prescriptionHistory"),
            onPress: () => router.push("/(main)/prescriptionhistory"),
          },
          {
            icon: "receipt-outline",
            label: t("patientHome.myBillsOrders"),
            onPress: () => router.push("/(main)/bill-history"),
          },
          {
            icon: "cube-outline",
            label: t("patientHome.myOnlineOrders"),
            onPress: () => router.push("/(main)/my-orders"),
          },
          {
            icon: "call-outline",
            label: t("patientHome.pharmacyInfo"),
            onPress: () => router.push("/(main)/pharmacy-info"),
          },
          {
            icon: "flask-outline",
            label: t("patientHome.labInfo"),
            onPress: () => router.push("/(main)/lab-info"),
          },
          {
            icon: "cart-outline",
            label: t("patientHome.myCart"),
            onPress: () => router.push("/(main)/cart"),
          },
          {
            icon: "flask-outline",
            label: t("patientHome.labTestsPrices"),
            onPress: () => router.push("/(main)/lab-tests"),
          },
        ]}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingHorizontal: 20,
  },
  topBar: {
    marginTop: 60,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  logo: { fontSize: 28, fontWeight: "700", color: COLORS.primary },
  subLogo: { color: COLORS.textSecondary, marginTop: 3 },
  headerIcons: {
    flexDirection: "row",
    gap: 10,
    marginLeft: 12,
  },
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
  badgeText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "800",
  },
  bell: {
    backgroundColor: "#fff",
    width: 48,
    height: 48,
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
    elevation: 3,
  },
  userSection: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 30,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
  },
  welcome: { fontSize: 18, color: "#475569" },
  userName: { fontSize: 34, fontWeight: "700", color: "#0F172A" },
  buttonRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 25,
  },
  primaryButton: {
    width: "48%",
    height: 55,
    borderRadius: 30,
    backgroundColor: "#0D9488",
    justifyContent: "center",
    alignItems: "center",
  },
  secondaryButton: {
    width: "48%",
    height: 55,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: "#BFDBFE",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fff",
  },
  primaryText: { color: COLORS.white, fontWeight: "700" },
  secondaryText: { color: COLORS.primary, fontWeight: "700" },
  appointmentCard: {
    marginTop: 25,
    backgroundColor: COLORS.background,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.textSecondary,
    padding: 20,
    flexDirection: "row",
    alignItems: "center",
  },
  appointmentIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#EFF6FF",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 15,
  },
  appointmentText: { color: "#64748B" },
  dayText: { fontSize: 28, fontWeight: "700", color: "#0F172A" },
  dateText: { color: "#334155", marginBottom: 5 },
  timeText: { color: "#334155" },
  sectionTitle: {
    marginTop: 35,
    marginBottom: 15,
    fontSize: 24,
    fontWeight: "700",
    color: "#0F172A",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  card: {
    width: "48%",
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    paddingVertical: 28,
    marginBottom: 18,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  cardTitle: {
    fontWeight: "600",
    fontSize: 15,
    color: COLORS.text,
    textAlign: "center",
    paddingHorizontal: 10,
  },
  noAppointmentCard: {
    marginTop: 25,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    flexDirection: "row",
    alignItems: "center",
    borderStyle: "dashed",
  },
  noAppointmentTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#334155",
  },
  noAppointmentSub: {
    marginTop: 3,
    color: "#94A3B8",
    fontSize: 13,
  },
});