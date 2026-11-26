
import BackButton from "@/src/components/BackButton";
import { db } from "@/src/config/firebaseConfig";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import {
  collection,
  doc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
} from "firebase/firestore";
import React, { useEffect, useMemo, useState } from "react";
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

type Medicine = {
  id: string;
  name: string;
  salt: string;
  strength: string;
  manufacturer: string;
  price: number;
  stock: number;
};

export default function EditMedicine() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const { isUrdu } = useLanguage();

  const rtlText = isUrdu
    ? { writingDirection: "rtl" as const, textAlign: "right" as const }
    : {};

  const params = useLocalSearchParams<{ id?: string }>();
  const medicineId = typeof params.id === "string" ? params.id : undefined;

  const [search, setSearch] = useState("");
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [selectedMedicine, setSelectedMedicine] = useState<Medicine | null>(null);
  const [loadingMedicines, setLoadingMedicines] = useState(true);
  const [quantityToAdd, setQuantityToAdd] = useState("");
  const [updating, setUpdating] = useState(false);

  const pharmacistName =
    user?.displayName || user?.email?.split("@")[0] || "Pharmacist";

  useEffect(() => {
    const medicinesRef = collection(db, "medicines");

    const unsubscribe = onSnapshot(
      medicinesRef,
      (snapshot) => {
        const medicineList = snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        })) as Medicine[];

        setMedicines(medicineList);
        setLoadingMedicines(false);

        if (medicineId) {
          const medicine = medicineList.find((item) => item.id === medicineId);
          if (medicine) setSelectedMedicine(medicine);
        }
      },
      (error) => {
        console.log("LOAD MEDICINES ERROR:", error);
        setLoadingMedicines(false);
      },
    );

    return () => unsubscribe();
  }, [medicineId]);

  const filteredMedicines = useMemo(() => {
    const searchText = search.trim().toLowerCase();
    if (!searchText) return medicines;

    return medicines.filter(
      (medicine) =>
        medicine.name?.toLowerCase().includes(searchText) ||
        medicine.salt?.toLowerCase().includes(searchText) ||
        medicine.strength?.toLowerCase().includes(searchText) ||
        medicine.manufacturer?.toLowerCase().includes(searchText),
    );
  }, [search, medicines]);

  const addedQuantity = Number(quantityToAdd) || 0;
  const currentStock = selectedMedicine?.stock || 0;
  const newStock = currentStock + addedQuantity;

  const handleUpdateStock = async () => {
    if (!selectedMedicine) {
      Alert.alert(
        t("pharmacy.editMedicine.selectMedicine"),
        t("pharmacy.editMedicine.selectMedicineFirst"),
      );
      return;
    }

    const quantity = Number(quantityToAdd);

    if (
      !quantityToAdd.trim() ||
      isNaN(quantity) ||
      quantity <= 0 ||
      !Number.isInteger(quantity)
    ) {
      Alert.alert(
        t("pharmacy.editMedicine.invalidQuantity"),
        t("pharmacy.editMedicine.validWholeQuantity"),
      );
      return;
    }

    setUpdating(true);

    try {
      const medicineRef = doc(db, "medicines", selectedMedicine.id);

      await runTransaction(db, async (transaction) => {
        const medicineSnapshot = await transaction.get(medicineRef);

        if (!medicineSnapshot.exists()) {
          throw new Error("Medicine no longer exists.");
        }

        const currentData = medicineSnapshot.data();
        const previousStock = Number(currentData.stock) || 0;
        const updatedStock = previousStock + quantity;

        transaction.update(medicineRef, {
          stock: updatedStock,
          updatedAt: serverTimestamp(),
          updatedBy: user?.uid || null,
          updatedByName: pharmacistName,
        });

        const historyRef = doc(collection(db, "stockHistory"));

        transaction.set(historyRef, {
          medicineId: selectedMedicine.id,
          medicineName: currentData.name || "",
          action: "STOCK_ADDED",
          previousStock,
          addedStock: quantity,
          newStock: updatedStock,
          updatedBy: user?.uid || null,
          updatedByName: pharmacistName,
          createdAt: serverTimestamp(),
        });
      });

      Alert.alert(
        t("pharmacy.editMedicine.stockUpdated"),
        t("pharmacy.editMedicine.stockUpdatedMessage"),
        [
          {
            text: t("pharmacy.editMedicine.ok"),
            onPress: () => {
              setQuantityToAdd("");
              router.back();
            },
          },
        ],
      );
    } catch (error) {
      console.log("UPDATE STOCK ERROR:", error);

      Alert.alert(
        t("pharmacy.editMedicine.error"),
        t("pharmacy.editMedicine.updateFailed"),
      );
    } finally {
      setUpdating(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <BackButton />
          <View>
            <Text style={[styles.headerTitle, rtlText]}>
              {t("pharmacy.editMedicine.updateStock")}
            </Text>
            <Text style={[styles.headerSubtitle, rtlText]}>
              {t("pharmacy.editMedicine.manageInventory")}
            </Text>
          </View>
        </View>

        <View style={styles.content}>
          {!selectedMedicine && (
            <>
              <Text style={[styles.sectionTitle, rtlText]}>
                {t("pharmacy.editMedicine.selectMedicine")}
              </Text>

              <View style={styles.searchContainer}>
                <Ionicons name="search-outline" size={21} color="#64748B" />
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder={t("pharmacy.editMedicine.searchPlaceholder")}
                  placeholderTextColor="#94A3B8"
                  style={styles.searchInput}
                />
              </View>

              {loadingMedicines ? (
                <ActivityIndicator
                  size="large"
                  color="#0D9488"
                  style={{ marginTop: 30 }}
                />
              ) : (
                <View style={styles.medicineList}>
                  {filteredMedicines.map((medicine) => (
                    <TouchableOpacity
                      key={medicine.id}
                      style={styles.medicineItem}
                      onPress={() => {
                        setSelectedMedicine(medicine);
                        setSearch("");
                      }}
                    >
                      <View style={styles.medicineIcon}>
                        <Ionicons name="medical" size={22} color="#0D9488" />
                      </View>

                      <View style={{ flex: 1 }}>
                        <Text style={styles.medicineName}>{medicine.name}</Text>
                        <Text style={styles.medicineInfo}>
                          {medicine.salt} {" • "} {medicine.strength}
                        </Text>
                        <Text style={styles.manufacturer}>
                          {medicine.manufacturer}
                        </Text>
                      </View>

                      <View style={styles.stockBadge}>
                        <Text style={styles.stockBadgeText}>
                          {medicine.stock}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  ))}

                  {!filteredMedicines.length && (
                    <View style={styles.emptyContainer}>
                      <Ionicons
                        name="search-outline"
                        size={35}
                        color="#94A3B8"
                      />
                      <Text style={[styles.emptyText, rtlText]}>
                        {t("pharmacy.editMedicine.noMedicineFound")}
                      </Text>
                    </View>
                  )}
                </View>
              )}
            </>
          )}

          {selectedMedicine && (
            <>
              <View style={styles.selectedCard}>
                <View style={styles.selectedHeader}>
                  <View style={styles.medicineIcon}>
                    <Ionicons name="medical" size={25} color="#0D9488" />
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={styles.selectedName}>
                      {selectedMedicine.name}
                    </Text>
                    <Text style={styles.selectedInfo}>
                      {selectedMedicine.salt} {" • "} {selectedMedicine.strength}
                    </Text>
                  </View>

                  {!medicineId && (
                    <TouchableOpacity
                      onPress={() => {
                        setSelectedMedicine(null);
                        setQuantityToAdd("");
                      }}
                    >
                      <Ionicons
                        name="close-circle"
                        size={26}
                        color="#64748B"
                      />
                    </TouchableOpacity>
                  )}
                </View>

                <Text style={styles.selectedManufacturer}>
                  {selectedMedicine.manufacturer}
                </Text>
              </View>

              <View style={styles.stockCard}>
                <Text style={[styles.stockLabel, rtlText]}>
                  {t("pharmacy.editMedicine.currentStock")}
                </Text>
                <Text style={styles.currentStock}>{currentStock}</Text>
                <Text style={styles.stockUnits}>
                  {t("pharmacy.editMedicine.unitsAvailable")}
                </Text>
              </View>

              <Text style={[styles.inputLabel, rtlText]}>
                {t("pharmacy.editMedicine.quantityToAdd")}
              </Text>

              <View style={styles.quantityContainer}>
                <Ionicons
                  name="add-circle-outline"
                  size={22}
                  color="#0D9488"
                />
                <TextInput
                  value={quantityToAdd}
                  onChangeText={setQuantityToAdd}
                  placeholder={t("pharmacy.editMedicine.quantityPlaceholder")}
                  placeholderTextColor="#94A3B8"
                  keyboardType="numeric"
                  style={styles.quantityInput}
                />
              </View>

              <View style={styles.newStockCard}>
                <Text style={[styles.newStockLabel, rtlText]}>
                  {t("pharmacy.editMedicine.newTotalStock")}
                </Text>
                <Text style={styles.newStockValue}>{newStock}</Text>
              </View>

              <TouchableOpacity
                style={[styles.updateButton, updating && styles.disabledButton]}
                onPress={handleUpdateStock}
                disabled={updating}
              >
                {updating ? (
                  <ActivityIndicator color="#0D9488" />
                ) : (
                  <>
                    <Ionicons name="save-outline" size={22} color="#fff" />
                    <Text style={styles.updateButtonText}>
                      {t("pharmacy.editMedicine.updateButton")}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </>
          )}
        </View>

        <View style={{ height: 120 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F4F7FC" },
  header: {
    backgroundColor: "#0D9488",
    gap: 10,
    paddingTop: 55,
    paddingBottom: 28,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    borderBottomLeftRadius: 25,
    borderBottomRightRadius: 25,
  },
  headerTitle: { color: "#fff", fontSize: 24, fontWeight: "700" },
  headerSubtitle: { color: "#DBEAFE", marginTop: 4, fontSize: 13 },
  content: { padding: 16 },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 12,
  },
  searchContainer: {
    height: 54,
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
  },
  searchInput: { flex: 1, marginLeft: 10, color: "#0F172A", fontSize: 15 },
  medicineList: { marginTop: 14 },
  medicineItem: {
    backgroundColor: "#fff",
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    elevation: 2,
  },
  medicineIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#EFF6FF",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  medicineName: { fontSize: 16, fontWeight: "700", color: "#0F172A" },
  medicineInfo: { fontSize: 13, color: "#64748B", marginTop: 3 },
  manufacturer: { fontSize: 12, color: "#94A3B8", marginTop: 3 },
  stockBadge: {
    minWidth: 42,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#EFF6FF",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 8,
  },
  stockBadgeText: { color: "#0D9488", fontWeight: "700" },
  emptyContainer: { alignItems: "center", paddingVertical: 40 },
  emptyText: { color: "#64748B", marginTop: 10 },
  selectedCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    elevation: 2,
    marginBottom: 16,
  },
  selectedHeader: { flexDirection: "row", alignItems: "center" },
  selectedName: { fontSize: 18, fontWeight: "700", color: "#0F172A" },
  selectedInfo: { color: "#64748B", marginTop: 4 },
  selectedManufacturer: {
    color: "#64748B",
    marginLeft: 58,
    marginTop: 5,
    fontSize: 13,
  },
  stockCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 22,
    alignItems: "center",
    elevation: 2,
    marginBottom: 20,
  },
  stockLabel: { color: "#64748B", fontSize: 14 },
  currentStock: {
    color: "#0D9488",
    fontSize: 40,
    fontWeight: "700",
    marginTop: 6,
  },
  stockUnits: { color: "#94A3B8", fontSize: 12, marginTop: 3 },
  inputLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#334155",
    marginBottom: 8,
  },
  quantityContainer: {
    height: 54,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    backgroundColor: "#fff",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
  },
  quantityInput: { flex: 1, marginLeft: 10, color: "#0F172A", fontSize: 16 },
  newStockCard: {
    backgroundColor: "#EFF6FF",
    borderRadius: 14,
    padding: 18,
    alignItems: "center",
    marginTop: 18,
  },
  newStockLabel: { color: "#475569", fontSize: 13 },
  newStockValue: {
    color: "#0D9488",
    fontSize: 32,
    fontWeight: "700",
    marginTop: 4,
  },
  updateButton: {
    height: 55,
    borderRadius: 13,
    backgroundColor: "#0D9488",
    marginTop: 22,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  updateButtonText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 16,
    marginLeft: 8,
  },
  disabledButton: { opacity: 0.6 },
});
