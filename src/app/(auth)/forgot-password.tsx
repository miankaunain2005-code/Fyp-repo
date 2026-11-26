
import { AuthButton, AuthIcon, AuthInput, AuthShell, AuthTitle } from "@/src/components/AuthUI";
import { auth } from "@/src/config/firebaseConfig";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { sendPasswordResetEmail } from "firebase/auth";
import React, { useEffect, useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";

export default function ForgotPassword() {
  const { t } = useTranslation();
  const { isUrdu } = useLanguage();
  const textDirection = isUrdu ? "rtl" : "ltr";

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;

    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);

    return () => clearTimeout(timer);
  }, [cooldown]);

  const send = async () => {
    const clean = email.trim().toLowerCase();

    if (!clean) {
      Alert.alert(t("auth.required"), t("auth.registeredEmailRequired"));
      return;
    }

    setLoading(true);

    try {
      await sendPasswordResetEmail(auth, clean);
    } catch (e: any) {
      if (e?.code === "auth/invalid-email") {
        setLoading(false);

        Alert.alert(
          t("auth.invalidEmailTitle"),
          t("auth.validEmailExample"),
        );

        return;
      }

      if (e?.code === "auth/too-many-requests") {
        setLoading(false);

        Alert.alert(t("auth.pleaseWait"), t("auth.tooManyAttempts"));

        return;
      }

      // Account existence ko reveal nahi karte.
      console.log("RESET ERROR:", e?.code);
    }

    setLoading(false);
    setCooldown(60);
    setSent(true);
  };

  if (sent) {
    return (
      <AuthShell showBack>
        <AuthIcon name="mail-open" tone="green" />

        <AuthTitle
          title={t("auth.emailSent")}
          subtitle={t("auth.resetLinkPrivacy")}
        />

        <View style={s.pill}>
          <Ionicons name="mail" size={16} color="#0D9488" />

          <Text style={s.pillT} numberOfLines={1}>
            {email.trim().toLowerCase()}
          </Text>
        </View>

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
            {t("auth.linkArrival")}
          </Text>
        </View>

        <AuthButton
          title={t("auth.backToLogin")}
          icon="log-in"
          onPress={() => router.replace("/(auth)/login")}
        />

        <AuthButton
          title={
            cooldown > 0
              ? `${t("auth.resendIn")} (${cooldown}s)`
              : t("auth.resend")
          }
          icon="refresh"
          variant="ghost"
          disabled={cooldown > 0}
          loading={loading}
          onPress={send}
        />

        <AuthButton
          title={t("auth.changeEmail")}
          variant="ghost"
          onPress={() => setSent(false)}
        />
      </AuthShell>
    );
  }

  return (
    <AuthShell showBack>
      <AuthIcon name="lock-closed" tone="teal" />

      <AuthTitle
        title={t("auth.forgotTitle")}
        subtitle={t("auth.forgotSubtitle")}
      />

      <AuthInput
        label={t("auth.email")}
        icon="mail-outline"
        placeholder={t("auth.emailPlaceholder")}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoComplete="email"
      />

      <AuthButton
        title={t("auth.sendResetLink")}
        icon="send"
        loading={loading}
        onPress={send}
      />

      <AuthButton
        title={t("auth.backToLogin")}
        variant="ghost"
        onPress={() => router.back()}
      />
    </AuthShell>
  );
}

const s = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "center",
    backgroundColor: "#F0FDFA",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    maxWidth: "100%",
    borderWidth: 1,
    borderColor: "#99F6E4",
  },
  pillT: {
    color: "#0F172A",
    fontWeight: "800",
    marginLeft: 8,
    flexShrink: 1,
  },
  note: {
    flexDirection: "row",
    backgroundColor: "#FFFBEB",
    borderRadius: 12,
    padding: 12,
    marginVertical: 16,
  },
  noteT: {
    flex: 1,
    color: "#92400E",
    fontSize: 13,
    lineHeight: 19,
  },
});
