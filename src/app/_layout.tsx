
import { AuthProvider, useAuth } from "@/src/context/AuthContext";
import { LanguageProvider } from "@/src/context/LanguageContext";
import { useFonts } from "expo-font";
import { Stack, useRouter, useSegments } from "expo-router";
import { useEffect } from "react";
import {
  ActivityIndicator,
  I18nManager,
  View,
} from "react-native";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";
// Keep the entire app layout LTR.
// Urdu text will use individual writingDirection: "rtl".
I18nManager.allowRTL(false);
I18nManager.forceRTL(false);
I18nManager.swapLeftAndRightInRTL(false);

const HOME: Record<string, string> = {
  doctor: "/(doctor)",
  patient: "/(main)",
  pharmacy: "/(pharmacy)",
  reception: "/(reception)",
  lab: "/(lab)",
  admin: "/(admin)",
};

function AuthGuard({ children }: any) {
  const { user, role, profile, loading, emailPromptSkipped } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  const ROLE_GROUPS = [
    "(admin)",
    "(doctor)",
    "(lab)",
    "(main)",
    "(pharmacy)",
    "(reception)",
  ];

  const myGroup =
    role && HOME[role] ? HOME[role].replace("/", "") : null;

  const seg0 = (segments as string[])[0];

  const wrongArea =
    !!user &&
    !!myGroup &&
    (!seg0 || (ROLE_GROUPS.includes(seg0) && seg0 !== myGroup));

  useEffect(() => {
    if (loading) return;

    const seg = segments as string[];
    const inAuthGroup = seg[0] === "(auth)";
    const screen = seg[1];

    if (!user) {
      if (!inAuthGroup) {
        router.replace("/(auth)/login");
      }
      return;
    }

    const needsVerify =
      !user.emailVerified &&
      (role === "patient" || profile?.createdByAdmin === true);

    if (needsVerify) {
      if (screen !== "verify-email") {
        router.replace("/(auth)/verify-email");
      }
      return;
    }

    if (profile?.mustChangePassword === true) {
      if (screen !== "change-password") {
        router.replace("/(auth)/change-password");
      }
      return;
    }

    if (profile?.pendingEmail && !emailPromptSkipped) {
      if (screen !== "change-email") {
        router.replace("/(auth)/change-email");
      }
      return;
    }

    if (role && HOME[role] && (inAuthGroup || wrongArea)) {
      router.replace(HOME[role] as any);
    }
  }, [
    user,
    role,
    profile,
    loading,
    segments,
    emailPromptSkipped,
  ]);

  if (loading || wrongArea) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return children;
}

export default function RootLayout() {
  const [loaded] = useFonts({
    RobotoSlab: require("../assets/fonts/RobotoSlab-ExtraBold.ttf"),
  });

  if (!loaded) return null;

  return (
    <SafeAreaProvider>
      <KeyboardProvider>
        <LanguageProvider>
          <AuthProvider>
            <AuthGuard>
              <Stack screenOptions={{ headerShown: false }} />
            </AuthGuard>
          </AuthProvider>
        </LanguageProvider>
      </KeyboardProvider>

    </SafeAreaProvider>

  );
}
