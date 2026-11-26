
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

export default function ReceptionProfile() {
  const { user, logout } = useAuth();
  const { t } = useTranslation();
  const { isUrdu } = useLanguage();

  const textDirection = isUrdu ? "rtl" : "ltr";
  const textAlign = isUrdu ? "right" : "left";

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    loadProfile();
  }, [user]);

  const loadProfile = async () => {
    try {
      const snap = await getDoc(doc(db, "users", user!.uid));
      const data = snap.data();

      setName(data?.name || "");
      setPhone(data?.phone || "");
      setAddress(data?.address || "");
    } catch (error) {
      console.log(error);
    }

    setLoading(false);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert(
        t("reception.booking.required"),
        t("reception.profile.nameRequired"),
      );
      return;
    }

    setSaving(true);

    try {
      await updateDoc(doc(db, "users", user!.uid), {
        name,
        phone: normalizeDigits(phone),
        address,
      });

      setEditing(false);

      Alert.alert(
        t("common.success"),
        t("reception.profile.updateSuccess"),
      );
    } catch (error) {
      console.log(error);

      Alert.alert(
        t("common.error"),
        t("reception.profile.updateFailed"),
      );
    }

    setSaving(false);
  };

  const handleLogout = () => {
    Alert.alert(
      t("reception.profile.logoutTitle"),
      t("reception.profile.logoutMessage"),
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
      ],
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
        <BackButton />

        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>
            {t("reception.profile.title")}
          </Text>

          <Text style={styles.headerSub}>
            {t("reception.profile.accountTitle")}
          </Text>
        </View>
      </View>

      <View style={styles.avatarSection}>
        <View style={styles.avatar}>
          <Ionicons name="people" size={46} color="#0D9488" />
        </View>

        <Text
          style={[
            styles.nameText,
            { writingDirection: textDirection, textAlign: "center" },
          ]}
        >
          {name || t("reception.profile.receptionist")}
        </Text>
      </View>
      <LanguageSelector />
      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <Text
            style={[
              styles.cardHeading,
              { writingDirection: textDirection, textAlign },
            ]}
          >
            {t("reception.profile.personalInfo")}
          </Text>

          <TouchableOpacity onPress={() => setEditing(!editing)}>
            <Ionicons
              name={editing ? "close" : "create-outline"}
              size={22}
              color="#0D9488"
            />
          </TouchableOpacity>
        </View>

        <Text style={[styles.label, { textAlign }]}>
          {t("reception.profile.fullName")}
        </Text>

        <TextInput
          value={name}
          onChangeText={setName}
          editable={editing}
          style={[
            styles.input,
            !editing && styles.inputDisabled,
            { writingDirection: textDirection, textAlign },
          ]}
        />

        <Text style={[styles.label, { textAlign }]}>
          {t("reception.profile.phone")}
        </Text>

        <TextInput
          value={phone}
          onChangeText={(value) => setPhone(formatPhoneInput(value))}
          editable={editing}
          keyboardType="number-pad"
          maxLength={12}
          style={[
            styles.input,
            !editing && styles.inputDisabled,
            { writingDirection: "ltr", textAlign: "left" },
          ]}
        />

        <Text style={[styles.label, { textAlign }]}>
          {t("reception.profile.address")}
        </Text>

        <TextInput
          value={address}
          onChangeText={setAddress}
          editable={editing}
          multiline
          style={[
            styles.input,
            styles.textArea,
            !editing && styles.inputDisabled,
            { writingDirection: textDirection, textAlign },
          ]}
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
                {t("reception.profile.save")}
              </Text>
            )}
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.card}>
        <Text
          style={[
            styles.cardHeading,
            { writingDirection: textDirection, textAlign },
          ]}
        >
          {t("reception.profile.account")}
        </Text>

        <View style={styles.row}>
          <Text style={styles.label}>
            {t("reception.profile.email")}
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
          {t("common.logout")}
        </Text>
      </TouchableOpacity>

      <View style={{ height: 120 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F0FDFA" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: {
    backgroundColor: "#0D9488",
    paddingTop: 60,
    gap: 8,
    flexDirection: "row",
    paddingBottom: 25,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 25,
    borderBottomRightRadius: 25,
  },
  headerText: {
    flex: 1,
    flexDirection: "column",
    justifyContent: "center",
  },
  headerTitle: { color: "#fff", fontSize: 22, fontWeight: "700" },
  headerSub: { color: "#CCFBF1", marginTop: 3 },
  avatarSection: { alignItems: "center", marginTop: 25 },
  avatar: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: "#CCFBF1",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  nameText: { fontSize: 20, fontWeight: "800", color: "#0F172A" },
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
  cardHeading: { fontSize: 17, fontWeight: "700", color: "#0F172A" },
  label: {
    color: "#6B7280",
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 5,
    marginTop: 10,
  },
  value: { color: "#111827", fontWeight: "700" },
  input: {
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 10,
    padding: 12,
    color: "#111827",
  },
  textArea: { minHeight: 70, textAlignVertical: "top" },
  inputDisabled: { backgroundColor: "#F9FAFB", color: "#6B7280" },
  saveBtn: {
    backgroundColor: "#0D9488",
    height: 50,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 18,
  },
  saveBtnText: { color: "#fff", fontWeight: "700" },
  row: { flexDirection: "row", justifyContent: "space-between" },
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
  logoutText: { color: "#fff", fontWeight: "700", marginLeft: 8 },
});
