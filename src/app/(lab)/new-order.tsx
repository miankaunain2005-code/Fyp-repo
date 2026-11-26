import GenderPicker from "@/src/components/GenderPicker";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { formatDOBInput, formatPhoneInput } from "@/src/utils/inputFormatters";
import { createLabOrder, getLabTests, orderTotal, toOrderTest } from "@/src/utils/labService";
import { createActivationCode, createPatient, findPatient, generatePatientId } from "@/src/utils/patientService";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator, Alert, Modal, ScrollView, StyleSheet, Switch, Text, TextInput,
    TouchableOpacity, View,
} from "react-native";

export default function NewLabOrder() {
    const { user, profile } = useAuth();
    const { isUrdu } = useLanguage();
    const { t } = useTranslation();
    const busy = useRef(false);

    const [name, setName] = useState("");
    const [DOB, setDOB] = useState("");
    const [phone, setPhone] = useState("");
    const [gender, setGender] = useState("");
    const [age, setAge] = useState("");
    const [notes, setNotes] = useState("");
    const [paid, setPaid] = useState(false);
    const [catalog, setCatalog] = useState<any[]>([]);
    const [picked, setPicked] = useState<string[]>([]);
    const [saving, setSaving] = useState(false);
    const [slip, setSlip] = useState<any>(null);

    const rtlText = isUrdu
        ? { writingDirection: "rtl" as const, textAlign: "right" as const }
        : {};

    useEffect(() => {
        getLabTests().then(setCatalog).catch(console.log);
    }, []);

    const tests = catalog.filter((item) => picked.includes(item.id)).map(toOrderTest);
    const total = orderTotal(tests);

    const askExisting = (patient: any) =>
        new Promise<"cancel" | "ok" | "okCode">((resolve) => {
            const linked = !!patient.linkedUserId;

            const buttons: any[] = [
                {
                    text: t("lab.newOrder.cancel"),
                    style: "cancel",
                    onPress: () => resolve("cancel"),
                },
                {
                    text: t("lab.newOrder.useExisting"),
                    onPress: () => resolve("ok"),
                },
            ];

            if (!linked) {
                buttons.push({
                    text: t("lab.newOrder.orderNewCode"),
                    onPress: () => resolve("okCode"),
                });
            }

            Alert.alert(
                t("lab.newOrder.alreadyRegistered"),
                `${t("lab.newOrder.name")}: ${patient.name}\n${t("lab.newOrder.patientId")}: ${patient.patientId}\n${t("lab.newOrder.appAccount")}: ${linked ? t("lab.newOrder.yes") : t("lab.newOrder.no")}`,
                buttons,
                { cancelable: false },
            );
        });

    const submit = async () => {
        if (busy.current) return;

        if (!name.trim() || !DOB.trim() || !phone.trim() || !gender || !age.trim()) {
            Alert.alert(
                t("lab.newOrder.required"),
                t("lab.newOrder.fillPatientDetails"),
            );
            return;
        }

        if (tests.length === 0) {
            Alert.alert(
                t("lab.newOrder.required"),
                t("lab.newOrder.selectTest"),
            );
            return;
        }

        busy.current = true;
        setSaving(true);

        try {
            const existing = await findPatient(phone, name, gender, DOB);
            let patientId = "";
            let linkedUserId = "";
            let code: string | null = null;

            if (existing) {
                const choice = await askExisting(existing);
                if (choice === "cancel") return;

                patientId = existing.patientId;
                linkedUserId = existing.linkedUserId || "";

                if (choice === "okCode" && !linkedUserId) {
                    code = await createActivationCode(patientId);
                }
            } else {
                patientId = await generatePatientId();

                await createPatient({
                    patientId,
                    name,
                    phone,
                    gender,
                    DOB,
                    age,
                });

                code = await createActivationCode(patientId);
            }

            const result = await createLabOrder({
                patientId,
                userId: linkedUserId,
                patientName: name.trim(),
                phone,
                DOB,
                gender,
                age,
                doctorId: "",
                doctorName: "",
                source: "walkin",
                requestedNotes: notes,
                tests,
                total,
                paid,
                status: "Requested",
                remarks: "",
                technicianId: user?.uid || "",
                technicianName: profile?.name || "Lab",
            });

            setSlip({
                orderNo: result.orderNo,
                patientId,
                name: name.trim(),
                tests,
                total,
                paid,
                code,
            });
        } catch (error) {
            console.log(error);
            Alert.alert(
                t("lab.newOrder.error"),
                t("lab.newOrder.createFailed"),
            );
        } finally {
            busy.current = false;
            setSaving(false);
        }
    };

    const closeSlip = () => {
        setSlip(null);
        router.back();
    };

    return (
        <ScrollView style={s.c} showsVerticalScrollIndicator={false}>
            <View style={s.header}>
                <TouchableOpacity style={s.back} onPress={() => router.back()}>
                    <Ionicons name="arrow-back" size={22} color="#fff" />
                </TouchableOpacity>
                <Text style={s.title}>{t("lab.newOrder.title")}</Text>
            </View>

            <View style={s.card}>
                <Text style={s.h}>👤 {t("lab.newOrder.patient")}</Text>

                <TextInput
                    placeholder={t("lab.newOrder.fullName")}
                    value={name}
                    onChangeText={setName}
                    style={[s.input, rtlText]}
                />

                <TextInput
                    placeholder="DD-MM-YYYY"
                    value={DOB}
                    onChangeText={(value) => setDOB(formatDOBInput(value))}
                    keyboardType="number-pad"
                    maxLength={10}
                    style={s.input}
                />

                <TextInput
                    placeholder="03XX-XXXXXXX"
                    value={phone}
                    onChangeText={(value) => setPhone(formatPhoneInput(value))}
                    keyboardType="number-pad"
                    maxLength={12}
                    style={s.input}
                />

                <GenderPicker value={gender} onChange={setGender} />

                <TextInput
                    placeholder={t("lab.newOrder.age")}
                    value={age}
                    onChangeText={setAge}
                    keyboardType="number-pad"
                    style={s.input}
                />
            </View>

            <View style={s.card}>
                <Text style={s.h}>🧪 {t("lab.newOrder.tests")}</Text>

                {catalog.length === 0 && (
                    <Text style={{ color: "#DC2626", ...rtlText }}>
                        {t("lab.newOrder.catalogEmpty")}
                    </Text>
                )}

                {catalog.map((item) => {
                    const selected = picked.includes(item.id);

                    return (
                        <TouchableOpacity
                            key={item.id}
                            onPress={() =>
                                setPicked((previous) =>
                                    selected
                                        ? previous.filter((id) => id !== item.id)
                                        : [...previous, item.id],
                                )
                            }
                            style={[s.test, selected && s.testOn]}
                        >
                            <Ionicons
                                name={selected ? "checkbox" : "square-outline"}
                                size={22}
                                color={selected ? "#0D9488" : "#94A3B8"}
                            />

                            <Text style={{ flex: 1, marginLeft: 10, fontWeight: "600" }}>
                                {item.name}
                            </Text>

                            <Text style={{ fontWeight: "700" }}>Rs {item.price}</Text>
                        </TouchableOpacity>
                    );
                })}

                <TextInput
                    placeholder={t("lab.newOrder.notesPlaceholder")}
                    value={notes}
                    onChangeText={setNotes}
                    multiline
                    style={[
                        s.input,
                        { minHeight: 70, textAlignVertical: "top", marginTop: 10 },
                        rtlText,
                    ]}
                />
            </View>

            <View style={s.card}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                    <Text style={s.h}>
                        {t("lab.newOrder.total")}: Rs {total}
                    </Text>

                    <View style={{ flexDirection: "row", alignItems: "center" }}>
                        <Text style={{ marginRight: 8 }}>{t("lab.newOrder.paid")}</Text>
                        <Switch value={paid} onValueChange={setPaid} />
                    </View>
                </View>
            </View>

            <TouchableOpacity style={s.btn} onPress={submit} disabled={saving}>
                {saving ? (
                    <ActivityIndicator color="#0D9488" />
                ) : (
                    <Text style={s.btnT}>
                        {t("lab.newOrder.createOrder")}
                    </Text>
                )}
            </TouchableOpacity>

            <Modal visible={!!slip} transparent animationType="slide">
                <View style={s.overlay}>
                    <View style={s.slip}>
                        <Text style={{ fontSize: 22, fontWeight: "800" }}>
                            🧪 {t("lab.newOrder.labSlip")}
                        </Text>

                        <Text style={s.orderNo}>{slip?.orderNo}</Text>

                        <Text style={{ color: "#16A34A", fontWeight: "700", marginTop: 4 }}>
                            {t("lab.newOrder.patientId")}: {slip?.patientId}
                        </Text>

                        <Text>
                            {t("lab.newOrder.name")}: {slip?.name}
                        </Text>

                        {(slip?.tests || []).map((item: any, index: number) => (
                            <Text key={index} style={{ marginTop: 3 }}>
                                • {item.name} — Rs {item.price}
                            </Text>
                        ))}

                        <Text style={{ fontWeight: "800", marginTop: 8 }}>
                            {t("lab.newOrder.total")}: Rs {slip?.total}{" "}
                            {slip?.paid
                                ? `(${t("lab.newOrder.paid")})`
                                : `(${t("lab.newOrder.unpaid")})`}
                        </Text>

                        {slip?.code && (
                            <View style={s.codeBox}>
                                <Text style={{ color: "#065F46", fontWeight: "700", fontSize: 12 }}>
                                    {t("lab.newOrder.activationCode")}
                                </Text>

                                <Text style={s.code}>{slip.code}</Text>

                                <Text style={{ color: "#065F46", fontSize: 11, textAlign: "center" }}>
                                    {t("lab.newOrder.activationInstructions")}
                                </Text>
                            </View>
                        )}

                        <TouchableOpacity style={s.btn} onPress={closeSlip}>
                            <Text style={s.btnT}>{t("lab.newOrder.close")}</Text>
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
    header: { backgroundColor: "#0D9488", paddingTop: 55, paddingBottom: 22, paddingHorizontal: 20, flexDirection: "row", alignItems: "center", borderBottomLeftRadius: 25, borderBottomRightRadius: 25 },
    back: { width: 42, height: 42, borderRadius: 21, backgroundColor: "#ffffff30", justifyContent: "center", alignItems: "center" },
    title: { color: "#fff", fontSize: 20, fontWeight: "700", marginLeft: 14 },
    card: { backgroundColor: "#fff", marginHorizontal: 15, marginTop: 15, borderRadius: 15, padding: 15, elevation: 3 },
    h: { fontSize: 17, fontWeight: "700", marginBottom: 10 },
    input: { borderWidth: 1, borderColor: "#E5E7EB", borderRadius: 10, padding: 12, marginBottom: 10, backgroundColor: "#fff" },
    test: { flexDirection: "row", alignItems: "center", padding: 12, borderRadius: 10, borderWidth: 1, borderColor: "#E5E7EB", marginBottom: 8 },
    testOn: { borderColor: "#0D9488", backgroundColor: "#F5F3FF" },
    btn: { backgroundColor: "#0D9488", marginHorizontal: 15, marginTop: 18, height: 52, borderRadius: 12, justifyContent: "center", alignItems: "center" },
    btnT: { color: "#fff", fontWeight: "700", fontSize: 16 },
    overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", padding: 20 },
    slip: { backgroundColor: "#fff", borderRadius: 20, padding: 20 },
    orderNo: { fontSize: 20, fontWeight: "800", color: "#0D9488", marginTop: 4 },
    codeBox: { marginTop: 12, backgroundColor: "#ECFDF5", borderRadius: 12, padding: 12, alignItems: "center", borderWidth: 1, borderColor: "#A7F3D0" },
    code: { fontSize: 28, fontWeight: "800", letterSpacing: 6, color: "#047857", marginVertical: 4 },
});