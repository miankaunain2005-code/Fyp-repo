
import LanguageSelector from "@/src/components/LanguageSelector";
import imagepath from "@/src/constraints/imagepath";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { findEmailForLogin } from "@/src/utils/firestoreService";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ImageBackground,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

export default function LoginScreen() {
  const { login } = useAuth();
  const { t } = useTranslation();
  const { isUrdu } = useLanguage();
  const textDirection = isUrdu ? "rtl" : "ltr";

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!identifier.trim() || !password.trim()) {
      Alert.alert(t("common.error"), t("auth.fillAllFields"));
      return;
    }

    setLoading(true);

    try {
      const email = await findEmailForLogin(identifier);

      if (!email) {
        setLoading(false);

        Alert.alert(
          t("auth.accountNotFound"),
          t("auth.accountNotFoundMessage"),
        );

        return;
      }

      await login(email, password);
    } catch (error: any) {
      Alert.alert(t("auth.loginFailed"), error.message);
    } finally {
      setLoading(false);
    }
  };

  return (

    <ImageBackground source={imagepath.background} style={styles.bg}>
      <View style={styles.header}>
        <LanguageSelector />
      </View>
      <View style={styles.overlay} />

      <Text style={styles.logo}>🤖 MediCare AI</Text>

      <Text style={styles.subtitle}>
        {t("auth.loginSubtitle")}
      </Text>
      <TextInput
        placeholder={t("auth.loginIdentifier")}
        placeholderTextColor="#fff"
        value={identifier}
        onChangeText={setIdentifier}
        autoCapitalize="none"
        returnKeyType="next"
        style={[
          styles.input,
          {
            writingDirection: textDirection,
            textAlign: isUrdu ? "right" : "left",
          },
        ]}
      />

      <TextInput
        placeholder={t("auth.password")}
        placeholderTextColor="#fff"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        returnKeyType="done"
        onSubmitEditing={handleLogin}
        style={[
          styles.input,
          {
            writingDirection: textDirection,
            textAlign: isUrdu ? "right" : "left",
          },
        ]}
      />

      <TouchableOpacity
        style={styles.button}
        onPress={handleLogin}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#0D9488" />
        ) : (
          <Text style={styles.btnText}>
            {t("auth.login")}
          </Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity onPress={() => router.push("/signup")}>
        <Text style={styles.link}>
          {t("auth.newUser")}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => router.push("/(auth)/forgot-password")}
      >
        <Text style={styles.link}>
          {t("auth.forgotPassword")}
        </Text>
      </TouchableOpacity>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  header: {
    position: "absolute",
    top: 60,
    right: 1,
    zIndex: 10,
    alignItems: "flex-end",
  },
  bg: {
    flex: 1,
    justifyContent: "center",
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  logo: {
    fontSize: 28,
    color: "white",
    fontWeight: "bold",
    textAlign: "center",
  },
  subtitle: {
    color: "#ddd",
    textAlign: "center",
    marginBottom: 20,
  },
  input: {
    backgroundColor: "rgba(255,255,255,0.15)",
    padding: 12,
    borderRadius: 12,
    marginBottom: 10,
    color: "white",
    marginHorizontal: 20,
  },
  button: {
    backgroundColor: "#4CAF50",
    padding: 14,
    borderRadius: 12,
    marginTop: 10,
    marginHorizontal: 20,
  },
  btnText: {
    textAlign: "center",
    color: "white",
    fontWeight: "bold",
  },
  link: {
    color: "#ccc",
    textAlign: "center",
    marginTop: 15,
  },
});
