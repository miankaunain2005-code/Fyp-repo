import BackButton from "@/src/components/BackButton";
import { db } from "@/src/config/firebaseConfig";
import { COLORS, RADIUS } from "@/src/constants/theme";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { DEFAULT_LAB, LabInfo, mergeLab } from "@/src/utils/Labinfo";
import { callNumber, openMap, openWhatsApp } from "@/src/utils/pharmacyInfo";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { doc, onSnapshot } from "firebase/firestore";
import React, { useEffect, useState } from "react";
import {
    ActivityIndicator,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";

export default function LabInfoScreen() {
    const { t } = useTranslation();
    const { isUrdu } = useLanguage();
    const textDirection = isUrdu ? { writingDirection: "rtl" as const } : {};

    const [info, setInfo] = useState<LabInfo>(DEFAULT_LAB);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const unsub = onSnapshot(
            doc(db, "settings", "hospital"),
            (snap) => {
                setInfo(mergeLab(snap.exists() ? snap.data() : null));
                setLoading(false);
            },
            () => setLoading(false),
        );

        return unsub;
    }, []);

    const Row = ({
        icon,
        label,
        value,
        onPress,
        action,
    }: any) =>
        value ? (
            <TouchableOpacity
                style={s.row}
                onPress={onPress}
                disabled={!onPress}
                activeOpacity={0.7}
            >
                <View style={s.rowIcon}>
                    <Ionicons name={icon} size={20} color="#0D9488" />
                </View>

                <View style={{ flex: 1 }}>
                    <Text style={[s.rowLabel, textDirection]}>{label}</Text>
                    <Text style={s.rowValue}>{value}</Text>
                </View>

                {action ? (
                    <Ionicons name={action} size={22} color="#16A34A" />
                ) : null}
            </TouchableOpacity>
        ) : null;

    const hasContact = !!(
        info.phone ||
        info.phone2 ||
        info.whatsapp ||
        info.email ||
        info.address
    );

    return (
        <View style={{ flex: 1, backgroundColor: COLORS.background }}>
            <View style={s.header}>
                <BackButton tone="light" />
                <View style={{ marginLeft: 15 }}>
                    <Text style={[s.headerTitle, textDirection]}>
                        {t("labInfo.title")}
                    </Text>
                    <Text style={[s.headerSub, textDirection]}>
                        {t("labInfo.subtitle")}
                    </Text>
                </View>
            </View>

            {loading ? (
                <View style={s.center}>
                    <ActivityIndicator size="large" color="#0D9488" />
                </View>
            ) : (
                <ScrollView
                    contentContainerStyle={{ padding: 20, paddingBottom: 120 }}
                    showsVerticalScrollIndicator={false}
                >
                    <View style={s.hero}>
                        <View style={s.heroIcon}>
                            <Ionicons name="flask" size={40} color="#0D9488" />
                        </View>
                        <Text style={s.heroName}>{info.name}</Text>
                    </View>

                    {!hasContact && (
                        <View style={s.notice}>
                            <Text style={[s.noticeText, textDirection]}>
                                {t("labInfo.noContact")}
                            </Text>
                        </View>
                    )}

                    <View style={s.card}>
                        <Row
                            icon="call-outline"
                            label={t("labInfo.phone")}
                            value={info.phone}
                            action="call"
                            onPress={() => callNumber(info.phone)}
                        />
                        <Row
                            icon="call-outline"
                            label={t("labInfo.alternatePhone")}
                            value={info.phone2}
                            action="call"
                            onPress={() => callNumber(info.phone2)}
                        />
                        <Row
                            icon="logo-whatsapp"
                            label={t("labInfo.whatsapp")}
                            value={info.whatsapp}
                            action="chatbubble-ellipses"
                            onPress={() => openWhatsApp(info.whatsapp)}
                        />
                        <Row
                            icon="location-outline"
                            label={t("labInfo.address")}
                            value={info.address}
                            action="navigate"
                            onPress={() => openMap(info.address)}
                        />
                        <Row
                            icon="time-outline"
                            label={t("labInfo.timings")}
                            value={info.timings}
                        />
                        <Row
                            icon="information-circle-outline"
                            label={t("labInfo.sampleInfo")}
                            value={info.sampleInfo}
                        />
                    </View>

                    {!!info.phone && (
                        <TouchableOpacity
                            style={s.callBtn}
                            onPress={() => callNumber(info.phone)}
                        >
                            <Ionicons name="call" size={20} color="#fff" />
                            <Text style={[s.callBtnText, textDirection]}>
                                {t("labInfo.callLab")}
                            </Text>
                        </TouchableOpacity>
                    )}

                    <TouchableOpacity
                        style={s.reportsBtn}
                        onPress={() => router.push("/(main)/lab-reports")}
                    >
                        <Ionicons
                            name="document-text-outline"
                            size={20}
                            color="#0D9488"
                        />
                        <Text style={[s.reportsBtnText, textDirection]}>
                            {t("labInfo.myReports")}
                        </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={s.reportsBtn}
                        onPress={() => router.push("/(main)/lab-tests")}
                    >
                        <Ionicons name="flask-outline" size={20} color="#0D9488" />
                        <Text style={[s.reportsBtnText, textDirection]}>
                            {t("labInfo.labTestsPrices")}
                        </Text>
                    </TouchableOpacity>
                </ScrollView>
            )}
        </View>
    );
}

