
import GenderPicker from "@/src/components/GenderPicker";
import LanguageSelector from "@/src/components/LanguageSelector";
import imagepath from "@/src/constraints/imagepath";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { formatDOBInput, formatPhoneInput } from "@/src/utils/inputFormatters";
import {
  findMatchingPatientForSignup,
  verifyActivationCode,
} from "@/src/utils/patientService";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ImageBackground,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TextStyle,
  TouchableOpacity,
  View
} from "react-native";



export default function SignupScreen() {
  const { t } = useTranslation();
  const { isUrdu } = useLanguage();

  const { register } = useAuth();
  const busy = useRef(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [confirmEmail, setConfirmEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordHidden, setPasswordHidden] = useState(true);
  const [confirmPasswordHidden, setConfirmPasswordHidden] = useState(true);
  const [phone, setPhone] = useState("");
  const [DOB, setDOB] = useState("");
  const [gender, setGender] = useState("");
  const [age, setAge] = useState("");
  const [hospitalPid, setHospitalPid] = useState("");
  const [activationCode, setActivationCode] = useState("");
  const [loading, setLoading] = useState(false);
  const textDirection: TextStyle["writingDirection"] = isUrdu
    ? "rtl"
    : "ltr";
  const emailMismatch =
    confirmEmail.length > 0 &&
    email.trim().toLowerCase() !== confirmEmail.trim().toLowerCase();

  useEffect(() => {
    Alert.alert(
      t("auth.beforeSignup"),
      t("auth.beforeSignupMessage"),
      [{ text: t("auth.gotIt") }],
    );
  }, []);

  const validateForm = () => {
    if (
      !name.trim() ||
      !email.trim() ||
      !confirmEmail.trim() ||
      !password ||
      !confirmPassword ||
      !phone.trim() ||
      !DOB.trim() ||
      !gender.trim() ||
      !age.trim()
    ) {
      Alert.alert(t("common.error"), t("auth.fillAllFields"));
      return false;
    }

    if (emailMismatch) {
      Alert.alert(t("common.error"), t("auth.bothEmailsMismatch"));
      return false;
    }

    if (password !== confirmPassword) {
      Alert.alert(t("common.error"), t("auth.passwordsMismatch"));
      return false;
    }

    if (password.length < 6) {
      Alert.alert(t("common.error"), t("auth.passwordMinSix"));
      return false;
    }

    return true;
  };

  const handleSignup = async () => {
    if (busy.current) return;
    if (!validateForm()) return;

    const hasPid = hospitalPid.trim().length > 0;
    const hasCode = activationCode.trim().length > 0;

    if (hasPid !== hasCode) {
      Alert.alert(
        t("auth.incomplete"),
        t("auth.patientIdCodeBoth"),
      );
      return;
    }

    busy.current = true;
    setLoading(true);

    try {
      let linkId: string | null = null;
      let note = "";

      if (hasPid) {
        const ok = await verifyActivationCode(hospitalPid, activationCode);

        if (!ok) {
          Alert.alert(
            t("auth.invalidCode"),
            t("auth.invalidCodeMessage"),
          );
          return;
        }

        linkId = hospitalPid.trim().toUpperCase();
        note = t("auth.recordConnected");
      } else {
        const match = await findMatchingPatientForSignup(
          name,
          DOB,
          gender,
          phone,
        );

        if (match) {
          const goBack = await new Promise<boolean>((resolve) =>
            Alert.alert(
              t("auth.previousRecordFound"),
              match.linkedUserId
                ? t("auth.linkedRecordMessage")
                : t("auth.previousCheckupMessage"),
              [
                {
                  text: t("auth.enterCode"),
                  onPress: () => resolve(true),
                },
                {
                  text: t("auth.createNewAccount"),
                  onPress: () => resolve(false),
                },
              ],
              { cancelable: false },
            ),
          );

          if (goBack) return;
        }
      }

      await register(
        name,
        email,
        password,
        phone,
        DOB,
        gender,
        age,
        linkId,
        linkId ? activationCode.trim() : undefined,
      );

      Alert.alert(
        t("auth.accountCreated"),
        `${note}${t("auth.verificationSent")} ${email.trim()}. ${t("auth.clickLinkContinue")}`,
      );

      router.replace("/(auth)/verify-email");
    } catch (error: any) {
      console.log("SIGNUP ERROR:", error?.code, error?.message);

      const msg =
        error?.code === "auth/email-already-in-use"
          ? t("auth.emailAlreadyExists")
          : error?.code === "auth/invalid-email"
            ? t("auth.invalidEmail")
            : error?.message || t("auth.somethingWrong");

      Alert.alert(t("auth.signupFailed"), msg);
    } finally {
      busy.current = false;
      setLoading(false);
    }
  };

  const inputStyle = {
    writingDirection: textDirection,
    textAlign: isUrdu ? "right" as const : "left" as const,
  };

  return (
    <ImageBackground source={imagepath.background} style={styles.bg}>
      <View style={styles.overlay} />
      <LanguageSelector />
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          paddingVertical: 40,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <Text style={styles.logo}>🤖 MediCare AI</Text>

          <Text style={styles.subtitle}>
            {t("auth.loginSubtitle")}
          </Text>

          <TextInput
            placeholder={t("auth.fullName")}
            placeholderTextColor="#fff"
            value={name}
            onChangeText={setName}
            style={[styles.input, inputStyle]}
          />

          <TextInput
            placeholder={t("auth.email")}
            placeholderTextColor="#fff"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            style={[styles.input, { writingDirection: "ltr" }]}
          />

          <TextInput
            placeholder={t("auth.confirmEmail")}
            placeholderTextColor="#fff"
            value={confirmEmail}
            onChangeText={setConfirmEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            style={[styles.input, { writingDirection: "ltr" }]}
          />

          {emailMismatch && (
            <Text
              style={[
                {
                  color: "#FCA5A5",
                  marginTop: -6,
                  marginBottom: 10,
                  fontSize: 12,
                },
                inputStyle,
              ]}
            >
              ❌ {t("auth.emailMismatch")}
            </Text>
          )}

          <TextInput
            placeholder={t("auth.phone")}
            placeholderTextColor="#fff"
            value={phone}
            onChangeText={(value) => setPhone(formatPhoneInput(value))}
            keyboardType="number-pad"
            maxLength={12}
            style={[styles.input, { writingDirection: "ltr" }]}
          />

          <TextInput
            placeholder={t("auth.dateOfBirth")}
            placeholderTextColor="#fff"
            value={DOB}
            onChangeText={(value) => setDOB(formatDOBInput(value))}
            keyboardType="number-pad"
            maxLength={10}
            style={[styles.input, { writingDirection: "ltr" }]}
          />

          <GenderPicker dark value={gender} onChange={setGender} />

          <TextInput
            placeholder={t("auth.age")}
            placeholderTextColor="#fff"
            value={age}
            onChangeText={setAge}
            keyboardType="number-pad"
            style={[styles.input, { writingDirection: "ltr" }]}
          />


          {/* Password Field */}
          <View style={styles.passwordContainer}>
            <TextInput
              placeholder={t("auth.password")}
              placeholderTextColor="#fff"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={passwordHidden}
              style={[styles.input, styles.passwordInput, { writingDirection: "ltr" }]}
            />

            <TouchableOpacity
              style={styles.eyeButton}
              onPress={() => setPasswordHidden((prev) => !prev)}
              activeOpacity={0.7}
              hitSlop={10}
            >
              <Ionicons
                name={passwordHidden ? "eye-off-outline" : "eye-outline"}
                size={22}
                color="#fff"
              />
            </TouchableOpacity>
          </View>

          {/* Confirm Password Field */}
          <View style={styles.passwordContainer}>
            <TextInput
              placeholder={t("auth.confirmPassword")}
              placeholderTextColor="#fff"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry={confirmPasswordHidden}
              style={[styles.input, styles.passwordInput, { writingDirection: "ltr" }]}
            />

            <TouchableOpacity
              style={styles.eyeButton}
              onPress={() => setConfirmPasswordHidden((prev) => !prev)}
              activeOpacity={0.7}
              hitSlop={10}
            >
              <Ionicons
                name={confirmPasswordHidden ? "eye-off-outline" : "eye-outline"}
                size={22}
                color="#fff"
              />
            </TouchableOpacity>
          </View>

          <Text
            style={[
              {
                color: "#ddd",
                marginTop: 6,
                marginBottom: 8,
                fontSize: 12,
              },
              inputStyle,
            ]}
          >
            {t("auth.hospitalVisitQuestion")}
          </Text>

          <TextInput
            placeholder={t("auth.patientId")}
            placeholderTextColor="#fff"
            value={hospitalPid}
            onChangeText={setHospitalPid}
            autoCapitalize="characters"
            style={[styles.input, { writingDirection: "ltr" }]}
          />

          <TextInput
            placeholder={t("auth.activationCode")}
            placeholderTextColor="#fff"
            value={activationCode}
            onChangeText={setActivationCode}
            keyboardType="number-pad"
            maxLength={6}
            style={[styles.input, { writingDirection: "ltr" }]}
          />

          <TouchableOpacity
            style={styles.button}
            onPress={handleSignup}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#0D9488" />
            ) : (
              <Text style={styles.btnText}>
                {t("auth.signup")}
              </Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity onPress={() => router.push("/login")}>
            <Text style={styles.link}>
              {t("auth.alreadyHaveAccount")}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  bg: {
    flex: 1,
    justifyContent: "center",
  },
  langWrap: { position: "absolute", top: 55, right: 0, zIndex: 10 },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.55)",
  },
  card: {
    marginHorizontal: 20,
    padding: 20,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  logo: {
    fontSize: 30,
    color: "#fff",
    fontWeight: "700",
    textAlign: "center",
  },
  subtitle: {
    color: "#ddd",
    textAlign: "center",
    marginBottom: 25,
    marginTop: 5,
  },
  input: {
    backgroundColor: "rgba(255,255,255,0.15)",
    padding: 14,
    borderRadius: 12,
    marginBottom: 12,
    color: "#fff",
  },
  passwordContainer: {
    position: "relative",
    justifyContent: "center",
    marginBottom: 12,
  },

  passwordInput: {
    marginBottom: 0,
    paddingRight: 48,
  },

  eyeButton: {
    position: "absolute",
    right: 12,
    top: 0,
    bottom: 12,
    justifyContent: "center",
  },
  button: {
    backgroundColor: "#2563EB",
    padding: 15,
    borderRadius: 12,
    marginTop: 5,
  },
  btnText: {
    textAlign: "center",
    color: "#fff",
    fontWeight: "700",
    fontSize: 16,
  },
  link: {
    color: "#ddd",
    textAlign: "center",
    marginTop: 18,
  },
});
