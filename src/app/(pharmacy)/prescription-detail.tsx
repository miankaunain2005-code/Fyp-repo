import BackButton from "@/src/components/BackButton";
import { db } from "@/src/config/firebaseConfig";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { calculatePrescribedQuantity } from "@/src/utils/prescriptionQuantity";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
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

export default function PrescriptionDetail() {
  const { t } = useTranslation();
  const { isUrdu } = useLanguage();

  const rtlText = isUrdu
    ? { writingDirection: "rtl" as const, textAlign: "right" as const }
    : {};

  const { prescriptionId } = useLocalSearchParams();
  const { user, profile } = useAuth();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const [prescription, setPrescription] = useState<any>(null);

  const [allMedicines, setAllMedicines] = useState<any[]>([]);
  const [billItems, setBillItems] = useState<any[]>([]);

  const normalizeMedicineName = (value: any) => {
    return String(value || "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "");
  };

  const normalizeSalt = (value: any) => {
    return String(value || "")
      .toLowerCase()
      .trim()
      .replace(/\s+/g, " ");
  };

  const findMedicineInInventory = (
    prescriptionMedicine: any,
    medicines: any[],
  ) => {
    const prescribedName = normalizeMedicineName(
      prescriptionMedicine.medicineName,
    );

    const prescribedSalt = normalizeSalt(prescriptionMedicine.salt);

    let match = medicines.find(
      (m) => normalizeMedicineName(m.name) === prescribedName,
    );

    if (match) return match;

    if (prescribedSalt) {
      match = medicines.find(
        (m) =>
          normalizeSalt(m.salt) === prescribedSalt &&
          (normalizeMedicineName(m.name).includes(prescribedName) ||
            prescribedName.includes(normalizeMedicineName(m.name))),
      );

      if (match) return match;
    }

    const candidates = medicines.filter((m) => {
      const inventoryName = normalizeMedicineName(m.name);

      return (
        inventoryName.includes(prescribedName) ||
        prescribedName.includes(inventoryName)
      );
    });

    if (candidates.length === 1) {
      return candidates[0];
    }

    return undefined;
  };

  const parseNumber = (value: any, defaultValue: number = 1): number => {
    const match = String(value ?? "").match(/\d+(\.\d+)?/);
    if (!match) return defaultValue;

    const num = Number(match[0]);

    return isNaN(num) || num <= 0 ? defaultValue : num;
  };

  const load = async () => {
    const prescriptionSnap = await getDoc(
      doc(db, "prescriptions", prescriptionId as string),
    );

    if (!prescriptionSnap.exists()) {
      setLoading(false);
      return;
    }

    try {
      const prescriptionData = {
        id: prescriptionSnap.id,
        ...prescriptionSnap.data(),
      } as any;

      setPrescription(prescriptionData);

      const medicineSnap = await getDocs(collection(db, "medicines"));

      const medicines = medicineSnap.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as any[];

      setAllMedicines(medicines);

      const items = (prescriptionData.medicines || []).map(
        (medicine: any) => {
          const stockMedicine = findMedicineInInventory(medicine, medicines);

          const totalQuantity = calculatePrescribedQuantity(medicine);
          const perDose = parseNumber(medicine.quantity, 1);

          const timesPerDay =
            (medicine.morning ? 1 : 0) +
            (medicine.afternoon ? 1 : 0) +
            (medicine.night ? 1 : 0) || 1;

          const durationDays = parseNumber(medicine.duration, 1);

          const quantityBreakdown = `${perDose} × ${timesPerDay}/day × ${durationDays} days`;

          let alternates: any[] = [];

          const prescribedMedicineUnavailable =
            !stockMedicine ||
            Number(stockMedicine.stock || 0) < totalQuantity;

          if (prescribedMedicineUnavailable) {
            const prescribedSalt = normalizeSalt(
              medicine.salt || stockMedicine?.salt,
            );

            if (prescribedSalt) {
              alternates = medicines.filter((m) => {
                const sameSalt = normalizeSalt(m.salt) === prescribedSalt;

                const isDifferentMedicine = stockMedicine
                  ? m.id !== stockMedicine.id
                  : true;

                const enoughStock =
                  Number(m.stock || 0) >= totalQuantity;

                return sameSalt && isDifferentMedicine && enoughStock;
              });
            }
          }

          return {
            medicineId: stockMedicine?.id,
            originalName: medicine.medicineName,
            selectedName: stockMedicine?.name || medicine.medicineName,
            dosage: medicine.dosage || "",
            instructions: medicine.instructions || "",
            prescribedQty: totalQuantity,
            quantityBreakdown,
            qty: String(totalQuantity),
            price: stockMedicine ? String(stockMedicine.price || 0) : "0",
            stock: stockMedicine ? Number(stockMedicine.stock || 0) : 0,
            inStock:
              !!stockMedicine &&
              Number(stockMedicine.stock || 0) >= totalQuantity,
            alternateMedicines: alternates,
            replaced: false,
          };
        },
      );

      setBillItems(items);
    } catch (error) {
      console.log(error);
    }

    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [prescriptionId]);

  const updateItem = (index: number, field: string, value: any) => {
    setBillItems((prev) =>
      prev.map((item, i) =>
        i === index
          ? {
            ...item,
            [field]: value,
          }
          : item,
      ),
    );
  };

  const replaceMedicine = (index: number, medicine: any) => {
    setBillItems((prev) =>
      prev.map((item, i) => {
        if (i !== index) return item;

        const alternates = allMedicines.filter(
          (m) =>
            m.salt?.toLowerCase() === medicine.salt?.toLowerCase() &&
            m.strength === medicine.strength &&
            Number(m.stock || 0) >= Number(item.qty) &&
            m.id !== medicine.id,
        );

        return {
          ...item,
          medicineId: medicine.id,
          selectedName: medicine.name,
          price: String(medicine.price),
          stock: medicine.stock,
          inStock: Number(medicine.stock || 0) >= Number(item.qty),
          replaced: true,
          alternateMedicines: alternates,
        };
      }),
    );
  };

  const total = billItems.reduce((sum, item) => {
    const qty = Number(item.qty) || 0;
    const price = Number(item.price) || 0;

    return sum + qty * price;
  }, 0);

  const validateStock = () => {
    for (const item of billItems) {
      const qty = Number(item.qty);
      const stock = Number(item.stock || 0);

      if (!Number.isInteger(qty) || qty <= 0) {
        Alert.alert(
          t("pharmacy.prescriptionDetail.invalidQuantity"),
          t("pharmacy.prescriptionDetail.enterValidQuantity"),
        );
        return false;
      }

      if (!item.medicineId || stock <= 0) {
        Alert.alert(
          t("pharmacy.prescriptionDetail.medicineUnavailable"),
          t("pharmacy.prescriptionDetail.medicineOutOfStockSelectAlternate"),
        );
        return false;
      }

      if (qty > stock) {
        Alert.alert(
          t("pharmacy.prescriptionDetail.insufficientStock"),
          t("pharmacy.prescriptionDetail.dispenseQuantityExceedsStock"),
        );
        return false;
      }
    }

    return true;
  };

  const generateBill = async () => {
    if (busy.current) return;

    if (billItems.length === 0) {
      Alert.alert(
        t("common.error"),
        t("pharmacy.prescriptionDetail.noMedicinesFound"),
      );
      return;
    }

    if (prescription?.dispensedAtPharmacy) {
      Alert.alert(
        t("pharmacy.prescriptionDetail.alreadyDispensed"),
        t("pharmacy.prescriptionDetail.prescriptionAlreadyBilled"),
      );
      return;
    }

    if (!validateStock()) return;

    busy.current = true;
    setSaving(true);

    try {
      for (const item of billItems) {
        const medicine = allMedicines.find(
          (m) => m.id === item.medicineId,
        );

        if (!medicine) {
          throw new Error(
            t("pharmacy.prescriptionDetail.medicineNotFound"),
          );
        }

        const remaining =
          Number(medicine.stock) - Number(item.qty);

        if (remaining < 0) {
          throw new Error(
            t("pharmacy.prescriptionDetail.stockInsufficient"),
          );
        }

        await updateDoc(doc(db, "medicines", item.medicineId), {
          stock: remaining,
        });
      }

      await addDoc(collection(db, "bills"), {
        source: "counter",
        prescriptionId: prescription.id,
        userId: prescription.userId || "",
        patientId: prescription.patientId,
        patientName: prescription.patientName,
        phone: prescription.phone,
        doctorName: prescription.doctorName,
        pharmacistId: user?.uid,
        pharmacistName:
          profile?.name || user?.email?.split("@")[0] || "Pharmacist",
        items: billItems,
        total,
        status: "Paid",
        createdAt: serverTimestamp(),
      });

      await updateDoc(doc(db, "prescriptions", prescription.id), {
        dispensedAtPharmacy: true,
        dispensedAt: serverTimestamp(),
      });

      Alert.alert(
        t("common.success"),
        t("pharmacy.prescriptionDetail.billGeneratedSuccessfully"),
        [
          {
            text: t("common.ok"),
            onPress: () => router.replace("/(pharmacy)"),
          },
        ],
      );
    } catch (error: any) {
      console.log(error);

      Alert.alert(
        t("pharmacy.prescriptionDetail.billingFailed"),
        error?.message ||
        t("pharmacy.prescriptionDetail.unableToGenerateBill"),
      );
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0D9488" />
      </View>
    );
  }

  if (!prescription) {
    return (
      <View style={styles.center}>
        <Text style={rtlText}>
          {t("pharmacy.prescriptionDetail.prescriptionNotFound")}
        </Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <BackButton />

        <View style={styles.headertext}>
          <Text style={[styles.headerTitle, rtlText]}>
            💊 {t("pharmacy.prescriptionDetail.dispensePrescription")}
          </Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={[styles.cardHeading, rtlText]}>
          👤 {t("pharmacy.prescriptionDetail.patientInfo")}
        </Text>

        <Text style={[styles.infoText, rtlText]}>
          {t("pharmacy.prescriptionDetail.name")}:{" "}
          {prescription.patientName}
        </Text>

        <Text style={[styles.infoText, rtlText]}>
          {t("pharmacy.prescriptionDetail.id")}:{" "}
          {prescription.patientId}
        </Text>

        <Text style={[styles.infoText, rtlText]}>
          {t("pharmacy.prescriptionDetail.phone")}:{" "}
          {prescription.phone}
        </Text>

        <Text style={[styles.infoText, rtlText]}>
          {t("pharmacy.prescriptionDetail.doctor")}:{" "}
          {prescription.doctorName}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={[styles.cardHeading, rtlText]}>
          💊 {t("pharmacy.prescriptionDetail.medicines")}
        </Text>

        {billItems.map((item, index) => {
          const stockNow = Number(item.stock || 0);
          const qtyNow = Number(item.qty || 0);

          const outOfStock = !item.medicineId || stockNow <= 0;
          const partial =
            !outOfStock &&
            stockNow < Number(item.prescribedQty || 0);

          const canDispense =
            !outOfStock && qtyNow > 0 && qtyNow <= stockNow;

          return (
            <View key={index} style={styles.medRow}>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Text style={styles.medName}>{item.selectedName}</Text>

                {!outOfStock && !partial ? (
                  <View
                    style={{
                      backgroundColor: "#DCFCE7",
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 15,
                    }}
                  >
                    <Text
                      style={{
                        color: "#16A34A",
                        fontWeight: "700",
                        fontSize: 12,
                      }}
                    >
                      {t("pharmacy.prescriptionDetail.inStock")}
                    </Text>
                  </View>
                ) : partial ? (
                  <View
                    style={{
                      backgroundColor: "#FEF3C7",
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 15,
                    }}
                  >
                    <Text
                      style={{
                        color: "#B45309",
                        fontWeight: "700",
                        fontSize: 12,
                      }}
                    >
                      {canDispense
                        ? t("pharmacy.prescriptionDetail.partialStock")
                        : t("pharmacy.prescriptionDetail.shortStock")}
                    </Text>
                  </View>
                ) : (
                  <View
                    style={{
                      backgroundColor: "#FEE2E2",
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: 15,
                    }}
                  >
                    <Text
                      style={{
                        color: "#DC2626",
                        fontWeight: "700",
                        fontSize: 12,
                      }}
                    >
                      {t("pharmacy.prescriptionDetail.outOfStock")}
                    </Text>
                  </View>
                )}
              </View>

              {item.replaced && (
                <Text
                  style={{
                    color: "#0D9488",
                    marginTop: 5,
                    fontWeight: "600",
                  }}
                >
                  {t("pharmacy.prescriptionDetail.replacedFrom")}:{" "}
                  {item.originalName}
                </Text>
              )}

              <Text style={styles.medSub}>{item.dosage}</Text>
              <Text style={styles.medSub}>{item.instructions}</Text>

              <Text style={[{ marginTop: 8, color: "#64748B" }, rtlText]}>
                {t("pharmacy.prescriptionDetail.doctorPrescribed")}:{" "}
                {item.prescribedQty}
              </Text>

              {item.quantityBreakdown && (
                <Text
                  style={{
                    marginTop: 3,
                    color: "#94A3B8",
                    fontSize: 12,
                  }}
                >
                  ({item.quantityBreakdown})
                </Text>
              )}

              <Text
                style={[
                  {
                    marginTop: 5,
                    color: "#64748B",
                  },
                  rtlText,
                ]}
              >
                {t("pharmacy.prescriptionDetail.availableStock")}:{" "}
                {item.stock}
              </Text>

              {partial && canDispense && (
                <Text
                  style={[
                    {
                      marginTop: 5,
                      color: "#B45309",
                      fontSize: 12,
                      fontWeight: "600",
                    },
                    rtlText,
                  ]}
                >
                  ⚠️ {t("pharmacy.prescriptionDetail.partialStockWarning")}
                </Text>
              )}

              {partial && !canDispense && (
                <Text
                  style={[
                    {
                      marginTop: 5,
                      color: "#DC2626",
                      fontSize: 12,
                      fontWeight: "600",
                    },
                    rtlText,
                  ]}
                >
                  ⚠️ {t("pharmacy.prescriptionDetail.reduceQuantityWarning")}
                </Text>
              )}

              <View style={styles.rowInputs}>
                <View
                  style={{
                    flex: 1,
                    marginRight: 10,
                  }}
                >
                  <Text style={[styles.label, rtlText]}>
                    {t("pharmacy.prescriptionDetail.dispenseQuantity")}
                  </Text>

                  <TextInput
                    value={item.qty}
                    keyboardType="number-pad"
                    onChangeText={(v) => updateItem(index, "qty", v)}
                    style={styles.input}
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={[styles.label, rtlText]}>
                    {t("pharmacy.prescriptionDetail.price")}
                  </Text>

                  <TextInput
                    value={item.price}
                    keyboardType="number-pad"
                    onChangeText={(v) => updateItem(index, "price", v)}
                    style={styles.input}
                  />
                </View>
              </View>

              {(outOfStock || partial) &&
                item.alternateMedicines.length > 0 && (
                  <View style={{ marginTop: 18 }}>
                    <Text
                      style={[
                        {
                          color: "#0D9488",
                          fontWeight: "700",
                          marginBottom: 10,
                        },
                        rtlText,
                      ]}
                    >
                      {t("pharmacy.prescriptionDetail.suggestedAlternatives")}
                    </Text>

                    {item.alternateMedicines.map((alt: any) => (
                      <TouchableOpacity
                        key={alt.id}
                        style={{
                          backgroundColor: "#EFF6FF",
                          borderRadius: 12,
                          padding: 12,
                          marginBottom: 10,
                        }}
                        onPress={() => replaceMedicine(index, alt)}
                      >
                        <Text
                          style={{
                            fontWeight: "700",
                            color: "#0D9488",
                          }}
                        >
                          {alt.name}
                        </Text>

                        <Text
                          style={{
                            color: "#64748B",
                            marginTop: 4,
                          }}
                        >
                          {t("pharmacy.prescriptionDetail.salt")}:{" "}
                          {alt.salt}
                        </Text>

                        <Text
                          style={{
                            color: "#16A34A",
                            marginTop: 4,
                          }}
                        >
                          {t("pharmacy.prescriptionDetail.stock")}:{" "}
                          {alt.stock}
                        </Text>

                        <Text
                          style={{
                            color: "#0D9488",
                            marginTop: 8,
                            fontWeight: "700",
                          }}
                        >
                          {t("pharmacy.prescriptionDetail.replaceMedicine")}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

              {outOfStock &&
                item.alternateMedicines.length === 0 && (
                  <View
                    style={{
                      backgroundColor: "#FEF2F2",
                      padding: 14,
                      borderRadius: 12,
                      marginTop: 15,
                    }}
                  >
                    <Text
                      style={{
                        color: "#DC2626",
                        fontWeight: "700",
                      }}
                    >
                      {t(
                        "pharmacy.prescriptionDetail.noAlternateMedicine",
                      )}
                    </Text>

                    <Text
                      style={{
                        color: "#7F1D1D",
                        marginTop: 5,
                      }}
                    >
                      {t(
                        "pharmacy.prescriptionDetail.alternateRequiredToGenerateBill",
                      )}
                    </Text>
                  </View>
                )}
            </View>
          );
        })}
      </View>

      <View style={styles.totalCard}>
        <Text style={[styles.totalLabel, rtlText]}>
          {t("pharmacy.prescriptionDetail.totalBill")}
        </Text>

        <Text style={styles.totalValue}>Rs {total.toFixed(0)}</Text>
      </View>

      <TouchableOpacity
        style={styles.generateBtn}
        onPress={generateBill}
        disabled={saving}
      >
        {saving ? (
          <ActivityIndicator color="#0D9488" />
        ) : (
          <>
            <Ionicons name="receipt" size={20} color="#fff" />
            <Text style={styles.generateBtnText}>
              {t("pharmacy.prescriptionDetail.generateBillAndDispense")}
            </Text>
          </>
        )}
      </TouchableOpacity>

      <View style={{ height: 120 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F4F7FC" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: {
    backgroundColor: "#0D9488",
    paddingTop: 55,
    paddingBottom: 25,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 25,
    borderBottomRightRadius: 25,
  },
  headertext: {
    flex: 1,
    flexDirection: "column",
    justifyContent: "center",
  },
  headerTitle: { color: "#fff", fontSize: 22, fontWeight: "700" },
  headerSubTitle: { color: "#E5E7EB", marginTop: 5 },
  card: {
    backgroundColor: "#fff",
    margin: 15,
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
  infoText: { color: "#374151", marginBottom: 5 },
  medRow: {
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    paddingTop: 12,
    marginTop: 12,
  },
  medName: { fontSize: 16, fontWeight: "700", color: "#111827" },
  medSub: { color: "#6B7280", marginTop: 3, fontSize: 13 },
  warning: { color: "#DC2626", marginTop: 5, fontSize: 12, fontWeight: "600" },
  rowInputs: { flexDirection: "row", marginTop: 10 },
  label: { color: "#6B7280", marginBottom: 5, fontSize: 13, fontWeight: "600" },
  input: {
    borderWidth: 1,
    borderColor: "#E5E7EB",
    borderRadius: 8,
    padding: 10,
    backgroundColor: "#fff",
  },
  totalCard: {
    backgroundColor: "#fff",
    marginHorizontal: 15,
    borderRadius: 15,
    padding: 18,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    elevation: 3,
  },
  totalLabel: { fontSize: 18, fontWeight: "700", color: "#0F172A" },
  totalValue: { fontSize: 24, fontWeight: "800", color: "#0D9488" },
  generateBtn: {
    backgroundColor: "#16A34A",
    marginHorizontal: 15,
    marginTop: 20,
    height: 55,
    borderRadius: 12,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  generateBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
    marginLeft: 8,
  },
});