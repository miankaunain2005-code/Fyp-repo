import AppTabBar from "@/src/components/AppTabBar";
import { useTranslation } from "@/src/hooks/useTranslation";
import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";

export default function AdminLayout() {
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
                    title: t("admin.navigation.dashboard"),
                    tabBarIcon: ({ color }) => (
                        <Ionicons name="grid" size={22} color={color} />
                    ),
                }}
            />

            <Tabs.Screen
                name="staff"
                options={{
                    title: t("admin.navigation.staff"),
                    tabBarIcon: ({ color }) => (
                        <Ionicons name="people" size={22} color={color} />
                    ),
                }}
            />

            <Tabs.Screen
                name="add-staff"
                options={{
                    title: t("admin.navigation.add"),
                    tabBarIcon: ({ color }) => (
                        <Ionicons name="person-add" size={22} color={color} />
                    ),
                }}
            />

            <Tabs.Screen
                name="payments"
                options={{
                    title: t("admin.navigation.payments"),
                    tabBarIcon: ({ color }) => (
                        <Ionicons name="card" size={22} color={color} />
                    ),
                }}
            />

            <Tabs.Screen
                name="profile"
                options={{
                    title: t("admin.navigation.profile"),
                    tabBarIcon: ({ color }) => (
                        <Ionicons name="person" size={22} color={color} />
                    ),
                }}
            />

            <Tabs.Screen name="staff-detail" options={{ href: null }} />
        </Tabs>
    );
}