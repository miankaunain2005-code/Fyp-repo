
import VoicePrescriptionModal from "@/src/components/VoicePrescriptionModal";
import { db } from "@/src/config/firebaseConfig";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import {
    createLabOrder,
    getLabTests,
    orderTotal,
    toOrderTest,
} from "@/src/utils/labService";
import {
    getMedicineSuggestions,
    InventoryMedicine,
} from "@/src/utils/medicineMatch";
import { notify } from "@/src/utils/notificationService";
import { ParsedVoice } from "@/src/utils/voiceParser";
import { router, useLocalSearchParams } from "expo-router";
import {
    addDoc,
    collection,
    doc,
    getDocs,
    serverTimestamp,
    updateDoc,
} from "firebase/firestore";
import React, { useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

type Medicine = {
    medicineName: string;
    dosage: string;
    quantity: string;
    duration: string;
    instructions: string;
    morning: boolean;
    afternoon: boolean;
    night: boolean;
};

export default function ConsultationScreen() {
    const {
        appointmentId,
        patientId,
        userId,
        patientName,
        age,
        gender,
        phone,
        token,
        date,
        time,
        doctorId,
        doctorName,
        doctorEmail,
    } = useLocalSearchParams();

    const { user } = useAuth();
    const { t } = useTranslation();
    const { isUrdu } = useLanguage();

    const busy = useRef(false);
    const [saving, setSaving] = useState(false);

    const rtlText = isUrdu
        ? {
            writingDirection: "rtl" as const,
            textAlign: "right" as const,
        }
        : {};

    const [labCatalog, setLabCatalog] = useState<any[]>([]);
    const [labPicked, setLabPicked] = useState<string[]>([]);
    const [labNotes, setLabNotes] = useState("");
    const [labOpen, setLabOpen] = useState(false);

    useEffect(() => {
        getLabTests()
            .then(setLabCatalog)
            .catch((e) => console.log("[lab-catalog]", e));
    }, []);

    const [symptoms, setSymptoms] = useState("");
    const [diagnosis, setDiagnosis] = useState("");
    const [notes, setNotes] = useState("");
    const [voiceOpen, setVoiceOpen] = useState(false);

    const [inventoryMedicines, setInventoryMedicines] = useState<
        InventoryMedicine[]
    >([]);
    const [suggestions, setSuggestions] = useState<InventoryMedicine[]>([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [medicineName, setMedicineName] = useState("");

    const [dosage, setDosage] = useState("");
    const [quantity, setQuantity] = useState("");
    const [duration, setDuration] = useState("");
    const [instructions, setInstructions] = useState("");

    const [morning, setMorning] = useState(false);
    const [afternoon, setAfternoon] = useState(false);
    const [night, setNight] = useState(false);

    const [medicines, setMedicines] = useState<Medicine[]>([]);

    useEffect(() => {
        const loadInventory = async () => {
            try {
                const snap = await getDocs(collection(db, "medicines"));
                const data = snap.docs.map((d) => ({
                    id: d.id,
                    ...d.data(),
                })) as InventoryMedicine[];

                setInventoryMedicines(data);
            } catch (error) {
                console.log("Failed to load medicine inventory:", error);
            }
        };

        loadInventory();
    }, []);

    const applyVoice = (p: ParsedVoice) => {
        const join = (old: string, add: string) =>
            !add ? old : old.trim() ? old.trim() + "\n" + add : add;

        setSymptoms((o) => join(o, p.symptoms));
        setDiagnosis((o) => join(o, p.diagnosis));
        setNotes((o) => join(o, p.notes));

        if (p.medicines.length) {
            setMedicines((prev) => [
                ...prev,
                ...p.medicines.map((m) => ({
                    medicineName: m.medicineName,
                    dosage: m.dosage,
                    quantity: m.quantity,
                    duration: m.duration,
                    instructions: m.instructions,
                    morning: m.morning,
                    afternoon: m.afternoon,
                    night: m.night,
                })),
            ]);
        }
    };

    const handleMedicineNameChange = (text: string) => {
        setMedicineName(text);

        if (text.trim().length >= 2) {
            const matches = getMedicineSuggestions(
                text,
                inventoryMedicines,
                6,
            );
            setSuggestions(matches);
            setShowSuggestions(matches.length > 0);
        } else {
            setShowSuggestions(false);
        }
    };

    const selectSuggestion = (medicine: InventoryMedicine) => {
        setMedicineName(medicine.name);
        setShowSuggestions(false);
    };

    const addMedicine = () => {
        if (
            !medicineName.trim() ||
            !dosage.trim() ||
            !quantity.trim() ||
            !duration.trim()
        ) {
            Alert.alert(
                t("doctor.consultation.required"),
                t("doctor.consultation.fillMedicine"),
            );
            return;
        }

        const newMedicine: Medicine = {
            medicineName,
            dosage,
            quantity,
            duration,
            instructions,
            morning,
            afternoon,
            night,
        };

        setMedicines((prev) => [...prev, newMedicine]);

        setMedicineName("");
        setDosage("");
        setQuantity("");
        setDuration("");
        setInstructions("");

        setMorning(false);
        setAfternoon(false);
        setNight(false);
    };

    const removeMedicine = (index: number) => {
        setMedicines((prev) => prev.filter((_, i) => i !== index));
    };

    const savePrescription = async () => {
        if (busy.current) return;

        if (!symptoms.trim()) {
            Alert.alert(
                t("doctor.consultation.required"),
                t("doctor.consultation.enterSymptoms"),
            );
            return;
        }

        if (!diagnosis.trim()) {
            Alert.alert(
                t("doctor.consultation.required"),
                t("doctor.consultation.enterDiagnosis"),
            );
            return;
        }

        if (medicines.length === 0) {
            Alert.alert(
                t("doctor.consultation.required"),
                t("doctor.consultation.addAtLeastOne"),
            );
            return;
        }

        busy.current = true;
        setSaving(true);

        try {
            const patientUid = String(userId || "");
            const hasPatientUid =
                !!patientUid &&
                patientUid !== "null" &&
                patientUid !== "undefined";

            const pickedTests = labCatalog
                .filter((test) => labPicked.includes(test.id))
                .map(toOrderTest);

            const hasLab =
                pickedTests.length > 0 || labNotes.trim().length > 0;

            const rxRef = await addDoc(collection(db, "prescriptions"), {
                appointmentId,
                patientId,
                userId: userId || "",
                patientName,
                age,
                gender,
                phone,
                token,
                date,
                time,
                symptoms,
                diagnosis,
                notes,
                medicines,
                labTests: pickedTests.map((test) => ({
                    testId: test.testId,
                    name: test.name,
                    price: test.price,
                })),
                labNotes: labNotes.trim(),
                labOrderId: "",
                labOrderNo: "",
                doctorId: doctorId || user?.uid || "",
                doctorName:
                    doctorName ||
                    user?.displayName ||
                    user?.email?.split("@")[0] ||
                    "Doctor",
                doctorEmail: doctorEmail || user?.email || "",
                status: "Pending",
                dispensedAtPharmacy: false,
                createdAt: serverTimestamp(),
            });

            if (hasLab) {
                const lo = await createLabOrder({
                    patientId: String(patientId || ""),
                    userId: hasPatientUid ? patientUid : "",
                    patientName: String(patientName || ""),
                    phone: String(phone || ""),
                    gender: String(gender || ""),
                    age: String(age || ""),
                    DOB: "",
                    doctorId: user?.uid || "",
                    doctorName: String(
                        doctorName || user?.displayName || "Doctor",
                    ),
                    source: "doctor",
                    requestedNotes: labNotes.trim(),
                    tests: pickedTests,
                    total: orderTotal(pickedTests),
                    paid: false,
                    status: "Requested",
                    remarks: "",
                    appointmentId: String(appointmentId || ""),
                });

                await updateDoc(rxRef, {
                    labOrderId: lo.id,
                    labOrderNo: lo.orderNo,
                });

                await notify(
                    {
                        patientName: String(patientName || ""),
                        patientId: String(patientId || ""),
                        phone: String(phone || ""),
                        toRole: "lab",
                        title: "Doctor ne lab test likhe",
                        body: `${patientName} • ${pickedTests.length} tests • Dr. ${doctorName}`,
                        refType: "labOrder",
                        refId: lo.id,
                    },
                    user?.uid || "",
                );
            }

            if (hasPatientUid) {
                await notify(
                    {
                        toUid: patientUid,
                        title: "Nayi prescription 💊",
                        body: `Dr. ${doctorName} ne aap ki prescription likhi hai${hasLab ? " aur lab tests bhi likhe hain" : ""}.`,
                        refType: "prescription",
                        refId: rxRef.id,
                    },
                    user?.uid || "",
                );
            }

            if (appointmentId) {
                await updateDoc(
                    doc(db, "appointments", appointmentId as string),
                    {
                        status: "Completed",
                        consultationCompleted: true,
                    },
                );
            }

            Alert.alert(
                t("doctor.consultation.success"),
                t("doctor.consultation.submitted"),
                [
                    {
                        text: t("doctor.consultation.ok"),
                        onPress: () => router.replace("/(doctor)"),
                    },
                ],
            );
        } catch (error) {
            console.log(error);
            Alert.alert(
                t("doctor.consultation.error"),
                t("doctor.consultation.submitFailed"),
            );
            busy.current = false;
            setSaving(false);
        }
    };

    const labelStyle = [styles.label, rtlText];
    const inputTitleStyle = [styles.inputTitle, rtlText];

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={[styles.headerTitle, rtlText]}>
                    🩺 {t("doctor.consultation.title")}
                </Text>
                <Text style={[styles.headerSubTitle, rtlText]}>
                    {t("doctor.consultation.subtitle")}
                </Text>
            </View>

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 130 }}
            >
                <View style={styles.patientCard}>
                    <Text style={[styles.cardHeading, rtlText]}>
                        👤 {t("doctor.consultation.patientInformation")}
                    </Text>

                    {[
                        [t("doctor.consultation.name"), patientName],
                        [t("doctor.consultation.token"), `#${token}`],
                        [t("doctor.consultation.patientId"), patientId],
                        [t("doctor.consultation.age"), age],
                        [t("doctor.consultation.gender"), gender],
                        [t("doctor.consultation.phone"), phone],
                        [
                            t("doctor.consultation.appointment"),
                            `${date} | ${time}`,
                        ],
                    ].map(([label, value], index) => (
                        <View style={styles.infoRow} key={index}>
                            <Text style={labelStyle}>{label}</Text>
                            <Text style={styles.value}>{value}</Text>
                        </View>
                    ))}
                </View>

                <View style={styles.sectionCard}>
                    <Text style={[styles.cardHeading, rtlText]}>
                        🩺 {t("doctor.consultation.title")}
                    </Text>

                    <Text style={inputTitleStyle}>
                        {t("doctor.consultation.symptoms")}
                    </Text>
                    <TextInput
                        value={symptoms}
                        onChangeText={setSymptoms}
                        placeholder={t(
                            "doctor.consultation.symptomsPlaceholder",
                        )}
                        multiline
                        style={[styles.textArea, rtlText]}
                    />

                    <Text style={inputTitleStyle}>
                        {t("doctor.consultation.diagnosis")}
                    </Text>
                    <TextInput
                        value={diagnosis}
                        onChangeText={setDiagnosis}
                        placeholder={t(
                            "doctor.consultation.diagnosisPlaceholder",
                        )}
                        multiline
                        style={[styles.textArea, rtlText]}
                    />

                    <Text style={inputTitleStyle}>
                        {t("doctor.consultation.clinicalNotes")}
                    </Text>
                    <TextInput
                        value={notes}
                        onChangeText={setNotes}
                        placeholder={t(
                            "doctor.consultation.notesPlaceholder",
                        )}
                        multiline
                        style={[styles.textArea, rtlText]}
                    />
                </View>

                <View style={styles.sectionCard}>
                    <Text style={[styles.cardHeading, rtlText]}>
                        💊 {t("doctor.consultation.prescription")}
                    </Text>

                    <Text style={inputTitleStyle}>
                        {t("doctor.consultation.medicineName")}
                    </Text>
                    <TextInput
                        placeholder={t(
                            "doctor.consultation.medicinePlaceholder",
                        )}
                        value={medicineName}
                        onChangeText={handleMedicineNameChange}
                        onFocus={() => {
                            if (suggestions.length > 0) {
                                setShowSuggestions(true);
                            }
                        }}
                        style={styles.input}
                    />

                    {showSuggestions && (
                        <View style={styles.suggestionsBox}>
                            {suggestions.map((item) => (
                                <TouchableOpacity
                                    key={item.id}
                                    onPress={() => selectSuggestion(item)}
                                    style={styles.suggestionItem}
                                >
                                    <View>
                                        <Text style={styles.suggestionName}>
                                            {item.name}
                                        </Text>
                                        <Text style={styles.suggestionStrength}>
                                            {item.strength || ""}
                                        </Text>
                                    </View>

                                    <Text
                                        style={[
                                            styles.stockText,
                                            {
                                                color:
                                                    (item.stock || 0) > 0
                                                        ? "#16A34A"
                                                        : "#DC2626",
                                            },
                                        ]}
                                    >
                                        {(item.stock || 0) > 0
                                            ? t("doctor.consultation.inStock")
                                            : t("doctor.consultation.outOfStock")}
                                    </Text>
                                </TouchableOpacity>
                            ))}

                            <View style={styles.suggestionFooter}>
                                <Text style={styles.suggestionFooterText}>
                                    {t(
                                        "doctor.consultation.manualMedicine",
                                    )}
                                </Text>
                            </View>
                        </View>
                    )}

                    <Text style={inputTitleStyle}>
                        {t("doctor.consultation.dosage")}
                    </Text>
                    <TextInput
                        placeholder={t(
                            "doctor.consultation.dosagePlaceholder",
                        )}
                        value={dosage}
                        onChangeText={setDosage}
                        style={styles.input}
                    />

                    <Text style={inputTitleStyle}>
                        {t("doctor.consultation.quantity")}
                    </Text>
                    <TextInput
                        placeholder={t(
                            "doctor.consultation.quantityPlaceholder",
                        )}
                        value={quantity}
                        onChangeText={setQuantity}
                        style={styles.input}
                    />

                    <Text style={inputTitleStyle}>
                        {t("doctor.consultation.duration")}
                    </Text>
                    <TextInput
                        placeholder={t(
                            "doctor.consultation.durationPlaceholder",
                        )}
                        value={duration}
                        onChangeText={setDuration}
                        style={styles.input}
                    />

                    <Text style={inputTitleStyle}>
                        {t("doctor.consultation.instructions")}
                    </Text>
                    <TextInput
                        placeholder={t(
                            "doctor.consultation.instructionsPlaceholder",
                        )}
                        value={instructions}
                        onChangeText={setInstructions}
                        multiline
                        style={[styles.textArea, rtlText]}
                    />

                    <Text style={inputTitleStyle}>
                        {t("doctor.consultation.timing")}
                    </Text>

                    <View style={styles.timingRow}>
                        <TouchableOpacity
                            style={[
                                styles.timeButton,
                                morning && styles.timeButtonActive,
                            ]}
                            onPress={() => setMorning(!morning)}
                        >
                            <Text
                                style={[
                                    styles.timeButtonText,
                                    morning && styles.timeButtonTextActive,
                                ]}
                            >
                                🌞 {t("doctor.consultation.morning")}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={[
                                styles.timeButton,
                                afternoon && styles.timeButtonActive,
                            ]}
                            onPress={() => setAfternoon(!afternoon)}
                        >
                            <Text
                                style={[
                                    styles.timeButtonText,
                                    afternoon && styles.timeButtonTextActive,
                                ]}
                            >
                                ☀ {t("doctor.consultation.afternoon")}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={[
                                styles.timeButton,
                                night && styles.timeButtonActive,
                            ]}
                            onPress={() => setNight(!night)}
                        >
                            <Text
                                style={[
                                    styles.timeButtonText,
                                    night && styles.timeButtonTextActive,
                                ]}
                            >
                                🌙 {t("doctor.consultation.night")}
                            </Text>
                        </TouchableOpacity>
                    </View>

                    <TouchableOpacity
                        style={styles.addMedicineButton}
                        onPress={addMedicine}
                    >
                        <Text style={styles.addMedicineText}>
                            ➕ {t("doctor.consultation.addMedicine")}
                        </Text>
                    </TouchableOpacity>
                </View>

                <View style={styles.sectionCard}>
                    <Text style={[styles.cardHeading, rtlText]}>
                        💊 {t("doctor.consultation.addedMedicines")}
                    </Text>

                    {medicines.length === 0 ? (
                        <Text style={[styles.emptyText, rtlText]}>
                            {t("doctor.consultation.noMedicines")}
                        </Text>
                    ) : (
                        medicines.map((item, index) => (
                            <View key={index} style={styles.medicineCard}>
                                <Text style={styles.medicineName}>
                                    💊 {item.medicineName}
                                </Text>

                                <Text style={styles.medicineInfo}>
                                    {t("doctor.consultation.dosage")} :{" "}
                                    {item.dosage}
                                </Text>
                                <Text style={styles.medicineInfo}>
                                    {t("doctor.consultation.quantity")} :{" "}
                                    {item.quantity}
                                </Text>
                                <Text style={styles.medicineInfo}>
                                    {t("doctor.consultation.duration")} :{" "}
                                    {item.duration}
                                </Text>
                                <Text style={styles.medicineInfo}>
                                    {t("doctor.consultation.instructions")} :{" "}
                                    {item.instructions}
                                </Text>
                                <Text style={styles.medicineInfo}>
                                    {t("doctor.consultation.timing")} :
                                    {item.morning
                                        ? ` 🌞 ${t("doctor.consultation.morning")}`
                                        : ""}
                                    {item.afternoon
                                        ? ` ☀ ${t("doctor.consultation.afternoon")}`
                                        : ""}
                                    {item.night
                                        ? ` 🌙 ${t("doctor.consultation.night")}`
                                        : ""}
                                </Text>

                                <TouchableOpacity
                                    style={styles.deleteButton}
                                    onPress={() => removeMedicine(index)}
                                >
                                    <Text style={styles.deleteButtonText}>
                                        🗑{" "}
                                        {t("doctor.consultation.removeMedicine")}
                                    </Text>
                                </TouchableOpacity>
                            </View>
                        ))
                    )}
                </View>

                <View style={styles.sectionCard}>
                    <TouchableOpacity
                        onPress={() => setLabOpen(!labOpen)}
                        style={styles.labHeader}
                    >
                        <Text
                            style={[
                                styles.cardHeading,
                                { marginBottom: 0 },
                                rtlText,
                            ]}
                        >
                            🧪 {t("doctor.consultation.labTests")}
                            {labPicked.length
                                ? `  •  ${labPicked.length} ${t("doctor.consultation.selected")}`
                                : ""}
                        </Text>
                        <Text style={{ fontSize: 18 }}>
                            {labOpen ? "▲" : "▼"}
                        </Text>
                    </TouchableOpacity>

                    {labOpen && (
                        <>
                            {labCatalog.length === 0 && (
                                <Text style={[styles.emptyText, rtlText]}>
                                    {t("doctor.consultation.emptyCatalog")}
                                </Text>
                            )}

                            {labCatalog.map((test) => {
                                const on = labPicked.includes(test.id);

                                return (
                                    <TouchableOpacity
                                        key={test.id}
                                        onPress={() =>
                                            setLabPicked((p) =>
                                                on
                                                    ? p.filter(
                                                        (x) => x !== test.id,
                                                    )
                                                    : [...p, test.id],
                                            )
                                        }
                                        style={[
                                            styles.labTestButton,
                                            on && styles.timeButtonActive,
                                        ]}
                                    >
                                        <Text
                                            style={[
                                                styles.timeButtonText,
                                                on &&
                                                styles.timeButtonTextActive,
                                            ]}
                                        >
                                            {on ? "✅ " : "⬜ "}
                                            {test.name}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}

                            <Text style={inputTitleStyle}>
                                {t("doctor.consultation.labNotes")}
                            </Text>
                            <TextInput
                                value={labNotes}
                                onChangeText={setLabNotes}
                                placeholder={t(
                                    "doctor.consultation.labNotesPlaceholder",
                                )}
                                multiline
                                style={[styles.textArea, rtlText]}
                            />
                        </>
                    )}
                </View>

                <View style={styles.voiceCard}>
                    <Text style={[styles.voiceTitle, rtlText]}>
                        🎤 {t("doctor.consultation.voiceAssistant")}
                    </Text>

                    <Text style={[styles.voiceDescription, rtlText]}>
                        {t("doctor.consultation.voiceDescription")}
                    </Text>

                    <TouchableOpacity
                        style={styles.voiceButton}
                        onPress={() => setVoiceOpen(true)}
                    >
                        <Text style={styles.voiceButtonText}>
                            🎙 {t("doctor.consultation.startRecording")}
                        </Text>
                    </TouchableOpacity>
                </View>

                <TouchableOpacity
                    style={[
                        styles.submitButton,
                        saving && { opacity: 0.6 },
                    ]}
                    onPress={savePrescription}
                    disabled={saving}
                >
                    {saving ? (
                        <ActivityIndicator color="#0D9488" />
                    ) : (
                        <Text style={styles.submitButtonText}>
                            ✅ {t("doctor.consultation.submit")}
                        </Text>
                    )}
                </TouchableOpacity>
            </ScrollView>

            <VoicePrescriptionModal
                visible={voiceOpen}
                onClose={() => setVoiceOpen(false)}
                inventory={inventoryMedicines}
                onConfirm={applyVoice}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#F4F7FC",
    },
    header: {
        backgroundColor: "#0D9488",
        paddingTop: 55,
        paddingBottom: 25,
        paddingHorizontal: 20,
        borderBottomLeftRadius: 25,
        borderBottomRightRadius: 25,
    },
    headerTitle: {
        color: "#fff",
        fontSize: 24,
        fontWeight: "700",
    },
    headerSubTitle: {
        color: "#E5E7EB",
        marginTop: 5,
        fontSize: 15,
    },
    patientCard: {
        backgroundColor: "#fff",
        margin: 15,
        borderRadius: 15,
        padding: 15,
        elevation: 3,
    },
    sectionCard: {
        backgroundColor: "#fff",
        marginHorizontal: 15,
        marginBottom: 15,
        borderRadius: 15,
        padding: 15,
        elevation: 3,
    },
    cardHeading: {
        fontSize: 18,
        fontWeight: "700",
        marginBottom: 15,
        color: "#1F2937",
    },
    infoRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        marginBottom: 10,
    },
    label: {
        color: "#6B7280",
        fontWeight: "600",
    },
    value: {
        color: "#111827",
        fontWeight: "700",
    },
    inputTitle: {
        marginTop: 10,
        marginBottom: 5,
        fontWeight: "600",
        color: "#374151",
    },
    input: {
        borderWidth: 1,
        borderColor: "#E5E7EB",
        borderRadius: 10,
        padding: 12,
        backgroundColor: "#fff",
    },
    textArea: {
        borderWidth: 1,
        borderColor: "#E5E7EB",
        borderRadius: 10,
        padding: 12,
        minHeight: 90,
        textAlignVertical: "top",
        backgroundColor: "#fff",
    },
    timingRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        marginTop: 15,
    },
    timeButton: {
        flex: 1,
        marginHorizontal: 3,
        padding: 10,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: "#D1D5DB",
        alignItems: "center",
    },
    timeButtonActive: {
        backgroundColor: "#0D9488",
    },
    timeButtonText: {
        color: "#374151",
        fontWeight: "600",
        fontSize: 13,
    },
    timeButtonTextActive: {
        color: "#fff",
    },
    addMedicineButton: {
        backgroundColor: "#0D9488",
        marginTop: 20,
        padding: 15,
        borderRadius: 10,
        alignItems: "center",
    },
    addMedicineText: {
        color: "#fff",
        fontWeight: "700",
        fontSize: 16,
    },
    emptyText: {
        color: "#6B7280",
        textAlign: "center",
        paddingVertical: 20,
    },
    medicineCard: {
        backgroundColor: "#F9FAFB",
        borderRadius: 12,
        padding: 15,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: "#E5E7EB",
    },
    medicineName: {
        fontWeight: "700",
        fontSize: 16,
        marginBottom: 8,
        color: "#111827",
    },
    medicineInfo: {
        color: "#4B5563",
        marginBottom: 4,
    },
    deleteButton: {
        backgroundColor: "#EF4444",
        marginTop: 12,
        padding: 10,
        borderRadius: 8,
        alignItems: "center",
    },
    deleteButtonText: {
        color: "#fff",
        fontWeight: "700",
    },
    voiceCard: {
        backgroundColor: "#EEF4FF",
        marginHorizontal: 15,
        marginBottom: 20,
        borderRadius: 15,
        padding: 18,
        borderWidth: 1,
        borderColor: "#BFDBFE",
    },
    voiceTitle: {
        fontSize: 18,
        fontWeight: "700",
        color: "#1E40AF",
    },
    voiceDescription: {
        marginTop: 10,
        color: "#374151",
        lineHeight: 22,
    },
    voiceButton: {
        backgroundColor: "#DC2626",
        marginTop: 18,
        padding: 15,
        borderRadius: 10,
        alignItems: "center",
    },
    voiceButtonText: {
        color: "#fff",
        fontWeight: "700",
        fontSize: 16,
    },
    submitButton: {
        backgroundColor: "#16A34A",
        marginHorizontal: 15,
        marginBottom: 40,
        padding: 18,
        borderRadius: 12,
        alignItems: "center",
    },
    submitButtonText: {
        color: "#fff",
        fontSize: 18,
        fontWeight: "700",
    },
    suggestionsBox: {
        backgroundColor: "#fff",
        borderRadius: 10,
        borderWidth: 1,
        borderColor: "#E5E7EB",
        marginTop: -8,
        marginBottom: 10,
        maxHeight: 220,
        overflow: "hidden",
    },
    suggestionItem: {
        padding: 12,
        borderBottomWidth: 1,
        borderBottomColor: "#F3F4F6",
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    suggestionName: {
        fontWeight: "700",
        color: "#111827",
    },
    suggestionStrength: {
        color: "#6B7280",
        fontSize: 12,
    },
    stockText: {
        fontWeight: "700",
        fontSize: 12,
    },
    suggestionFooter: {
        padding: 10,
        backgroundColor: "#F9FAFB",
    },
    suggestionFooterText: {
        color: "#9CA3AF",
        fontSize: 12,
        textAlign: "center",
    },
    labHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
    },
    labTestButton: {
        marginBottom: 8,
        flexDirection: "row",
        justifyContent: "space-between",
        paddingHorizontal: 14,
        padding: 10,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: "#D1D5DB",
        alignItems: "center",
    },
});
