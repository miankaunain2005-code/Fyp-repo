
import BackButton from "@/src/components/BackButton";
import GenderPicker from "@/src/components/GenderPicker";
import PaymentSheet, { PayInput } from "@/src/components/PaymentSheet";
import SlipPopup from "@/src/components/SlipPopup";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { findPendingDuplicate, getDoctors } from "@/src/utils/firestoreService";
import { formatDOBInput, formatPhoneInput } from "@/src/utils/inputFormatters";
import {
  createActivationCode,
  createPatient,
  findPatient,
  generatePatientId,
  generateToken,
  getActivationCode,
} from "@/src/utils/patientService";
import {
  createAppointmentWithPayment,
  feeOf,
} from "@/src/utils/paymentService";
import { Ionicons } from "@expo/vector-icons";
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

export default function BookAppointment() {
  const { user, profile } = useAuth();
  const { t } = useTranslation();
  const { isUrdu } = useLanguage();

  const textDirection = isUrdu ? "rtl" : "ltr";
  const textAlign = isUrdu ? "right" : "left";

  const [name, setName] = useState("");
  const [DOB, setDOB] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState("");
  const [age, setAge] = useState("");

  const [doctors, setDoctors] = useState<any[]>([]);
  const [selectedDoctor, setSelectedDoctor] = useState<any>(null);

  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const [sheet, setSheet] = useState(false);

  const [visible, setVisible] = useState(false);
  const [slip, setSlip] = useState<any>(null);

  useEffect(() => {
    getDoctors().then(setDoctors);
  }, []);

  const clearForm = () => {
    setName("");
    setDOB("");
    setPhone("");
    setGender("");
    setAge("");
    setSelectedDoctor(null);
  };

  const askExisting = (p: any) =>
    new Promise<"cancel" | "book" | "bookCode">((resolve) => {
      const linked = !!p.linkedUserId;

      const body =
        `${t("reception.booking.name")}: ${p.name}\n` +
        `${t("reception.booking.patientId")}: ${p.patientId}\n` +
        `${t("reception.booking.appAccount")}: ${linked
          ? t("reception.booking.linked")
          : t("reception.booking.notLinked")
        }\n\n` +
        t("reception.booking.existingMessage");

      const buttons: any[] = [
        {
          text: t("reception.booking.back"),
          style: "cancel",
          onPress: () => resolve("cancel"),
        },
        {
          text: t("reception.booking.bookAppointment"),
          onPress: () => resolve("book"),
        },
      ];

      if (!linked) {
        buttons.push({
          text: t("reception.booking.bookAndNewCode"),
          onPress: () => resolve("bookCode"),
        });
      }

      Alert.alert(
        t("reception.booking.existingPatient"),
        body,
        buttons,
        { cancelable: false },
      );
    });

  const doBook = async (pay: any) => {
    const doctor = selectedDoctor;
    const fee = feeOf(doctor);
    const existing = await findPatient(phone, name, gender, DOB);

    let patientId = "";
    let linkedUserId: string | null = null;
    let newCode: string | null = null;

    if (existing) {
      const choice = await askExisting(existing);
      if (choice === "cancel") return false;

      patientId = existing.patientId;
      linkedUserId = existing.linkedUserId || null;

      const dup = await findPendingDuplicate(
        "patientId",
        patientId,
        patientId,
        doctor.uid,
      );

      if (dup) {
        Alert.alert(
          t("reception.booking.existingAppointment"),
          `${name} - ${doctor.name}\n${t("reception.appointments.pending")}: ${dup.token}`,
        );
        return false;
      }

      if (choice === "bookCode" && !linkedUserId) {
        newCode = await createActivationCode(patientId);
      } else if (!linkedUserId) {
        newCode = await getActivationCode(patientId);
      }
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

      newCode = await createActivationCode(patientId);
    }

    const token = await generateToken();

    const data = {
      token,
      patientId,
      userId: linkedUserId,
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
      bookedBy: "reception",
      bookedByUid: user?.uid || "",
    };

    const res = await createAppointmentWithPayment(
      data,
      { ...pay, paidNow: true },
      user?.uid || "",
      profile?.name || user?.email?.split("@")[0] || "Reception",
    );

    setSlip({
      ...data,
      activationCode: newCode,
      paymentStatus: res.paymentStatus,
    });

    setVisible(true);
    clearForm();

    return true;
  };

  const run = async (pay: any): Promise<boolean> => {
    if (busy.current) return false;

    busy.current = true;
    setSaving(true);

    try {
      return await doBook(pay);
    } catch (e: any) {
      console.log(e);

      const m = String(e?.message || "");
      const errorText = m.includes("TID")
        ? m
        : t("reception.booking.fillFields");

      if (pay.method === "online") {
        Alert.alert(
          t("reception.booking.error"),
          errorText,
          [{ text: "OK", onPress: () => setSheet(true) }],
        );
      } else {
        Alert.alert(t("reception.booking.error"), errorText);
      }

      return false;
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  const start = () => {
    if (busy.current) return;

    if (!selectedDoctor) {
      Alert.alert(
        t("reception.booking.required"),
        t("reception.booking.selectDoctor"),
      );
      return;
    }

    if (
      !name.trim() ||
      !DOB.trim() ||
      !phone.trim() ||
      !gender.trim() ||
      !age.trim()
    ) {
      Alert.alert(
        t("reception.booking.required"),
        t("reception.booking.fillFields"),
      );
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
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <BackButton />
        <View style={{ marginLeft: 15 }}>
          <Text style={styles.headerTitle}>
            {t("reception.booking.title")}
          </Text>
          <Text style={styles.headerSub}>
            {t("reception.booking.subtitle")}
          </Text>
        </View>
      </View>

      <View style={styles.infoBanner}>
        <Ionicons name="information-circle" size={20} color="#0D9488" />
        <Text
          style={[
            styles.infoBannerText,
            { writingDirection: textDirection, textAlign },
          ]}
        >
          {t("reception.booking.info")}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardHeading}>
          👤 {t("reception.booking.patientInfo")}
        </Text>

        <Text style={[styles.label, { textAlign }]}>
          {t("reception.booking.fullName")}
        </Text>
        <TextInput
          placeholder="e.g. Ali Raza"
          value={name}
          onChangeText={setName}
          style={[
            styles.input,
            { writingDirection: textDirection, textAlign },
          ]}
        />

        <Text style={[styles.label, { textAlign }]}>
          {t("reception.booking.dob")}
        </Text>
        <TextInput
          placeholder="DD-MM-YYYY"
          value={DOB}
          onChangeText={(value) => setDOB(formatDOBInput(value))}
          keyboardType="number-pad"
          maxLength={10}
          style={[
            styles.input,
            { writingDirection: textDirection, textAlign },
          ]}
        />

        <Text style={[styles.label, { textAlign }]}>
          {t("reception.booking.phone")}
        </Text>
        <TextInput
          placeholder="03XX-XXXXXXX"
          value={phone}
          onChangeText={(value) => setPhone(formatPhoneInput(value))}
          keyboardType="number-pad"
          maxLength={12}
          style={[
            styles.input,
            { writingDirection: "ltr", textAlign: "left" },
          ]}
        />

        <Text style={[styles.label, { textAlign }]}>
          {t("reception.booking.gender")}
        </Text>
        <GenderPicker value={gender} onChange={setGender} />

        <Text style={[styles.label, { textAlign }]}>
          {t("reception.booking.age")}
        </Text>
        <TextInput
          placeholder="e.g. 28"
          value={age}
          onChangeText={setAge}
          keyboardType="number-pad"
          style={[
            styles.input,
            { writingDirection: "ltr", textAlign: "left" },
          ]}
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardHeading}>
          👨‍⚕️ {t("reception.booking.selectDoctor")}
        </Text>

        {doctors.length === 0 ? (
          <Text style={styles.emptyText}>
            {t("reception.booking.noDoctors")}
          </Text>
        ) : (
          doctors.map((item: any) => {
            const on = selectedDoctor?.uid === item.uid;
            const f = feeOf(item);

            return (
              <TouchableOpacity
                key={item.uid}
                onPress={() => setSelectedDoctor(item)}
                style={[
                  styles.doctorCard,
                  on && styles.doctorCardActive,
                  { flexDirection: "row", alignItems: "center" },
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.doctorName,
                      on && styles.doctorNameActive,
                      { textAlign },
                    ]}
                  >
                    Dr. {item.name}
                  </Text>

                  <Text
                    style={[
                      styles.doctorSpec,
                      on && styles.doctorSpecActive,
                      { textAlign },
                    ]}
                  >
                    {item.specialization ||
                      t("reception.booking.generalPhysician")}
                  </Text>
                </View>

                <Text
                  style={{
                    fontWeight: "800",
                    color: on ? "#fff" : "#0D9488",
                  }}
                >
                  {f > 0 ? `Rs ${f}` : "Fee:-"}
                </Text>
              </TouchableOpacity>
            );
          })
        )}
      </View>

      <TouchableOpacity
        style={[styles.submitBtn, saving && { opacity: 0.6 }]}
        onPress={start}
        disabled={saving}
      >
        {saving ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <>
            <Ionicons name="checkmark-circle" size={22} color="#fff" />
            <Text style={styles.submitBtnText}>
              {fee > 0
                ? `${t("reception.booking.takePayment")} (Rs ${fee})`
                : t("reception.booking.book")}
            </Text>
          </>
        )}
      </TouchableOpacity>

      <PaymentSheet
        visible={sheet}
        onClose={() => setSheet(false)}
        amount={fee}
        title={t("payment.title")}
        counter
        onConfirm={onPay}
      />

      <SlipPopup
        visible={visible}
        data={slip}
        onClose={() => setVisible(false)}
      />

      <View style={{ height: 120 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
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
  headerTitle: { color: "#fff", fontSize: 20, fontWeight: "700" },
  headerSub: { color: "#CCFBF1", marginTop: 4, fontSize: 12 },
  infoBanner: {
    flexDirection: "row",
    backgroundColor: "#CCFBF1",
    marginHorizontal: 15,
    marginTop: 18,
    borderRadius: 14,
    padding: 14,
  },
  infoBannerText: {
    flex: 1,
    marginLeft: 10,
    color: "#134E4A",
    fontSize: 12,
    lineHeight: 18,
  },
  card: {
    backgroundColor: "#fff",
    marginHorizontal: 15,
    marginTop: 15,
    borderRadius: 15,
    padding: 15,
    elevation: 3,
  },
  cardHeading: {
    fontSize: 17,
    fontWeight: "700",
    marginBottom: 12,
    color: "#1F2937",
  },
  label: {
    color: "#6B7280",
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 5,
    marginTop: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 10,
    padding: 12,
    backgroundColor: "#fff",
  },
  emptyText: { color: "#94A3B8", textAlign: "center", paddingVertical: 15 },
  doctorCard: {
    backgroundColor: "#F9FAFB",
    padding: 14,
    borderRadius: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },
  doctorCardActive: { backgroundColor: "#0D9488", borderColor: "#0D9488" },
  doctorName: { fontWeight: "700", color: "#111827" },
  doctorNameActive: { color: "#fff" },
  doctorSpec: { color: "#6B7280", marginTop: 3 },
  doctorSpecActive: { color: "#CCFBF1" },
  submitBtn: {
    backgroundColor: "#16A34A",
    marginHorizontal: 15,
    marginTop: 20,
    height: 55,
    borderRadius: 12,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  submitBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
    marginLeft: 8,
  },
});
