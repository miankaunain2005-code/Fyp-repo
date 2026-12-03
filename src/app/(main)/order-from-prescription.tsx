import { db } from "@/src/config/firebaseConfig";
import { COLORS, RADIUS } from "@/src/constants/theme";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import {
  calculatePrescribedQuantity,
  getQuantityBreakdown,
} from "@/src/utils/prescriptionQuantity";
import {
  getAlternates,
  getStockStatus,
  StockStatus,
} from "@/src/utils/stockStatus";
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
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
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
  const [cartLines, setCartLines] = useState<any[]>([]);
  // Wo dawaiyan jo patient ne is screen par chhor di hain
  const [skipped, setSkipped] = useState<number[]>([]);
  // Alternate chunne wali popup: konsi nuskhe wali line ke liye
  const [pickIndex, setPickIndex] = useState<number | null>(null);
  // Har dawai ke sath pharmacy ke liye optional note (nuskhe ki line ke hisab se)
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [noteOpen, setNoteOpen] = useState<number[]>([]);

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

      // Har bar live stock uthate hain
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
      setCartLines(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
    } catch (error) {
      console.log(error);
    }
  };

  // Nuskhe ki ye line cart mein pehle se hai? (asli dawai ya uska alternate)
  const isLineAdded = (index: number, status: StockStatus) =>
    cartLines.some(
      (c) =>
        c.prescriptionId === prescription?.id &&
        (c.rxIndex === index ||
          (c.rxIndex === undefined && c.medicineId === status.inv?.id)),
    );

  const addToCart = async (
    item: any,
    med: any,
    index: number,
    opts?: { qty?: number; replaces?: any; note?: string },
  ) => {
    try {
      const required = calculatePrescribedQuantity(med);

      // Cart mein dalne se pehle us dawai ka stock dobara live check
      const liveSnap = await getDoc(doc(db, "medicines", item.id));
      const liveStock = liveSnap.exists()
        ? Number((liveSnap.data() as any).stock) || 0
        : 0;
      const wanted = opts?.qty ?? required;

      if (liveStock < wanted) {
        // Is dauran kisi aur ne order kar liya, list taza karke patient ko batayein
        await load();
        Alert.alert(
          t("orderFromPrescription.lowStockTitle"),
          t("orderFromPrescription.onlyAvailable")
            .replace("{available}", String(liveStock))
            .replace("{required}", String(wanted)),
        );
        return;
      }

      const existing = cartLines.find(
        (c) => c.prescriptionId === prescription?.id && c.rxIndex === index,
      );

      if (existing) {
        Alert.alert(
          t("orderFromPrescription.alreadyInCart"),
          t("orderFromPrescription.alreadyAdded").replace("{name}", item.name),
        );
        return;
      }

      const data = {
        userId: user?.uid,
        medicineId: item.id,
        name: item.name,
        salt: item.salt || "",
        strength: item.strength || "",
        price: item.price,
        createdAt: new Date(),
        quantity: wanted,
        maxQuantity: required,
        prescriptionId: prescription?.id || null,
        rxIndex: index,
        // Alternate ho to asli dawai ka naam, cart/checkout/pharmacy par badge ke liye
        replacesName: opts?.replaces?.name || "",
        replacesMedicineId: opts?.replaces?.id || "",
        lineNote: String(opts?.note ?? notes[index] ?? "").trim(),
      };

      const ref = await addDoc(collection(db, "cart"), data);
      setCartLines((prev) => [...prev, { id: ref.id, ...data }]);

      Alert.alert(
        ` ${t("orderFromPrescription.added")} ✅`,
        opts?.replaces
          ? t("orderFromPrescription.alternateAddedMessage")
            .replace("{alternate}", item.name)
            .replace("{name}", opts.replaces.name)
            .replace("{quantity}", String(wanted))
          : t("orderFromPrescription.addedMessage")
            .replace("{name}", item.name)
            .replace("{quantity}", String(wanted)),
      );
    } catch (error) {
      console.log(error);
      Alert.alert(
        t("orderFromPrescription.error"),
        t("orderFromPrescription.addFailed"),
      );
    }
  };

  // Kam maujood: sirf jitni hai utni order karna, warning ke saath
  const orderAvailableOnly = (status: StockStatus, med: any, index: number) => {
    Alert.alert(
      t("orderFromPrescription.lowStockTitle"),
      t("orderFromPrescription.lowStockWarning")
        .replace("{available}", String(status.available))
        .replace("{required}", String(status.required)),
      [
        { text: t("orderFromPrescription.cancel"), style: "cancel" },
        {
          text: t("orderFromPrescription.orderAnyway").replace(
            "{available}",
            String(status.available),
          ),
          onPress: () =>
            addToCart(status.inv, med, index, { qty: status.available }),
        },
      ],
    );
  };

  // Alternate chunna: poora na ho to pehle warning, phir cart mein
  const addAlternate = (alt: any, med: any, index: number, status: StockStatus) => {
    const required = status.required;
    const qty = Math.min(Number(alt.stock) || 0, required);

    const go = () => {
      setPickIndex(null);
      addToCart(alt, med, index, {
        qty,
        replaces: status.inv || { name: med.medicineName, id: "" },
      });
    };

    if (qty < required) {
      Alert.alert(
        t("orderFromPrescription.lowStockTitle"),
        t("orderFromPrescription.lowStockWarning")
          .replace("{available}", String(qty))
          .replace("{required}", String(required)),
        [
          { text: t("orderFromPrescription.cancel"), style: "cancel" },
          {
            text: t("orderFromPrescription.orderAnyway").replace(
              "{available}",
              String(qty),
            ),
            onPress: go,
          },
        ],
      );
      return;
    }

    go();
  };

  const skipLine = (index: number) =>
    setSkipped((prev) => (prev.includes(index) ? prev : [...prev, index]));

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
        const required = calculatePrescribedQuantity(med);
        const status = getStockStatus(med.medicineName, required, stockList);
        const isAdded = isLineAdded(index, status);
        const isSkipped = skipped.includes(index);
        const alternates = getAlternates(status.inv, stockList, required);

        const tone =
          status.state === "full"
            ? { bg: "#DCFCE7", fg: "#15803D" }
            : status.state === "partial"
              ? { bg: "#FEF3C7", fg: "#B45309" }
              : { bg: "#FEE2E2", fg: "#B91C1C" };

        // Patient ko stock ka number nahi dikhta, sirf kam hone ka message
        const statusText =
          status.state === "full"
            ? t("orderFromPrescription.inStock")
            : status.state === "partial"
              ? t("orderFromPrescription.onlyAvailable")
                .replace("{available}", String(status.available))
                .replace("{required}", String(required))
              : status.state === "out"
                ? t("orderFromPrescription.outOfStockLabel")
                : t("orderFromPrescription.notAvailable");

        return (
          <View key={index} style={[styles.card, isSkipped && { opacity: 0.55 }]}>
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
              {t("orderFromPrescription.prescribedQuantity")}: {required}
            </Text>

            <Text
              style={[
                styles.medInfo,
                { fontSize: 12, color: "#94A3B8", writingDirection: textDirection },
              ]}
            >
              ({getQuantityBreakdown(med)})
            </Text>

            {status.inv && (
              <Text style={[styles.price, { writingDirection: textDirection }]}>
                💰 Rs {status.inv.price}
              </Text>
            )}

            <View style={[styles.stateChip, { backgroundColor: tone.bg }]}>
              <Text
                style={[
                  styles.stateChipText,
                  { color: tone.fg, writingDirection: textDirection },
                ]}
              >
                {statusText}
              </Text>
            </View>

            {isAdded ? (
              <View style={[styles.addBtn, { backgroundColor: "#9CA3AF" }]}>
                <Ionicons name="checkmark" size={18} color="#fff" />
                <Text style={styles.addBtnText}>
                  {t("orderFromPrescription.addedToCart")}
                </Text>
              </View>
            ) : (
              <>
                {status.state === "full" && (
                  <TouchableOpacity
                    style={styles.addBtn}
                    onPress={() => addToCart(status.inv, med, index)}
                  >
                    <Ionicons name="cart" size={18} color="#fff" />
                    <Text style={styles.addBtnText}>
                      {t("orderFromPrescription.addToCart")}
                    </Text>
                  </TouchableOpacity>
                )}

                {status.state === "partial" && (
                  <TouchableOpacity
                    style={styles.addBtn}
                    onPress={() => orderAvailableOnly(status, med, index)}
                  >
                    <Ionicons name="cart" size={18} color="#fff" />
                    <Text style={styles.addBtnText}>
                      {t("orderFromPrescription.addToCart")}
                    </Text>
                  </TouchableOpacity>
                )}

                {(status.state === "partial" || status.state === "out") && (
                  <>
                    {alternates.length > 0 ? (
                      <TouchableOpacity
                        style={styles.altBtn}
                        onPress={() => setPickIndex(index)}
                      >
                        <Ionicons name="swap-horizontal" size={18} color="#0D9488" />
                        <Text style={styles.altBtnText}>
                          {t("orderFromPrescription.chooseAlternate").replace(
                            "{required}",
                            String(required),
                          )}
                        </Text>
                      </TouchableOpacity>
                    ) : (
                      <Text
                        style={[
                          styles.medInfo,
                          { marginTop: 8, writingDirection: textDirection },
                        ]}
                      >
                        {t("orderFromPrescription.noAlternates")}
                      </Text>
                    )}
                  </>
                )}

                {status.state === "missing" && (
                  <Text
                    style={[
                      styles.medInfo,
                      { marginTop: 8, writingDirection: textDirection },
                    ]}
                  >
                    {t("orderFromPrescription.noteHint")}
                  </Text>
                )}

                {/* Kisi bhi dawai ke sath pharmacy ke liye optional note */}
                {status.state !== "missing" && (
                  <>
                    {noteOpen.includes(index) ? (
                      <TextInput
                        style={[
                          styles.noteInput,
                          { textAlign: isUrdu ? "right" : "left" },
                        ]}
                        placeholder={t("orderFromPrescription.altNotePlaceholder")}
                        placeholderTextColor="#94A3B8"
                        multiline
                        maxLength={200}
                        value={notes[index] || ""}
                        onChangeText={(text) =>
                          setNotes((prev) => ({ ...prev, [index]: text }))
                        }
                      />
                    ) : (
                      <TouchableOpacity
                        style={styles.noteToggle}
                        onPress={() => setNoteOpen((prev) => [...prev, index])}
                      >
                        <Ionicons name="create-outline" size={16} color="#0D9488" />
                        <Text style={styles.noteToggleText}>
                          {t("orderFromPrescription.addNote")}
                        </Text>
                      </TouchableOpacity>
                    )}
                  </>
                )}

                {status.state !== "full" && !isSkipped && (
                  <TouchableOpacity
                    style={styles.skipBtn}
                    onPress={() => skipLine(index)}
                  >
                    <Text style={styles.skipBtnText}>
                      {t("orderFromPrescription.skipMedicine")}
                    </Text>
                  </TouchableOpacity>
                )}
              </>
            )}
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

      {/* Alternate chunne ki popup: same salt + same strength, patient ko stock ka number nahi dikhta */}
      {(() => {
        const med = pickIndex !== null ? prescription.medicines?.[pickIndex] : null;
        if (pickIndex === null || !med) return null;

        const required = calculatePrescribedQuantity(med);
        const status = getStockStatus(med.medicineName, required, stockList);
        const alternates = getAlternates(status.inv, stockList, required);

        return (
          <Modal
            visible
            transparent
            animationType="slide"
            onRequestClose={() => setPickIndex(null)}
          >
            <View style={styles.modalOverlay}>
              <View style={styles.modalBox}>
                <View style={styles.modalHandle} />

                <View style={styles.modalHeaderRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.modalTitle, { writingDirection: textDirection }]}>
                      🔁 {t("orderFromPrescription.alternatesTitle")}
                    </Text>
                    <Text style={[styles.medInfo, { writingDirection: textDirection }]}>
                      {med.medicineName} • {t("orderFromPrescription.prescribedQuantity")}: {required}
                    </Text>
                  </View>

                  <TouchableOpacity onPress={() => setPickIndex(null)}>
                    <Ionicons name="close" size={26} color="#64748B" />
                  </TouchableOpacity>
                </View>

                <Text style={[styles.modalHint, { writingDirection: textDirection }]}>
                  {t("orderFromPrescription.alternatesSubtitle")}
                </Text>

                <ScrollView
                  style={{ maxHeight: 400, marginTop: 12 }}
                  showsVerticalScrollIndicator={false}
                >
                  {alternates.length === 0 ? (
                    <Text style={[styles.medInfo, { writingDirection: textDirection }]}>
                      {t("orderFromPrescription.noAlternates")}
                    </Text>
                  ) : (
                    alternates.map((alt: any) => {
                      const altStock = Number(alt.stock) || 0;
                      const isFull = altStock >= required;

                      return (
                        <View key={alt.id} style={styles.altCard}>
                          <View style={{ flexDirection: "row", alignItems: "center" }}>
                            <View style={{ flex: 1 }}>
                              <Text style={[styles.altName, { writingDirection: textDirection }]}>
                                {alt.name}
                              </Text>
                              <Text style={[styles.medInfo, { writingDirection: textDirection }]}>
                                {alt.salt}
                                {alt.strength ? ` • ${alt.strength}` : ""}
                              </Text>
                            </View>

                            <Text style={styles.altPrice}>Rs {alt.price}</Text>
                          </View>

                          <View
                            style={[
                              styles.stateChip,
                              { backgroundColor: isFull ? "#DCFCE7" : "#FEF3C7" },
                            ]}
                          >
                            <Text
                              style={[
                                styles.stateChipText,
                                { color: isFull ? "#15803D" : "#B45309" },
                              ]}
                            >
                              {isFull
                                ? t("orderFromPrescription.inStock")
                                : t("orderFromPrescription.onlyAvailable")
                                  .replace("{available}", String(altStock))
                                  .replace("{required}", String(required))}
                            </Text>
                          </View>

                          <TouchableOpacity
                            style={styles.altAddBtn}
                            onPress={() => addAlternate(alt, med, pickIndex as number, status)}
                          >
                            <Ionicons name="cart" size={18} color="#fff" />
                            <Text style={styles.addBtnText}>
                              {t("orderFromPrescription.addToCart")}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      );
                    })
                  )}
                </ScrollView>
              </View>
            </View>
          </Modal>
        );
      })()}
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
  stateChip: {
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    marginTop: 8,
  },
  stateChipText: { fontWeight: "700", fontSize: 12 },
  altBtn: {
    marginTop: 10,
    height: 44,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: "#0D9488",
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 10,
  },
  altBtnText: { color: "#0D9488", fontWeight: "700" },
  skipBtn: { marginTop: 10, alignItems: "center", padding: 6 },
  skipBtnText: { color: "#6B7280", fontWeight: "600" },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  modalBox: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
  },
  modalTitle: { fontSize: 18, fontWeight: "800", color: "#111827", marginBottom: 4 },
  modalHandle: {
    alignSelf: "center",
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#CBD5E1",
    marginBottom: 12,
  },
  modalHeaderRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  modalHint: { color: "#64748B", fontSize: 12, marginTop: 6 },
  altCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    padding: 14,
    marginBottom: 12,
    elevation: 2,
  },
  altName: { fontSize: 16, fontWeight: "700", color: "#111827" },
  altPrice: { color: COLORS.success, fontWeight: "800", fontSize: 15 },
  altAddBtn: {
    backgroundColor: "#0D9488",
    marginTop: 12,
    height: 44,
    borderRadius: 10,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  noteToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 12,
  },
  noteToggleText: { color: "#0D9488", fontWeight: "600", fontSize: 13 },
  noteInput: {
    marginTop: 10,
    minHeight: 44,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "#F8FAFC",
  },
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