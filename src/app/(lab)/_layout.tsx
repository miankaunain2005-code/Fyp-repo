import AppTabBar from "@/src/components/AppTabBar";
import { useAuth } from "@/src/context/AuthContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { useUnread } from "@/src/hooks/useUnread";
import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";

export default function LabLayout() {
    const { user } = useAuth();
    const unread = useUnread({ uid: user?.uid });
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
                    title: t("lab.navigation.home"),
                    tabBarIcon: ({ color }) => (
                        <Ionicons name="home" size={22} color={color} />
                    ),
                }}
            />

            <Tabs.Screen
                name="history"
                options={{
                    title: t("lab.navigation.history"),
                    tabBarIcon: ({ color }) => (
                        <Ionicons name="time-outline" size={22} color={color} />
                    ),
                }}
            />

            <Tabs.Screen
                name="catalog"
                options={{
                    title: t("lab.navigation.catalog"),
                    tabBarIcon: ({ color }) => (
                        <Ionicons name="flask" size={22} color={color} />
                    ),
                }}
            />

            <Tabs.Screen
                name="notifications"
                options={{
                    title: t("lab.navigation.alerts"),
                    tabBarBadge: unread > 0 ? unread : undefined,
                    tabBarIcon: ({ color, size }) => (
                        <Ionicons
                            name="notifications"
                            size={size}
                            color={color}
                        />
                    ),
                }}
            />

            <Tabs.Screen
                name="profile"
                options={{
                    title: t("lab.navigation.profile"),
                    tabBarIcon: ({ color }) => (
                        <Ionicons name="person" size={22} color={color} />
                    ),
                }}
            />

            <Tabs.Screen name="new-order" options={{ href: null }} />
            <Tabs.Screen name="find-report" options={{ href: null }} />
            <Tabs.Screen name="order-detail" options={{ href: null }} />
        </Tabs>
    );
}