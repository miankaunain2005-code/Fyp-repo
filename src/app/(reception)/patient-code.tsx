
import BackButton from "@/src/components/BackButton";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { normalizeDigits } from "@/src/utils/inputFormatters";
import {
  createActivationCode,
  getPatient,
} from "@/src/utils/patientService";
import React, { useState } from "react";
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

export default function PatientCode() {
  const { t } = useTranslation();
  const { isUrdu } = useLanguage();

  const textDirection = isUrdu ? "rtl" : "ltr";
  const textAlign = isUrdu ? "right" : "left";

  const [patientId, setPatientId] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [code, setCode] = useState<string | null>(null);

  const generate = async () => {
    if (!patientId.trim() || !phone.trim()) {
      Alert.alert(
        t("reception.patientCode.required"),
        t("reception.patientCode.requiredMessage"),
      );
      return;
    }

    setLoading(true);
    setCode(null);

    try {
      const pid = patientId.trim().toUpperCase();
      const patient: any = await getPatient(pid);

      if (
        !patient ||
        normalizeDigits(patient.phone) !== normalizeDigits(phone)
      ) {
        Alert.alert(
          t("reception.patientCode.notFound"),
          t("reception.patientCode.notFoundMessage"),
        );
      } else if (patient.linkedUserId) {
        Alert.alert(
          t("reception.patientCode.alreadyLinked"),
          t("reception.patientCode.alreadyLinkedMessage"),
        );
      } else {
        setCode(await createActivationCode(pid));
      }
    } catch (e) {
      console.log(e);

      Alert.alert(
        t("reception.patientCode.error"),
        t("reception.patientCode.generateFailed"),
      );
    }

    setLoading(false);
  };

  return (
    <ScrollView style={s.container}>
      <View style={s.header}>
        <BackButton />
        <Text style={s.title}>
          {t("reception.patientCode.title")}
        </Text>
      </View>

      <View style={s.card}>
        <Text
          style={[
            s.note,
            { writingDirection: textDirection, textAlign },
          ]}
        >
          {t("reception.patientCode.note")}
        </Text>

        <TextInput
          placeholder={t("reception.patientCode.patientIdPlaceholder")}
          value={patientId}
          onChangeText={setPatientId}
          autoCapitalize="characters"
          style={[
            s.input,
            { writingDirection: "ltr", textAlign: "left" },
          ]}
        />

        <TextInput
          placeholder={t("reception.patientCode.phonePlaceholder")}
          value={phone}
          onChangeText={setPhone}
          keyboardType="number-pad"
          style={[
            s.input,
            { writingDirection: "ltr", textAlign: "left" },
          ]}
        />

        <TouchableOpacity
          style={s.btn}
          onPress={generate}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={s.btnText}>
              {t("reception.patientCode.generate")}
            </Text>
          )}
        </TouchableOpacity>

        {code && (
          <View style={s.codeBox}>
            <Text
              style={[
                s.codeLabel,
                { writingDirection: textDirection, textAlign: "center" },
              ]}
            >
              {t("reception.patientCode.newCode")}
            </Text>

            <Text style={s.code}>{code}</Text>

            <Text
              style={[
                s.hint,
                { writingDirection: textDirection, textAlign: "center" },
              ]}
            >
              {t("reception.patientCode.shareHint")}
            </Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F0FDFA" },
  header: {
    backgroundColor: "#0D9488",
    paddingTop: 55,
    paddingBottom: 25,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    borderBottomLeftRadius: 25,
    borderBottomRightRadius: 25,
  },
  title: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "700",
    marginLeft: 15,
  },
  card: {
    backgroundColor: "#fff",
    margin: 15,
    borderRadius: 15,
    padding: 16,
    elevation: 3,
  },
  note: { color: "#64748B", marginBottom: 12, lineHeight: 20 },
  input: {
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
  },
  btn: {
    backgroundColor: "#0D9488",
    height: 50,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 4,
  },
  btnText: { color: "#fff", fontWeight: "700" },
  codeBox: {
    marginTop: 18,
    backgroundColor: "#ECFDF5",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
  },
  codeLabel: { color: "#065F46", fontWeight: "700" },
  code: {
    fontSize: 34,
    fontWeight: "800",
    letterSpacing: 8,
    color: "#047857",
    marginVertical: 6,
    writingDirection: "ltr",
  },
  hint: { color: "#065F46", fontSize: 12 },
});
