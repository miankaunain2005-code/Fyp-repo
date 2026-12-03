import AppTabBar from "@/src/components/AppTabBar";
import { useTranslation } from "@/src/hooks/useTranslation";
import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";

export default function PharmacyLayout() {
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
          title: t("pharmacy.navigation.home"),
          tabBarIcon: ({ color, size }) => <Ionicons name="home" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="online-orders"
        options={{
          title: t("pharmacy.navigation.onlineOrders"),
          tabBarIcon: ({ color, size }) => <Ionicons name="bag-handle-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="add-medicine"
        options={{
          title: t("pharmacy.navigation.addMedicine"),
          tabBarIcon: ({ color, size }) => <Ionicons name="bag-add-outline" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: t("pharmacy.navigation.profile"),
          tabBarIcon: ({ color, size }) => <Ionicons name="person" size={size} color={color} />,
        }}
      />

      <Tabs.Screen name="bill-detail" options={{ href: null }} />
      <Tabs.Screen name="edit-medicine" options={{ href: null }} />
      <Tabs.Screen name="inventory" options={{ href: null }} />
      <Tabs.Screen name="online-order-detail" options={{ href: null }} />
      <Tabs.Screen name="prescription-history" options={{ href: null }} />
      <Tabs.Screen name="prescription-detail" options={{ href: null }} />
      <Tabs.Screen name="bill-history" options={{ href: null }} />
      <Tabs.Screen name="notifications" options={{ href: null }} />
    </Tabs>
  );
}