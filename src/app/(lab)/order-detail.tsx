
import DocShareCard from "@/src/components/DocShareCard";
import LabReportView from "@/src/components/LabReportView";
import { db } from "@/src/config/firebaseConfig";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { labBillHtml } from "@/src/utils/docExport";
import { computeFlag, getLabTests, orderTotal, toOrderTest } from "@/src/utils/labService";
import { notify } from "@/src/utils/notificationService";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { doc, onSnapshot, runTransaction, serverTimestamp, updateDoc } from "firebase/firestore";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    ActivityIndicator, Alert, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from "react-native";

const LOCK_MS = 90 * 1000;
const HEARTBEAT_MS = 30 * 1000;

const isFresh = (o: any) =>
    !!o?.lockedBy && Date.now() - (o.lockedAtMs || 0) < LOCK_MS;

export default function LabOrderDetail() {
    const { orderId } = useLocalSearchParams<{ orderId: string }>();
    const { user, profile } = useAuth();
    const { isUrdu } = useLanguage();
    const { t } = useTranslation();

    const rtlText = isUrdu
        ? { writingDirection: "rtl" as const, textAlign: "right" as const }
        : {};

    const [order, setOrder] = useState<any>(null);
    const [tests, setTests] = useState<any[]>([]);
    const [remarks, setRemarks] = useState("");
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [addOpen, setAddOpen] = useState(false);
    const [catalog, setCatalog] = useState<any[]>([]);
    const editing = useRef(false);
    const busy = useRef(false);
    const iHoldLock = useRef(false);

    const [fieldFor, setFieldFor] = useState<number | null>(null);
    const [fName, setFName] = useState("");
    const [fUnit, setFUnit] = useState("");
    const [fLow, setFLow] = useState("");
    const [fHigh, setFHigh] = useState("");
    const [fSave, setFSave] = useState(true);

    // Live order
    useEffect(() => {
        if (!orderId) return;

        const unsub = onSnapshot(
            doc(db, "labOrders", orderId),
            (snapshot) => {
                if (snapshot.exists()) {
                    const data: any = { id: snapshot.id, ...snapshot.data() };
                    setOrder(data);

                    if (!editing.current) {
                        setTests(data.tests || []);
                        setRemarks(data.remarks || "");
                    }
                }

                setLoading(false);
            },
            (error) => {
                console.log("[lab-detail]", error.code);
                setLoading(false);
            },
        );

        return () => unsub();
    }, [orderId]);

    // Lock handling
    useFocusEffect(
        useCallback(() => {
            if (!orderId || !user?.uid) return;

            const ref = doc(db, "labOrders", orderId);
            let timer: any;
            let mine = false;

            (async () => {
                try {
                    await runTransaction(db, async (txDb) => {
                        const snap = await txDb.get(ref);
                        if (!snap.exists()) return;

                        const data: any = snap.data();

                        if (
                            data.status === "Report Ready" ||
                            data.status === "Delivered"
                        ) return;

                        if (isFresh(data) && data.lockedBy !== user.uid) {
                            throw new Error(
                                "LOCKED:" +
                                (data.lockedByName || "Another technician"),
                            );
                        }

                        txDb.update(ref, {
                            lockedBy: user.uid,
                            lockedByName: profile?.name || "Lab",
                            lockedAtMs: Date.now(),
                        });

                        mine = true;
                    });

                    if (mine) {
                        iHoldLock.current = true;

                        timer = setInterval(() => {
                            updateDoc(ref, { lockedAtMs: Date.now() }).catch(() => { });
                        }, HEARTBEAT_MS);
                    }
                } catch (error: any) {
                    if (String(error?.message).startsWith("LOCKED:")) {
                        const technician = String(error.message).replace("LOCKED:", "");

                        Alert.alert(
                            t("lab.orderDetail.orderBusy"),
                            `${technician} ${t("lab.orderDetail.workingOnOrder")}`,
                        );
                    } else {
                        console.log("[lab-lock]", error);
                    }
                }
            })();

            return () => {
                if (timer) clearInterval(timer);

                if (mine || iHoldLock.current) {
                    iHoldLock.current = false;

                    updateDoc(ref, {
                        lockedBy: "",
                        lockedByName: "",
                        lockedAtMs: 0,
                    }).catch(() => { });
                }
            };
        }, [orderId, user?.uid, profile?.name, t]),
    );

    const locked =
        order?.status === "Report Ready" ||
        order?.status === "Delivered";

    const lockedByOther =
        !!order &&
        isFresh(order) &&
        order.lockedBy !== user?.uid &&
        !locked;

    const readOnly = locked || lockedByOther;
    const total = orderTotal(tests);

    const setValue = (ti: number, pi: number, value: string) => {
        editing.current = true;

        setTests((prev) =>
            prev.map((test, i) =>
                i !== ti
                    ? test
                    : {
                        ...test,
                        parameters: test.parameters.map((param: any, j: number) =>
                            j !== pi
                                ? param
                                : {
                                    ...param,
                                    value,
                                    flag: computeFlag(value, param.low, param.high),
                                },
                        ),
                    },
            ),
        );
    };

    const update = async (data: any) => {
        await updateDoc(doc(db, "labOrders", order.id), data);
    };

    const collectSample = async () => {
        try {
            await update({
                status: "Sample Collected",
                sampleAt: serverTimestamp(),
                collectedById: user?.uid || "",
                collectedByName: profile?.name || "Lab",
            });
        } catch {
            Alert.alert(
                t("lab.orderDetail.error"),
                t("lab.orderDetail.updateFailed"),
            );
        }
    };

    const openAdd = async () => {
        setCatalog(await getLabTests());
        setAddOpen(true);
    };

    const addTest = async (test: any) => {
        if (tests.some((item) => item.testId === test.id)) {
            Alert.alert(
                t("lab.orderDetail.alreadyAdded"),
                t("lab.orderDetail.testAlreadyAdded"),
            );
            return;
        }

        const next = [...tests, toOrderTest(test)];
        setTests(next);
        setAddOpen(false);

        try {
            await update({
                tests: next,
                total: orderTotal(next),
            });
        } catch {
            Alert.alert(
                t("lab.orderDetail.error"),
                t("lab.orderDetail.testAddFailed"),
            );
        }
    };

    const removeTest = async (index: number) => {
        const next = tests.filter((_, idx) => idx !== index);
        setTests(next);

        try {
            await update({
                tests: next,
                total: orderTotal(next),
            });
        } catch { }
    };

    const togglePaid = async () => {
        try {
            await update({ paid: !order.paid });
        } catch { }
    };

    const saveDraft = async () => {
        try {
            await update({
                tests,
                remarks,
                total,
                status: order.status === "Requested"
                    ? order.status
                    : "Processing",
                technicianId: user?.uid || "",
                technicianName: profile?.name || "Lab",
            });

            editing.current = false;

            Alert.alert(
                t("lab.orderDetail.saved"),
                t("lab.orderDetail.draftSaved"),
            );
        } catch {
            Alert.alert(
                t("lab.orderDetail.error"),
                t("lab.orderDetail.draftSaveFailed"),
            );
        }
    };

    const markReady = async () => {
        if (busy.current) return;

        if (
            order.status === "Report Ready" ||
            order.status === "Delivered"
        ) {
            Alert.alert(
                t("lab.orderDetail.alreadyReady"),
                t("lab.orderDetail.alreadyMarkedReady"),
            );
            return;
        }

        if (tests.length === 0) {
            Alert.alert(
                t("lab.orderDetail.noTests"),
                t("lab.orderDetail.addTestFirst"),
            );
            return;
        }

        const empty = tests.some((test) =>
            test.parameters.some(
                (param: any) => !String(param.value || "").trim(),
            ),
        );

        if (empty) {
            Alert.alert(
                t("lab.orderDetail.incompleteReport"),
                t("lab.orderDetail.enterEveryValue"),
            );
            return;
        }

        busy.current = true;
        setSaving(true);

        try {
            await update({
                tests,
                remarks,
                total,
                status: "Report Ready",
                readyAt: serverTimestamp(),
                technicianId: user?.uid || "",
                technicianName: profile?.name || "Lab",
                lockedBy: "",
                lockedByName: "",
                lockedAtMs: 0,
            });

            const msg = {
                title: t("lab.orderDetail.reportReady"),
                body: isUrdu
                    ? `${order.orderNo} کی رپورٹ تیار ہے۔`
                    : `${order.orderNo} report is ready.`,
                refType: "labOrder",
                refId: order.id,
            };

            if (order.userId) {
                await notify(
                    { ...msg, toUid: order.userId },
                    user?.uid || "",
                );
            }

            if (order.doctorId) {
                await notify(
                    { ...msg, toUid: order.doctorId },
                    user?.uid || "",
                );
            }

            editing.current = false;
            iHoldLock.current = false;

            Alert.alert(
                t("lab.orderDetail.reportReady"),
                t("lab.orderDetail.reportSaved"),
            );
        } catch {
            Alert.alert(
                t("lab.orderDetail.error"),
                t("lab.orderDetail.reportSaveFailed"),
            );
        } finally {
            busy.current = false;
            setSaving(false);
        }
    };

    const markDelivered = async () => {
        try {
            await update({
                status: "Delivered",
                deliveredAt: serverTimestamp(),
            });
        } catch { }
    };

    // Custom field
    const addField = async () => {
        if (fieldFor === null) return;

        if (!fName.trim()) {
            Alert.alert(
                t("lab.orderDetail.required"),
                t("lab.orderDetail.enterFieldName"),
            );
            return;
        }

        const low = fLow.trim() === "" ? null : Number(fLow);
        const high = fHigh.trim() === "" ? null : Number(fHigh);

        if (
            (low !== null && isNaN(low)) ||
            (high !== null && isNaN(high))
        ) {
            Alert.alert(
                t("lab.orderDetail.invalidValue"),
                t("lab.orderDetail.numbersOnly"),
            );
            return;
        }

        const param = {
            name: fName.trim(),
            unit: fUnit.trim(),
            low,
            high,
            value: "",
            flag: "",
            custom: true,
        };

        const target = tests[fieldFor];

        if (
            (target.parameters || []).some(
                (p: any) =>
                    p.name.toLowerCase() === param.name.toLowerCase(),
            )
        ) {
            Alert.alert(
                t("lab.orderDetail.alreadyExists"),
                t("lab.orderDetail.fieldExists"),
            );
            return;
        }

        const next = tests.map((test, i) =>
            i === fieldFor
                ? {
                    ...test,
                    parameters: [...test.parameters, param],
                }
                : test,
        );

        setTests(next);

        try {
            await update({ tests: next });

            if (fSave && target.testId) {
                const cat = (await getLabTests()).find(
                    (item: any) => item.id === target.testId,
                );

                if (
                    cat &&
                    !(cat.parameters || []).some(
                        (p: any) =>
                            p.name.toLowerCase() === param.name.toLowerCase(),
                    )
                ) {
                    await updateDoc(
                        doc(db, "labTests", target.testId),
                        {
                            parameters: [
                                ...(cat.parameters || []),
                                {
                                    name: param.name,
                                    unit: param.unit,
                                    low,
                                    high,
                                },
                            ],
                        },
                    );
                }
            }
        } catch {
            Alert.alert(
                t("lab.orderDetail.error"),
                t("lab.orderDetail.fieldSaveFailed"),
            );
        }

        setFieldFor(null);
        setFName("");
        setFUnit("");
        setFLow("");
        setFHigh("");
    };

    const removeField = async (ti: number, pi: number) => {
        const next = tests.map((test, i) =>
            i === ti
                ? {
                    ...test,
                    parameters: test.parameters.filter(
                        (_: any, j: number) => j !== pi,
                    ),
                }
                : test,
        );

        setTests(next);

        try {
            await update({ tests: next });
        } catch { }
    };

    if (loading) {
        return (
            <View style={s.center}>
                <ActivityIndicator size="large" color="#0D9488" />
            </View>
        );
    }

    if (!order) {
        return (
            <View style={s.center}>
                <Text>{t("lab.orderDetail.notFound")}</Text>
            </View>
        );
    }

    const flagColor = (flag: string) =>
        flag === "High"
            ? "#DC2626"
            : flag === "Low"
                ? "#D97706"
                : "#16A34A";

    return (
        <ScrollView
            style={s.c}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
        >
            <View style={s.header}>
                <TouchableOpacity style={s.back} onPress={() => router.back()}>
                    <Ionicons name="arrow-back" size={22} color="#fff" />
                </TouchableOpacity>

                <View style={{ marginLeft: 14 }}>
                    <Text style={s.title}>{order.orderNo}</Text>
                    <Text style={{ color: "#DDD6FE" }}>{order.status}</Text>
                </View>
            </View>

            {lockedByOther && (
                <View style={{
                    backgroundColor: "#FEE2E2",
                    marginHorizontal: 15,
                    marginTop: 14,
                    borderRadius: 12,
                    padding: 12,
                }}>
                    <Text style={{
                        color: "#991B1B",
                        fontWeight: "700",
                        ...rtlText,
                    }}>
                        🔒 {order.lockedByName}{" "}
                        {t("lab.orderDetail.onlyView")}
                    </Text>
                </View>
            )}

            <View style={s.card}>
                <Text style={[s.h, rtlText]}>
                    👤 {order.patientName}
                </Text>

                <Text style={s.info}>
                    {t("lab.orderDetail.patientId")}: {order.patientId} • {order.phone}
                </Text>

                <Text style={s.info}>
                    {order.gender} • {t("lab.orderDetail.age")} {order.age}
                </Text>

                {order.source === "doctor" && (
                    <Text style={[s.info, rtlText]}>
                        👨‍⚕️ Dr. {order.doctorName}{" "}
                        {t("lab.orderDetail.prescribedThis")}
                    </Text>
                )}

                {!!order.requestedNotes && (
                    <View style={s.note}>
                        <Text style={{
                            fontWeight: "700",
                            ...rtlText,
                        }}>
                            {t("lab.orderDetail.doctorNotes")}
                        </Text>
                        <Text style={rtlText}>
                            {order.requestedNotes}
                        </Text>
                    </View>
                )}
            </View>

            {order.status === "Requested" && !readOnly && (
                <TouchableOpacity style={s.btn} onPress={collectSample}>
                    <Text style={s.btnT}>
                        🩸 {t("lab.orderDetail.sampleCollected")}
                    </Text>
                </TouchableOpacity>
            )}

            {tests.map((test, ti) => (
                <View key={ti} style={s.card}>
                    <View style={{
                        flexDirection: "row",
                        justifyContent: "space-between",
                    }}>
                        <Text style={[s.h, rtlText]}>{test.name}</Text>

                        {!readOnly && order.status === "Requested" && (
                            <TouchableOpacity onPress={() => removeTest(ti)}>
                                <Ionicons
                                    name="trash-outline"
                                    size={20}
                                    color="#DC2626"
                                />
                            </TouchableOpacity>
                        )}
                    </View>

                    {test.parameters.map((param: any, pi: number) => (
                        <View key={pi} style={s.prow}>
                            <View style={{ flex: 1 }}>
                                <Text style={{
                                    fontWeight: "600",
                                    ...rtlText,
                                }}>
                                    {param.name}
                                </Text>

                                <Text style={s.info}>
                                    {param.low != null || param.high != null
                                        ? `${t("lab.orderDetail.normal")}: ${param.low ?? ""} - ${param.high ?? ""}`
                                        : t("lab.orderDetail.textResult")}{" "}
                                    {param.unit}
                                </Text>

                                {param.custom && !readOnly && (
                                    <TouchableOpacity
                                        onPress={() => removeField(ti, pi)}
                                    >
                                        <Text style={{
                                            color: "#DC2626",
                                            fontSize: 12,
                                        }}>
                                            {t("lab.orderDetail.remove")}
                                        </Text>
                                    </TouchableOpacity>
                                )}
                            </View>

                            <TextInput
                                value={String(param.value || "")}
                                onChangeText={(value) => setValue(ti, pi, value)}
                                editable={!readOnly && order.status !== "Requested"}
                                keyboardType={
                                    param.low != null || param.high != null
                                        ? "decimal-pad"
                                        : "default"
                                }
                                placeholder="-"
                                style={[
                                    s.val,
                                    (readOnly || order.status === "Requested") && {
                                        backgroundColor: "#F1F5F9",
                                    },
                                ]}
                            />

                            {!!param.flag && (
                                <Text
                                    style={{
                                        width: 56,
                                        textAlign: "right",
                                        fontWeight: "800",
                                        color: flagColor(param.flag),
                                    }}
                                >
                                    {param.flag}
                                </Text>
                            )}
                        </View>
                    ))}

                    {!readOnly && (
                        <TouchableOpacity
                            onPress={() => setFieldFor(ti)}
                            style={{ marginTop: 10 }}
                        >
                            <Text style={{
                                color: "#0D9488",
                                fontWeight: "700",
                            }}>
                                + {t("lab.orderDetail.addField")}
                            </Text>
                        </TouchableOpacity>
                    )}
                </View>
            ))}

            {!readOnly && (
                <TouchableOpacity style={s.ghost} onPress={openAdd}>
                    <Ionicons name="add" size={20} color="#0D9488" />
                    <Text style={{
                        color: "#0D9488",
                        fontWeight: "700",
                        marginLeft: 6,
                    }}>
                        {t("lab.orderDetail.addAnotherTest")}
                    </Text>
                </TouchableOpacity>
            )}

            <View style={s.card}>
                <Text style={[s.h, rtlText]}>
                    {t("lab.orderDetail.remarks")}
                </Text>

                <TextInput
                    value={remarks}
                    onChangeText={(value) => {
                        editing.current = true;
                        setRemarks(value);
                    }}
                    editable={!readOnly}
                    multiline
                    placeholder={t("lab.orderDetail.technicianNote")}
                    style={[
                        s.input,
                        { minHeight: 70, textAlignVertical: "top" },
                        rtlText,
                    ]}
                />
            </View>

            <View style={s.card}>
                <View style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                }}>
                    <Text style={s.h}>
                        {t("lab.orderDetail.bill")}: Rs {total}
                    </Text>

                    <TouchableOpacity
                        onPress={togglePaid}
                        disabled={readOnly}
                        style={[
                            s.paid,
                            order.paid && { backgroundColor: "#DCFCE7" },
                        ]}
                    >
                        <Text style={{
                            fontWeight: "700",
                            color: order.paid ? "#16A34A" : "#D97706",
                        }}>
                            {order.paid
                                ? `${t("lab.orderDetail.paid")} ✅`
                                : t("lab.orderDetail.markPaid")}
                        </Text>
                    </TouchableOpacity>
                </View>
            </View>

            <DocShareCard
                icon="receipt"
                title={t("lab.orderDetail.labBill")}
                subtitle={`Rs ${total} • ${order.paid
                    ? t("lab.orderDetail.paid")
                    : t("lab.orderDetail.unpaid")}`}
                fileName={`Lab_Bill_${order.orderNo}`}
                build={() => labBillHtml({ ...order, tests, total })}
            />

            {!readOnly && order.status !== "Requested" && (
                <>
                    <TouchableOpacity
                        style={[s.btn, { backgroundColor: "#475569" }]}
                        onPress={saveDraft}
                    >
                        <Text style={s.btnT}>
                            {t("lab.orderDetail.saveDraft")}
                        </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[s.btn, { backgroundColor: "#16A34A" }]}
                        onPress={markReady}
                        disabled={saving}
                    >
                        {saving ? (
                            <ActivityIndicator color="#fff" />
                        ) : (
                            <Text style={s.btnT}>
                                ✅ {t("lab.orderDetail.reportReadyComplete")}
                            </Text>
                        )}
                    </TouchableOpacity>
                </>
            )}

            {order.status === "Report Ready" && (
                <TouchableOpacity
                    style={[s.btn, { backgroundColor: "#2563EB" }]}
                    onPress={markDelivered}
                >
                    <Text style={s.btnT}>
                        {t("lab.orderDetail.markDelivered")}
                    </Text>
                </TouchableOpacity>
            )}

            {locked && <LabReportView order={order} />}

            {/* Test add modal */}
            <Modal
                visible={addOpen}
                transparent
                animationType="slide"
                onRequestClose={() => setAddOpen(false)}
            >
                <View style={{
                    flex: 1,
                    backgroundColor: "rgba(0,0,0,0.5)",
                    justifyContent: "flex-end",
                }}>
                    <View style={{
                        backgroundColor: "#fff",
                        borderTopLeftRadius: 22,
                        borderTopRightRadius: 22,
                        padding: 18,
                        maxHeight: "70%",
                    }}>
                        <Text style={[s.h, rtlText]}>
                            {t("lab.orderDetail.selectTest")}
                        </Text>

                        <ScrollView>
                            {catalog.map((test) => (
                                <TouchableOpacity
                                    key={test.id}
                                    style={s.pick}
                                    onPress={() => addTest(test)}
                                >
                                    <Text style={{
                                        flex: 1,
                                        fontWeight: "600",
                                    }}>
                                        {test.name}
                                    </Text>
                                    <Text>Rs {test.price}</Text>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>

                        <TouchableOpacity
                            onPress={() => setAddOpen(false)}
                            style={{ alignItems: "center", marginTop: 12 }}
                        >
                            <Text style={{
                                color: "#64748B",
                                fontWeight: "700",
                            }}>
                                {t("lab.orderDetail.cancel")}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            {/* Custom field modal */}
            <Modal
                visible={fieldFor !== null}
                transparent
                animationType="fade"
                onRequestClose={() => setFieldFor(null)}
            >
                <View style={{
                    flex: 1,
                    backgroundColor: "rgba(0,0,0,0.5)",
                    justifyContent: "center",
                    padding: 24,
                }}>
                    <View style={{
                        backgroundColor: "#fff",
                        borderRadius: 18,
                        padding: 18,
                    }}>
                        <Text style={[s.h, rtlText]}>
                            {t("lab.orderDetail.newField")}
                        </Text>

                        <TextInput
                            placeholder={t("lab.orderDetail.fieldNamePlaceholder")}
                            value={fName}
                            onChangeText={setFName}
                            style={[s.input, { marginBottom: 8 }, rtlText]}
                        />

                        <TextInput
                            placeholder={t("lab.orderDetail.unitPlaceholder")}
                            value={fUnit}
                            onChangeText={setFUnit}
                            style={[s.input, { marginBottom: 8 }]}
                        />

                        <View style={{ flexDirection: "row", gap: 8 }}>
                            <TextInput
                                placeholder={t("lab.orderDetail.normalFrom")}
                                value={fLow}
                                onChangeText={setFLow}
                                keyboardType="decimal-pad"
                                style={[s.input, { flex: 1 }]}
                            />

                            <TextInput
                                placeholder={t("lab.orderDetail.normalTo")}
                                value={fHigh}
                                onChangeText={setFHigh}
                                keyboardType="decimal-pad"
                                style={[s.input, { flex: 1 }]}
                            />
                        </View>

                        <TouchableOpacity
                            onPress={() => setFSave(!fSave)}
                            style={{ marginTop: 12 }}
                        >
                            <Text style={rtlText}>
                                {fSave ? "✅" : "⬜"}{" "}
                                {t("lab.orderDetail.saveInCatalog")}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={[s.btn, { marginHorizontal: 0 }]}
                            onPress={addField}
                        >
                            <Text style={s.btnT}>
                                {t("lab.orderDetail.add")}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={() => setFieldFor(null)}
                            style={{ alignItems: "center", marginTop: 12 }}
                        >
                            <Text style={{
                                color: "#64748B",
                                fontWeight: "700",
                            }}>
                                {t("lab.orderDetail.cancel")}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>

            <View style={{ height: 120 }} />
        </ScrollView>
    );
}

const s = StyleSheet.create({
    c: { flex: 1, backgroundColor: "#F5F3FF" },
    center: { flex: 1, justifyContent: "center", alignItems: "center" },
    header: { backgroundColor: "#0D9488", paddingTop: 55, paddingBottom: 22, paddingHorizontal: 20, flexDirection: "row", alignItems: "center", borderBottomLeftRadius: 25, borderBottomRightRadius: 25 },
    back: { width: 42, height: 42, borderRadius: 21, backgroundColor: "#ffffff30", justifyContent: "center", alignItems: "center" },
    title: { color: "#fff", fontSize: 20, fontWeight: "800" },
    card: { backgroundColor: "#fff", marginHorizontal: 15, marginTop: 14, borderRadius: 15, padding: 15, elevation: 3 },
    h: { fontSize: 17, fontWeight: "700", color: "#0F172A", marginBottom: 6 },
    info: { color: "#64748B", marginTop: 2, fontSize: 13 },
    note: { backgroundColor: "#FEF3C7", borderRadius: 10, padding: 10, marginTop: 10 },
    btn: { backgroundColor: "#0D9488", marginHorizontal: 15, marginTop: 14, height: 52, borderRadius: 12, justifyContent: "center", alignItems: "center" },
    btnT: { color: "#fff", fontWeight: "700", fontSize: 16 },
    prow: { flexDirection: "row", alignItems: "center", paddingVertical: 8, borderTopWidth: 1, borderTopColor: "#F1F5F9" },
    val: { width: 90, borderWidth: 1, borderColor: "#CBD5E1", borderRadius: 8, padding: 8, textAlign: "center", marginHorizontal: 8 },
    ghost: { marginHorizontal: 15, marginTop: 14, height: 48, borderRadius: 12, borderWidth: 1.5, borderColor: "#0D9488", borderStyle: "dashed", flexDirection: "row", justifyContent: "center", alignItems: "center" },
    input: { borderWidth: 1, borderColor: "#E5E7EB", borderRadius: 10, padding: 12 },
    paid: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, backgroundColor: "#FEF3C7" },
    pick: { flexDirection: "row", padding: 14, borderBottomWidth: 1, borderBottomColor: "#F1F5F9" },
});
