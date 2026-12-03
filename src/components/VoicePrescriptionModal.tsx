
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { useVoiceDictation } from "@/src/hooks/useVoiceDictation";
import { InventoryMedicine } from "@/src/utils/medicineMatch";
import { correctText } from "@/src/utils/voiceCorrect";
import {
    ParsedMedicine,
    ParsedVoice,
    parseVoice,
} from "@/src/utils/voiceParser";
import { Ionicons } from "@expo/vector-icons";
import React, { useMemo, useState } from "react";
import {
    Alert,
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

type Props = {
    visible: boolean;
    onClose: () => void;
    inventory: InventoryMedicine[];
    onConfirm: (data: ParsedVoice) => void;
};

const KEYWORDS = [
    "symptoms",
    "diagnosis",
    "medicines",
    "notes",
    "morning",
    "afternoon",
    "night",
    "after meal",
    "before meal",
    "twice a day",
    "three times a day",
    "days",
    "next",
];

const suggestFor = (name: string, inventory: InventoryMedicine[]) => {
    const q = name.trim().toLowerCase();
    if (q.length < 2) return [];

    const head = q.slice(0, 3);

    return inventory
        .filter((m: any) => {
            const n = String(m.name || "").toLowerCase();
            return n.includes(q) || q.includes(n) || n.startsWith(head);
        })
        .slice(0, 4);
};

export default function VoicePrescriptionModal({
    visible,
    onClose,
    inventory,
    onConfirm,
}: Props) {
    const { t } = useTranslation();
    const { isUrdu } = useLanguage();

    const [lang, setLang] = useState("en-US");
    const [step, setStep] = useState<"record" | "review">("record");
    const [symptoms, setSymptoms] = useState("");
    const [diagnosis, setDiagnosis] = useState("");
    const [notes, setNotes] = useState("");
    const [meds, setMeds] = useState<ParsedMedicine[]>([]);

    const rtl = isUrdu
        ? {
            writingDirection: "rtl" as const,
            textAlign: "right" as const,
        }
        : {};

    const rowDirection = isUrdu
        ? ("row-reverse" as const)
        : ("row" as const);

    const hints = useMemo(
        () => [
            ...inventory
                .map((m: any) => String(m.name || ""))
                .filter(Boolean),
            ...KEYWORDS,
        ],
        [inventory],
    );

    const v = useVoiceDictation(lang, hints);

    const close = () => {
        v.abort();
        setStep("record");
        v.setText("");
        onClose();
    };

    const process = () => {
        v.stop();

        const full = correctText(v.display.trim(), inventory);

        if (!full) {
            Alert.alert(
                t("voicePrescription.nothingSpokenTitle"),
                t("voicePrescription.nothingSpokenMessage"),
            );
            return;
        }

        const p = parseVoice(full, inventory);

        setSymptoms(p.symptoms);
        setDiagnosis(p.diagnosis);
        setNotes(p.notes);
        setMeds(p.medicines);
        setStep("review");
    };

    const editMed = (i: number, patch: Partial<ParsedMedicine>) =>
        setMeds((prev) =>
            prev.map((m, j) => (j === i ? { ...m, ...patch } : m)),
        );

    const pickSuggestion = (i: number, it: any) =>
        setMeds((prev) =>
            prev.map((m, j) => {
                if (j !== i) return m;

                const stock = Number(it.stock || 0);

                const issues = m.issues.filter(
                    (x) =>
                        !x.startsWith("Inventory") &&
                        !x.startsWith("Out of stock") &&
                        !x.startsWith("Dawai ka naam"),
                );

                if (stock <= 0) {
                    issues.unshift(t("voicePrescription.outOfStock"));
                }

                return {
                    ...m,
                    medicineName: it.name,
                    matched: true,
                    stock,
                    issues,
                };
            }),
        );

    const confirm = () => {
        if (meds.some((m) => !m.medicineName.trim())) {
            Alert.alert(
                t("voicePrescription.nameRequiredTitle"),
                t("voicePrescription.nameRequiredMessage"),
            );
            return;
        }

        onConfirm({
            symptoms,
            diagnosis,
            notes,
            medicines: meds,
        });

        close();
    };

    return (
        <Modal
            visible={visible}
            animationType="slide"
            onRequestClose={close}
        >
            <View style={s.screen}>
                <View
                    style={[
                        s.header,
                        { flexDirection: rowDirection },
                    ]}
                >
                    <TouchableOpacity
                        style={[
                            s.closeBtn,
                            isUrdu
                                ? { marginRight: 0, marginLeft: 12 }
                                : { marginRight: 12, marginLeft: 0 },
                        ]}
                        onPress={close}
                    >
                        <Ionicons name="close" size={22} color="#334155" />
                    </TouchableOpacity>

                    <View style={{ flex: 1 }}>
                        <Text style={[s.title, rtl]}>
                            🎙 {t("voicePrescription.title")}
                        </Text>

                        <Text style={[s.sub, rtl]}>
                            {step === "record"
                                ? t("voicePrescription.recordSubtitle")
                                : t("voicePrescription.reviewSubtitle")}
                        </Text>
                    </View>
                </View>

                {step === "record" ? (
                    <ScrollView
                        contentContainerStyle={{ padding: 18 }}
                        keyboardShouldPersistTaps="handled"
                    >
                        <View
                            style={[
                                s.langRow,
                                { flexDirection: rowDirection },
                            ]}
                        >
                            {[
                                ["en-US", "English"],
                                ["en-IN", "English (India)"],
                            ].map(([code, label]) => (
                                <TouchableOpacity
                                    key={code}
                                    onPress={() => setLang(code)}
                                    style={[
                                        s.langBtn,
                                        lang === code && s.langOn,
                                    ]}
                                    disabled={v.listening}
                                >
                                    <Text
                                        style={[
                                            s.langT,
                                            lang === code && { color: "#fff" },
                                        ]}
                                    >
                                        {label}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>

                        <View style={s.tip}>
                            <Text
                                style={[
                                    {
                                        fontWeight: "800",
                                        color: "#1E40AF",
                                    },
                                    rtl,
                                ]}
                            >
                                {t("voicePrescription.speakExample")}
                            </Text>

                            <Text style={[s.tipT, rtl]}>
                                {t("voicePrescription.exampleText")}
                            </Text>

                            <Text
                                style={[
                                    s.tipT,
                                    { marginTop: 6 },
                                    rtl,
                                ]}
                            >
                                {t("voicePrescription.pauseHint")}
                            </Text>
                        </View>

                        <TouchableOpacity
                            style={[
                                s.mic,
                                v.listening && {
                                    backgroundColor: "#DC2626",
                                },
                            ]}
                            onPress={v.listening ? v.stop : v.start}
                        >
                            <Ionicons
                                name={v.listening ? "stop" : "mic"}
                                size={30}
                                color="#fff"
                            />

                            <Text style={s.micT}>
                                {v.listening
                                    ? t("voicePrescription.listening")
                                    : t("voicePrescription.startRecording")}
                            </Text>
                        </TouchableOpacity>

                        {!!v.error && (
                            <Text style={[s.err, rtl]}>
                                {v.error}
                            </Text>
                        )}

                        <Text style={[s.label, rtl]}>
                            {t("voicePrescription.textLabel")}
                        </Text>

                        <TextInput
                            value={v.display}
                            onChangeText={v.edit}
                            editable={!v.listening}
                            multiline
                            placeholder={t(
                                "voicePrescription.speechPlaceholder",
                            )}
                            style={[
                                s.box,
                                { minHeight: 140 },
                                rtl,
                            ]}
                        />

                        <TouchableOpacity
                            style={s.primary}
                            onPress={process}
                        >
                            <Text style={s.primaryT}>
                                {t("voicePrescription.process")}
                            </Text>
                        </TouchableOpacity>
                    </ScrollView>
                ) : (
                    <ScrollView
                        contentContainerStyle={{ padding: 18 }}
                        keyboardShouldPersistTaps="handled"
                    >
                        <Text style={[s.label, rtl]}>
                            {t("voicePrescription.textLabelSymptoms")}
                        </Text>

                        <TextInput
                            value={symptoms}
                            onChangeText={setSymptoms}
                            multiline
                            style={[s.box, rtl]}
                        />

                        <Text style={[s.label, rtl]}>
                            {t("voicePrescription.diagnosis")}
                        </Text>

                        <TextInput
                            value={diagnosis}
                            onChangeText={setDiagnosis}
                            multiline
                            style={[s.box, rtl]}
                        />

                        <Text style={[s.label, rtl]}>
                            {t("voicePrescription.clinicalNotes")}
                        </Text>

                        <TextInput
                            value={notes}
                            onChangeText={setNotes}
                            multiline
                            style={[s.box, rtl]}
                        />

                        <Text style={[s.label, { marginTop: 14 }, rtl]}>
                            {t("voicePrescription.medicines")} ({meds.length})
                        </Text>

                        {meds.length === 0 && (
                            <Text style={[s.mut, rtl]}>
                                {t("voicePrescription.noMedicine")}
                            </Text>
                        )}

                        {meds.map((m, i) => {
                            const sugg = !m.matched
                                ? suggestFor(m.medicineName, inventory)
                                : [];

                            return (
                                <View key={i} style={s.card}>
                                    <View
                                        style={{
                                            flexDirection: rowDirection,
                                            alignItems: "center",
                                        }}
                                    >
                                        <TextInput
                                            value={m.medicineName}
                                            onChangeText={(value) =>
                                                editMed(i, {
                                                    medicineName: value,
                                                    matched: false,
                                                })
                                            }
                                            placeholder={t(
                                                "voicePrescription.medicineNamePlaceholder",
                                            )}
                                            style={[
                                                s.in,
                                                {
                                                    flex: 1,
                                                    fontWeight: "800",
                                                },
                                            ]}
                                        />

                                        <TouchableOpacity
                                            onPress={() =>
                                                setMeds((p) =>
                                                    p.filter(
                                                        (_, j) => j !== i,
                                                    ),
                                                )
                                            }
                                            style={{
                                                marginLeft: isUrdu ? 0 : 10,
                                                marginRight: isUrdu ? 10 : 0,
                                            }}
                                        >
                                            <Ionicons
                                                name="trash-outline"
                                                size={22}
                                                color="#DC2626"
                                            />
                                        </TouchableOpacity>
                                    </View>

                                    {sugg.length > 0 && (
                                        <View style={{ marginTop: 8 }}>
                                            <Text style={[s.hint, rtl]}>
                                                {t(
                                                    "voicePrescription.suggestionTitle",
                                                )}
                                            </Text>

                                            <View
                                                style={{
                                                    flexDirection: rowDirection,
                                                    flexWrap: "wrap",
                                                    gap: 6,
                                                    marginTop: 6,
                                                }}
                                            >
                                                {sugg.map((it: any) => (
                                                    <TouchableOpacity
                                                        key={it.id || it.name}
                                                        style={s.chip}
                                                        onPress={() =>
                                                            pickSuggestion(i, it)
                                                        }
                                                    >
                                                        <Text style={s.chipT}>
                                                            {it.name}
                                                        </Text>
                                                    </TouchableOpacity>
                                                ))}
                                            </View>
                                        </View>
                                    )}

                                    {m.matched && (m.stock ?? 0) > 0 && (
                                        <Text style={[s.ok, rtl]}>
                                            {t(
                                                "voicePrescription.inInventory",
                                            ).replace(
                                                "{stock}",
                                                String(m.stock),
                                            )}
                                        </Text>
                                    )}

                                    {m.issues.map((x, k) => (
                                        <Text key={k} style={[s.warn, rtl]}>
                                            ⚠ {x}
                                        </Text>
                                    ))}

                                    <View
                                        style={{
                                            flexDirection: rowDirection,
                                            gap: 8,
                                            marginTop: 8,
                                        }}
                                    >
                                        <TextInput
                                            value={m.dosage}
                                            onChangeText={(value) =>
                                                editMed(i, {
                                                    dosage: value,
                                                })
                                            }
                                            placeholder={t(
                                                "voicePrescription.dosePlaceholder",
                                            )}
                                            style={[s.in, { flex: 1 }]}
                                        />

                                        <TextInput
                                            value={m.quantity}
                                            onChangeText={(value) =>
                                                editMed(i, {
                                                    quantity: value,
                                                })
                                            }
                                            placeholder={t(
                                                "voicePrescription.quantityPlaceholder",
                                            )}
                                            style={[s.in, { flex: 1 }]}
                                        />
                                    </View>

                                    <View
                                        style={{
                                            flexDirection: rowDirection,
                                            gap: 8,
                                            marginTop: 8,
                                        }}
                                    >
                                        <TextInput
                                            value={m.duration}
                                            onChangeText={(value) =>
                                                editMed(i, {
                                                    duration: value,
                                                })
                                            }
                                            placeholder={t(
                                                "voicePrescription.durationPlaceholder",
                                            )}
                                            style={[s.in, { flex: 1 }]}
                                        />

                                        <TextInput
                                            value={m.instructions}
                                            onChangeText={(value) =>
                                                editMed(i, {
                                                    instructions: value,
                                                })
                                            }
                                            placeholder={t(
                                                "voicePrescription.instructionsPlaceholder",
                                            )}
                                            style={[
                                                s.in,
                                                { flex: 1 },
                                                rtl,
                                            ]}
                                        />
                                    </View>

                                    <View
                                        style={{
                                            flexDirection: rowDirection,
                                            gap: 8,
                                            marginTop: 10,
                                        }}
                                    >
                                        {([
                                            [
                                                "morning",
                                                t("voicePrescription.morning"),
                                            ],
                                            [
                                                "afternoon",
                                                t("voicePrescription.afternoon"),
                                            ],
                                            [
                                                "night",
                                                t("voicePrescription.night"),
                                            ],
                                        ] as const).map(([key, label]) => (
                                            <TouchableOpacity
                                                key={key}
                                                onPress={() =>
                                                    editMed(i, {
                                                        [key]: !m[key],
                                                    } as any)
                                                }
                                                style={[
                                                    s.tm,
                                                    m[key] && s.tmOn,
                                                ]}
                                            >
                                                <Text
                                                    style={[
                                                        s.tmT,
                                                        m[key] && {
                                                            color: "#fff",
                                                        },
                                                    ]}
                                                >
                                                    {label}
                                                </Text>
                                            </TouchableOpacity>
                                        ))}
                                    </View>
                                </View>
                            );
                        })}

                        <TouchableOpacity
                            style={s.primary}
                            onPress={confirm}
                        >
                            <Text style={s.primaryT}>
                                {t("voicePrescription.confirm")}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={() => setStep("record")}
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
                                {t("voicePrescription.back")}
                            </Text>
                        </TouchableOpacity>
                    </ScrollView>
                )}
            </View>
        </Modal>
    );
}

const s = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: "#F8FAFC",
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#fff",
        paddingTop: 48,
        paddingBottom: 14,
        paddingHorizontal: 18,
        borderBottomWidth: 1,
        borderBottomColor: "#E2E8F0",
    },
    closeBtn: {
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: "#F1F5F9",
        justifyContent: "center",
        alignItems: "center",
        marginRight: 12,
    },
    title: {
        fontSize: 19,
        fontWeight: "800",
        color: "#0F172A",
    },
    sub: {
        color: "#64748B",
        fontSize: 12,
        marginTop: 3,
    },
    langRow: {
        flexDirection: "row",
        gap: 8,
    },
    langBtn: {
        flex: 1,
        padding: 10,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: "#CBD5E1",
        alignItems: "center",
        backgroundColor: "#fff",
    },
    langOn: {
        backgroundColor: "#2563EB",
        borderColor: "#2563EB",
    },
    langT: {
        fontWeight: "700",
        color: "#334155",
        fontSize: 13,
    },
    tip: {
        backgroundColor: "#EFF6FF",
        borderRadius: 12,
        padding: 12,
        marginTop: 14,
    },
    tipT: {
        color: "#334155",
        marginTop: 6,
        lineHeight: 20,
        fontSize: 13,
    },
    mic: {
        backgroundColor: "#2563EB",
        borderRadius: 16,
        paddingVertical: 18,
        alignItems: "center",
        marginTop: 16,
    },
    micT: {
        color: "#fff",
        fontWeight: "800",
        marginTop: 6,
    },
    err: {
        color: "#DC2626",
        marginTop: 10,
        fontSize: 12,
    },
    label: {
        color: "#334155",
        fontWeight: "800",
        marginTop: 16,
        marginBottom: 6,
    },
    box: {
        backgroundColor: "#fff",
        borderWidth: 1,
        borderColor: "#CBD5E1",
        borderRadius: 12,
        padding: 12,
        minHeight: 70,
        textAlignVertical: "top",
    },
    primary: {
        backgroundColor: "#16A34A",
        borderRadius: 12,
        height: 52,
        justifyContent: "center",
        alignItems: "center",
        marginTop: 20,
    },
    primaryT: {
        color: "#fff",
        fontWeight: "800",
        fontSize: 15,
    },
    mut: {
        color: "#94A3B8",
    },
    card: {
        backgroundColor: "#fff",
        borderRadius: 14,
        padding: 12,
        marginTop: 10,
        borderWidth: 1,
        borderColor: "#E2E8F0",
    },
    in: {
        borderWidth: 1,
        borderColor: "#E2E8F0",
        borderRadius: 10,
        paddingHorizontal: 10,
        paddingVertical: 9,
        backgroundColor: "#fff",
    },
    ok: {
        color: "#16A34A",
        fontSize: 12,
        marginTop: 6,
        fontWeight: "700",
    },
    warn: {
        color: "#B45309",
        fontSize: 12,
        marginTop: 4,
    },
    hint: {
        color: "#64748B",
        fontSize: 12,
    },
    chip: {
        backgroundColor: "#DBEAFE",
        borderRadius: 16,
        paddingHorizontal: 12,
        paddingVertical: 6,
    },
    chipT: {
        color: "#1E40AF",
        fontWeight: "700",
        fontSize: 12,
    },
    tm: {
        flex: 1,
        paddingVertical: 9,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: "#CBD5E1",
        alignItems: "center",
    },
    tmOn: {
        backgroundColor: "#2563EB",
        borderColor: "#2563EB",
    },
    tmT: {
        fontSize: 12,
        fontWeight: "700",
        color: "#334155",
    },
});
