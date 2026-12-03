
import GenderPicker from "@/src/components/GenderPicker";
import PaymentSheet, { PayInput } from "@/src/components/PaymentSheet";
import SlipPopup from "@/src/components/SlipPopup";
import { COLORS, RADIUS } from "@/src/constants/theme";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import {
  findPendingDuplicate,
  getDoctors,
  getUserById,
} from "@/src/utils/firestoreService";
import { formatDOBInput, formatPhoneInput } from "@/src/utils/inputFormatters";
import {
  createPatient,
  findPatient,
  generatePatientId,
  generateToken,
  getPatient,
  updatePatient,
} from "@/src/utils/patientService";
import {
  createAppointmentWithPayment,
  feeOf,
} from "@/src/utils/paymentService";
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

export default function Consult() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const { isUrdu } = useLanguage();

  const textDirection = isUrdu
    ? { writingDirection: "rtl" as const, textAlign: "right" as const }
    : {};

  const [visible, setVisible] = useState(false);
  const [name, setName] = useState("");
  const [DOB, setDOB] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState("");
  const [age, setAge] = useState("");
  const [bookingFor, setBookingFor] = useState<"self" | "other">("self");
  const [slip, setSlip] = useState<any>(null);
  const [doctors, setDoctors] = useState<any[]>([]);
  const [selectedDoctor, setSelectedDoctor] = useState<any>(null);
  const [sheet, setSheet] = useState(false);

  const busy = useRef(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const loadPatient = async () => {
      if (bookingFor !== "self") {
        setName("");
        setDOB("");
        setPhone("");
        setGender("");
        setAge("");
        return;
      }

      if (!user) return;

      const userData = await getUserById(user.uid);
      if (!userData?.patientId) return;

      const patient: any = await getPatient(userData.patientId);
      if (!patient) return;

      setName(patient.name || "");
      setDOB(patient.DOB || "");
      setPhone(patient.phone || "");
      setGender(patient.gender || "");
      setAge(patient.age || "");
    };

    loadPatient();
    loadDoctors();
  }, [bookingFor, user]);

  const loadDoctors = async () => setDoctors(await getDoctors());

  const doGenerate = async (pay: any) => {
    if (!user) {
      Alert.alert(t("consult.login"), t("consult.loginFirst"));
      return;
    }

    const doctor = selectedDoctor;
    const fee = feeOf(doctor);

    let patientId = "";

    if (bookingFor === "self") {
      const userData: any = await getUserById(user.uid);

      if (!userData) {
        Alert.alert(t("consult.error"), t("consult.userNotFound"));
        return;
      }

      patientId = userData.patientId;
      await updatePatient(patientId, { name, phone, gender, DOB, age });
    } else {
      const patient = await findPatient(phone, name, gender, DOB);

      if (patient) {
        patientId = patient.patientId;

        Alert.alert(
          t("consult.existingPatient"),
          t("consult.existingPatientMessage").replace(
            "{patientId}",
            patientId,
          ),
        );
      } else {
        patientId = await generatePatientId();

        await createPatient({
          patientId,
          name,
          phone,
          gender,
          DOB,
          age,
        });

        Alert.alert(
          t("consult.newPatient"),
          t("consult.newPatientMessage").replace(
            "{patientId}",
            patientId,
          ),
        );
      }
    }

    const dup = await findPendingDuplicate(
      "userId",
      user.uid,
      patientId,
      doctor.uid,
    );

    if (dup) {
      Alert.alert(
        t("consult.duplicateAppointment"),
        t("consult.duplicateMessage")
          .replace("{name}", name)
          .replace("{doctor}", doctor.name)
          .replace("{token}", dup.token),
      );
      return;
    }

    const token = await generateToken();

    const data = {
      token,
      patientId,
      userId: user.uid,
      name,
      DOB,
      phone,
      gender,
      age,
      doctorId: doctor.uid,
      doctorName: doctor.name,
      doctorEmail: doctor.email,
      specialization: doctor.specialization || "General Physician",
      fee,
      status: "Pending",
      date: new Date().toDateString(),
      time: new Date().toLocaleTimeString(),
    };

    const res = await createAppointmentWithPayment(data, pay, user.uid);

    setSlip({ ...data, paymentStatus: res.paymentStatus });
    setVisible(true);

    if (bookingFor === "other") {
      setName("");
      setDOB("");
      setPhone("");
      setGender("");
      setAge("");
    }

    setSelectedDoctor(null);
  };

  const run = async (pay: any): Promise<boolean> => {
    if (busy.current) return false;

    busy.current = true;
    setSaving(true);

    try {
      await doGenerate(pay);
      return true;
    } catch (e: any) {
      // Asal wajah console mein, taake "save nahi hua" ke peeche ka sabab nazar aaye
      console.log("BOOKING ERROR:", e?.code, e?.message);

      const m = String(e?.message || "");
      const errorText = m.includes("TID")
        ? m
        : t("consult.saveFailed");

      if (pay.method === "online") {
        Alert.alert(
          t("consult.error"),
          errorText,
          [{ text: t("consult.ok"), onPress: () => setSheet(true) }],
        );
      } else {
        Alert.alert(t("consult.error"), errorText);
      }

      return false;
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  const generateSlip = () => {
    if (busy.current) return;

    if (!selectedDoctor) {
      Alert.alert(t("consult.required"), t("consult.selectDoctor"));
      return;
    }

    if (!name || !DOB || !phone || !gender || !age) {
      Alert.alert(t("consult.required"), t("consult.fillAllFields"));
      return;
    }

    if (!user) {
      Alert.alert(t("consult.login"), t("consult.loginFirst"));
      return;
    }

    if (feeOf(selectedDoctor) > 0) {
      setSheet(true);
    } else {
      run({ method: "cash", free: true });
    }
  };

  const onPay = async (p: PayInput) => {
    setSheet(false);
    return await run(p);
  };

  const fee = feeOf(selectedDoctor);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ padding: 10, paddingBottom: 120 }}
    >
      <Text style={[styles.title, textDirection]}>
        {t("consult.title")}
      </Text>

      <View style={{ marginBottom: 15 }}>
        <Text style={[styles.sectionLabel, textDirection]}>
          {t("consult.bookingFor")}
        </Text>

        <TouchableOpacity onPress={() => setBookingFor("self")}>
          <Text style={[styles.optionText, textDirection]}>
            {bookingFor === "self" ? "🔘" : "⚪"} {t("consult.myself")}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => setBookingFor("other")}>
          <Text style={[styles.optionText, textDirection]}>
            {bookingFor === "other" ? "🔘" : "⚪"} {t("consult.someoneElse")}
          </Text>
        </TouchableOpacity>
      </View>

      <TextInput
        placeholder={t("consult.name")}
        placeholderTextColor="#94A3B8"
        value={name}
        onChangeText={setName}
        style={[styles.input, textDirection]}
      />

      <TextInput
        placeholder={t("consult.dob")}
        placeholderTextColor="#94A3B8"
        value={DOB}
        onChangeText={(value) => setDOB(formatDOBInput(value))}
        keyboardType="number-pad"
        maxLength={10}
        style={[styles.input, textDirection]}
      />

      <TextInput
        placeholder={t("consult.phone")}
        placeholderTextColor="#94A3B8"
        value={phone}
        onChangeText={(value) => setPhone(formatPhoneInput(value))}
        keyboardType="number-pad"
        maxLength={12}
        style={[styles.input, textDirection]}
      />

      <GenderPicker value={gender} onChange={setGender} />

      <TextInput
        placeholder={t("consult.age")}
        placeholderTextColor="#94A3B8"
        value={age}
        onChangeText={setAge}
        keyboardType="number-pad"
        style={[styles.input, textDirection]}
      />

      <Text style={[styles.sectionLabel, styles.doctorLabel, textDirection]}>
        {t("consult.selectDoctor")}
      </Text>

      {doctors.map((item: any) => {
        const on = selectedDoctor?.uid === item.uid;
        const f = feeOf(item);

        return (
          <TouchableOpacity
            key={item.uid}
            onPress={() => setSelectedDoctor(item)}
            style={{
              backgroundColor: on ? "#0D9488" : "#fff",
              padding: 15,
              borderRadius: 10,
              marginBottom: 10,
              flexDirection: "row",
              alignItems: "center",
            }}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  color: on ? "#fff" : "#000",
                  fontWeight: "700",
                  writingDirection: isUrdu ? "rtl" : "ltr",
                  textAlign: isUrdu ? "right" : "left",
                }}
              >
                👨‍⚕️ Dr. {item.name}
              </Text>

              <Text
                style={{
                  color: on ? "#E5E7EB" : "#666",
                  writingDirection: isUrdu ? "rtl" : "ltr",
                  textAlign: isUrdu ? "right" : "left",
                }}
              >
                {item.specialization || t("consult.generalPhysician")}
              </Text>
            </View>

            <Text
              style={{
                color: on ? "#fff" : "#0D9488",
                fontWeight: "800",
              }}
            >
              {f > 0 ? `Rs ${f}` : t("consult.feeUnavailable")}
            </Text>
          </TouchableOpacity>
        );
      })}

      {!!selectedDoctor && (
        <View style={styles.feeBox}>
          <Text style={[styles.feeLabel, textDirection]}>
            {t("consult.consultationFee")}
          </Text>

          <Text style={styles.feeValue}>
            {fee > 0 ? `Rs ${fee}` : t("consult.freeFee")}
          </Text>
        </View>
      )}

      <TouchableOpacity
        style={[styles.btn, saving && { opacity: 0.6 }]}
        onPress={generateSlip}
        disabled={saving}
      >
        {saving ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={[styles.btnText, isUrdu && { writingDirection: "rtl" }]}>
            {fee > 0
              ? t("consult.continuePayment")
              : t("consult.generateSlip")}
          </Text>
        )}
      </TouchableOpacity>

      <PaymentSheet
        visible={sheet}
        onClose={() => setSheet(false)}
        amount={fee}
        title={t("consult.consultationFee")}
        onConfirm={onPay}
      />

      <SlipPopup
        visible={visible}
        data={slip}
        onClose={() => setVisible(false)}
      />
    </ScrollView>

  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  title: {
    fontSize: 26,
    fontWeight: "800",
    marginBottom: 20,
    textAlign: "center",
  },

  sectionLabel: {
    fontWeight: "700",
    marginBottom: 10,
  },

  optionText: {
    marginBottom: 5,
  },

  doctorLabel: {
    marginTop: 15,
  },

  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 12,
    margin: 3,
    color: COLORS.text,
  },

  feeBox: {
    backgroundColor: COLORS.primaryLight,
    borderColor: "#99F6E4",
    padding: 14,
    alignItems: "center",
    marginTop: 4,
    borderWidth: 1,
  },

  feeLabel: {
    color: "#64748B",
    fontWeight: "700",
  },

  feeValue: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0D9488",
  },

  btn: {
    backgroundColor: COLORS.primary,
    padding: 15,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 14,
  },

  btnText: {
    color: "#fff",
    fontWeight: "700",
  },
});

