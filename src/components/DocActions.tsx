import DocActions from "@/src/components/DocActions";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
    StyleProp,
    StyleSheet,
    Text,
    View,
    ViewStyle,
} from "react-native";
import { COLORS, RADIUS } from "../constants/theme";

type Props = {
    title: string;
    subtitle?: string;
    icon?: keyof typeof Ionicons.glyphMap;
    tone?: "light" | "dark";

    /** PDF file name */
    fileName?: string;
    build: () => Promise<string> | string;
    disabled?: boolean;
    style?: StyleProp<ViewStyle>;
};

export default function DocShareCard({
    title,
    subtitle,
    icon = "document-text",
    fileName,
    build,
    disabled,
    style,
}: Props) {
    const { t } = useTranslation();
    const { isUrdu } = useLanguage();

    return (
        <View style={[s.card, style]}>
            <View style={s.icon}>
                <Ionicons name={icon} size={22} color="#0D9488" />
            </View>

            <View style={{ flex: 1, minWidth: 0 }}>
                <Text
                    style={[
                        s.title,
                        isUrdu && {
                            writingDirection: "rtl",
                            textAlign: "right",
                        },
                    ]}
                    numberOfLines={1}
                >
                    {title}
                </Text>

                {!!subtitle && (
                    <Text style={s.sub} numberOfLines={1}>
                        {subtitle}
                    </Text>
                )}

                <Text
                    style={[
                        s.hint,
                        isUrdu && {
                            writingDirection: "rtl",
                            textAlign: "right",
                        },
                    ]}
                >
                    {t("docShareCard.hint")}
                </Text>
            </View>

            <DocActions
                tone="dark"
                title={fileName || title}
                build={build}
                disabled={disabled}
            />
        </View>
    );
}

const s = StyleSheet.create({
    card: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.lg,
        borderWidth: 1,
        borderColor: COLORS.border,
        marginHorizontal: 15,
        marginTop: 14,
        padding: 12,
        elevation: 3,
    },
    icon: {
        width: 44,
        height: 44,
        borderRadius: 14,
        backgroundColor: "#CCFBF1",
        justifyContent: "center",
        alignItems: "center",
        marginRight: 12,
    },
    title: {
        fontWeight: "800",
        color: "#0F172A",
        fontSize: 15,
    },
    sub: {
        color: "#64748B",
        fontSize: 12,
        marginTop: 2,
    },
    hint: {
        color: "#94A3B8",
        fontSize: 11,
        marginTop: 2,
    },
});