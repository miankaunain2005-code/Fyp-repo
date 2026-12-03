
import imagepath from "@/src/constraints/imagepath";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
    ActivityIndicator,
    ImageBackground,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TextInputProps,
    TouchableOpacity,
    View,
} from "react-native";
import BackButton from "./BackButton";

export const TEAL = "#0D9488";
type IconName = keyof typeof Ionicons.glyphMap;

/* ---------- Auth screen background and card ---------- */
export function AuthShell({
    children,
    showBack = false,
}: {
    children: React.ReactNode;
    showBack?: boolean;
}) {
    const { t } = useTranslation();
    const { isUrdu } = useLanguage();

    return (
        <ImageBackground source={imagepath.background} style={s.bg}>
            <View style={s.overlay} />

            {showBack && (
                <View
                    style={{
                        position: "absolute",
                        top: 52,
                        left: isUrdu ? undefined : 20,
                        right: isUrdu ? 20 : undefined,
                        zIndex: 10,
                    }}
                >
                    <BackButton />
                </View>
            )}

            <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === "ios" ? "padding" : undefined}
            >
                <ScrollView
                    contentContainerStyle={s.scroll}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    <Text style={s.logo}>🤖 MediCare AI</Text>

                    <Text
                        style={[
                            s.tag,
                            isUrdu && {
                                writingDirection: "rtl",
                                textAlign: "center",
                            },
                        ]}
                    >
                        {t("authComponents.tagline")}
                    </Text>

                    <View style={s.card}>{children}</View>
                </ScrollView>
            </KeyboardAvoidingView>
        </ImageBackground>
    );
}

/* ---------- Icon colors ---------- */
const TONES = {
    teal: { bg: "#CCFBF1", fg: TEAL },
    green: { bg: "#DCFCE7", fg: "#16A34A" },
    amber: { bg: "#FEF3C7", fg: "#D97706" },
    blue: { bg: "#DBEAFE", fg: "#2563EB" },
};

export function AuthIcon({
    name,
    tone = "teal",
}: {
    name: IconName;
    tone?: keyof typeof TONES;
}) {
    const t = TONES[tone];

    return (
        <View style={[s.iconWrap, { backgroundColor: t.bg }]}>
            <Ionicons name={name} size={38} color={t.fg} />
        </View>
    );
}

/* ---------- Auth title ---------- */
export function AuthTitle({
    title,
    subtitle,
}: {
    title: string;
    subtitle?: React.ReactNode;
}) {
    const { isUrdu } = useLanguage();

    return (
        <View style={{ alignItems: "center", marginBottom: 18 }}>
            <Text
                style={[
                    s.title,
                    isUrdu && {
                        writingDirection: "rtl",
                        textAlign: "center",
                    },
                ]}
            >
                {title}
            </Text>

            {!!subtitle && (
                <Text
                    style={[
                        s.subtitle,
                        isUrdu && {
                            writingDirection: "rtl",
                            textAlign: "center",
                        },
                    ]}
                >
                    {subtitle}
                </Text>
            )}
        </View>
    );
}

/* ---------- Input with icon and password visibility ---------- */
export function AuthInput({
    label,
    icon,
    secure,
    ...rest
}: TextInputProps & {
    label: string;
    icon: IconName;
    secure?: boolean;
}) {
    const { isUrdu } = useLanguage();
    const [hidden, setHidden] = useState(!!secure);
    const [focus, setFocus] = useState(false);

    return (
        <View style={{ marginBottom: 14 }}>
            <Text
                style={[
                    s.label,
                    isUrdu && {
                        writingDirection: "rtl",
                        textAlign: "right",
                    },
                ]}
            >
                {label}
            </Text>

            <View
                style={[
                    s.inputBox,
                    { flexDirection: isUrdu ? "row-reverse" : "row" },
                    focus && {
                        borderColor: TEAL,
                        backgroundColor: "#F0FDFA",
                    },
                ]}
            >
                <Ionicons
                    name={icon}
                    size={20}
                    color={focus ? TEAL : "#94A3B8"}
                />

                <TextInput
                    {...rest}
                    secureTextEntry={hidden}
                    autoCapitalize="none"
                    placeholderTextColor="#94A3B8"
                    onFocus={() => setFocus(true)}
                    onBlur={() => setFocus(false)}
                    style={[
                        s.input,
                        {
                            marginLeft: isUrdu ? 0 : 10,
                            marginRight: isUrdu ? 10 : 0,
                            textAlign: isUrdu ? "right" : "left",
                            writingDirection: isUrdu ? "rtl" : "ltr",
                        },
                    ]}
                />

                {secure && (
                    <TouchableOpacity
                        onPress={() => setHidden((h) => !h)}
                        hitSlop={10}
                    >
                        <Ionicons
                            name={
                                hidden
                                    ? "eye-off-outline"
                                    : "eye-outline"
                            }
                            size={20}
                            color="#94A3B8"
                        />
                    </TouchableOpacity>
                )}
            </View>
        </View>
    );
}

