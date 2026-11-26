import BackButton from "@/src/components/BackButton";
import { db } from "@/src/config/firebaseConfig";
import { COLORS, RADIUS } from "@/src/constants/theme";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import {
    callNumber,
    DEFAULT_PHARMACY,
    mergePharmacy,
    openMap,
    openWhatsApp,
    PharmacyInfo,
} from "@/src/utils/pharmacyInfo";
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

export default function PharmacyInfoScreen() {
    const { t } = useTranslation();
    const { isUrdu } = useLanguage();
    const textDirection = isUrdu ? "rtl" : "ltr";

    const [info, setInfo] = useState<PharmacyInfo>(DEFAULT_PHARMACY);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const unsub = onSnapshot(
            doc(db, "settings", "pharmacy"),
            (snap) => {
                setInfo(mergePharmacy(snap.exists() ? snap.data() : null));
                setLoading(false);
            },
            () => setLoading(false),
        );

        return unsub;
    }, []);

    const Row = ({ icon, label, value, onPress, action }: any) =>
        value ? (
            <TouchableOpacity
                style={styles.row}
                onPress={onPress}
                disabled={!onPress}
                activeOpacity={0.7}
            >
                <View style={styles.rowIcon}>
                    <Ionicons name={icon} size={20} color="#0D9488" />
                </View>

                <View style={{ flex: 1 }}>
                    <Text style={[styles.rowLabel, { writingDirection: textDirection }]}>
                        {label}
                    </Text>
                    <Text style={[styles.rowValue, { writingDirection: textDirection }]}>
                        {value}
                    </Text>
                </View>

                {action ? (
                    <Ionicons name={action} size={22} color="#16A34A" />
                ) : null}
            </TouchableOpacity>
        ) : null;

    return (
        <View style={{ flex: 1, backgroundColor: COLORS.background }}>
            <View style={styles.header}>
                <BackButton tone="light" />
                <View style={{ marginLeft: 15 }}>
                    <Text style={[styles.headerTitle, { writingDirection: textDirection }]}>
                        {t("pharmacyInfo.title")}
                    </Text>
                    <Text style={[styles.headerSub, { writingDirection: textDirection }]}>
                        {t("pharmacyInfo.subtitle")}
                    </Text>
                </View>
            </View>

            {loading ? (
                <View style={styles.center}>
                    <ActivityIndicator size="large" color="#0D9488" />
                </View>
            ) : (
                <ScrollView
                    contentContainerStyle={{ padding: 20, paddingBottom: 120 }}
                    showsVerticalScrollIndicator={false}
                >
                    <View style={styles.hero}>
                        <View style={styles.heroIcon}>
                            <Ionicons name="medkit" size={42} color="#0D9488" />
                        </View>
                        <Text style={[styles.heroName, { writingDirection: textDirection }]}>
                            {info.name}
                        </Text>
                    </View>

                    <View style={styles.card}>
                        <Row
                            icon="call-outline"
                            label={t("pharmacyInfo.phone")}
                            value={info.phone}
                            action="call"
                            onPress={() => callNumber(info.phone)}
                        />
                        <Row
                            icon="call-outline"
                            label={t("pharmacyInfo.alternatePhone")}
                            value={info.phone2}
                            action="call"
                            onPress={() => callNumber(info.phone2)}
                        />
                        <Row
                            icon="logo-whatsapp"
                            label={t("pharmacyInfo.whatsapp")}
                            value={info.whatsapp}
                            action="chatbubble-ellipses"
                            onPress={() => openWhatsApp(info.whatsapp)}
                        />
                        <Row
                            icon="location-outline"
                            label={t("pharmacyInfo.address")}
                            value={info.address}
                            action="navigate"
                            onPress={() => openMap(info.address)}
                        />
                        <Row
                            icon="time-outline"
                            label={t("pharmacyInfo.timings")}
                            value={info.timings}
                        />
                    </View>

                    <TouchableOpacity
                        style={styles.callBtn}
                        onPress={() => callNumber(info.phone)}
                    >
                        <Ionicons name="call" size={20} color="#fff" />
                        <Text style={[styles.callBtnText, { writingDirection: textDirection }]}>
                            {t("pharmacyInfo.callPharmacy")}
                        </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={styles.ordersBtn}
                        onPress={() => router.push("/(main)/my-orders")}
                    >
                        <Ionicons name="receipt-outline" size={20} color="#0D9488" />
                        <Text style={[styles.ordersBtnText, { writingDirection: textDirection }]}>
                            {t("pharmacyInfo.myOrders")}
                        </Text>
                    </TouchableOpacity>
                </ScrollView>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    center: { flex: 1, justifyContent: "center", alignItems: "center" },
    header: {
        backgroundColor: "#0D9488",
        paddingTop: 55,
        paddingBottom: 25,
        paddingHorizontal: 20,
        flexDirection: "row",
        alignItems: "center",
        borderBottomLeftRadius: 25,
        borderBottomRightRadius: 25,
    },
    backBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: "#ffffff30", justifyContent: "center", alignItems: "center" },
    headerTitle: { color: "#fff", fontSize: 22, fontWeight: "800" },
    headerSub: { color: "#D1FAE5", marginTop: 2 },
    hero: { alignItems: "center", marginBottom: 18 },
    heroIcon: { width: 86, height: 86, borderRadius: 43, backgroundColor: "#fff", justifyContent: "center", alignItems: "center", elevation: 3 },
    heroName: { fontSize: 22, fontWeight: "800", color: "#157e75", marginTop: 12, textAlign: "center" },
    card: {
        backgroundColor: COLORS.surface,
        borderRadius: RADIUS.lg,
        borderWidth: 1,
        borderColor: COLORS.border, paddingHorizontal: 16, elevation: 3
    },
    row: { flexDirection: "row", alignItems: "center", paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: "#F1F5F9" },
    rowIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#CCFBF1", justifyContent: "center", alignItems: "center", marginRight: 12 },
    rowLabel: { fontSize: 12, color: "#64748B", fontWeight: "600" },
    rowValue: { fontSize: 16, color: "#111827", fontWeight: "700", marginTop: 2 },
    callBtn: { height: 52, backgroundColor: "#16A34A", borderRadius: 14, marginTop: 20, flexDirection: "row", justifyContent: "center", alignItems: "center" },
    callBtnText: { color: "#fff", fontSize: 16, fontWeight: "700", marginLeft: 8 },
    ordersBtn: { height: 52, backgroundColor: "#fff", borderRadius: 14, marginTop: 12, borderWidth: 1.5, borderColor: "#0D9488", flexDirection: "row", justifyContent: "center", alignItems: "center" },
    ordersBtnText: { color: "#0D9488", fontSize: 16, fontWeight: "700", marginLeft: 8 },
});
