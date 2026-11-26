import { useTranslation } from "@/src/hooks/useTranslation";
import { Stack } from "expo-router";

export default function AuthLayout() {
    const { t } = useTranslation();

    return (
        <Stack
            screenOptions={{
                headerShown: false,
                headerTitleAlign: "center",
            }}
        >
            <Stack.Screen name="login" options={{ headerShown: false }} />

            <Stack.Screen
                name="signup"
                options={{
                    title: t("auth.createAccount"),
                    headerShown: true,
                    headerStyle: { backgroundColor: "#123B56" },
                    headerTintColor: "#FFFFFF",
                    headerBackButtonDisplayMode: "minimal",
                }}
            />

            <Stack.Screen
                name="forgot-password"
                options={{
                    title: t("auth.resetPassword"),
                    headerShown: false,
                    headerStyle: { backgroundColor: "#edf1f4" },
                    headerTintColor: "#070707",
                    headerBackButtonDisplayMode: "minimal",
                }}
            />

            <Stack.Screen
                name="verify-email"
                options={{
                    title: t("auth.verifyEmail"),
                    headerShown: true,
                    headerStyle: { backgroundColor: "#123B56" },
                    headerTintColor: "#FFFFFF",
                    headerBackButtonDisplayMode: "minimal",
                }}
            />
        </Stack>
    );
}