import { db } from "@/src/config/firebaseConfig";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import {
  addDoc,
  collection,
  getDocs,
  query,
  serverTimestamp,
  where,
} from "firebase/firestore";
import React, { useState } from "react";

import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

export default function AddMedicine() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const { isUrdu } = useLanguage();

  const rtlText = isUrdu
    ? { writingDirection: "rtl" as const, textAlign: "right" as const }
    : {};

  const [name, setName] = useState("");
  const [salt, setSalt] = useState("");
  const [strength, setStrength] = useState("");
  const [manufacturer, setManufacturer] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");

  const [saving, setSaving] = useState(false);
  const [addedCount, setAddedCount] = useState(0);

  const normalizeValue = (value: string) =>
    value.trim().toLowerCase().replace(/\s+/g, " ");

  const pharmacistName =
    user?.displayName || user?.email?.split("@")[0] || "Pharmacist";

  const clearForm = () => {
    setName("");
    setSalt("");
    setStrength("");
    setManufacturer("");
    setPrice("");
    setStock("");
  };

  const handleAddMedicine = async () => {
    if (
      !name.trim() ||
      !salt.trim() ||
      !strength.trim() ||
      !manufacturer.trim() ||
      !price.trim() ||
      !stock.trim()
    ) {
      Alert.alert(
        t("pharmacy.addMedicine.missingInformation"),
        t("pharmacy.addMedicine.fillAllDetails"),
      );
      return;
    }

    const medicinePrice = Number(price);
    const medicineStock = Number(stock);

    if (isNaN(medicinePrice) || medicinePrice <= 0) {
      Alert.alert(
        t("pharmacy.addMedicine.invalidPrice"),
        t("pharmacy.addMedicine.validPrice"),
      );
      return;
    }

    if (
      isNaN(medicineStock) ||
      medicineStock < 0 ||
      !Number.isInteger(medicineStock)
    ) {
      Alert.alert(
        t("pharmacy.addMedicine.invalidStock"),
        t("pharmacy.addMedicine.wholeNumberStock"),
      );
      return;
    }

    const normalizedName = normalizeValue(name);
    const normalizedSalt = normalizeValue(salt);
    const normalizedStrength = normalizeValue(strength);
    const normalizedManufacturer = normalizeValue(manufacturer);

    const medicineKey = `${normalizedName}_${normalizedSalt}_${normalizedStrength}_${normalizedManufacturer}`;

    setSaving(true);

    try {
      const medicinesRef = collection(db, "medicines");

      const duplicateQuery = query(
        medicinesRef,
        where("medicineKey", "==", medicineKey),
      );

      const duplicateSnapshot = await getDocs(duplicateQuery);

      if (!duplicateSnapshot.empty) {
        const existingMedicine = duplicateSnapshot.docs[0];

        Alert.alert(
          t("pharmacy.addMedicine.alreadyExists"),
          `${name.trim()} (${strength.trim()}) ${t("pharmacy.addMedicine.alreadyInInventory")}\n\n${t("pharmacy.addMedicine.sameMedicineMessage")}`,
          [
            {
              text: t("pharmacy.addMedicine.keepAdding"),
              style: "cancel",
            },
            {
              text: t("pharmacy.addMedicine.updateStock"),
              onPress: () => {
                router.push({
                  pathname: "/(pharmacy)/edit-medicine",
                  params: {
                    id: existingMedicine.id,
                  },
                });
              },
            },
          ],
        );

        return;
      }

      await addDoc(medicinesRef, {
        name: name.trim(),
        salt: salt.trim(),
        strength: strength.trim(),
        manufacturer: manufacturer.trim(),
        medicineKey,
        price: medicinePrice,
        stock: medicineStock,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: user?.uid || null,
        createdByName: pharmacistName,
      });

      setAddedCount((prev) => prev + 1);
      clearForm();
    } catch (error) {
      console.log("ADD MEDICINE ERROR:", error);

      Alert.alert(
        t("pharmacy.addMedicine.error"),
        t("pharmacy.addMedicine.addFailed"),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleFinish = () => {
    router.back();
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        style={styles.container}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => {
              if (addedCount > 0) {
                Alert.alert(
                  t("pharmacy.addMedicine.finishAdding"),
                  `${t("pharmacy.addMedicine.addedInSession")} ${addedCount} ${addedCount === 1
                    ? t("pharmacy.addMedicine.medicine")
                    : t("pharmacy.addMedicine.medicines")
                  }.`,
                  [
                    {
                      text: t("pharmacy.addMedicine.stay"),
                      style: "cancel",
                    },
                    {
                      text: t("pharmacy.addMedicine.finish"),
                      onPress: handleFinish,
                    },
                  ],
                );
              } else {
                router.back();
              }
            }}
          >
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>

          <View style={{ flex: 1 }}>
            <Text style={[styles.headerTitle, rtlText]}>
              {t("pharmacy.addMedicine.title")}
            </Text>

            <Text style={[styles.headerSubtitle, rtlText]}>
              {t("pharmacy.addMedicine.subtitle")}
            </Text>
          </View>
        </View>

        {addedCount > 0 && (
          <View style={styles.successBanner}>
            <View style={styles.successIcon}>
              <Ionicons name="checkmark-circle" size={24} color="#16A34A" />
            </View>

            <View style={{ flex: 1 }}>
              <Text style={[styles.successTitle, rtlText]}>
                {t("pharmacy.addMedicine.addedSuccessfully")}
              </Text>

              <Text style={[styles.successText, rtlText]}>
                {addedCount}{" "}
                {addedCount === 1
                  ? t("pharmacy.addMedicine.medicineHas")
                  : t("pharmacy.addMedicine.medicinesHave")}{" "}
                {t("pharmacy.addMedicine.addedMoreBelow")}
              </Text>
            </View>
          </View>
        )}

        <View style={styles.formCard}>
          <View style={styles.iconContainer}>
            <Ionicons name="medical" size={32} color="#0D9488" />
          </View>

          <Text style={[styles.formTitle, rtlText]}>
            {t("pharmacy.addMedicine.information")}
          </Text>

          <Text style={[styles.label, rtlText]}>
            {t("pharmacy.addMedicine.medicineName")}
          </Text>

          <View style={styles.inputContainer}>
            <Ionicons name="medical-outline" size={20} color="#64748B" />
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={t("pharmacy.addMedicine.namePlaceholder")}
              placeholderTextColor="#94A3B8"
              style={[styles.input, rtlText]}
            />
          </View>

          <Text style={[styles.label, rtlText]}>
            {t("pharmacy.addMedicine.salt")}
          </Text>

          <View style={styles.inputContainer}>
            <Ionicons name="flask-outline" size={20} color="#64748B" />
            <TextInput
              value={salt}
              onChangeText={setSalt}
              placeholder={t("pharmacy.addMedicine.saltPlaceholder")}
              placeholderTextColor="#94A3B8"
              style={[styles.input, rtlText]}
            />
          </View>

          <Text style={[styles.label, rtlText]}>
            {t("pharmacy.addMedicine.strength")}
          </Text>

          <View style={styles.inputContainer}>
            <Ionicons name="fitness-outline" size={20} color="#64748B" />
            <TextInput
              value={strength}
              onChangeText={setStrength}
              placeholder={t("pharmacy.addMedicine.strengthPlaceholder")}
              placeholderTextColor="#94A3B8"
              style={[styles.input, rtlText]}
            />
          </View>

          <Text style={[styles.label, rtlText]}>
            {t("pharmacy.addMedicine.manufacturer")}
          </Text>

          <View style={styles.inputContainer}>
            <Ionicons name="business-outline" size={20} color="#64748B" />
            <TextInput
              value={manufacturer}
              onChangeText={setManufacturer}
              placeholder={t("pharmacy.addMedicine.manufacturerPlaceholder")}
              placeholderTextColor="#94A3B8"
              style={[styles.input, rtlText]}
            />
          </View>

          <Text style={[styles.label, rtlText]}>
            {t("pharmacy.addMedicine.price")}
          </Text>

          <View style={styles.inputContainer}>
            <Ionicons name="cash-outline" size={20} color="#64748B" />
            <TextInput
              value={price}
              onChangeText={setPrice}
              placeholder={t("pharmacy.addMedicine.pricePlaceholder")}
              placeholderTextColor="#94A3B8"
              keyboardType="numeric"
              style={styles.input}
            />
          </View>

          <Text style={[styles.label, rtlText]}>
            {t("pharmacy.addMedicine.initialStock")}
          </Text>

          <View style={styles.inputContainer}>
            <Ionicons name="cube-outline" size={20} color="#64748B" />
            <TextInput
              value={stock}
              onChangeText={setStock}
              placeholder={t("pharmacy.addMedicine.stockPlaceholder")}
              placeholderTextColor="#94A3B8"
              keyboardType="numeric"
              style={styles.input}
            />
          </View>

          <TouchableOpacity
            style={[styles.addButton, saving && styles.disabledButton]}
            onPress={handleAddMedicine}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color="#0D9488" />
            ) : (
              <>
                <Ionicons name="add-circle" size={22} color="#fff" />
                <Text style={styles.addButtonText}>
                  {t("pharmacy.addMedicine.addMedicine")}
                </Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.finishButton,
              addedCount === 0 && styles.disabledFinishButton,
            ]}
            onPress={handleFinish}
            disabled={addedCount === 0}
          >
            <Ionicons
              name="checkmark-done-circle-outline"
              size={22}
              color={addedCount === 0 ? "#94A3B8" : "#0D9488"}
            />

            <Text
              style={[
                styles.finishButtonText,
                addedCount === 0 && styles.disabledFinishButtonText,
              ]}
            >
              {t("pharmacy.addMedicine.finishGoBack")}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 120 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F4F7FC",
  },
  header: {
    backgroundColor: "#0D9488",
    paddingTop: 55,
    paddingBottom: 28,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    borderBottomLeftRadius: 25,
    borderBottomRightRadius: 25,
  },
  backButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(255,255,255,0.18)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
  },
  headerTitle: {
    color: "#fff",
    fontSize: 24,
    fontWeight: "700",
  },
  headerSubtitle: {
    color: "#DBEAFE",
    marginTop: 4,
    fontSize: 13,
  },
  successBanner: {
    marginHorizontal: 16,
    marginTop: 16,
    padding: 14,
    borderRadius: 14,
    backgroundColor: "#F0FDF4",
    borderWidth: 1,
    borderColor: "#BBF7D0",
    flexDirection: "row",
    alignItems: "center",
  },
  successIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#DCFCE7",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  successTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#166534",
  },
  successText: {
    fontSize: 12,
    color: "#15803D",
    marginTop: 3,
  },
  formCard: {
    backgroundColor: "#fff",
    margin: 16,
    marginTop: 22,
    borderRadius: 18,
    padding: 18,
    elevation: 3,
  },
  iconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#EFF6FF",
    justifyContent: "center",
    alignItems: "center",
    alignSelf: "center",
    marginBottom: 10,
  },
  formTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
    textAlign: "center",
    marginBottom: 22,
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#334155",
    marginBottom: 7,
    marginTop: 5,
  },
  inputContainer: {
    height: 52,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    marginBottom: 14,
    backgroundColor: "#F8FAFC",
  },
  input: {
    flex: 1,
    marginLeft: 10,
    color: "#0F172A",
    fontSize: 15,
  },
  addButton: {
    height: 54,
    borderRadius: 12,
    backgroundColor: "#0D9488",
    marginTop: 12,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
  },
  disabledButton: {
    opacity: 0.6,
  },
  addButtonText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 16,
    marginLeft: 8,
  },
  finishButton: {
    height: 52,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#0D9488",
    marginTop: 12,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
    backgroundColor: "#EFF6FF",
  },
  disabledFinishButton: {
    borderColor: "#E2E8F0",
    backgroundColor: "#F8FAFC",
  },
  finishButtonText: {
    color: "#0D9488",
    fontWeight: "700",
    fontSize: 15,
    marginLeft: 8,
  },
  disabledFinishButtonText: {
    color: "#94A3B8",
  },
});