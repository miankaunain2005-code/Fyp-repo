import BackButton from "@/src/components/BackButton";
import DocActions from "@/src/components/DocActions";
import PrescriptionLabCard from "@/src/components/PrescriptionLabCard";
import { db } from "@/src/config/firebaseConfig";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { prescriptionHtml } from "@/src/utils/docExport";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import { doc, getDoc } from "firebase/firestore";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

type Medicine = {
  medicineName: string;
  dosage: string;
  quantity: string;
  duration: string;
  instructions: string;
  morning: boolean;
  afternoon: boolean;
  night: boolean;
};

export default function DoctorPrescriptionView() {
  const { prescriptionId } = useLocalSearchParams();
  const { t } = useTranslation();
  const { isUrdu } = useLanguage();

  const rtlText = isUrdu
    ? {
      writingDirection: "rtl" as const,
      textAlign: "right" as const,
    }
    : {};

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    load();
  }, []);

  const load = async () => {
    try {
      const snap = await getDoc(
        doc(db, "prescriptions", prescriptionId as string),
      );

      if (snap.exists()) {
        setData({ id: snap.id, ...snap.data() });
      }
    } catch (error) {
      console.log(error);
    }

    setLoading(false);
  };

  if (loading) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color="#0D9488" />
      </View>
    );
  }

  if (!data) {
    return (
      <View style={styles.loader}>
        <Ionicons name="document-outline" size={70} color="#94A3B8" />

        <Text style={[styles.loadingText, rtlText]}>
          {t("doctor.prescriptionView.notFound")}
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <BackButton />

        <View style={{ marginLeft: 15, flex: 1 }}>
          <Text style={[styles.headerTitle, rtlText]}>
            📋 {t("doctor.prescriptionView.title")}
          </Text>

          <Text style={[styles.headerSubTitle, rtlText]}>
            {t("doctor.prescriptionView.readOnly")}
          </Text>
        </View>

        <DocActions
          title={`Prescription ${data.patientId || ""}`.trim()}
          build={() => prescriptionHtml(data)}
        />
      </View>

      <View style={styles.card}>
        <Text style={[styles.heading, rtlText]}>
          👤 {t("doctor.prescriptionView.patientInformation")}
        </Text>

        <View style={styles.row}>
          <Text style={[styles.label, rtlText]}>
            {t("doctor.profile.fullName")}
          </Text>
          <Text style={styles.value}>{data.patientName}</Text>
        </View>

        <View style={styles.row}>
          <Text style={[styles.label, rtlText]}>
            {t("doctor.search.patientId")}
          </Text>
          <Text style={styles.value}>{data.patientId}</Text>
        </View>

        <View style={styles.row}>
          <Text style={[styles.label, rtlText]}>
            {t("doctor.search.age")}
          </Text>
          <Text style={styles.value}>{data.age}</Text>
        </View>

        <View style={styles.row}>
          <Text style={[styles.label, rtlText]}>
            {t("doctor.search.gender")}
          </Text>
          <Text style={styles.value}>{data.gender}</Text>
        </View>

        <View style={styles.row}>
          <Text style={[styles.label, rtlText]}>
            {t("doctor.search.phone")}
          </Text>
          <Text style={styles.value}>{data.phone}</Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={[styles.heading, rtlText]}>
          👨‍⚕️ {t("doctor.prescriptionView.doctorInformation")}
        </Text>

        <View style={styles.row}>
          <Text style={[styles.label, rtlText]}>
            {t("doctor.prescriptionView.doctor")}
          </Text>
          <Text style={styles.value}>{data.doctorName}</Text>
        </View>

        <View style={styles.row}>
          <Text style={[styles.label, rtlText]}>
            {t("doctor.prescriptionView.date")}
          </Text>
          <Text style={styles.value}>{data.date}</Text>
        </View>

        <View style={styles.row}>
          <Text style={[styles.label, rtlText]}>
            {t("doctor.prescriptionView.time")}
          </Text>
          <Text style={styles.value}>{data.time}</Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={[styles.heading, rtlText]}>
          🩺 {t("doctor.prescriptionView.consultation")}
        </Text>

        <Text style={[styles.sectionTitle, rtlText]}>
          {t("doctor.prescriptionView.symptoms")}
        </Text>

        <Text style={[styles.description, rtlText]}>
          {data.symptoms || t("doctor.prescriptionView.noData")}
        </Text>

        <Text style={[styles.sectionTitle, rtlText]}>
          {t("doctor.prescriptionView.diagnosis")}
        </Text>

        <Text style={[styles.description, rtlText]}>
          {data.diagnosis || t("doctor.prescriptionView.noData")}
        </Text>

        <Text style={[styles.sectionTitle, rtlText]}>
          {t("doctor.prescriptionView.clinicalNotes")}
        </Text>

        <Text style={[styles.description, rtlText]}>
          {data.notes || t("doctor.prescriptionView.noNotes")}
        </Text>
      </View>

      <PrescriptionLabCard rx={data} viewer="doctor" />

      <View style={styles.card}>
        <Text style={[styles.heading, rtlText]}>
          💊 {t("doctor.prescriptionView.prescribedMedicines")}
        </Text>

        {data.medicines?.map((item: Medicine, index: number) => (
          <View key={index} style={styles.medicineCard}>
            <Text style={styles.medicineName}>
              💊 {item.medicineName}
            </Text>

            <Text style={[styles.medicineInfo, rtlText]}>
              {t("doctor.prescriptionView.dosage")} : {item.dosage}
            </Text>

            <Text style={[styles.medicineInfo, rtlText]}>
              {t("doctor.prescriptionView.quantity")} : {item.quantity}
            </Text>

            <Text style={[styles.medicineInfo, rtlText]}>
              {t("doctor.prescriptionView.duration")} : {item.duration}
            </Text>

            <Text style={[styles.medicineInfo, rtlText]}>
              {t("doctor.prescriptionView.instructions")} :{" "}
              {item.instructions}
            </Text>

            <Text style={[styles.medicineInfo, rtlText]}>
              {t("doctor.prescriptionView.timing")} :
              {item.morning
                ? ` 🌞 ${t("doctor.prescriptionView.morning")}`
                : ""}
              {item.afternoon
                ? ` ☀ ${t("doctor.prescriptionView.afternoon")}`
                : ""}
              {item.night
                ? ` 🌙 ${t("doctor.prescriptionView.night")}`
                : ""}
            </Text>
          </View>
        ))}
      </View>

      <View style={{ height: 120 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F4F7FC",
  },

  loader: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F4F7FC",
    paddingHorizontal: 20,
  },

  loadingText: {
    marginTop: 15,
    fontSize: 16,
    color: "#6B7280",
    fontWeight: "600",
    textAlign: "center",
  },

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

  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#ffffff30",
    justifyContent: "center",
    alignItems: "center",
  },

  headerTitle: {
    color: "#fff",
    fontSize: 22,
    fontWeight: "800",
  },

  headerSubTitle: {
    color: "#E5E7EB",
    fontSize: 13,
    marginTop: 3,
  },

  card: {
    backgroundColor: "#fff",
    marginHorizontal: 15,
    marginTop: 18,
    borderRadius: 18,
    padding: 18,
    elevation: 4,
  },

  heading: {
    fontSize: 18,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 14,
  },

  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },

  label: {
    color: "#6B7280",
    fontSize: 14,
    fontWeight: "600",
  },

  value: {
    color: "#111827",
    fontSize: 14,
    fontWeight: "700",
    flexShrink: 1,
    textAlign: "right",
  },

  sectionTitle: {
    marginTop: 10,
    marginBottom: 6,
    fontSize: 15,
    fontWeight: "700",
    color: "#1F2937",
  },

  description: {
    backgroundColor: "#F9FAFB",
    borderRadius: 10,
    padding: 12,
    color: "#374151",
    fontSize: 14,
    lineHeight: 22,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },

  medicineCard: {
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    padding: 14,
    marginTop: 12,
    borderWidth: 1,
    borderColor: "#E5E7EB",
  },

  medicineName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 8,
  },

  medicineInfo: {
    color: "#4B5563",
    fontSize: 14,
    marginBottom: 5,
  },
});