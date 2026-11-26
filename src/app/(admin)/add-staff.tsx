import BackButton from "@/src/components/BackButton";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import {
    createStaffAccount,
    findDeletedByEmail,
    friendlyAuthError,
    generatePassword,
    isValidEmail,
    restoreStaffAccount,
    roleMeta,
    STAFF_ROLES,
    staffFields,
    StaffRole,
    validateStaff,
} from "@/src/utils/adminService";
import {
    formatPhoneInput,
    normalizeDigits,
} from "@/src/utils/inputFormatters";
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Modal,
    Platform,
    ScrollView,
    Share,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

export default function AddStaff() {
    const { user } = useAuth();
    const { t } = useTranslation();
    const { isUrdu } = useLanguage();

    const textDirection = isUrdu ? "rtl" : "ltr";
    const textAlign = isUrdu ? "right" : "left";

    const [role, setRole] = useState<StaffRole>("doctor");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState(generatePassword());
    const [gender, setGender] = useState("");
    const [vals, setVals] = useState<Record<string, string>>({});
    const [busy, setBusy] = useState(false);

    const [created, setCreated] = useState<null | {
        role: StaffRole;
        email: string;
        password: string;
        name: string;
    }>(null);

    const fields = staffFields(role);

    const set = (key: string, value: string) =>
        setVals((previous) => ({
            ...previous,
            [key]: value,
        }));

    const getRoleLabel = (value: StaffRole) => {
        switch (value) {
            case "doctor":
                return isUrdu ? "ڈاکٹر" : "Doctor";
            case "pharmacy":
                return isUrdu ? "فارمیسی" : "Pharmacy";
            case "reception":
                return isUrdu ? "استقبالیہ" : "Reception";
            case "lab":
                return isUrdu ? "لیبارٹری" : "Lab";
            default:
                return roleMeta(value).label;
        }
    };

    const getGenderLabel = (value: string) => {
        if (value === "Male") return t("admin.addStaff.male");
        if (value === "Female") return t("admin.addStaff.female");
        return t("admin.addStaff.other");
    };

    const getFieldLabel = (key: string, fallback: string) => {
        if (!isUrdu) return fallback;

        const labels: Record<string, string> = {
            name: "پورا نام",
            phone: "فون نمبر",
            specialization: "خصوصیت",
            designation: "عہدہ",
            qualification: "تعلیم",
            cnic: "شناختی کارڈ نمبر",
            address: "پتہ",
            experience: "تجربہ",
        };

        return labels[key] || fallback;
    };

    const getFieldPlaceholder = (
        key: string,
        fallback: string,
    ) => {
        if (!isUrdu) return fallback;

        const placeholders: Record<string, string> = {
            name: "پورا نام درج کریں",
            phone: "فون نمبر درج کریں",
            specialization: "خصوصیت درج کریں",
            designation: "عہدہ درج کریں",
            qualification: "تعلیم درج کریں",
            cnic: "شناختی کارڈ نمبر درج کریں",
            address: "پتہ درج کریں",
            experience: "تجربہ درج کریں",
        };

        return placeholders[key] || fallback;
    };

    const reset = () => {
        setVals({});
        setEmail("");
        setGender("");
        setPassword(generatePassword());
        setCreated(null);
    };

    const buildProfile = () => {
        const profile: Record<string, any> = { gender };

        fields.forEach((field) => {
            const value = (vals[field.key] || "").trim();

            profile[field.key] =
                field.key === "phone"
                    ? normalizeDigits(value)
                    : value;
        });

        return profile;
    };

    const create = async (cleanEmail: string) => {
        setBusy(true);

        try {
            const profile = buildProfile();

            await createStaffAccount(
                {
                    role,
                    email: cleanEmail,
                    password,
                    profile,
                },
                user!.uid,
            );

            setCreated({
                role,
                email: cleanEmail,
                password,
                name: profile.name,
            });
        } catch (e: any) {
            if (e?.code === "auth/email-already-in-use") {
                try {
                    const oldUid = await findDeletedByEmail(cleanEmail);

                    if (oldUid) {
                        setBusy(false);

                        Alert.alert(
                            t("admin.addStaff.oldAccountFound"),
                            `${cleanEmail}\n\n${t("admin.addStaff.restoreMessage")}`,
                            [
                                {
                                    text: t("admin.addStaff.no"),
                                    style: "cancel",
                                },
                                {
                                    text: t("admin.addStaff.yesRestore"),
                                    onPress: () =>
                                        restore(oldUid, cleanEmail),
                                },
                            ],
                        );

                        return;
                    }
                } catch (e2) {
                    console.log("FIND DELETED:", e2);
                }
            }

            console.log("CREATE STAFF:", e);

            Alert.alert(
                t("admin.addStaff.accountNotCreated"),
                friendlyAuthError(e),
            );
        }

        setBusy(false);
    };

    const restore = async (
        oldUid: string,
        cleanEmail: string,
    ) => {
        setBusy(true);

        try {
            await restoreStaffAccount(
                oldUid,
                cleanEmail,
                role,
                buildProfile(),
                user!.uid,
            );

            Alert.alert(
                t("admin.addStaff.restored"),
                t("admin.addStaff.restoredMessage"),
            );

            reset();
        } catch (e: any) {
            Alert.alert(
                t("admin.addStaff.restorationFailed"),
                friendlyAuthError(e),
            );
        }

        setBusy(false);
    };

    const submit = () => {
        if (busy) return;

        const err = validateStaff(fields, vals);

        if (err) {
            Alert.alert(t("admin.addStaff.pleaseCheck"), err);
            return;
        }

        const cleanEmail = email.trim().toLowerCase();

        if (!isValidEmail(cleanEmail)) {
            Alert.alert(
                t("admin.addStaff.loginEmail"),
                t("admin.addStaff.emailError"),
            );
            return;
        }

        if (password.length < 8) {
            Alert.alert(
                t("admin.addStaff.temporaryPassword"),
                t("admin.addStaff.passwordError"),
            );
            return;
        }

        Alert.alert(
            t("admin.addStaff.confirm"),
            `${t("admin.addStaff.roleLabel")}: ${getRoleLabel(role)}\n${t("admin.addStaff.name")}: ${(vals.name || "").trim()}\nEmail: ${cleanEmail}\n\n${isUrdu ? "اگر کوئی معلومات غلط ہیں تو واپس جائیں۔ آپ بعد میں کردار اور ای میل تبدیل کر سکتے ہیں۔" : 'If anything is incorrect, press "Back" now. You can change the role and email later.'}`,
            [
                {
                    text: t("admin.addStaff.back"),
                    style: "cancel",
                },
                {
                    text: t("admin.addStaff.yesCreate"),
                    onPress: () => create(cleanEmail),
                },
            ],
        );
    };

    const shareCreds = () => {
        if (!created) return;

        Share.share({
            message:
                `MediCare AI - ${getRoleLabel(created.role)} Account\n\n` +
                `Login Email: ${created.email}\n` +
                `Temporary Password: ${created.password}\n\n` +
                `1) ${t("admin.addStaff.loginStep")}\n` +
                `2) ${t("admin.addStaff.verifyStep")}\n` +
                `3) ${t("admin.addStaff.passwordStep")}\n\n` +
                t("admin.addStaff.doNotShare"),
        });
    };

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
                    <BackButton />

                    <View style={{ flex: 1 }}>
                        <Text
                            style={[
                                s.title,
                                {
                                    textAlign,
                                    writingDirection: textDirection,
                                },
                            ]}
                        >
                            {t("admin.addStaff.title")}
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
                            {t("admin.addStaff.subtitle")}
                        </Text>
                    </View>
                </View>

                <View style={s.body}>
                    <Text
                        style={[
                            s.label,
                            { textAlign, writingDirection: textDirection },
                        ]}
                    >
                        {t("admin.addStaff.role")}
                    </Text>

                    <View style={s.roleRow}>
                        {STAFF_ROLES.map((r) => (
                            <TouchableOpacity
                                key={r.key}
                                onPress={() => setRole(r.key)}
                                style={[
                                    s.roleBtn,
                                    role === r.key && {
                                        backgroundColor: r.color,
                                        borderColor: r.color,
                                    },
                                ]}
                            >
                                <Ionicons
                                    name={r.icon}
                                    size={20}
                                    color={
                                        role === r.key ? "#fff" : r.color
                                    }
                                />

                                <Text
                                    style={[
                                        s.roleT,
                                        role === r.key && {
                                            color: "#fff",
                                        },
                                    ]}
                                >
                                    {getRoleLabel(r.key)}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>

                    <Text
                        style={[
                            s.label,
                            { textAlign, writingDirection: textDirection },
                        ]}
                    >
                        {t("admin.addStaff.loginEmail")} *
                    </Text>

                    <TextInput
                        value={email}
                        onChangeText={setEmail}
                        autoCapitalize="none"
                        keyboardType="email-address"
                        placeholder={t("admin.addStaff.emailPlaceholder")}
                        style={[
                            s.input,
                            {
                                writingDirection: "ltr",
                                textAlign: "left",
                            },
                        ]}
                    />

                    <Text
                        style={[
                            s.hint,
                            { textAlign, writingDirection: textDirection },
                        ]}
                    >
                        {t("admin.addStaff.emailHint")}
                    </Text>

                    <Text
                        style={[
                            s.label,
                            { textAlign, writingDirection: textDirection },
                        ]}
                    >
                        {t("admin.addStaff.temporaryPassword")} *
                    </Text>

                    <View style={{ flexDirection: "row" }}>
                        <TextInput
                            value={password}
                            onChangeText={setPassword}
                            autoCapitalize="none"
                            style={[
                                s.input,
                                {
                                    flex: 1,
                                    fontWeight: "700",
                                    writingDirection: "ltr",
                                    textAlign: "left",
                                },
                            ]}
                        />

                        <TouchableOpacity
                            style={s.genBtn}
                            onPress={() =>
                                setPassword(generatePassword())
                            }
                        >
                            <Ionicons
                                name="refresh"
                                size={20}
                                color="#fff"
                            />
                        </TouchableOpacity>
                    </View>

                    <Text
                        style={[
                            s.label,
                            { textAlign, writingDirection: textDirection },
                        ]}
                    >
                        {t("admin.addStaff.gender")}
                    </Text>

                    <View style={{ flexDirection: "row", gap: 8 }}>
                        {["Male", "Female", "Other"].map((g) => (
                            <TouchableOpacity
                                key={g}
                                onPress={() => setGender(g)}
                                style={[
                                    s.gBtn,
                                    gender === g && s.gOn,
                                ]}
                            >
                                <Text
                                    style={[
                                        s.gT,
                                        gender === g && { color: "#fff" },
                                    ]}
                                >
                                    {getGenderLabel(g)}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>

                    {fields.map((field) => (
                        <View key={field.key}>
                            <Text
                                style={[
                                    s.label,
                                    {
                                        textAlign,
                                        writingDirection: textDirection,
                                    },
                                ]}
                            >
                                {getFieldLabel(field.key, field.label)}
                                {field.required ? " *" : ""}
                            </Text>

                            <TextInput
                                value={vals[field.key] || ""}
                                onChangeText={(value) =>
                                    set(
                                        field.key,
                                        field.key === "phone"
                                            ? formatPhoneInput(value)
                                            : value,
                                    )
                                }
                                placeholder={getFieldPlaceholder(
                                    field.key,
                                    field.placeholder ?? "",
                                )}
                                keyboardType={field.keyboard || "default"}
                                multiline={field.multiline}
                                maxLength={
                                    field.key === "cnic"
                                        ? 15
                                        : field.key === "phone"
                                            ? 12
                                            : undefined
                                }
                                style={[
                                    s.input,
                                    {
                                        textAlign:
                                            field.key === "phone" ||
                                                field.key === "cnic"
                                                ? "left"
                                                : textAlign,
                                        writingDirection:
                                            field.key === "phone" ||
                                                field.key === "cnic"
                                                ? "ltr"
                                                : textDirection,
                                    },
                                    field.multiline && {
                                        minHeight: 70,
                                        textAlignVertical: "top",
                                    },
                                ]}
                            />
                        </View>
                    ))}

                    <TouchableOpacity
                        style={s.submit}
                        onPress={submit}
                        disabled={busy}
                    >
                        {busy ? (
                            <ActivityIndicator color="#fff" />
                        ) : (
                            <Text style={s.submitT}>
                                {t("admin.addStaff.createAccount")}
                            </Text>
                        )}
                    </TouchableOpacity>
                </View>
            </ScrollView>

            <Modal
                visible={!!created}
                transparent
                animationType="fade"
                onRequestClose={reset}
            >
                <View style={s.overlay}>
                    <View style={s.modal}>
                        <Text style={{ fontSize: 44, textAlign: "center" }}>
                            ✅
                        </Text>

                        <Text style={s.mTitle}>
                            {t("admin.addStaff.created")}
                        </Text>

                        <Text style={s.mSub}>
                            {created?.name} (
                            {created ? getRoleLabel(created.role) : ""}
                            )
                        </Text>

                        <View style={s.credBox}>
                            <Text style={s.credL}>
                                {t("admin.addStaff.email")}
                            </Text>

                            <Text style={s.credV} selectable>
                                {created?.email}
                            </Text>

                            <Text
                                style={[
                                    s.credL,
                                    { marginTop: 10 },
                                ]}
                            >
                                {t("admin.addStaff.temporaryPassword")}
                            </Text>

                            <Text style={s.credV} selectable>
                                {created?.password}
                            </Text>
                        </View>

                        <Text
                            style={[
                                s.warn,
                                {
                                    textAlign,
                                    writingDirection: textDirection,
                                },
                            ]}
                        >
                            {t("admin.addStaff.shareWarning")}
                        </Text>

                        <TouchableOpacity
                            style={s.shareBtn}
                            onPress={shareCreds}
                        >
                            <Ionicons
                                name="share-social"
                                size={18}
                                color="#fff"
                            />

                            <Text style={s.shareT}>
                                {t("admin.addStaff.shareCredentials")}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            onPress={reset}
                            style={{
                                padding: 14,
                                alignItems: "center",
                            }}
                        >
                            <Text style={s.doneT}>
                                {t("admin.addStaff.done")}
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </KeyboardAvoidingView>
    );
}

const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: "#F8FAFC" },
    header: {
        backgroundColor: "#4F46E5",
        paddingTop: 58,
        paddingBottom: 22,
        paddingHorizontal: 20,
        flexDirection: "row",
        gap: 10,
    },
    title: { color: "#fff", fontSize: 22, fontWeight: "800" },
    sub: { color: "#E0E7FF", marginTop: 4 },
    body: { padding: 18 },
    label: {
        color: "#334155",
        fontWeight: "700",
        marginTop: 14,
        marginBottom: 6,
    },
    hint: { color: "#94A3B8", fontSize: 12, marginTop: 4 },
    input: {
        borderWidth: 1,
        borderColor: "#E2E8F0",
        borderRadius: 10,
        padding: 12,
        backgroundColor: "#fff",
        color: "#111827",
    },
    roleRow: { flexDirection: "row", gap: 8 },
    roleBtn: {
        flex: 1,
        borderWidth: 1,
        borderColor: "#CBD5E1",
        borderRadius: 12,
        paddingVertical: 10,
        alignItems: "center",
        backgroundColor: "#fff",
    },
    roleT: {
        fontSize: 11,
        fontWeight: "700",
        color: "#334155",
        marginTop: 4,
    },
    genBtn: {
        backgroundColor: "#4F46E5",
        width: 48,
        marginLeft: 8,
        borderRadius: 10,
        justifyContent: "center",
        alignItems: "center",
    },
    gBtn: {
        flex: 1,
        padding: 11,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: "#CBD5E1",
        alignItems: "center",
        backgroundColor: "#fff",
    },
    gOn: { backgroundColor: "#4F46E5", borderColor: "#4F46E5" },
    gT: { fontWeight: "700", color: "#334155" },
    submit: {
        backgroundColor: "#16A34A",
        padding: 16,
        borderRadius: 12,
        alignItems: "center",
        marginTop: 26,
    },
    submitT: { color: "#fff", fontWeight: "800", fontSize: 15 },
    overlay: {
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.55)",
        justifyContent: "center",
        padding: 22,
    },
    modal: { backgroundColor: "#fff", borderRadius: 20, padding: 20 },
    mTitle: {
        fontSize: 20,
        fontWeight: "800",
        textAlign: "center",
        color: "#0F172A",
        marginTop: 6,
    },
    mSub: { textAlign: "center", color: "#64748B", marginTop: 4 },
    credBox: {
        backgroundColor: "#EEF2FF",
        borderRadius: 12,
        padding: 14,
        marginTop: 16,
    },
    credL: { color: "#64748B", fontSize: 12, fontWeight: "700" },
    credV: {
        color: "#0F172A",
        fontSize: 17,
        fontWeight: "800",
        marginTop: 2,
    },
    warn: { color: "#B45309", fontSize: 12, marginTop: 12, lineHeight: 18 },
    shareBtn: {
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#4F46E5",
        padding: 14,
        borderRadius: 12,
        marginTop: 14,
    },
    shareT: {
        color: "#fff",
        fontWeight: "800",
        marginLeft: 8,
    },
    doneT: { color: "#4F46E5", fontWeight: "800" },
});