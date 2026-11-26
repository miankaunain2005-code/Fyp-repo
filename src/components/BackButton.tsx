import { useAuth } from "@/src/context/AuthContext";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";
import { Pressable, StyleProp, StyleSheet, ViewStyle } from "react-native";

// Peeche koi screen na ho to har role apne dashboard par jayega
const HOME: Record<string, string> = {
    patient: "/(main)",
    doctor: "/(doctor)",
    pharmacy: "/(pharmacy)",
    reception: "/(reception)",
    lab: "/(lab)",
    admin: "/(admin)",
};

type BackButtonProps = {
    /** "light" = rangeen (teal/blue) header par, "dark" = halke background par */
    tone?: "light" | "dark";
    style?: StyleProp<ViewStyle>;
    /** Khaas kaam karna ho (jaise "save kiye baghair jayein?" poochna) to yahan do */
    onPress?: () => void;
    /** Purane code ke liye (ab zaroorat nahi) */
    color?: string;
    backgroundColor?: string;
};

export default function BackButton({
    tone = "light",
    style,
    onPress,
    color,
    backgroundColor,
}: BackButtonProps) {
    const { role } = useAuth();

    const handleBack = () => {
        if (onPress) {
            onPress();
            return;
        }
        if (router.canGoBack()) {
            router.back();
        } else {
            router.replace((role && HOME[role] ? HOME[role] : "/(auth)/login") as any);
        }
    };

    const dark = tone === "dark";

    return (
        <Pressable
            onPress={handleBack}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={({ pressed }) => [
                styles.button,
                dark ? styles.dark : styles.light,
                backgroundColor ? { backgroundColor } : null,
                pressed && styles.pressed,
                style,
            ]}
        >
            <Ionicons
                name="arrow-back"
                size={22}
                color={color || (dark ? "#0F172A" : "#fff")}
            />
        </Pressable>
    );
}

const styles = StyleSheet.create({
    button: {
        width: 42,
        height: 42,
        borderRadius: 21,
        alignItems: "center",
        justifyContent: "center",
    },
    light: { backgroundColor: "#ffffff30" },
    dark: {
        backgroundColor: "#fff",
        elevation: 3,
        shadowColor: "#000",
        shadowOpacity: 0.08,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 2 },
    },
    pressed: { opacity: 0.6 },
});