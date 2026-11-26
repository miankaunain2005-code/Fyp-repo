import PaymentSheet, { PayInput } from "@/src/components/PaymentSheet";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import {
    canPayOnline,
    orderAmount,
    orderPayLabel,
    submitPaymentForOrder,
} from "@/src/utils/orderPayment";
import { assertTidFree, normalizeTid } from "@/src/utils/paymentService";
import React, { useState } from "react";
import { Alert, Text, TouchableOpacity, View } from "react-native";
import { COLORS, RADIUS } from "../constants/theme";

export default function OrderPayBox({ order }: { order: any }) {
    const { user } = useAuth();
    const { t } = useTranslation();
    const { isUrdu } = useLanguage();

    const [sheet, setSheet] = useState(false);

    const rtl = isUrdu
        ? { writingDirection: "rtl" as const, textAlign: "right" as const }
        : {};

    const st = orderPayLabel(order);
    if (!st) return null;

    const amount = orderAmount(order);

    const getPaymentLabel = () => {
        switch (order.paymentStatus) {
            case "Paid":
                return t("appointmentPay.paid");
            case "Rejected":
                return t("appointmentPay.rejected");
            case "Pending Verification":
                return t("appointmentPay.pendingVerification");
            case "Unpaid":
                return t("appointmentPay.unpaid");
            default:
                return st.label;
        }
    };

    const submit = async (p: PayInput) => {
        try {
            await assertTidFree(normalizeTid(p.tid));

            await submitPaymentForOrder(
                order,
                {
                    tid: p.tid,
                    sender: p.sender,
                    method: p.gateway,
                },
                user?.uid || "",
            );

            setSheet(false);

            Alert.alert(
                t("orderPay.sentTitle"),
                t("orderPay.sentMessage"),
            );

            return true;
        } catch (e: any) {
            const m = String(e?.message || "");

            Alert.alert(
                t("orderPay.paymentError"),
                m.includes("TID") ? m : t("orderPay.submitFailed"),
            );

            return false;
        }
    };

    return (
        <View
            style={{
                width: "100%",
                backgroundColor: COLORS.surface,
                borderRadius: RADIUS.lg,
                borderWidth: 1,
                borderColor: COLORS.border,
                padding: 18,
                marginTop: 18,
                elevation: 3,
            }}
        >
            <Text
                style={[
                    {
                        fontSize: 18,
                        fontWeight: "800",
                        color: "#111827",
                        marginBottom: 10,
                    },
                    rtl,
                ]}
            >
                💳 {t("orderPay.payment")}
            </Text>

            <Text style={[{ fontWeight: "700", color: "#0F172A" }, rtl]}>
                {order.paymentMethod === "cod"
                    ? t("orderPay.cashOnDelivery")
                    : `${t("orderPay.online")}${order.paymentGateway ? " • " + order.paymentGateway : ""}`}
            </Text>

            <View
                style={{
                    alignSelf: "flex-start",
                    backgroundColor: st.bg,
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 14,
                    marginTop: 8,
                }}
            >
                <Text
                    style={{
                        color: st.fg,
                        fontWeight: "800",
                        fontSize: 12,
                    }}
                >
                    {getPaymentLabel()}
                </Text>
            </View>

            {order.paymentMethod === "cod" && order.paymentStatus !== "Paid" && (
                <Text style={[{ color: "#64748B", marginTop: 8 }, rtl]}>
                    {t("orderPay.deliveryCash")}
                </Text>
            )}

            {order.paymentStatus === "Paid" && (
                <Text style={[{ color: "#15803D", marginTop: 8 }, rtl]}>
                    {t("orderPay.completed")}
                </Text>
            )}

            {!!order.paymentVerifiedByName && (
                <Text
                    style={[
                        {
                            color: "#334155",
                            marginTop: 4,
                            fontSize: 12,
                            fontWeight: "700",
                        },
                        rtl,
                    ]}
                >
                    {t("orderPay.verifiedBy")}: {order.paymentVerifiedByName}
                    {order.paymentVerifiedByRole
                        ? ` (${order.paymentVerifiedByRole})`
                        : ""}
                </Text>
            )}

            {order.paymentStatus === "Pending Verification" && (
                <Text style={[{ color: "#1D4ED8", marginTop: 8 }, rtl]}>
                    {t("orderPay.pendingMessage").replace(
                        "{tid}",
                        String(order.paymentTxnId || ""),
                    )}
                </Text>
            )}

            {order.paymentStatus === "Rejected" && !!order.paymentRejectReason && (
                <Text style={[{ color: "#B91C1C", marginTop: 8 }, rtl]}>
                    {t("orderPay.rejectedReason")}: {order.paymentRejectReason}
                </Text>
            )}

            {canPayOnline(order) && (
                <TouchableOpacity
                    style={{
                        backgroundColor: "#0D9488",
                        height: 50,
                        borderRadius: 12,
                        justifyContent: "center",
                        alignItems: "center",
                        marginTop: 14,
                    }}
                    onPress={() => setSheet(true)}
                >
                    <Text
                        style={{
                            color: "#fff",
                            fontWeight: "800",
                            fontSize: 15,
                        }}
                    >
                        {t("orderPay.payOnline").replace(
                            "{amount}",
                            String(amount),
                        )}
                    </Text>
                </TouchableOpacity>
            )}

            <PaymentSheet
                visible={sheet}
                onClose={() => setSheet(false)}
                amount={amount}
                title={t("orderPay.paymentTitle")}
                allowCash={false}
                onConfirm={submit}
            />
        </View>
    );
}