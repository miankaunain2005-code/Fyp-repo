
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import {
    copyText,
    EMPTY_ACCOUNTS,
    getPaymentAccounts,
    PayAccounts,
} from "@/src/utils/paymentService";
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Modal,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

export type PayInput = {
    method: "cash" | "online";
    gateway: string;
    tid: string;
    sender: string;
};

type Props = {
    visible: boolean;
    onClose: () => void;
    amount: number;
    title?: string;
    allowCash?: boolean;
    counter?: boolean;
    onConfirm: (p: PayInput) => Promise<boolean | void> | boolean | void;
};

const GATEWAYS = ["JazzCash", "Easypaisa", "Bank"];

export default function PaymentSheet({
    visible,
    onClose,
    amount,
    title,
    allowCash = true,
    counter = false,
    onConfirm,
}: Props) {
    const { t } = useTranslation();
    const { isUrdu } = useLanguage();

    const textDirection = isUrdu
        ? {
            writingDirection: "rtl" as const,
            textAlign: "right" as const,
        }
        : {};

    const rowDirection = isUrdu
        ? ("row-reverse" as const)
        : ("row" as const);

    const [method, setMethod] = useState<"cash" | "online">(
        allowCash ? "cash" : "online",
    );
    const [gateway, setGateway] = useState("JazzCash");
    const [tid, setTid] = useState("");
    const [sender, setSender] = useState("");
    const [acc, setAcc] = useState<PayAccounts>(EMPTY_ACCOUNTS);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        if (visible) {
            getPaymentAccounts().then(setAcc);
        }
    }, [visible]);

    const rows: [string, string][] =
        gateway === "JazzCash"
            ? [
                ["Account Title", acc.jazzcash.title],
                ["JazzCash Number", acc.jazzcash.number],
            ]
            : gateway === "Easypaisa"
                ? [
                    ["Account Title", acc.easypaisa.title],
                    ["Easypaisa Number", acc.easypaisa.number],
                ]
                : [
                    ["Bank", acc.bank.bankName],
                    ["Account Title", acc.bank.title],
                    ["Account No", acc.bank.account],
                    ["IBAN", acc.bank.iban],
                ];

    const shown = rows.filter((r) => r[1]);

    const gatewayLabel = (value: string) => {
        if (value === "Account Title") return t("payment.accountTitle");
        if (value === "JazzCash Number") return t("payment.jazzcashNumber");
        if (value === "Easypaisa Number") return t("payment.easypaisaNumber");
        if (value === "Bank") return t("payment.bank");
        if (value === "Account No") return t("payment.accountNumber");
        if (value === "IBAN") return t("payment.iban");
        return value;
    };

    const confirm = async () => {
        if (method === "online") {
            if (tid.trim().length < 6) {
                return Alert.alert(
                    t("payment.tid"),
                    t("payment.invalidTid"),
                );
            }

            if (sender.trim().length < 4) {
                return Alert.alert(
                    t("payment.sender"),
                    t("payment.senderRequired"),
                );
            }
        }

        setBusy(true);

        try {
            const ok = await onConfirm({
                method,
                gateway,
                tid: tid.trim(),
                sender: sender.trim(),
            });

            if (ok !== false) {
                setTid("");
                setSender("");
            }
        } finally {
            setBusy(false);
        }
    };

    const btnText = counter
        ? method === "cash"
            ? t("payment.cashReceived")
            : t("payment.paymentReceived")
        : method === "cash"
            ? t("payment.confirmCash")
            : t("payment.submitPayment");

    return (
        <Modal
            visible={visible}
            transparent
            animationType="slide"
            onRequestClose={onClose}
        >
            <KeyboardAvoidingView
                style={s.overlay}
                behavior={Platform.OS === "ios" ? "padding" : undefined}
            >
                <View style={s.sheet}>
                    <ScrollView
                        keyboardShouldPersistTaps="handled"
                        showsVerticalScrollIndicator={false}
                    >
                        <View
                            style={[
                                s.head,
                                { flexDirection: rowDirection },
                            ]}
                        >
                            <Text style={[s.title, textDirection]}>
                                {title || t("payment.title")}
                            </Text>

                            <TouchableOpacity onPress={onClose}>
                                <Ionicons
                                    name="close"
                                    size={26}
                                    color="#64748B"
                                />
                            </TouchableOpacity>
                        </View>

                        <View style={s.amountBox}>
                            <Text style={[s.amountL, textDirection]}>
                                {t("payment.amount")}
                            </Text>

                            <Text style={s.amount}>Rs {amount}</Text>
                        </View>

                        {allowCash && (
                            <View
                                style={[
                                    s.tabs,
                                    { flexDirection: rowDirection },
                                ]}
                            >
                                {(["cash", "online"] as const).map((k) => (
                                    <TouchableOpacity
                                        key={k}
                                        style={[
                                            s.tab,
                                            method === k && s.tabOn,
                                        ]}
                                        onPress={() => setMethod(k)}
                                    >
                                        <Text
                                            style={[
                                                s.tabT,
                                                method === k && {
                                                    color: "#fff",
                                                },
                                            ]}
                                        >
                                            {k === "cash"
                                                ? `💵 ${t("payment.cash")}`
                                                : `📲 ${t("payment.online")}`}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        )}

                        {method === "cash" ? (
                            <Text style={[s.help, textDirection]}>
                                {counter
                                    ? t("payment.counterCashHelp")
                                    : t("payment.receptionCashHelp")}
                            </Text>
                        ) : (
                            <>
                                <Text style={[s.label, textDirection]}>
                                    {t("payment.payUsing")}
                                </Text>

                                <View
                                    style={[
                                        s.chips,
                                        { flexDirection: rowDirection },
                                    ]}
                                >
                                    {GATEWAYS.map((g) => (
                                        <TouchableOpacity
                                            key={g}
                                            style={[
                                                s.chip,
                                                gateway === g && s.chipOn,
                                            ]}
                                            onPress={() => setGateway(g)}
                                        >
                                            <Text
                                                style={[
                                                    s.chipT,
                                                    gateway === g && {
                                                        color: "#fff",
                                                    },
                                                ]}
                                            >
                                                {g}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>

                                <View style={s.accBox}>
                                    {shown.length === 0 ? (
                                        <Text
                                            style={[
                                                {
                                                    color: "#B45309",
                                                },
                                                textDirection,
                                            ]}
                                        >
                                            {t("payment.noAccount")}
                                        </Text>
                                    ) : (
                                        shown.map(([k, v]) => (
                                            <View
                                                key={k}
                                                style={[
                                                    s.accRow,
                                                    {
                                                        flexDirection:
                                                            rowDirection,
                                                    },
                                                ]}
                                            >
                                                <View
                                                    style={{
                                                        flex: 1,
                                                    }}
                                                >
                                                    <Text
                                                        style={[
                                                            s.accK,
                                                            textDirection,
                                                        ]}
                                                    >
                                                        {gatewayLabel(k)}
                                                    </Text>

                                                    <Text
                                                        style={s.accV}
                                                        selectable
                                                    >
                                                        {v}
                                                    </Text>
                                                </View>

                                                <TouchableOpacity
                                                    style={[
                                                        s.copy,
                                                        {
                                                            flexDirection:
                                                                rowDirection,
                                                        },
                                                    ]}
                                                    onPress={() =>
                                                        copyText(
                                                            v,
                                                            `${gatewayLabel(k)} ${t("payment.copied")}`,
                                                        )
                                                    }
                                                >
                                                    <Ionicons
                                                        name="copy-outline"
                                                        size={16}
                                                        color="#0D9488"
                                                    />

                                                    <Text
                                                        style={[
                                                            s.copyT,
                                                            {
                                                                marginLeft:
                                                                    isUrdu
                                                                        ? 0
                                                                        : 4,
                                                                marginRight:
                                                                    isUrdu
                                                                        ? 4
                                                                        : 0,
                                                            },
                                                        ]}
                                                    >
                                                        {t("payment.copy")}
                                                    </Text>
                                                </TouchableOpacity>
                                            </View>
                                        ))
                                    )}

                                    <TouchableOpacity
                                        style={[
                                            s.copyAmt,
                                            {
                                                alignSelf: isUrdu
                                                    ? "flex-end"
                                                    : "flex-start",
                                            },
                                        ]}
                                        onPress={() =>
                                            copyText(
                                                String(amount),
                                                t("payment.amountCopied"),
                                            )
                                        }
                                    >
                                        <Text
                                            style={[
                                                s.copyT,
                                                textDirection,
                                            ]}
                                        >
                                            {t("payment.copyAmount")}: Rs{" "}
                                            {amount}
                                        </Text>
                                    </TouchableOpacity>

                                    {!!acc.note && (
                                        <Text
                                            style={[
                                                s.note,
                                                textDirection,
                                            ]}
                                        >
                                            {acc.note}
                                        </Text>
                                    )}
                                </View>

                                <Text style={[s.help, textDirection]}>
                                    {counter
                                        ? t("payment.counterOnlineHelp")
                                        : t("payment.onlineHelp").replace(
                                            "{amount}",
                                            String(amount),
                                        )}
                                </Text>

                                <Text style={[s.label, textDirection]}>
                                    {t("payment.transactionId")}
                                </Text>

                                <TextInput
                                    value={tid}
                                    onChangeText={setTid}
                                    autoCapitalize="characters"
                                    placeholder="e.g. 12345678901"
                                    placeholderTextColor="#94A3B8"
                                    style={[
                                        s.input,
                                        {
                                            textAlign: "left",
                                            writingDirection: "ltr",
                                        },
                                    ]}
                                />

                                <Text style={[s.label, textDirection]}>
                                    {counter
                                        ? t("payment.patientAccount")
                                        : t("payment.senderAccount")}
                                </Text>

                                <TextInput
                                    value={sender}
                                    onChangeText={setSender}
                                    placeholder="03XXXXXXXXX"
                                    placeholderTextColor="#94A3B8"
                                    keyboardType="phone-pad"
                                    style={[
                                        s.input,
                                        {
                                            textAlign: "left",
                                            writingDirection: "ltr",
                                        },
                                    ]}
                                />
                            </>
                        )}

                        <TouchableOpacity
                            style={s.confirm}
                            onPress={confirm}
                            disabled={busy}
                        >
                            {busy ? (
                                <ActivityIndicator color="#fff" />
                            ) : (
                                <Text style={s.confirmT}>
                                    {btnText}
                                </Text>
                            )}
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={onClose}
                            style={{
                                alignItems: "center",
                                padding: 14,
                            }}
                        >
                            <Text
                                style={{
                                    color: "#64748B",
                                    fontWeight: "700",
                                }}
                            >
                                {t("payment.cancel")}
                            </Text>
                        </TouchableOpacity>
                    </ScrollView>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
}

const s = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.5)",
        justifyContent: "flex-end",
    },
    sheet: {
        backgroundColor: "#fff",
        borderTopLeftRadius: 25,
        borderTopRightRadius: 25,
        padding: 20,
        maxHeight: "92%",
    },
    head: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    title: {
        fontSize: 20,
        fontWeight: "800",
        color: "#0F172A",
        flex: 1,
    },
    amountBox: {
        backgroundColor: "#F0FDFA",
        borderRadius: 14,
        padding: 14,
        marginTop: 14,
        alignItems: "center",
    },
    amountL: {
        color: "#64748B",
        fontSize: 12,
        fontWeight: "700",
    },
    amount: {
        fontSize: 28,
        fontWeight: "800",
        color: "#0D9488",
    },
    tabs: {
        flexDirection: "row",
        backgroundColor: "#E2E8F0",
        borderRadius: 14,
        padding: 4,
        marginTop: 14,
    },
    tab: {
        flex: 1,
        paddingVertical: 10,
        borderRadius: 11,
        alignItems: "center",
    },
    tabOn: {
        backgroundColor: "#0D9488",
    },
    tabT: {
        color: "#64748B",
        fontWeight: "700",
    },
    help: {
        color: "#64748B",
        marginTop: 12,
        lineHeight: 20,
        fontSize: 13,
    },
    label: {
        color: "#334155",
        fontWeight: "700",
        marginTop: 14,
        marginBottom: 6,
    },
    chips: {
        flexDirection: "row",
        gap: 8,
    },
    chip: {
        paddingHorizontal: 16,
        paddingVertical: 9,
        borderRadius: 20,
        backgroundColor: "#F1F5F9",
    },
    chipOn: {
        backgroundColor: "#0D9488",
    },
    chipT: {
        color: "#475569",
        fontWeight: "700",
        fontSize: 13,
    },
    accBox: {
        backgroundColor: "#F8FAFC",
        borderRadius: 14,
        padding: 12,
        marginTop: 12,
        borderWidth: 1,
        borderColor: "#E2E8F0",
    },
    accRow: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderBottomColor: "#F1F5F9",
    },
    accK: {
        color: "#64748B",
        fontSize: 11,
        fontWeight: "700",
    },
    accV: {
        color: "#0F172A",
        fontSize: 16,
        fontWeight: "800",
        marginTop: 2,
    },
    copy: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#CCFBF1",
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 10,
    },
    copyT: {
        color: "#0D9488",
        fontWeight: "800",
        fontSize: 12,
        marginLeft: 4,
    },
    copyAmt: {
        alignSelf: "flex-start",
        marginTop: 10,
    },
    note: {
        color: "#B45309",
        fontSize: 12,
        marginTop: 8,
    },
    input: {
        borderWidth: 1,
        borderColor: "#E2E8F0",
        borderRadius: 12,
        padding: 12,
        backgroundColor: "#fff",
    },
    confirm: {
        backgroundColor: "#16A34A",
        height: 52,
        borderRadius: 13,
        justifyContent: "center",
        alignItems: "center",
        marginTop: 20,
    },
    confirmT: {
        color: "#fff",
        fontWeight: "800",
        fontSize: 16,
    },
});