/* ---------- Auth button ---------- */
export function AuthButton({
    title,
    onPress,
    loading,
    disabled,
    variant = "primary",
    icon,
}: {
    title: string;
    onPress: () => void;
    loading?: boolean;
    disabled?: boolean;
    variant?: "primary" | "ghost" | "danger";
    icon?: IconName;
}) {
    const { isUrdu } = useLanguage();
    const off = disabled || loading;

    const bg =
        variant === "primary"
            ? off
                ? "#99D6CF"
                : TEAL
            : "transparent";

    const color =
        variant === "primary"
            ? "#fff"
            : variant === "danger"
                ? "#DC2626"
                : TEAL;

    return (
        <TouchableOpacity
            onPress={onPress}
            disabled={off}
            activeOpacity={0.85}
            style={[
                s.btn,
                { backgroundColor: bg },
                variant !== "primary" && {
                    borderWidth: 1.5,
                    borderColor:
                        variant === "danger" ? "#FCA5A5" : "#99D6CF",
                },
            ]}
        >
            {loading ? (
                <ActivityIndicator
                    color={variant === "primary" ? "#fff" : TEAL}
                />
            ) : (
                <View
                    style={{
                        flexDirection: isUrdu ? "row-reverse" : "row",
                        alignItems: "center",
                    }}
                >
                    {!!icon && (
                        <Ionicons
                            name={icon}
                            size={18}
                            color={color}
                            style={{
                                marginRight: isUrdu ? 0 : 8,
                                marginLeft: isUrdu ? 8 : 0,
                            }}
                        />
                    )}

                    <Text
                        style={[
                            s.btnText,
                            { color },
                            isUrdu && {
                                writingDirection: "rtl",
                                textAlign: "center",
                            },
                        ]}
                    >
                        {title}
                    </Text>
                </View>
            )}
        </TouchableOpacity>
    );
}

/* ---------- Password strength ---------- */
export function PasswordStrength({
    password,
}: {
    password: string;
}) {
    const { t } = useTranslation();
    const { isUrdu } = useLanguage();

    let score = 0;

    if (password.length >= 8) score++;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
    if (/\d/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password) || password.length >= 12) score++;

    const colors = [
        "#E2E8F0",
        "#EF4444",
        "#F59E0B",
        "#84CC16",
        "#16A34A",
    ];

    const labels = [
        "",
        t("authComponents.weak"),
        t("authComponents.fair"),
        t("authComponents.good"),
        t("authComponents.strong"),
    ];

    if (!password) return null;

    return (
        <View style={{ marginTop: -6, marginBottom: 12 }}>
            <View style={{ flexDirection: "row", gap: 6 }}>
                {[1, 2, 3, 4].map((i) => (
                    <View
                        key={i}
                        style={{
                            flex: 1,
                            height: 5,
                            borderRadius: 3,
                            backgroundColor:
                                i <= score ? colors[score] : "#E2E8F0",
                        }}
                    />
                ))}
            </View>

            <Text
                style={{
                    color: colors[score],
                    fontSize: 12,
                    fontWeight: "700",
                    marginTop: 4,
                    writingDirection: isUrdu ? "rtl" : "ltr",
                    textAlign: isUrdu ? "right" : "left",
                }}
            >
                {labels[score]}
            </Text>
        </View>
    );
}

/* ---------- Password rules ---------- */
export function Rule({
    ok,
    text,
}: {
    ok: boolean;
    text: string;
}) {
    const { isUrdu } = useLanguage();

    return (
        <View
            style={{
                flexDirection: isUrdu ? "row-reverse" : "row",
                alignItems: "center",
                marginTop: 5,
            }}
        >
            <Ionicons
                name={ok ? "checkmark-circle" : "ellipse-outline"}
                size={17}
                color={ok ? "#16A34A" : "#94A3B8"}
            />

            <Text
                style={{
                    marginLeft: isUrdu ? 0 : 8,
                    marginRight: isUrdu ? 8 : 0,
                    flex: 1,
                    color: ok ? "#166534" : "#64748B",
                    fontSize: 13,
                    writingDirection: isUrdu ? "rtl" : "ltr",
                    textAlign: isUrdu ? "right" : "left",
                }}
            >
                {text}
            </Text>
        </View>
    );
}

const s = StyleSheet.create({
    bg: { flex: 1 },
    overlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: "rgba(0,0,0,0.55)",
    },
    scroll: {
        flexGrow: 1,
        justifyContent: "center",
        paddingVertical: 50,
    },
    logo: {
        fontSize: 28,
        color: "#fff",
        fontWeight: "bold",
        textAlign: "center",
    },
    tag: {
        color: "#ddd",
        textAlign: "center",
        marginBottom: 56,
        marginTop: 2,
    },
    card: {
        backgroundColor: "#fff",
        borderRadius: 26,
        padding: 22,
        marginHorizontal: 20,
        elevation: 8,
        shadowColor: "#000",
        shadowOpacity: 0.2,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 6 },
    },
    iconWrap: {
        width: 84,
        height: 84,
        borderRadius: 42,
        alignSelf: "center",
        justifyContent: "center",
        alignItems: "center",
        marginTop: -58,
        marginBottom: 14,
        borderWidth: 5,
        borderColor: "#fff",
    },
    title: {
        fontSize: 22,
        fontWeight: "800",
        color: "#0F172A",
        textAlign: "center",
    },
    subtitle: {
        color: "#64748B",
        textAlign: "center",
        marginTop: 8,
        lineHeight: 21,
    },
    label: {
        color: "#334155",
        fontWeight: "700",
        marginBottom: 6,
        fontSize: 13,
    },
    inputBox: {
        flexDirection: "row",
        alignItems: "center",
        borderWidth: 1.5,
        borderColor: "#E2E8F0",
        borderRadius: 14,
        paddingHorizontal: 14,
        height: 52,
        backgroundColor: "#F8FAFC",
    },
    input: {
        flex: 1,
        fontSize: 15,
        color: "#0F172A",
    },
    btn: {
        height: 52,
        borderRadius: 14,
        justifyContent: "center",
        alignItems: "center",
        marginTop: 8,
    },
    btnText: {
        fontWeight: "800",
        fontSize: 15,
    },
});
