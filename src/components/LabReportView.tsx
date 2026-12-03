
import DocShareCard from "@/src/components/DocShareCard";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { labReportHtml } from "@/src/utils/docExport";
import { getHospital } from "@/src/utils/labService";
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

const flagColor = (f: string) =>
    f === "High" ? "#DC2626" : "#D97706";

const fmt = (value: any, isUrdu: boolean) =>
    value?.seconds
        ? new Date(value.seconds * 1000).toLocaleString(
            isUrdu ? "ur-PK" : "en-PK",
        )
        : "-";

export default function LabReportView({ order }: { order: any }) {
    const [hospital, setHospital] = useState<any>({
        name: "",
        address: "",
        phone: "",
    });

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

    useEffect(() => {
        getHospital().then(setHospital).catch(() => { });
    }, []);

    const ready =
        order.status === "Report Ready" ||
        order.status === "Delivered";

    const statusText =
        order.status === "Report Ready"
            ? t("labReportView.reportReady")
            : order.status === "Delivered"
                ? t("labReportView.delivered")
                : t("labReportView.pending");

    return (
        <View>
            {ready && (
                <DocShareCard
                    icon="flask"
                    title={t("labReportView.title")}
                    subtitle={order.orderNo}
                    fileName={`Lab_Report_${order.orderNo || order.id}`}
                    build={() => labReportHtml(order)}
                />
            )}

            <View style={s.card}>
                {!!hospital.name && (
                    <Text style={[s.hosp, textDirection]}>
                        {hospital.name}
                    </Text>
                )}

                {!!hospital.address && (
                    <Text style={[s.hsub, textDirection]}>
                        {hospital.address}
                    </Text>
                )}

                {!!hospital.phone && (
                    <Text style={[s.hsub, textDirection]}>
                        {t("labReportView.phone")}: {hospital.phone}
                    </Text>
                )}

                <Text style={[s.title, textDirection]}>
                    {t("labReportView.reportHeading")}
                </Text>

                <View style={s.grid}>
                    <Text style={[s.k, textDirection]}>
                        {t("labReportView.patient")}
                    </Text>
                    <Text style={[s.v, textDirection]}>
                        {order.patientName}
                    </Text>

                    <Text style={[s.k, textDirection]}>
                        {t("labReportView.patientId")}
                    </Text>
                    <Text style={[s.v, textDirection]}>
                        {order.patientId}
                    </Text>

                    <Text style={[s.k, textDirection]}>
                        {t("labReportView.ageGender")}
                    </Text>
                    <Text style={[s.v, textDirection]}>
                        {order.age} / {order.gender}
                    </Text>

                    <Text style={[s.k, textDirection]}>
                        {t("labReportView.orderNo")}
                    </Text>
                    <Text style={[s.v, textDirection]}>
                        {order.orderNo}
                    </Text>

                    <Text style={[s.k, textDirection]}>
                        {t("labReportView.referredBy")}
                    </Text>
                    <Text style={[s.v, textDirection]}>
                        {order.doctorName
                            ? `Dr. ${order.doctorName}`
                            : t("labReportView.self")}
                    </Text>

                    <Text style={[s.k, textDirection]}>
                        {t("labReportView.reported")}
                    </Text>
                    <Text style={[s.v, textDirection]}>
                        {ready
                            ? fmt(order.readyAt, isUrdu)
                            : statusText}
                    </Text>
                </View>
            </View>

            {!ready && (
                <View style={s.card}>
                    <View
                        style={{
                            flexDirection: rowDirection,
                            alignItems: "center",
                        }}
                    >
                        <Ionicons
                            name="hourglass-outline"
                            size={20}
                            color="#D97706"
                        />

                        <Text
                            style={[
                                {
                                    marginLeft: isUrdu ? 0 : 8,
                                    marginRight: isUrdu ? 8 : 0,
                                    fontWeight: "700",
                                },
                                textDirection,
                            ]}
                        >
                            {t("labReportView.notReady")}
                        </Text>
                    </View>

                    <Text style={[s.hsub, textDirection]}>
                        {t("labReportView.waitMessage")}
                    </Text>

                    {(order.tests || []).map(
                        (test: any, i: number) => (
                            <Text
                                key={i}
                                style={[
                                    { marginTop: 6 },
                                    textDirection,
                                ]}
                            >
                                • {test.name}
                            </Text>
                        ),
                    )}
                </View>
            )}

            {ready &&
                (order.tests || []).map(
                    (test: any, ti: number) => (
                        <View key={ti} style={s.card}>
                            <Text style={[s.test, textDirection]}>
                                {test.name}
                            </Text>

                            <View
                                style={[
                                    s.tr,
                                    s.th,
                                    { flexDirection: rowDirection },
                                ]}
                            >
                                <Text
                                    style={[
                                        s.c1,
                                        s.thT,
                                        textDirection,
                                    ]}
                                >
                                    {t("labReportView.parameter")}
                                </Text>

                                <Text
                                    style={[
                                        s.c2,
                                        s.thT,
                                        textDirection,
                                    ]}
                                >
                                    {t("labReportView.result")}
                                </Text>

                                <Text
                                    style={[
                                        s.c3,
                                        s.thT,
                                        textDirection,
                                    ]}
                                >
                                    {t("labReportView.unit")}
                                </Text>

                                <Text
                                    style={[
                                        s.c4,
                                        s.thT,
                                        textDirection,
                                    ]}
                                >
                                    {t("labReportView.normal")}
                                </Text>
                            </View>

                            {(test.parameters || []).map(
                                (p: any, pi: number) => {
                                    const abnormal =
                                        p.flag === "High" ||
                                        p.flag === "Low";

                                    return (
                                        <View
                                            key={pi}
                                            style={[
                                                s.tr,
                                                {
                                                    flexDirection:
                                                        rowDirection,
                                                },
                                            ]}
                                        >
                                            <Text
                                                style={[
                                                    s.c1,
                                                    textDirection,
                                                ]}
                                            >
                                                {p.name}
                                            </Text>

                                            <Text
                                                style={[
                                                    s.c2,
                                                    textDirection,
                                                    abnormal && {
                                                        color: flagColor(
                                                            p.flag,
                                                        ),
                                                        fontWeight: "800",
                                                    },
                                                ]}
                                            >
                                                {p.value}
                                                {abnormal
                                                    ? p.flag === "High"
                                                        ? " ▲"
                                                        : " ▼"
                                                    : ""}
                                            </Text>

                                            <Text
                                                style={[
                                                    s.c3,
                                                    textDirection,
                                                ]}
                                            >
                                                {p.unit}
                                            </Text>

                                            <Text
                                                style={[
                                                    s.c4,
                                                    textDirection,
                                                ]}
                                            >
                                                {p.low != null ||
                                                    p.high != null
                                                    ? `${p.low ?? ""}-${p.high ?? ""}`
                                                    : "-"}
                                            </Text>
                                        </View>
                                    );
                                },
                            )}
                        </View>
                    ),
                )}

            {ready && !!order.remarks && (
                <View style={s.card}>
                    <Text style={[s.test, textDirection]}>
                        {t("labReportView.remarks")}
                    </Text>

                    <Text style={textDirection}>
                        {order.remarks}
                    </Text>
                </View>
            )}

            {ready && (
                <Text
                    style={[
                        s.hsub,
                        {
                            textAlign: "center",
                            marginTop: 14,
                        },
                    ]}
                >
                    {t("labReportView.computerGenerated")}
                    {order.technicianName
                        ? ` ${t("labReportView.lab")}: ${order.technicianName}`
                        : ""}
                </Text>
            )}
        </View>
    );
}

