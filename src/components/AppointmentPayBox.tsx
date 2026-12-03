
import PaymentSheet, { PayInput } from "@/src/components/PaymentSheet";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import {
    apptPayLabel,
    markAppointmentCashReceived,
    resubmitAppointmentPayment,
    switchAppointmentToCash,
} from "@/src/utils/paymentService";
import React, { useState } from "react";
import { Alert, Text, TouchableOpacity, View } from "react-native";

export default function AppointmentPayBox({
    a,
    viewer,
}: {
    a: any;
    viewer: "patient" | "reception" | "doctor";
}) {
    const { user, profile } = useAuth();
    const { t } = useTranslation();
    const { isUrdu } = useLanguage();
    const [sheet, setSheet] = useState(false);

    const textDirection = isUrdu
        ? {
            writingDirection: "rtl" as const,
            textAlign: "right" as const,
        }
        : {};

    const rowDirection = isUrdu ? "row-reverse" as const : "row" as const;

    const st = apptPayLabel(a);
    if (!st) return null;

    const translateStatus = (label: string) => {
        const statuses: Record<string, string> = {
            Paid: t("appointmentPay.paid"),
            Unpaid: t("appointmentPay.unpaid"),
            Rejected: t("appointmentPay.rejected"),
            "Pending Verification": t("appointmentPay.pendingVerification"),
        };

        return statuses[label] || label;
    };

    const me = {
        uid: user?.uid || "",
        name: profile?.name || user?.email?.split("@")[0] || "Staff",
        role: profile?.role || "reception",
    };

    const cash = () =>
        Alert.alert(
            t("appointmentPay.cashReceived"),
            t("appointmentPay.cashConfirmation").replace(
                "{amount}",
                String(a.fee)
            ),
            [
                { text: t("appointmentPay.no"), style: "cancel" },
                {
                    text: t("appointmentPay.yes"),
                    onPress: async () => {
                        try {
                            await markAppointmentCashReceived(a, me);
                        } catch (e) {
                            console.log(e);
                            Alert.alert(
                                t("appointmentPay.error"),
                                t("appointmentPay.updateFailed")
                            );
                        }
                    },
                },
            ]
        );

    const toCash = () =>
        Alert.alert(
            t("appointmentPay.switchToCash"),
            t("appointmentPay.cashAtReception"),
            [
                { text: t("appointmentPay.no"), style: "cancel" },
                {
                    text: t("appointmentPay.yes"),
                    onPress: async () => {
                        try {
                            await switchAppointmentToCash(a.id);
                        } catch (e) {
                            console.log(e);
                            Alert.alert(
                                t("appointmentPay.error"),
                                t("appointmentPay.updateFailed")
                            );
                        }
                    },
                },
            ]
        );

    const resubmit = async (p: PayInput) => {
        try {
            await resubmitAppointmentPayment(
                a,
                {
                    gateway: p.gateway,
                    tid: p.tid,
                    sender: p.sender,
                },
                me.uid
            );

            setSheet(false);
            return true;
        } catch (e: any) {
            const m = String(e?.message || "");

            Alert.alert(
                t("appointmentPay.payment"),
                m.includes("TID")
                    ? m
                    : t("appointmentPay.submitFailed")
            );

            return false;
        }
    };

    const btn = (
        bg: string,
        fg: string,
        text: string,
        onPress: () => void,
        border?: string
    ) => (
        <TouchableOpacity
            onPress={onPress}
            style={{
                flex: 1,
                height: 40,
                borderRadius: 10,
                backgroundColor: bg,
                borderWidth: border ? 1.5 : 0,
                borderColor: border,
                justifyContent: "center",
                alignItems: "center",
            }}
        >
            <Text
                style={[
                    {
                        color: fg,
                        fontWeight: "800",
                        fontSize: 12,
                    },
                    textDirection,
                ]}
            >
                {text}
            </Text>
        </TouchableOpacity>
    );

    return (
        <View
            style={{
                marginTop: 10,
                paddingTop: 10,
                borderTopWidth: 1,
                borderTopColor: "#F1F5F9",
            }}
        >
            <View
                style={{
                    flexDirection: rowDirection,
                    alignItems: "center",
                    justifyContent: "space-between",
                }}
            >
                <View
                    style={{
                        backgroundColor: st.bg,
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 12,
                    }}
                >
                    <Text
                        style={{
                            color: st.fg,
                            fontWeight: "800",
                            fontSize: 11,
                            writingDirection: isUrdu ? "rtl" : "ltr",
                        }}
                    >
                        💳 {translateStatus(st.label)}
                    </Text>
                </View>

                {Number(a.fee) > 0 && (
                    <Text
                        style={{
                            color: "#0F172A",
                            fontWeight: "800",
                            writingDirection: "ltr",
                            textAlign: isUrdu ? "left" : "right",
                        }}
                    >
                        Rs {a.fee}
                        {a.paymentGateway
                            ? ` • ${a.paymentGateway}`
                            : a.paymentMethod === "cash"
                                ? ` • ${t("appointmentPay.cash")}`
                                : ""}
                    </Text>
                )}
            </View>

            {!!a.paymentVerifiedByName &&
                (a.paymentStatus === "Paid" ||
                    a.paymentStatus === "Rejected") && (
                    <Text
                        style={[
                            {
                                color: "#334155",
                                marginTop: 6,
                                fontSize: 12,
                                fontWeight: "700",
                            },
                            textDirection,
                        ]}
                    >
                        {a.paymentStatus === "Paid"
                            ? t("appointmentPay.verifiedBy")
                            : t("appointmentPay.rejectedBy")}
                        : {a.paymentVerifiedByName}
                        {a.paymentVerifiedByRole
                            ? ` (${a.paymentVerifiedByRole})`
                            : ""}
                    </Text>
                )}

            {a.paymentStatus === "Rejected" &&
                !!a.paymentRejectReason && (
                    <Text
                        style={[
                            {
                                color: "#B91C1C",
                                marginTop: 6,
                                fontSize: 12,
                            },
                            textDirection,
                        ]}
                    >
                        {t("appointmentPay.reason")}: {a.paymentRejectReason}
                    </Text>
                )}

            {viewer === "patient" &&
                a.paymentStatus === "Rejected" && (
                    <View
                        style={{
                            flexDirection: rowDirection,
                            gap: 8,
                            marginTop: 10,
                        }}
                    >
                        {btn(
                            "#0D9488",
                            "#fff",
                            t("appointmentPay.resubmitTid"),
                            () => setSheet(true)
                        )}

                        {btn(
                            "#fff",
                            "#0D9488",
                            t("appointmentPay.switchToCash"),
                            toCash,
                            "#0D9488"
                        )}
                    </View>
                )}

            {viewer === "reception" &&
                a.paymentStatus === "Unpaid" && (
                    <View
                        style={{
                            flexDirection: rowDirection,
                            marginTop: 10,
                        }}
                    >
                        {btn(
                            "#16A34A",
                            "#fff",
                            t("appointmentPay.cashReceived"),
                            cash
                        )}
                    </View>
                )}

            {viewer === "reception" &&
                a.paymentStatus === "Pending Verification" && (
                    <Text
                        style={[
                            {
                                color: "#1D4ED8",
                                marginTop: 6,
                                fontSize: 12,
                            },
                            textDirection,
                        ]}
                    >
                        <Text style={{ writingDirection: "ltr" }}>
                            TID {a.paymentTxnId}
                        </Text>
                        {" — "}
                        {t("appointmentPay.verifyInAlerts")}
                    </Text>
                )}

            {viewer === "patient" &&
                a.paymentStatus === "Pending Verification" && (
                    <Text
                        style={[
                            {
                                color: "#1D4ED8",
                                marginTop: 6,
                                fontSize: 12,
                            },
                            textDirection,
                        ]}
                    >
                        {t("appointmentPay.receptionChecking")}
                    </Text>
                )}

            {viewer === "patient" && (
                <PaymentSheet
                    visible={sheet}
                    onClose={() => setSheet(false)}
                    amount={Number(a.fee || 0)}
                    title={t("appointmentPay.retryPayment")}
                    allowCash={false}
                    onConfirm={resubmit}
                />
            )}
        </View>
    );
}
