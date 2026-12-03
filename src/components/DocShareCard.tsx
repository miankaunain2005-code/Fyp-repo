
import DocActions from "@/src/components/DocActions";
import { COLORS, RADIUS } from "@/src/constants/theme";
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

type Props = {
    title: string;
    subtitle?: string;
    icon?: keyof typeof Ionicons.glyphMap;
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

    const rtl = isUrdu
        ? {
            writingDirection: "rtl" as const,
            textAlign: "right" as const,
        }
        : {};

    const rowDirection = isUrdu
        ? ("row-reverse" as const)
        : ("row" as const);

    return (
        <View
            style={[
                s.card,
                { flexDirection: rowDirection },
                style,
            ]}
        >
            <View
                style={[
                    s.icon,
                    {
                        marginRight: isUrdu ? 0 : 12,
                        marginLeft: isUrdu ? 12 : 0,
                    },
                ]}
            >
                <Ionicons
                    name={icon}
                    size={22}
                    color={COLORS.primary}
                />
            </View>

            <View style={{ flex: 1, minWidth: 0 }}>
                <Text
                    style={[s.title, rtl]}
                    numberOfLines={1}
                >
                    {title}
                </Text>

                {!!subtitle && (
                    <Text
                        style={[s.sub, rtl]}
                        numberOfLines={1}
                    >
                        {subtitle}
                    </Text>
                )}

                <Text style={[s.hint, rtl]}>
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
    },
    title: {
        fontWeight: "800",
        color: COLORS.text,
        fontSize: 15,
    },
    sub: {
        color: COLORS.textSecondary,
        fontSize: 12,
        marginTop: 2,
    },
    hint: {
        color: COLORS.textMuted,
        fontSize: 11,
        marginTop: 2,
    },
});
