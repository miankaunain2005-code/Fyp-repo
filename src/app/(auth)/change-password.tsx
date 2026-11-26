
import {
    AuthButton,
    AuthIcon,
    AuthInput,
    AuthShell,
    AuthTitle,
    PasswordStrength,
    Rule,
    TEAL,
} from "@/src/components/AuthUI";
import { auth, db } from "@/src/config/firebaseConfig";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { router } from "expo-router";
import {
    EmailAuthProvider,
    reauthenticateWithCredential,
    updatePassword,
} from "firebase/auth";
import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import React, { useState } from "react";
import { ActivityIndicator, Alert, Text, TouchableOpacity } from "react-native";

export default function ChangePassword() {
    const { user, logout, refreshProfile } = useAuth();
    const { t } = useTranslation();
    const { isUrdu } = useLanguage();
    const textDirection = isUrdu ? "rtl" : "ltr";

    const [current, setCurrent] = useState("");
    const [pw, setPw] = useState("");
    const [confirm, setConfirm] = useState("");
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState(false);

    const lenOk = pw.length >= 8;
    const mixOk = /[A-Za-z]/.test(pw) && /\d/.test(pw);
    const diffOk = pw.length > 0 && pw !== current;
    const matchOk = pw.length > 0 && pw === confirm;

    const ready = !!current && lenOk && mixOk && diffOk && matchOk;

    const handle = async () => {
        if (busy || !ready) return;

        setBusy(true);

        try {
            const u = auth.currentUser;

            if (!u || !u.email) {
                throw new Error(t("auth.loginNotFound"));
            }

            await reauthenticateWithCredential(
                u,
                EmailAuthProvider.credential(u.email, current),
            );

            await updatePassword(u, pw);

            setDone(true);

            await new Promise((r) => setTimeout(r, 1500));

            await updateDoc(doc(db, "users", u.uid), {
                mustChangePassword: false,
                passwordChangedAt: serverTimestamp(),
            });

            await refreshProfile();
        } catch (e: any) {
            setDone(false);

            const c = e?.code;

            if (c === "auth/invalid-credential" || c === "auth/wrong-password") {
                Alert.alert(
                    t("auth.incorrectPassword"),
                    t("auth.temporaryPasswordIncorrect"),
                );
            } else if (c === "auth/too-many-requests") {
                Alert.alert(t("auth.pleaseWait"), t("auth.tooManyAttempts"));
            } else if (c === "auth/weak-password") {
                Alert.alert(t("auth.weakPassword"), t("auth.strongerPassword"));
            } else {
                Alert.alert(
                    t("common.error"),
                    e?.message || t("auth.passwordCouldNotChange"),
                );
            }
        }

        setBusy(false);
    };

    const handleLogout = async () => {
        await logout();
        router.replace("/(auth)/login");
    };

    if (done) {
        return (
            <AuthShell>
                <AuthIcon name="shield-checkmark" tone="green" />

                <AuthTitle
                    title={t("auth.passwordChanged")}
                    subtitle={t("auth.passwordChangedMessage")}
                />

                <ActivityIndicator color={TEAL} />
            </AuthShell>
        );
    }

    return (
        <AuthShell>
            <AuthIcon name="key" tone="amber" />

            <AuthTitle
                title={t("auth.changePasswordTitle")}
                subtitle={`${user?.email || ""}\n${t("auth.changePasswordSubtitle")}`}
            />

            <AuthInput
                label={t("auth.temporaryPassword")}
                icon="lock-closed-outline"
                secure
                value={current}
                onChangeText={setCurrent}
            />

            <AuthInput
                label={t("auth.newPassword")}
                icon="key-outline"
                secure
                placeholder={t("auth.passwordPlaceholder")}
                value={pw}
                onChangeText={setPw}
            />

            <PasswordStrength password={pw} />

            <AuthInput
                label={t("auth.confirmNewPassword")}
                icon="checkmark-done-outline"
                secure
                value={confirm}
                onChangeText={setConfirm}
            />

            <Rule ok={lenOk} text={t("auth.atLeastEight")} />
            <Rule ok={mixOk} text={t("auth.lettersAndNumbers")} />
            <Rule ok={diffOk} text={t("auth.differentPassword")} />
            <Rule ok={matchOk} text={t("auth.passwordsMustMatch")} />

            <AuthButton
                title={t("auth.savePassword")}
                icon="shield-checkmark"
                loading={busy}
                disabled={!ready}
                onPress={handle}
            />

            <TouchableOpacity
                onPress={handleLogout}
                style={{ marginTop: 16, alignItems: "center" }}
            >
                <Text
                    style={{
                        color: "#DC2626",
                        fontWeight: "700",
                        writingDirection: textDirection,
                    }}
                >
                    {t("auth.logout")}
                </Text>
            </TouchableOpacity>
        </AuthShell>
    );
}
