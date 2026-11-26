import { db } from "@/src/config/firebaseConfig";
import { COLORS, RADIUS } from "@/src/constants/theme";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import {
  calculatePrescribedQuantity,
  getQuantityBreakdown,
} from "@/src/utils/prescriptionQuantity";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import { router, useLocalSearchParams } from "expo-router";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

export default function OrderFromPrescription() {
  const { prescriptionId } = useLocalSearchParams();
  const { user } = useAuth();
  const { t } = useTranslation();
  const { isUrdu } = useLanguage();
  const textDirection = isUrdu ? "rtl" : "ltr";

  const [loading, setLoading] = useState(true);
  const [prescription, setPrescription] = useState<any>(null);
  const [stockList, setStockList] = useState<any[]>([]);
  const [addedIds, setAddedIds] = useState<string[]>([]);

  useFocusEffect(
    useCallback(() => {
      load();
      loadAddedItems();
    }, [user?.uid, prescriptionId]),
  );

  const load = async () => {
    try {
      const snap = await getDoc(
        doc(db, "prescriptions", prescriptionId as string),
      );
      if (snap.exists()) setPrescription({ id: snap.id, ...snap.data() });

      const medSnap = await getDocs(collection(db, "medicines"));
      setStockList(medSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
    } catch (error) {
      console.log(error);
    }
    setLoading(false);
  };

  const loadAddedItems = async () => {
    try {
      if (!user?.uid) return;

      const q = query(collection(db, "cart"), where("userId", "==", user.uid));
      const snap = await getDocs(q);
      const ids = snap.docs.map((d) => d.data().medicineId).filter(Boolean);
      setAddedIds(ids);
    } catch (error) {
      console.log(error);
    }
  };

  const findStock = (medicineName: string) =>
    stockList.find(
      (s) => s.name?.toLowerCase() === medicineName?.toLowerCase(),
    );

  const findAlternative = (stockItem: any) =>
    stockList.find(
      (s) =>
        s.salt === stockItem?.salt && s.stock > 0 && s.name !== stockItem?.name,
    );

  const addToCart = async (item: any, med: any) => {
    try {
      const cartQuery = query(
        collection(db, "cart"),
        where("userId", "==", user?.uid),
        where("medicineId", "==", item.id),
      );

      const cartSnapshot = await getDocs(cartQuery);

      if (!cartSnapshot.empty) {
        Alert.alert(
          t("orderFromPrescription.alreadyInCart"),
          t("orderFromPrescription.alreadyAdded").replace(
            "{name}",
            item.name,
          ),
        );
        return;
      }

      const prescribedQty = calculatePrescribedQuantity(med);
      const availableQty = Math.min(
        prescribedQty,
        item.stock || prescribedQty,
      );

      await addDoc(collection(db, "cart"), {
        userId: user?.uid,
        medicineId: item.id,
        name: item.name,
        salt: item.salt,
        price: item.price,
        createdAt: new Date(),
        quantity: availableQty,
        maxQuantity: prescribedQty,
        prescriptionId: prescription?.id || null,
      });

      setAddedIds((prev) => [...prev, item.id]);

      Alert.alert(
        ` ${t("orderFromPrescription.added")} ✅`,
        t("orderFromPrescription.addedMessage")
          .replace("{name}", item.name)
          .replace("{quantity}", String(availableQty)),
      );
    } catch (error) {
      console.log(error);
      Alert.alert(
        t("orderFromPrescription.error"),
        t("orderFromPrescription.addFailed"),
      );
    }
  };

  const handleAdd = (stockItem: any, med: any) => {
    if (!stockItem || stockItem.stock <= 0) {
      const alt = stockItem ? findAlternative(stockItem) : null;

      if (alt) {
        Alert.alert(
          t("orderFromPrescription.outOfStockAlternative"),
          t("orderFromPrescription.alternativeAvailable").replace(
            "{name}",
            alt.name,
          ),
          [
            { text: t("orderFromPrescription.cancel"), style: "cancel" },
            {
              text: t("orderFromPrescription.addAlternative"),
              onPress: () => addToCart(alt, med),
            },
          ],
        );
      } else {
        Alert.alert(
          t("orderFromPrescription.outOfStock"),
          t("orderFromPrescription.noAlternative"),
        );
      }
      return;
    }

    addToCart(stockItem, med);
  };

  if (loading)
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0D9488" />
      </View>
    );

  if (!prescription)
    return (
      <View style={styles.center}>
        <Text style={{ writingDirection: textDirection }}>
          {t("orderFromPrescription.prescriptionNotFound")}
        </Text>
      </View>
    );

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { writingDirection: textDirection }]}>
          🛒 {t("orderFromPrescription.title")}
        </Text>
        <Text
          style={[
            styles.headerSubTitle,
            { writingDirection: textDirection },
          ]}
        >
          {t("orderFromPrescription.fromPrescription")} —{" "}
          {prescription.doctorName}
        </Text>
      </View>

      {(prescription.medicines || []).map((med: any, index: number) => {
        const stockItem = findStock(med.medicineName);
        const isAdded = stockItem && addedIds.includes(stockItem.id);
        const inStock = stockItem && stockItem.stock > 0;

        return (
          <View key={index} style={styles.card}>
            <Text style={[styles.medName, { writingDirection: textDirection }]}>
              💊 {med.medicineName}
            </Text>

            <Text style={[styles.medInfo, { writingDirection: textDirection }]}>
              {t("orderFromPrescription.dosage")}: {med.dosage}
            </Text>

            <Text style={[styles.medInfo, { writingDirection: textDirection }]}>
              {t("orderFromPrescription.duration")}: {med.duration}
            </Text>

            <Text style={[styles.medInfo, { writingDirection: textDirection }]}>
              {t("orderFromPrescription.prescribedQuantity")}:{" "}
              {calculatePrescribedQuantity(med)}
            </Text>

            <Text
              style={[
                styles.medInfo,
                { fontSize: 12, color: "#94A3B8", writingDirection: textDirection },
              ]}
            >
              ({getQuantityBreakdown(med)})
            </Text>

            {stockItem ? (
              <Text style={[styles.price, { writingDirection: textDirection }]}>
                💰 Rs {stockItem.price}{" "}
                {!inStock && `— ${t("orderFromPrescription.outOfStockLabel")}`}
              </Text>
            ) : (
              <Text
                style={[
                  styles.notFound,
                  { writingDirection: textDirection },
                ]}
              >
                ⚠ {t("orderFromPrescription.notAvailable")}
              </Text>
            )}

            <TouchableOpacity
              style={[styles.addBtn, isAdded && { backgroundColor: "#9CA3AF" }]}
              onPress={() => handleAdd(stockItem, med)}
              disabled={isAdded}
            >
              <Ionicons
                name={isAdded ? "checkmark" : "cart"}
                size={18}
                color="#fff"
              />
              <Text
                style={[
                  styles.addBtnText,
                  { writingDirection: textDirection },
                ]}
              >
                {isAdded
                  ? t("orderFromPrescription.addedToCart")
                  : t("orderFromPrescription.addToCart")}
              </Text>
            </TouchableOpacity>
          </View>
        );
      })}

      <TouchableOpacity
        style={styles.goToCartBtn}
        onPress={() => router.push("/(main)/cart")}
      >
        <Ionicons name="cart" size={20} color="#fff" />
        <Text
          style={[styles.goToCartText, { writingDirection: textDirection }]}
        >
          {t("orderFromPrescription.goToCart")}
        </Text>
      </TouchableOpacity>

      <View style={{ height: 120 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: {
    backgroundColor: "#0D9488",
    paddingTop: 55,
    paddingBottom: 25,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 25,
    borderBottomRightRadius: 25,
  },
  headerTitle: { color: "#fff", fontSize: 22, fontWeight: "700" },
  headerSubTitle: { color: "#dfe7e6", marginTop: 5 },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    marginHorizontal: 15,
    marginTop: 15,
    padding: 15,
    elevation: 3,
  },
  medName: {
    fontSize: 17,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 6,
  },
  medInfo: { color: "#6B7280", marginBottom: 3 },
  price: { color: COLORS.success, fontWeight: "700", marginTop: 6 },
  notFound: { color: "#DC2626", fontWeight: "600", marginTop: 6 },
  addBtn: {
    backgroundColor: "#0D9488",
    marginTop: 12,
    height: 44,
    borderRadius: 10,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  addBtnText: { color: "#fff", fontWeight: "700", marginLeft: 8 },
  goToCartBtn: {
    backgroundColor: "#16A34A",
    marginHorizontal: 15,
    marginTop: 20,
    height: 55,
    borderRadius: 12,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  goToCartText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
    marginLeft: 8,
  },
});