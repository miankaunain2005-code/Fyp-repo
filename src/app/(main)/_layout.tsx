import AppTabBar from "@/src/components/AppTabBar";
import { useAuth } from "@/src/context/AuthContext";
import { useUnread } from "@/src/hooks/useUnread";
import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
// MainLayout() ke andar, return se pehle:
export default function MainLayout() {

  const { user } = useAuth();
  const unread = useUnread({ uid: user?.uid });
  return (
    <Tabs
      backBehavior="history"
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <AppTabBar {...props} accent="#0D9488" />}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home" size={size} color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="bill-history"
        options={{
          title: "Bill History",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="receipt" size={size} color={color} />
          ),
        }}
      />

      <Tabs.Screen
        name="my-appointments"
        options={{
          title: "My Appoinments",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="medkit" size={size} color={color} />
          ),
        }}
      />


      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person" size={size} color={color} />
          ),
        }}
      />

      {/* 👇 Ye sab screens hain lekin tab bar mein nahi dikhengi */}
      <Tabs.Screen name="cart" options={{ href: null }} />
      <Tabs.Screen name="checkout" options={{ href: null }} />
      <Tabs.Screen name="consult" options={{ href: null }} />
      <Tabs.Screen name="medicalreports" options={{ href: null }} />
      <Tabs.Screen name="order-from-prescription" options={{ href: null }} />
      <Tabs.Screen name="ai" options={{ href: null }} />
      <Tabs.Screen name="order-success" options={{ href: null }} />
      <Tabs.Screen name="my-orders" options={{ href: null }} />
      <Tabs.Screen name="pharmacy-info" options={{ href: null }} />
      <Tabs.Screen name="lab-info" options={{ href: null }} />
      <Tabs.Screen name="pharmacy" options={{ href: null }} />
      <Tabs.Screen name="prescription-details" options={{ href: null }} />
      <Tabs.Screen name="prescriptionhistory" options={{ href: null }} />
      <Tabs.Screen name="bill-details" options={{ href: null }} />
      <Tabs.Screen name="lab-reports" options={{ href: null }} />
      <Tabs.Screen name="lab-report-details" options={{ href: null }} />
      <Tabs.Screen name="lab-bill-details" options={{ href: null }} />
      <Tabs.Screen name="lab-tests" options={{ href: null }} />
      <Tabs.Screen name="notifications" options={{ href: null }} />

    </Tabs>
  );
}