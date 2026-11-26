import BackButton from "@/src/components/BackButton";
import { COLORS, RADIUS } from "@/src/constants/theme";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { DEFAULT_LAB, getLabInfo, LabInfo } from "@/src/utils/Labinfo";
import { getLabTests } from "@/src/utils/labService";
import { callNumber, openWhatsApp } from "@/src/utils/pharmacyInfo";
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useMemo, useState } from "react";
import {
    ActivityIndicator,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

export default function LabTests() {
    const { t } = useTranslation();
    const { isUrdu } = useLanguage();

    const textDirection = isUrdu ? "rtl" : "ltr";

    const [tests, setTests] = useState<any[]>([]);
    const [info, setInfo] = useState<LabInfo>(DEFAULT_LAB);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [open, setOpen] = useState<string>("");

    useEffect(() => {
        Promise.all([getLabTests(), getLabInfo()])
            .then(([testList, labInfo]) => {
                setTests(testList);
                setInfo(labInfo);
            })
            .catch((e) => console.log("[lab-tests]", e))
            .finally(() => setLoading(false));
    }, []);

    const list = useMemo(() => {
        const term = search.trim().toLowerCase();
        if (!term) return tests;

        return tests.filter((x) =>
            `${x.name} ${x.category}`.toLowerCase().includes(term),
        );
    }, [tests, search]);

    return (
        <View style={{ flex: 1, backgroundColor: COLORS.background }}>
            <View style={s.header}>
                <BackButton />
                <View style={{ marginLeft: 15 }}>
                    <Text style={s.title}>{t("labTests.title")}</Text>
                    <Text style={[s.sub, { writingDirection: textDirection }]}>
                        {t("labTests.subtitle")}
                    </Text>
                </View>
            </View>

            <View style={s.search}>
                <Ionicons name="search" size={20} color="#64748B" />
                <TextInput
                    placeholder={t("labTests.searchPlaceholder")}
                    placeholderTextColor="#94A3B8"
                    value={search}
                    onChangeText={setSearch}
                    style={[
                        { flex: 1, marginLeft: 10, textAlign: isUrdu ? "right" : "left" },
                        { writingDirection: textDirection },
                    ]}
                />
            </View>

            {loading ? (
                <ActivityIndicator
                    size="large"
                    color="#0D9488"
                    style={{ marginTop: 40 }}
                />
            ) : (
                <ScrollView
                    contentContainerStyle={{ paddingBottom: 140 }}
                    showsVerticalScrollIndicator={false}
                >
                    <View style={s.callCard}>
                        <Ionicons name="home-outline" size={22} color="#0D9488" />
                        <Text
                            style={[
                                s.callText,
                                {
                                    writingDirection: textDirection,
                                    textAlign: isUrdu ? "right" : "left",
                                },
                            ]}
                        >
                            {t("labTests.callInfo")}
                        </Text>
                    </View>

                    <View
                        style={{
                            flexDirection: "row",
                            gap: 10,
                            marginHorizontal: 15,
                            marginTop: 12,
                        }}
                    >
                        <TouchableOpacity
                            style={[s.btn, { backgroundColor: "#16A34A" }]}
                            onPress={() => callNumber(info.phone)}
                        >
                            <Ionicons name="call" size={18} color="#fff" />
                            <Text style={s.btnT}>{t("labTests.callLab")}</Text>
                        </TouchableOpacity>

                        {!!info.whatsapp && (
                            <TouchableOpacity
                                style={[s.btn, { backgroundColor: "#25D366" }]}
                                onPress={() => openWhatsApp(info.whatsapp)}
                            >
                                <Ionicons name="logo-whatsapp" size={18} color="#fff" />
                                <Text style={s.btnT}>{t("labTests.whatsapp")}</Text>
                            </TouchableOpacity>
                        )}
                    </View>

                    {!!info.timings && (
                        <Text style={s.timing}>
                            🕒 {t("labTests.timings")}: {info.timings}
                        </Text>
                    )}

                    {list.length === 0 ? (
                        <Text
                            style={[
                                {
                                    textAlign: "center",
                                    color: "#94A3B8",
                                    marginTop: 40,
                                    writingDirection: textDirection,
                                },
                            ]}
                        >
                            {tests.length === 0
                                ? t("labTests.noTestsAdded")
                                : t("labTests.noTestFound")}
                        </Text>
                    ) : (
                        list.map((test) => (
                            <TouchableOpacity
                                key={test.id}
                                style={s.card}
                                onPress={() =>
                                    setOpen(open === test.id ? "" : test.id)
                                }
                                activeOpacity={0.85}
                            >
                                <View style={{ flexDirection: "row", alignItems: "center" }}>
                                    <View style={s.icon}>
                                        <Ionicons
                                            name="flask-outline"
                                            size={22}
                                            color="#0D9488"
                                        />
                                    </View>

                                    <View style={{ flex: 1 }}>
                                        <Text
                                            style={[
                                                s.name,
                                                {
                                                    writingDirection: textDirection,
                                                    textAlign: isUrdu ? "right" : "left",
                                                },
                                            ]}
                                        >
                                            {test.name}
                                        </Text>
                                    </View>

                                    <Text style={s.price}>
                                        Rs {Number(test.price || 0)}
                                    </Text>
                                </View>
                            </TouchableOpacity>
                        ))
                    )}
                </ScrollView>
            )}
        </View>
    );
}

const s = StyleSheet.create({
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
    title: { color: "#fff", fontSize: 22, fontWeight: "800" },
    sub: { color: "#D1FAE5", marginTop: 2 },
    search: {
        margin: 15,
        backgroundColor: COLORS.surface,
        borderColor: COLORS.border,
        borderRadius: RADIUS.md,
        height: 50,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 14,
        elevation: 2,
    },
    callCard: {
        flexDirection: "row",
        backgroundColor: "#CCFBF1",
        marginHorizontal: 15,
        borderRadius: 14,
        padding: 14,
        alignItems: "flex-start",
    },
    callText: {
        flex: 1,
        marginLeft: 10,
        color: "#134E4A",
        fontSize: 12,
        lineHeight: 18,
    },
    btn: {
        flex: 1,
        height: 48,
        borderRadius: 12,
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
    },
    btnT: { color: "#fff", fontWeight: "800", marginLeft: 8 },
    timing: {
        marginHorizontal: 18,
        marginTop: 10,
        color: "#64748B",
        fontSize: 12,
    },
    card: {
        backgroundColor: COLORS.surface,
        borderColor: COLORS.border,
        borderRadius: RADIUS.lg,
        marginHorizontal: 15,
        marginTop: 12,
        padding: 14,
        elevation: 2,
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
    name: { fontSize: 15, fontWeight: "800", color: "#0F172A" },
    cat: { color: "#64748B", fontSize: 12, marginTop: 3 },
    price: { fontSize: 16, fontWeight: "800", color: "#0D9488" },
    params: {
        marginTop: 10,
        paddingTop: 10,
        borderTopWidth: 1,
        borderTopColor: "#F1F5F9",
    },
    param: { color: "#475569", fontSize: 13, marginTop: 3 },
});