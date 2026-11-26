import { useSafeAreaInsets } from "react-native-safe-area-context";

// Sab 6 tab layouts yehi use karein: device ke safe area ke hisab se bar khud adjust hoti hai
export function useTabScreenOptions(accent: string = "#0D9488") {
    const insets = useSafeAreaInsets();
    return {
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarAllowFontScaling: false,
        tabBarActiveBackgroundColor: accent,
        tabBarActiveTintColor: "#fff",
        tabBarInactiveTintColor: "#94A3B8",
        tabBarLabelStyle: { fontSize: 10, fontWeight: "600" as const },
        tabBarItemStyle: { borderRadius: 16, marginHorizontal: 2 },
        tabBarStyle: {
            position: "absolute" as const,
            left: 12,
            right: 12,
            bottom: insets.bottom + 10,
            height: 64,
            borderRadius: 20,
            paddingTop: 6,
            paddingBottom: 6,
            backgroundColor: "#fff",
            borderTopWidth: 0,
            elevation: 8,
            shadowColor: "#000",
            shadowOpacity: 0.12,
            shadowRadius: 10,
            shadowOffset: { width: 0, height: 4 },
        },
    };
}
