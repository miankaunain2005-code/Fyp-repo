
import { AuthButton, AuthIcon, AuthInput, AuthShell, AuthTitle } from "@/src/components/AuthUI";
import { auth } from "@/src/config/firebaseConfig";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { Ionicons } from "@expo/vector-icons";
import {
    EmailAuthProvider,
    reauthenticateWithCredential,
    verifyBeforeUpdateEmail,
} from "firebase/auth";
import React, { useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";

export default function ChangeEmail() {
    const { user, profile, skipEmailPrompt } = useAuth();
    const { t } = useTranslation();
    const { isUrdu } = useLanguage();
    const textDirection = isUrdu ? "rtl" : "ltr";

    const [password, setPassword] = useState("");
    const [busy, setBusy] = useState(false);
    const [sent, setSent] = useState(false);

    const pending = String(profile?.pendingEmail || "");

    const send = async () => {
        if (busy) return;

        if (!password) {
            return Alert.alert(t("auth.required"), t("auth.verificationPassword"));
        }

        setBusy(true);

        try {
            const u = auth.currentUser;

            if (!u || !u.email) {
                throw new Error(t("auth.loginNotFound"));
            }

            await reauthenticateWithCredential(
                u,
                EmailAuthProvider.credential(u.email, password),
            );

            await verifyBeforeUpdateEmail(u, pending);
            setSent(true);
        } catch (e: any) {
            const c = e?.code;

            if (c === "auth/invalid-credential" || c === "auth/wrong-password") {
                Alert.alert(t("auth.wrongPassword"), t("auth.passwordIncorrect"));
            } else if (c === "auth/email-already-in-use") {
                Alert.alert(
                    t("auth.emailAlreadyExistsTitle"),
                    t("auth.emailAlreadyExistsMessage"),
                );
            } else if (c === "auth/too-many-requests") {
                Alert.alert(t("auth.pleaseWait"), t("auth.tooManyAttempts"));
            } else {
                Alert.alert(
                    t("common.error"),
                    e?.message || t("auth.linkCouldNotSend"),
                );
            }
        }

        setBusy(false);
    };

    if (sent) {
        return (
            <AuthShell>
                <AuthIcon name="mail-open" tone="green" />

                <AuthTitle
                    title={t("auth.linkSent")}
                    subtitle={`${t("auth.linkSentMessage")} ${pending}. ${t("auth.emailChangedAfterClick")}`}
                />

                <View style={s.note}>
                    <Ionicons name="information-circle" size={18} color="#D97706" />
                    <Text
                        style={[
                            s.noteT,
                            {
                                writingDirection: textDirection,
                                textAlign: isUrdu ? "right" : "left",
                                marginLeft: isUrdu ? 0 : 8,
                                marginRight: isUrdu ? 8 : 0,
                            },
                        ]}
                    >
                        {t("auth.emailChangeNote")}
                    </Text>
                </View>

                <AuthButton
                    title={t("auth.okayContinue")}
                    icon="arrow-forward"
                    onPress={skipEmailPrompt}
                />
            </AuthShell>
        );
    }

    return (
        <AuthShell>
            <AuthIcon name="at" tone="blue" />

            <AuthTitle
                title={t("auth.changeEmailTitle")}
                subtitle={t("auth.changeEmailSubtitle")}
            />

            <View style={s.box}>
                <Text
                    style={[
                        s.l,
                        {
                            writingDirection: textDirection,
                            textAlign: isUrdu ? "right" : "left",
                        },
                    ]}
                >
                    {t("auth.currentEmail")}
                </Text>

                <Text style={s.v}>{user?.email}</Text>

                <View style={s.arrow}>
                    <Ionicons name="arrow-down" size={18} color="#2563EB" />
                </View>

                <Text
                    style={[
                        s.l,
                        {
                            writingDirection: textDirection,
                            textAlign: isUrdu ? "right" : "left",
                        },
                    ]}
                >
                    {t("auth.newEmail")}
                </Text>

                <Text style={[s.v, { color: "#2563EB" }]}>{pending}</Text>
            </View>

            <AuthInput
                label={t("auth.verificationPassword")}
                icon="lock-closed-outline"
                secure
                value={password}
                onChangeText={setPassword}
            />

            <AuthButton
                title={t("auth.sendLinkNewEmail")}
                icon="send"
                loading={busy}
                onPress={send}
            />

            <AuthButton
                title={t("auth.notMyEmail")}
                variant="ghost"
                onPress={skipEmailPrompt}
            />
        </AuthShell>
    );
}

const s = StyleSheet.create({
    box: {
        backgroundColor: "#EFF6FF",
        borderRadius: 14,
        padding: 14,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: "#BFDBFE",
    },
    l: {
        color: "#64748B",
        fontSize: 12,
        fontWeight: "700",
    },
    v: {
        color: "#0F172A",
        fontSize: 15,
        fontWeight: "800",
        marginTop: 2,
    },
    arrow: {
        alignItems: "center",
        marginVertical: 6,
    },
    note: {
        flexDirection: "row",
        backgroundColor: "#FFFBEB",
        borderRadius: 12,
        padding: 12,
        marginBottom: 12,
    },
    noteT: {
        flex: 1,
        color: "#92400E",
        fontSize: 13,
        lineHeight: 19,
    },
});
