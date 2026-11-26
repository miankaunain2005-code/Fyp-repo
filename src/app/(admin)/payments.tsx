import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import {
    EMPTY_ACCOUNTS,
    getPaymentAccounts,
    PayAccounts,
    savePaymentAccounts,
} from "@/src/utils/paymentService";
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

export default function AdminPayments() {
    const { user } = useAuth();
    const { t } = useTranslation();
    const { isUrdu } = useLanguage();

    const textDirection = isUrdu ? "rtl" : "ltr";
    const textAlign = isUrdu ? "right" : "left";

    const [a, setA] = useState<PayAccounts>(EMPTY_ACCOUNTS);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        getPaymentAccounts().then((x) => {
            setA(x);
            setLoading(false);
        });
    }, []);

    const set = (
        group: "jazzcash" | "easypaisa" | "bank",
        key: string,
        value: string,
    ) =>
        setA((previous) => ({
            ...previous,
            [group]: {
                ...(previous as any)[group],
                [key]: value,
            },
        }));

    const save = async () => {
        const jc = a.jazzcash.number.replace(/\D/g, "");
        const ep = a.easypaisa.number.replace(/\D/g, "");

        if (a.jazzcash.number && jc.length < 10) {
            return Alert.alert(
                "JazzCash",
                t("admin.payments.jazzcashInvalid"),
            );
        }

        if (a.easypaisa.number && ep.length < 10) {
            return Alert.alert(
                "Easypaisa",
                t("admin.payments.easypaisaInvalid"),
            );
        }

        if (
            !a.jazzcash.number &&
            !a.easypaisa.number &&
            !a.bank.account
        ) {
            return Alert.alert(
                t("admin.payments.title"),
                t("admin.payments.atLeastOne"),
            );
        }

        setSaving(true);

        try {
            await savePaymentAccounts(a, user!.uid);

            Alert.alert(
                t("admin.payments.save"),
                t("admin.payments.saved"),
            );
        } catch (e: any) {
            Alert.alert(
                t("admin.profile.error"),
                e?.message || t("admin.payments.saveFailed"),
            );
        }

        setSaving(false);
    };

    const field = (
        label: string,
        value: string,
        onChange: (value: string) => void,
        keyboardType: any = "default",
        direction: "rtl" | "ltr" = textDirection,
    ) => (
        <>
            <Text
                style={[
                    s.label,
                    {
                        textAlign,
                        writingDirection: textDirection,
                    },
                ]}
            >
                {label}
            </Text>

            <TextInput
                value={value}
                onChangeText={onChange}
                keyboardType={keyboardType}
                style={[
                    s.input,
                    {
                        textAlign: direction === "rtl" ? "right" : "left",
                        writingDirection: direction,
                    },
                ]}
            />
        </>
    );

    if (loading) {
        return (
            <View style={s.center}>
                <ActivityIndicator size="large" color="#4F46E5" />
            </View>
        );
    }

    return (
        <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
            <ScrollView
                style={s.container}
                contentContainerStyle={{ paddingBottom: 140 }}
                keyboardShouldPersistTaps="handled"
            >
                <View style={s.header}>
                    <Text
                        style={[
                            s.title,
                            {
                                textAlign,
                                writingDirection: textDirection,
                            },
                        ]}
                    >
                        {t("admin.payments.title")}
                    </Text>

                    <Text
                        style={[
                            s.sub,
                            {
                                textAlign,
                                writingDirection: textDirection,
                            },
                        ]}
                    >
                        {t("admin.payments.subtitle")}
                    </Text>
                </View>

                <View style={s.body}>
                    <View style={s.card}>
                        <Text style={s.h}>📱 JazzCash</Text>

                        {field(
                            t("admin.payments.accountTitle"),
                            a.jazzcash.title,
                            (value) => set("jazzcash", "title", value),
                        )}

                        {field(
                            t("admin.payments.number"),
                            a.jazzcash.number,
                            (value) => set("jazzcash", "number", value),
                            "number-pad",
                            "ltr",
                        )}
                    </View>

                    <View style={s.card}>
                        <Text style={s.h}>📱 Easypaisa</Text>

                        {field(
                            t("admin.payments.accountTitle"),
                            a.easypaisa.title,
                            (value) => set("easypaisa", "title", value),
                        )}

                        {field(
                            t("admin.payments.number"),
                            a.easypaisa.number,
                            (value) => set("easypaisa", "number", value),
                            "number-pad",
                            "ltr",
                        )}
                    </View>

                    <View style={s.card}>
                        <Text style={s.h}>🏦 Bank</Text>

                        {field(
                            t("admin.payments.bankName"),
                            a.bank.bankName,
                            (value) => set("bank", "bankName", value),
                        )}

                        {field(
                            t("admin.payments.accountTitle"),
                            a.bank.title,
                            (value) => set("bank", "title", value),
                        )}

                        {field(
                            t("admin.payments.accountNumber"),
                            a.bank.account,
                            (value) => set("bank", "account", value),
                            "default",
                            "ltr",
                        )}

                        {field(
                            t("admin.payments.iban"),
                            a.bank.iban,
                            (value) => set("bank", "iban", value),
                            "default",
                            "ltr",
                        )}
                    </View>

                    <View style={s.card}>
                        <Text
                            style={[
                                s.h,
                                {
                                    textAlign,
                                    writingDirection: textDirection,
                                },
                            ]}
                        >
                            📝 {t("admin.payments.note")}
                        </Text>

                        <TextInput
                            value={a.note}
                            onChangeText={(value) =>
                                setA((previous) => ({
                                    ...previous,
                                    note: value,
                                }))
                            }
                            placeholder={t("admin.payments.notePlaceholder")}
                            multiline
                            style={[
                                s.input,
                                {
                                    minHeight: 60,
                                    textAlignVertical: "top",
                                    textAlign,
                                    writingDirection: textDirection,
                                },
                            ]}
                        />
                    </View>

                    <TouchableOpacity
                        style={s.save}
                        onPress={save}
                        disabled={saving}
                    >
                        {saving ? (
                            <ActivityIndicator color="#fff" />
                        ) : (
                            <>
                                <Ionicons
                                    name="save"
                                    size={18}
                                    color="#fff"
                                />
                                <Text style={s.saveT}>
                                    {t("admin.payments.save")}
                                </Text>
                            </>
                        )}
                    </TouchableOpacity>
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#F8FAFC" },
    center: { flex: 1, justifyContent: "center", alignItems: "center" },
    header: {
        backgroundColor: "#4F46E5",
        paddingTop: 60,
        paddingBottom: 24,
        paddingHorizontal: 20,
        borderBottomLeftRadius: 28,
        borderBottomRightRadius: 28,
    },
    title: { color: "#fff", fontSize: 24, fontWeight: "800" },
    sub: { color: "#E0E7FF", marginTop: 6, lineHeight: 19 },
    body: { padding: 16 },
    card: {
        backgroundColor: "#fff",
        borderRadius: 16,
        padding: 16,
        marginBottom: 14,
        elevation: 2,
    },
    h: {
        fontSize: 16,
        fontWeight: "800",
        color: "#0F172A",
        marginBottom: 4,
    },
    label: {
        color: "#334155",
        fontWeight: "700",
        marginTop: 10,
        marginBottom: 6,
    },
    input: {
        borderWidth: 1,
        borderColor: "#E2E8F0",
        borderRadius: 10,
        padding: 12,
        backgroundColor: "#fff",
        color: "#111827",
    },
    save: {
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#16A34A",
        height: 52,
        borderRadius: 14,
        marginTop: 6,
    },
    saveT: { color: "#fff", fontWeight: "800", marginLeft: 8 },
});