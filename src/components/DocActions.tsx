
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { downloadPdf, sharePdf } from "@/src/utils/docExport";
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
    ActivityIndicator,
    Alert,
    StyleProp,
    StyleSheet,
    TouchableOpacity,
    View,
    ViewStyle,
} from "react-native";

type Props = {
    title: string;
    build: () => Promise<string> | string;
    tone?: "light" | "dark";
    disabled?: boolean;
    style?: StyleProp<ViewStyle>;
};

export default function DocActions({
    title,
    build,
    tone = "light",
    disabled,
    style,
}: Props) {
    const { t } = useTranslation();
    const { isUrdu } = useLanguage();

    const [busy, setBusy] = useState<"" | "download" | "share">("");

    const dark = tone === "dark";

    const run = async (kind: "download" | "share") => {
        if (busy || disabled) return;

        setBusy(kind);

        try {
            const html = await build();

            if (kind === "download") {
                await downloadPdf(html, title);
            } else {
                await sharePdf(html, title);
            }
        } catch (e) {
            console.log("[pdf]", e);
            Alert.alert(
                t("docActions.error"),
                t("docActions.pdfFailed")
            );
        } finally {
            setBusy("");
        }
    };

    const Btn = ({
        kind,
        icon,
        label,
    }: {
        kind: "download" | "share";
        icon: keyof typeof Ionicons.glyphMap;
        label: string;
    }) => (
        <TouchableOpacity
            onPress={() => run(kind)}
            disabled={disabled || !!busy}
            accessibilityRole="button"
            accessibilityLabel={label}
            style={[
                s.btn,
                dark ? s.dark : s.light,
                (disabled || (!!busy && busy !== kind)) && {
                    opacity: 0.45,
                },
            ]}
        >
            {busy === kind ? (
                <ActivityIndicator
                    size="small"
                    color={dark ? "#0D9488" : "#fff"}
                />
            ) : (
                <Ionicons
                    name={icon}
                    size={20}
                    color={dark ? "#0D9488" : "#fff"}
                />
            )}
        </TouchableOpacity>
    );

    return (
        <View
            style={[
                s.row,
                {
                    flexDirection: isUrdu ? "row-reverse" : "row",
                },
                style,
            ]}
        >
            <Btn
                kind="download"
                icon="download-outline"
                label={t("docActions.downloadPdf")}
            />

            <Btn
                kind="share"
                icon="share-social-outline"
                label={t("docActions.sharePdf")}
            />
        </View>
    );
}

const s = StyleSheet.create({
    row: {
        flexDirection: "row",
        gap: 8,
        alignItems: "center",
    },
    btn: {
        width: 40,
        height: 40,
        borderRadius: 20,
        justifyContent: "center",
        alignItems: "center",
    },
    light: {
        backgroundColor: "rgba(255,255,255,0.22)",
    },
    dark: {
        backgroundColor: "#CCFBF1",
    },
});
