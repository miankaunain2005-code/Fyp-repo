import AppTabBar from "@/src/components/AppTabBar";
import { useTranslation } from "@/src/hooks/useTranslation";
import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";

export default function DoctorLayout() {
  const { t } = useTranslation();

  return (
    <Tabs
      backBehavior="history"
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <AppTabBar {...props} accent="#0D9488" />}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t("doctor.navigation.home"),
          tabBarIcon: ({ color, size }) => <Ionicons name="home" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="search-patient"
        options={{
          title: t("doctor.navigation.patients"),
          tabBarIcon: ({ color, size }) => <Ionicons name="search" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="prisciptionhistory"
        options={{
          title: t("doctor.navigation.history"),
          tabBarIcon: ({ color, size }) => <Ionicons name="document-text" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="lab-reports"
        options={{
          title: t("doctor.navigation.lab"),
          tabBarIcon: ({ color, size }) => <Ionicons name="flask" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t("doctor.navigation.profile"),
          tabBarIcon: ({ color, size }) => <Ionicons name="person" size={size} color={color} />,
        }}
      />

      <Tabs.Screen name="notifications" options={{ href: null }} />
      <Tabs.Screen name="doctor-consultation" options={{ href: null }} />
      <Tabs.Screen name="prescription-view" options={{ href: null }} />
      <Tabs.Screen name="lab-report-view" options={{ href: null }} />
    </Tabs>
  );
}