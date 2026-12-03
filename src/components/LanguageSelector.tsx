import { COLORS } from "@/src/constants/theme";
import { useLanguage } from "@/src/context/LanguageContext";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
    StyleProp,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
    ViewStyle,
} from "react-native";

type Props = { style?: StyleProp<ViewStyle> };

const OPTIONS = [
    { key: "en", label: "English" },
    { key: "ur", label: "اردو" },
] as const;

export default function LanguageSelector({ style }: Props) {
    const { language, setLanguage } = useLanguage();

    return (
        <View style={[styles.container, style]}>
            <View style={styles.selector}>
                <Ionicons
                    name="language"
                    size={16}
                    color={COLORS.primary}
                    style={{ marginLeft: 10 }}
                />

                {OPTIONS.map((o) => {
                    const on = language === o.key;

                    return (
                        <TouchableOpacity
                            key={o.key}
                            activeOpacity={0.85}
                            accessibilityRole="button"
                            accessibilityState={{ selected: on }}
                            style={[styles.option, on && styles.activeOption]}
                            onPress={() => setLanguage(o.key)}
                        >
                            <Text style={[styles.optionText, on && styles.activeText]}>
                                {o.label}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        alignItems: "flex-end",
        marginHorizontal: 18,
        marginTop: 12,
    },
    selector: {
        height: 36,
        borderWidth: 1.5,
        borderColor: COLORS.border,
        borderRadius: 18,
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#FFFFFF",
        paddingRight: 3,
        elevation: 2,
    },
    option: {
        paddingHorizontal: 14,
        height: 28,
        justifyContent: "center",
        alignItems: "center",
        borderRadius: 14,
        marginLeft: 4,
    },
    activeOption: { backgroundColor: COLORS.primaryDark },
    optionText: { fontSize: 13, fontWeight: "700", color: COLORS.primary },
    activeText: { color: "#FFFFFF" },
});