const s = StyleSheet.create({
    center: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    header: {
        backgroundColor: COLORS.primary,
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: RADIUS.lg,
        paddingTop: 55,
        paddingBottom: 25,
        paddingHorizontal: 20,
        flexDirection: "row",
        alignItems: "center",
        borderBottomLeftRadius: 25,
        borderBottomRightRadius: 25,
    },
    headerTitle: {
        color: "#fff",
        fontSize: 22,
        fontWeight: "800",
    },
    headerSub: {
        color: "#D1FAE5",
        marginTop: 2,
    },
    hero: {
        alignItems: "center",
        marginBottom: 18,
    },
    heroIcon: {
        width: 86,
        height: 86,
        borderRadius: 43,
        backgroundColor: "#fff",
        justifyContent: "center",
        alignItems: "center",
        elevation: 3,
    },
    heroName: {
        fontSize: 22,
        fontWeight: "800",
        color: "#157e75",
        marginTop: 12,
        textAlign: "center",
    },
    notice: {
        backgroundColor: "#FEF3C7",
        borderRadius: 14,
        padding: 14,
        marginBottom: 14,
    },
    noticeText: {
        color: "#92400E",
        fontWeight: "600",
    },
    card: {
        backgroundColor: COLORS.surface,
        borderWidth: 1,
        borderColor: COLORS.border,
        borderRadius: RADIUS.lg,
        paddingHorizontal: 16,
        elevation: 3,
    },
    row: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 14,
        borderBottomWidth: 1,
        borderBottomColor: "#F1F5F9",
    },
    rowIcon: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "#CCFBF1",
        justifyContent: "center",
        alignItems: "center",
        marginRight: 12,
    },
    rowLabel: {
        fontSize: 12,
        color: "#64748B",
        fontWeight: "600",
    },
    rowValue: {
        fontSize: 16,
        color: "#111827",
        fontWeight: "700",
        marginTop: 2,
    },
    callBtn: {
        height: 52,
        backgroundColor: COLORS.success,
        borderRadius: 14,
        marginTop: 20,
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
    },
    callBtnText: {
        color: "#fff",
        fontSize: 16,
        fontWeight: "700",
        marginLeft: 8,
    },
    reportsBtn: {
        height: 52,
        backgroundColor: "#fff",
        borderRadius: 14,
        marginTop: 12,
        borderWidth: 1.5,
        borderColor: "#0D9488",
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
    },
    reportsBtnText: {
        color: "#0D9488",
        fontSize: 16,
        fontWeight: "700",
        marginLeft: 8,
    },
});