
import GenderPicker from "@/src/components/GenderPicker";
import LanguageSelector from "@/src/components/LanguageSelector";
import { COLORS, RADIUS } from "@/src/constants/theme";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { getUserById } from "@/src/utils/firestoreService";
import { formatDOBInput, formatPhoneInput } from "@/src/utils/inputFormatters";
import {
  getPatient,
  linkExistingRecord,
  updatePatient,
} from "@/src/utils/patientService";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

export default function PatientProfile() {
  const { user, profile, logout, refreshProfile } = useAuth();
  const { t } = useTranslation();
  const { isUrdu } = useLanguage();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);

  const [patientId, setPatientId] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState("");
  const [DOB, setDOB] = useState("");
  const [age, setAge] = useState("");

  const [linkOpen, setLinkOpen] = useState(false);
  const [linkPid, setLinkPid] = useState("");
  const [linkCode, setLinkCode] = useState("");
  const [linking, setLinking] = useState(false);

  const textDirection = {
    textAlign: isUrdu ? "right" as const : "left" as const,
    writingDirection: isUrdu ? "rtl" as const : "ltr" as const,
  };

  useEffect(() => {
    loadProfile();
  }, [user?.uid]);

  const loadProfile = async () => {
    try {
      if (!user) {
        setLoading(false);
        return;
      }

      const userData = await getUserById(user.uid);

      if (!userData?.patientId) {
        setLoading(false);
        return;
      }

      setPatientId(userData.patientId);

      const patient = await getPatient(userData.patientId);

      if (patient) {
        setName(patient.name || "");
        setPhone(patient.phone || "");
        setGender(patient.gender || "");
        setDOB(patient.DOB || "");
        setAge(String(patient.age ?? ""));
      }
    } catch (error) {
      console.log("Profile loading error:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleLink = async () => {
    if (linking || !user) return;

    setLinking(true);

    try {
      const newPid = await linkExistingRecord(
        user.uid,
        patientId,
        linkPid,
        linkCode
      );

      await refreshProfile();

      setPatientId(newPid);
      setLinkOpen(false);
      setLinkPid("");
      setLinkCode("");

      await loadProfile();

      Alert.alert(
        t("common.success"),
        t("profile.linkSuccess")
      );
    } catch (error: any) {
      Alert.alert(
        t("common.error"),
        error?.message || t("profile.linkFailed")
      );
    } finally {
      setLinking(false);
    }
  };

  const handleSave = async () => {
    if (!name.trim() || !phone.trim()) {
      Alert.alert(
        t("common.required"),
        t("profile.namePhoneRequired")
      );
      return;
    }

    if (!patientId) {
      Alert.alert(
        t("common.error"),
        t("profile.patientIdMissing")
      );
      return;
    }

    setSaving(true);

    try {
      await updatePatient(patientId, {
        name,
        phone,
        gender,
        DOB,
        age,
      });

      setEditing(false);

      Alert.alert(
        t("common.success"),
        t("profile.updateSuccess")
      );
    } catch (error) {
      console.log("Profile update error:", error);

      Alert.alert(
        t("common.error"),
        t("profile.updateFailed")
      );
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      t("common.logout"),
      t("profile.logoutConfirm"),
      [
        {
          text: t("common.cancel"),
          style: "cancel",
        },
        {
          text: t("common.logout"),
          style: "destructive",
          onPress: async () => {
            await logout();
            router.replace("/(auth)/login");
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0D9488" />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Ionicons name="person" size={50} color="#0D9488" />
        </View>

        <Text style={styles.headerName}>
          {name || t("profile.patient")}
        </Text>

        <Text
          style={[
            styles.headerSub,
            textDirection,
          ]}
        >
          {t("profile.patientId")}: {patientId}
        </Text>
      </View>

      <LanguageSelector />

      {/* Personal Information */}
      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <Text style={[styles.cardHeading, textDirection]}>
            {t("profile.personalInformation")}
          </Text>

          <TouchableOpacity
            onPress={() => setEditing(!editing)}
          >
            <Ionicons
              name={editing ? "close" : "create-outline"}
              size={22}
              color="#0D9488"
            />
          </TouchableOpacity>
        </View>

        <Text style={[styles.label, textDirection]}>
          {t("profile.fullName")}
        </Text>

        <TextInput
          value={name}
          onChangeText={setName}
          editable={editing}
          style={[
            styles.input,
            !editing && styles.inputDisabled,
            textDirection,
          ]}
        />

        <Text style={[styles.label, textDirection]}>
          {t("profile.phone")}
        </Text>

        <TextInput
          value={phone}
          onChangeText={(text) =>
            setPhone(formatPhoneInput(text))
          }
          editable={editing}
          keyboardType="number-pad"
          maxLength={12}
          style={[
            styles.input,
            !editing && styles.inputDisabled,
            textDirection,
          ]}
        />

        <Text style={[styles.label, textDirection]}>
          {t("profile.gender")}
        </Text>

        {editing ? (
          <GenderPicker
            value={gender}
            onChange={setGender}
          />
        ) : (
          <TextInput
            value={gender}
            editable={false}
            style={[
              styles.input,
              styles.inputDisabled,
              textDirection,
            ]}
          />
        )}

        <Text style={[styles.label, textDirection]}>
          {t("profile.dateOfBirth")}
        </Text>

        <TextInput
          value={DOB}
          onChangeText={(text) =>
            setDOB(formatDOBInput(text))
          }
          editable={editing}
          keyboardType="number-pad"
          maxLength={10}
          style={[
            styles.input,
            !editing && styles.inputDisabled,
            textDirection,
          ]}
        />

        <Text style={[styles.label, textDirection]}>
          {t("profile.age")}
        </Text>

        <TextInput
          value={age}
          onChangeText={setAge}
          editable={editing}
          keyboardType="number-pad"
          style={[
            styles.input,
            !editing && styles.inputDisabled,
            textDirection,
          ]}
        />

        {editing && (
          <TouchableOpacity
            style={styles.saveBtn}
            onPress={handleSave}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.saveBtnText}>
                {t("common.save")}
              </Text>
            )}
          </TouchableOpacity>
        )}
      </View>

      {/* Account Information */}
      <View style={styles.card}>
        <Text style={[styles.cardHeading, textDirection]}>
          {t("profile.account")}
        </Text>

        <View style={styles.row}>
          <Text style={[styles.label, textDirection]}>
            {t("profile.email")}
          </Text>

          <Text style={styles.value}>
            {user?.email}
          </Text>
        </View>
      </View>

      {/* Hospital Record */}
      {profile?.recordLinked === false && (
        <View style={styles.card}>
          <Text style={[styles.cardHeading, textDirection]}>
            🏥 {t("profile.hospitalRecord")}
          </Text>

          <Text
            style={[
              styles.description,
              textDirection,
            ]}
          >
            {t("profile.hospitalRecordDescription")}
          </Text>

          <TouchableOpacity
            style={styles.saveBtn}
            onPress={() => setLinkOpen(true)}
          >
            <Text style={styles.saveBtnText}>
              {t("profile.linkHospitalRecord")}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Link Hospital Record Modal */}
      <Modal
        visible={linkOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLinkOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={[styles.cardHeading, textDirection]}>
              {t("profile.linkHospitalRecord")}
            </Text>

            <TextInput
              placeholder={t("profile.patientIdPlaceholder")}
              placeholderTextColor="#94A3B8"
              value={linkPid}
              onChangeText={setLinkPid}
              autoCapitalize="characters"
              style={[
                styles.input,
                styles.modalInput,
                textDirection,
              ]}
            />

            <TextInput
              placeholder={t("profile.activationCodePlaceholder")}
              placeholderTextColor="#94A3B8"
              value={linkCode}
              onChangeText={setLinkCode}
              keyboardType="number-pad"
              maxLength={6}
              style={[
                styles.input,
                styles.modalInput,
                textDirection,
              ]}
            />

            <TouchableOpacity
              style={styles.saveBtn}
              onPress={handleLink}
              disabled={linking}
            >
              {linking ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.saveBtnText}>
                  {t("profile.link")}
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setLinkOpen(false)}
              style={styles.cancelButton}
            >
              <Text style={styles.cancelText}>
                {t("common.cancel")}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Logout */}
      <TouchableOpacity
        style={styles.logoutBtn}
        onPress={handleLogout}
      >
        <Ionicons
          name="log-out-outline"
          size={20}
          color="#FFFFFF"
        />

        <Text style={styles.logoutText}>
          {t("common.logout")}
        </Text>
      </TouchableOpacity>

      <View style={{ height: 120 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#EEF5FF",
  },
  header: {
    backgroundColor: "#0D9488",
    paddingTop: 60,
    paddingBottom: 30,
    alignItems: "center",
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  avatar: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  headerName: {
    color: "#FFFFFF",
    fontSize: 22,
    fontWeight: "800",
  },
  headerSub: {
    color: "#DBEAFE",
    marginTop: 5,
    fontSize: 13,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginHorizontal: 18,
    marginTop: 18,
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
    color: "#64748B",
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 5,
    marginTop: 10,
  },
  value: {
    color: "#0F172A",
    fontWeight: "700",
  },
  input: {
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 10,
    padding: 12,
    color: "#0F172A",
  },
  inputDisabled: {
    backgroundColor: "#F8FAFC",
    color: "#64748B",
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
    color: "#FFFFFF",
    fontWeight: "700",
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  description: {
    color: "#64748B",
    marginBottom: 12,
    lineHeight: 20,
    marginTop: 10,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    padding: 24,
  },
  modalCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
  },
  modalInput: {
    marginTop: 10,
  },
  cancelButton: {
    alignItems: "center",
    marginTop: 14,
  },
  cancelText: {
    color: "#64748B",
    fontWeight: "700",
  },
  logoutBtn: {
    backgroundColor: "#EF4444",
    marginHorizontal: 18,
    marginTop: 20,
    height: 50,
    borderRadius: 12,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  logoutText: {
    color: "#FFFFFF",
    fontWeight: "700",
    marginLeft: 8,
  },
});
