import LabReportView from "@/src/components/LabReportView";
import { db } from "@/src/config/firebaseConfig";
import { COLORS } from "@/src/constants/theme";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { doc, onSnapshot } from "firebase/firestore";
import React, { useEffect, useState } from "react";
import {
    ActivityIndicator,
    ScrollView,
    Text,
    TouchableOpacity,
    View,
} from "react-native";

export default function LabReportDetails() {
    const { orderId } = useLocalSearchParams<{ orderId: string }>();
    const { t } = useTranslation();
    const { isUrdu } = useLanguage();
    const textDirection = isUrdu ? { writingDirection: "rtl" as const } : {};

    const [order, setOrder] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (!orderId) return;

        const unsub = onSnapshot(
            doc(db, "labOrders", orderId),
            (s) => {
                setOrder(
                    s.exists() ? { id: s.id, ...(s.data() as any) } : null,
                );
                setLoading(false);
            },
            (e) => {
                console.log("[lab-details]", e.code);
                setLoading(false);
            },
        );

        return () => unsub();
    }, [orderId]);

    return (
        <ScrollView
            style={{ flex: 1, backgroundColor: COLORS.background }}
        >
            <View
                style={{
                    backgroundColor: COLORS.primary,
                    paddingTop: 55,
                    paddingBottom: 22,
                    paddingHorizontal: 20,
                    flexDirection: "row",
                    alignItems: "center",
                    borderBottomLeftRadius: 25,
                    borderBottomRightRadius: 25,
                }}
            >
                <TouchableOpacity
                    onPress={() => router.back()}
                    style={{
                        width: 42,
                        height: 42,
                        borderRadius: 21,
                        backgroundColor: "#ffffff30",
                        justifyContent: "center",
                        alignItems: "center",
                    }}
                >
                    <Ionicons name="arrow-back" size={22} color="#fff" />
                </TouchableOpacity>

                <Text
                    style={[
                        {
                            color: "#fff",
                            fontSize: 20,
                            fontWeight: "700",
                            marginLeft: 14,
                        },
                        textDirection,
                    ]}
                >
                    {t("labReportDetails.title")}
                </Text>
            </View>

            <TouchableOpacity
                style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: COLORS.surface,
                    borderColor: COLORS.primary,
                    marginHorizontal: 15,
                    marginTop: 14,
                    height: 46,
                    borderRadius: 12,
                    borderWidth: 1.5,
                }}
                onPress={() => router.push("/(main)/lab-info")}
            >
                <Ionicons name="call-outline" size={18} color="#0D9488" />
                <Text
                    style={{
                        color: "#0D9488",
                        fontWeight: "700",
                        marginLeft: 8,
                        ...textDirection,
                    }}
                >
                    {t("labReportDetails.contactLab")}
                </Text>
            </TouchableOpacity>

            {loading ? (
                <ActivityIndicator
                    size="large"
                    color={COLORS.primary}
                    style={{ marginTop: 40 }}
                />
            ) : order ? (
                <LabReportView order={order} />
            ) : (
                <Text
                    style={{
                        textAlign: "center",
                        marginTop: 40,
                        ...textDirection,
                    }}
                >
                    {t("labReportDetails.notFound")}
                </Text>
            )}

            <View style={{ height: 120 }} />
        </ScrollView>
    );
}