const s = StyleSheet.create({
    card: {
        backgroundColor: "#fff",
        marginHorizontal: 15,
        marginTop: 14,
        borderRadius: 15,
        padding: 15,
        elevation: 3,
    },
    hosp: {
        textAlign: "center",
        fontSize: 20,
        fontWeight: "800",
        color: "#0F172A",
    },
    hsub: {
        textAlign: "center",
        color: "#64748B",
        fontSize: 12,
        marginTop: 3,
    },
    title: {
        textAlign: "center",
        fontWeight: "800",
        letterSpacing: 2,
        color: "#0D9488",
        marginVertical: 12,
    },
    grid: {
        flexDirection: "row",
        flexWrap: "wrap",
    },
    k: {
        width: "35%",
        color: "#64748B",
        fontSize: 13,
        paddingVertical: 4,
    },
    v: {
        width: "65%",
        fontWeight: "700",
        fontSize: 13,
        paddingVertical: 4,
    },
    test: {
        fontSize: 16,
        fontWeight: "800",
        marginBottom: 8,
        color: "#0D9488",
    },
    tr: {
        flexDirection: "row",
        paddingVertical: 8,
        borderTopWidth: 1,
        borderTopColor: "#F1F5F9",
    },
    th: {
        backgroundColor: "#F1F5F9",
        borderTopWidth: 0,
        borderRadius: 6,
    },
    thT: {
        fontWeight: "800",
        fontSize: 12,
    },
    c1: {
        flex: 3,
        fontSize: 13,
        paddingLeft: 4,
    },
    c2: {
        flex: 2,
        fontSize: 13,
        fontWeight: "700",
    },
    c3: {
        flex: 1.5,
        fontSize: 12,
        color: "#64748B",
    },
    c4: {
        flex: 2,
        fontSize: 12,
        color: "#64748B",
    },
});
