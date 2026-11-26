
import AppTabBar from "@/src/components/AppTabBar";
import { db } from "@/src/config/firebaseConfig";
import { useTranslation } from "@/src/hooks/useTranslation";
import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { useEffect, useState } from "react";

export default function ReceptionLayout() {
  const [unread, setUnread] = useState(0);
  const { t } = useTranslation();

  useEffect(() => {
    const q = query(
      collection(db, "notifications"),
      where("toRole", "==", "reception"),
      where("status", "==", "new"),
    );

    const unsub = onSnapshot(
      q,
      (s) => setUnread(s.size),
      (e) => console.log("[reception-badge]", e.code),
    );

    return unsub;
  }, []);

  return (
    <Tabs
      backBehavior="history"
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <AppTabBar {...props} accent="#0D9488" />}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t("navigation.home"),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home" size={size} color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="appointments"
        options={{
          title: t("navigation.appointments"),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="calendar" size={size} color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="book-appointment"
        options={{
          title: t("reception.booking.book"),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="add-circle" size={size} color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          title: t("navigation.profile"),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person" size={size} color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="patient-code"
        options={{
          title: t("reception.patientCode.title"),
          href: null,
        }}
      />

      <Tabs.Screen
        name="notifications"
        options={{
          title: t("reception.notifications.title"),
          href: null,
        }}
      />
    </Tabs>
  );
}
