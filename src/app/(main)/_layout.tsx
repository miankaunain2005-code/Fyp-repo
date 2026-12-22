import AppTabBar from "@/src/components/AppTabBar";
import { useTranslation } from "@/src/hooks/useTranslation";
import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
const HIDDEN = [
  "cart",
  "checkout",
  "consult",
  "order-from-prescription",
  "ai",
  "order-success",
  "my-orders",
  "pharmacy-info",
  "lab-info",
  "pharmacy",
  "prescription-details",
  "prescriptionhistory",
  "bill-details",
  "lab-reports",
  "lab-report-details",
  "lab-bill-details",
  "lab-tests",
  "notifications",
];

export default function MainLayout() {
  const { t } = useTranslation();

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: "#F8FAFC" }}
      edges={["top"]}
    >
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
          name="bill-history"
          options={{
            title: t("navigation.history"),
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="receipt" size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="my-appointments"
          options={{
            title: t("navigation.appointments"),
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="medkit" size={size} color={color} />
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

        {HIDDEN.map((name) => (
          <Tabs.Screen key={name} name={name} options={{ href: null }} />
        ))}
      </Tabs>
    </SafeAreaView>
  );
}
