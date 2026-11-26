import BackButton from "@/src/components/BackButton";
import LanguageSelector from "@/src/components/LanguageSelector";
import { db } from "@/src/config/firebaseConfig";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import {
  formatPhoneInput,
  normalizeDigits,
} from "@/src/utils/inputFormatters";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import React, { useEffect, useState } from "react";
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

export default function DoctorProfile() {
  const { user, logout } = useAuth();
  const { t } = useTranslation();
  const { isUrdu } = useLanguage();

  const rtlText = isUrdu
    ? {
      writingDirection: "rtl" as const,
      textAlign: "right" as const,
    }
    : {};

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [qualification, setQualification] = useState("");

  useEffect(() => {
    loadProfile();
  }, [user]);

  const loadProfile = async () => {
    try {
      if (!user) return;

      const snap = await getDoc(doc(db, "users", user.uid));
      const data = snap.data();

      setName(data?.name || user.displayName || "");
      setPhone(data?.phone || "");
      setSpecialization(data?.specialization || "General Physician");
      setQualification(data?.qualification || "");
    } catch (error) {
      console.log(error);
    }

    setLoading(false);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert(
        t("doctor.profile.required"),
        t("doctor.profile.nameRequired"),
      );
      return;
    }

    setSaving(true);

    try {
      await updateDoc(doc(db, "users", user!.uid), {
        name,
        phone: normalizeDigits(phone),
        specialization,
        qualification,
      });

      setEditing(false);

      Alert.alert(
        t("doctor.profile.success"),
        t("doctor.profile.updated"),
      );
    } catch (error) {
      console.log(error);

      Alert.alert(
        t("doctor.profile.error"),
        t("doctor.profile.updateFailed"),
      );
    }

    setSaving(false);
  };

  const handleLogout = () => {
    Alert.alert(
      t("doctor.profile.logout"),
      t("doctor.profile.logoutConfirm"),
      [
        {
          text: t("doctor.profile.cancel"),
          style: "cancel",
        },
        {
          text: t("doctor.profile.logout"),
          style: "destructive",
          onPress: async () => {
            await logout();
            router.replace("/(auth)/login");
          },
        },
      ],
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2563EB" />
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

        <View style={{ marginLeft: 15 }}>
          <Text style={[styles.headerTitle, rtlText]}>
            {t("doctor.profile.title")}
          </Text>

          <Text style={[styles.headerSub, rtlText]}>
            {t("doctor.profile.subtitle")}
          </Text>
        </View>
      </View>

      <View style={styles.avatarSection}>
        <View style={styles.avatar}>
          <Ionicons name="medical" size={50} color="#0D9488" />
        </View>

        <Text style={[styles.docName, rtlText]}>
          Dr. {name}
        </Text>

        <Text style={[styles.docSpec, rtlText]}>
          {specialization}
        </Text>
      </View>
      <LanguageSelector />
      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <Text style={[styles.cardHeading, rtlText]}>
            {t("doctor.profile.information")}
          </Text>

          <TouchableOpacity onPress={() => setEditing(!editing)}>
            <Ionicons
              name={editing ? "close" : "create-outline"}
              size={22}
              color="#0D9488"
            />
          </TouchableOpacity>
        </View>

        <Text style={[styles.label, rtlText]}>
          {t("doctor.profile.fullName")}
        </Text>

        <TextInput
          value={name}
          onChangeText={setName}
          editable={editing}
          style={[styles.input, !editing && styles.inputDisabled, rtlText]}
        />

        <Text style={[styles.label, rtlText]}>
          {t("doctor.profile.phone")}
        </Text>

        <TextInput
          value={phone}
          onChangeText={(text) => setPhone(formatPhoneInput(text))}
          editable={editing}
          keyboardType="number-pad"
          maxLength={12}
          style={[styles.input, !editing && styles.inputDisabled]}
        />

        <Text style={[styles.label, rtlText]}>
          {t("doctor.profile.specialization")}
        </Text>

        <TextInput
          value={specialization}
          onChangeText={setSpecialization}
          editable={editing}
          placeholder={t("doctor.profile.specializationPlaceholder")}
          style={[styles.input, !editing && styles.inputDisabled, rtlText]}
        />

        <Text style={[styles.label, rtlText]}>
          {t("doctor.profile.qualification")}
        </Text>

        <TextInput
          value={qualification}
          onChangeText={setQualification}
          editable={editing}
          placeholder={t("doctor.profile.qualificationPlaceholder")}
          style={[styles.input, !editing && styles.inputDisabled, rtlText]}
        />

        {editing && (
          <TouchableOpacity
            style={styles.saveBtn}
            onPress={handleSave}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.saveBtnText}>
                {t("doctor.profile.save")}
              </Text>
            )}
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.card}>
        <Text style={[styles.cardHeading, rtlText]}>
          {t("doctor.profile.account")}
        </Text>

        <View style={styles.row}>
          <Text style={styles.label}>
            {t("doctor.profile.email")}
          </Text>

          <Text style={styles.value}>{user?.email}</Text>
        </View>
      </View>

      <TouchableOpacity
        style={styles.logoutBtn}
        onPress={handleLogout}
      >
        <Ionicons name="log-out-outline" size={20} color="#fff" />

        <Text style={styles.logoutText}>
          {t("doctor.profile.logout")}
        </Text>
      </TouchableOpacity>

      <View style={{ height: 120 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F4F7FC",
  },

  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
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
    fontWeight: "700",
  },

  headerSub: {
    color: "#DBEAFE",
    marginTop: 3,
  },

  avatarSection: {
    alignItems: "center",
    marginTop: 25,
    marginBottom: 5,
  },

  avatar: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: "#DBEAFE",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },

  docName: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0F172A",
  },

  docSpec: {
    color: "#0D9488",
    marginTop: 4,
    fontWeight: "600",
  },

  card: {
    backgroundColor: "#fff",
    marginHorizontal: 15,
    marginTop: 18,
    borderRadius: 15,
    padding: 18,
    elevation: 3,
  },

  cardHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
  },

  cardHeading: {
    fontSize: 17,
    fontWeight: "700",
    color: "#0F172A",
  },

  label: {
    color: "#6B7280",
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 5,
    marginTop: 10,
  },

  value: {
    color: "#111827",
    fontWeight: "700",
  },

  input: {
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 10,
    padding: 12,
    color: "#111827",
  },

  inputDisabled: {
    backgroundColor: "#F9FAFB",
    color: "#6B7280",
  },

  saveBtn: {
    backgroundColor: "#0D9488",
    height: 50,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 18,
  },

  saveBtnText: {
    color: "#fff",
    fontWeight: "700",
  },

  row: {
    flexDirection: "row",
    justifyContent: "space-between",
  },

  logoutBtn: {
    backgroundColor: "#EF4444",
    marginHorizontal: 15,
    marginTop: 20,
    height: 50,
    borderRadius: 12,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },

  logoutText: {
    color: "#fff",
    fontWeight: "700",
    marginLeft: 8,
  },
});