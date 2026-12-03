
import PaymentSheet, { PayInput } from "@/src/components/PaymentSheet";
import { db } from "@/src/config/firebaseConfig";
import { COLORS, RADIUS } from "@/src/constants/theme";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { getUserById } from "@/src/utils/firestoreService";
import { notify } from "@/src/utils/notificationService";
import { submitPaymentForOrder } from "@/src/utils/orderPayment";
import { getPharmacyInfo } from "@/src/utils/pharmacyInfo";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  where,
} from "firebase/firestore";
import React, { useEffect, useRef, useState } from "react";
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

export default function CheckoutScreen() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const { isUrdu } = useLanguage();

  const textDirection = isUrdu
    ? { writingDirection: "rtl" as const, textAlign: "right" as const }
    : {};

  const [cart, setCart] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [placing, setPlacing] = useState(false);
  const busy = useRef(false);

  const [showDeliveryModal, setShowDeliveryModal] = useState(false);
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  // Pharmacy ke liye optional note, misal: "Calpol syrup nahi, tablet chahiye"
  const [pharmacyNote, setPharmacyNote] = useState("");

  const [payMethod, setPayMethod] = useState<"cod" | "online">("cod");
  const [showPaymentSheet, setShowPaymentSheet] = useState(false);

  useEffect(() => {
    loadCart();
  }, []);

  const loadCart = async () => {
    try {
      const q = query(collection(db, "cart"), where("userId", "==", user?.uid));
      const snap = await getDocs(q);

      setCart(
        snap.docs.map((d) => ({
          id: d.id,
          ...d.data(),
        })),
      );
    } catch (error) {
      console.log(error);
    }

    setLoading(false);
  };

  const total = cart.reduce(
    (sum, item) => sum + Number(item.price) * (item.quantity || 1),
    0,
  );

  const openDeliveryForm = () => {
    if (cart.length === 0) {
      Alert.alert(t("checkout.emptyCart"), t("checkout.addMedicines"));
      return;
    }

    setShowDeliveryModal(true);
  };

  // Place order se pehle aakhri bar live stock: kaun si line ab kam ya khatam hai
  const findStockIssues = async () => {
    const issues: { name: string; qty: number; stock: number }[] = [];

    for (const item of cart) {
      if (!item.medicineId) continue;

      try {
        const m = await getDoc(doc(db, "medicines", item.medicineId));
        const stock = m.exists() ? Number((m.data() as any).stock) || 0 : 0;
        const qty = Number(item.quantity) || 1;

        if (stock < qty) issues.push({ name: item.name, qty, stock });
      } catch (error) {
        console.log(error);
      }
    }

    return issues;
  };

  const placeOrder = async (payment?: PayInput, skipStockCheck?: boolean) => {
    if (busy.current) return;

    if (!phone.trim()) {
      Alert.alert(t("checkout.phoneRequired"), t("checkout.enterPhone"));
      return;
    }

    if (!address.trim()) {
      Alert.alert(t("checkout.addressRequired"), t("checkout.enterAddress"));
      return;
    }

    busy.current = true;
    setPlacing(true);

    try {
      if (!skipStockCheck) {
        const issues = await findStockIssues();

        if (issues.length > 0) {
          const list = issues
            .map((i) =>
              t("checkout.stockLine", {
                name: i.name,
                qty: i.qty,
                stock: i.stock,
              }),
            )
            .join("\n");

          Alert.alert(
            t("checkout.stockChangedTitle"),
            t("checkout.stockChangedBody", { list }),
            [
              {
                text: t("checkout.backToCart"),
                style: "cancel",
                onPress: () => router.replace("/(main)/cart"),
              },
              {
                text: t("checkout.placeAnyway"),
                onPress: () => placeOrder(payment, true),
              },
            ],
          );
          return;
        }
      }

      const userData: any = await getUserById(user?.uid || "");
      const pharmacy = await getPharmacyInfo();

      console.log("STEP 1: Before order creation");

      const orderRef = await addDoc(collection(db, "orders"), {
        source: "online",
        userId: user?.uid || "",
        patientId: userData?.patientId || "",
        patientName: userData?.name || user?.displayName || "",
        patientPhone: phone.trim(),
        deliveryAddress: address.trim(),
        patientNote: pharmacyNote.trim(),
        pharmacyName: pharmacy.name,
        pharmacyPhone: pharmacy.phone,
        items: cart.map((item) => ({
          name: item.name,
          salt: item.salt || "",
          strength: item.strength || "",
          requestedPrice: Number(item.price),
          qty: Number(item.quantity) || 1,
          medicineId: item.medicineId || "",
          prescriptionId: item.prescriptionId || "",
          // Alternate ho to asli dawai ka naam; kam maujoodgi ka ishara
          replacesName: item.replacesName || "",
          replacesMedicineId: item.replacesMedicineId || "",
          note: String(item.lineNote || "").trim(),
          requiredQty: Number(item.maxQuantity) || Number(item.quantity) || 1,
          lowStock:
            !!item.maxQuantity &&
            (Number(item.quantity) || 1) < Number(item.maxQuantity),
        })),

        prescriptionIds: Array.from(
          new Set(cart.map((i: any) => i.prescriptionId).filter(Boolean)),
        ),

        requestedTotal: total,
        paymentMethod: payMethod,
        paymentStatus:
          payMethod === "cod"
            ? "Unpaid"
            : "Pending Verification",
        paymentGateway:
          payMethod === "online"
            ? payment?.gateway || ""
            : "",
        paymentTxnId:
          payMethod === "online"
            ? payment?.tid || ""
            : "",
        paymentSender:
          payMethod === "online"
            ? payment?.sender || ""
            : "",
        paymentSubmittedAt:
          payMethod === "online"
            ? serverTimestamp()
            : null,
        status: "Placed",
      });

      console.log("STEP 2: Order created", orderRef.id);
      console.log("STEP 3: before Notification completed");

      try {
        await notify(
          {
            patientName: userData?.name || "",
            patientId: userData?.patientId || "",
            phone: phone.trim(),
            toRole: "pharmacy",

            titleKey: "checkout.notificationTitle",

            bodyKey:
              payMethod === "cod"
                ? "checkout.cashOrderNotification"
                : "checkout.onlineOrderNotification",

            refType: "order",
            refId: orderRef.id,

            extra: {
              orderTotal: total,
              itemCount: cart.length,
              paymentMethod: payMethod,
            },
          },
          user?.uid || "",
        );

        console.log("STEP 4: Notification function completed");
      } catch (error: any) {
        console.log("NOTIFICATION ERROR:", error?.code, error?.message);
      }

      console.log("STEP 5: Before cart deletion");

      if (payMethod === "online" && payment) {
        console.log("STEP 5A: Before submitPaymentForOrder");

        await submitPaymentForOrder(
          {
            id: orderRef.id,
            userId: user?.uid || "",
            patientName: userData?.name || "",
            patientId: userData?.patientId || "",
            patientPhone: phone.trim(),
            requestedTotal: total,
          },
          {
            tid: payment.tid,
            sender: payment.sender,
            method: payment.gateway,
          },
          user?.uid || "",
        );

        console.log("STEP 5B: Payment submitted successfully");
      }

      for (const item of cart) {
        console.log("DELETING CART:", item.id);

        await deleteDoc(doc(db, "cart", item.id));

        console.log("STEP 5: before Cart deleted", item.id);
      }

      console.log("STEP 6: Cart cleared");

      setCart([]);
      setShowDeliveryModal(false);

      Alert.alert(
        t("checkout.orderPlaced"),
        t("checkout.orderSuccess"),
        [
          {
            text: t("checkout.myOrders"),
            onPress: () => router.replace("/(main)/my-orders"),
          },
          {
            text: t("checkout.viewOrder"),
            onPress: () =>
              router.replace({
                pathname: "/(main)/order-success",
                params: { orderId: orderRef.id },
              }),
          },
        ],
      );
    } catch (error: any) {
      console.log("ORDER ERROR:", error?.code, error?.message);

      Alert.alert(
        t("checkout.error"),
        error?.message || t("checkout.orderFailed"),
      );
    } finally {
      busy.current = false;
      setPlacing(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0D9488" />
      </View>
    );
  }

  return (
    <>
      <ScrollView
        style={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.title, textDirection]}>
          {t("checkout.title")}
        </Text>

        {cart.length === 0 ? (
          <Text style={[styles.emptyText, textDirection]}>
            {t("checkout.cartEmpty")}
          </Text>
        ) : (
          cart.map((item) => (
            <View key={item.id} style={styles.card}>
              <View>
                <Text style={[styles.name, textDirection]}>
                  {item.name}
                </Text>

                <Text style={[styles.salt, textDirection]}>
                  {item.salt}
                </Text>

                {!!item.replacesName && (
                  <Text style={[styles.replaceText, textDirection]}>
                    {t("checkout.replacesBadge", { name: item.replacesName })}
                  </Text>
                )}
              </View>

              <Text style={styles.price}>
                Rs {item.price} x {item.quantity || 1}
              </Text>
            </View>
          ))
        )}

        <View style={styles.totalBox}>
          <Text style={[styles.totalLabel, textDirection]}>
            {t("checkout.total")}
          </Text>

          <Text style={styles.totalValue}>
            Rs {total.toFixed(0)}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.placeBtn}
          onPress={openDeliveryForm}
          disabled={placing || cart.length === 0}
        >
          <Ionicons name="checkmark-circle" size={22} color="#fff" />

          <Text style={[styles.placeBtnText, isUrdu && { writingDirection: "rtl" }]}>
            {t("checkout.placeOrder")}
          </Text>
        </TouchableOpacity>

        <View style={{ height: 60 }} />
      </ScrollView>

      {/* DELIVERY INFORMATION MODAL */}

      <Modal
        visible={showDeliveryModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowDeliveryModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { maxHeight: "92%" }]}>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.modalHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.modalTitle, textDirection]}>
                    {t("checkout.deliveryInformation")}
                  </Text>

                  <Text style={[styles.modalSubtitle, textDirection]}>
                    {t("checkout.deliverySubtitle")}
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={() => setShowDeliveryModal(false)}
                >
                  <Ionicons name="close" size={26} color="#64748B" />
                </TouchableOpacity>
              </View>

              {/* PHONE */}

              <Text style={[styles.inputLabel, textDirection]}>
                {t("checkout.phoneNumber")}
              </Text>

              <View style={styles.inputWrapper}>
                <Ionicons name="call-outline" size={20} color="#64748B" />

                <TextInput
                  style={styles.input}
                  placeholder="03XXXXXXXXX"
                  placeholderTextColor="#94A3B8"
                  keyboardType="phone-pad"
                  value={phone}
                  onChangeText={setPhone}
                  maxLength={15}
                />
              </View>

              {/* ADDRESS */}

              <Text style={[styles.inputLabel, textDirection]}>
                {t("checkout.deliveryAddress")}
              </Text>

              <View style={[styles.inputWrapper, styles.addressWrapper]}>
                <Ionicons name="location-outline" size={20} color="#64748B" />

                <TextInput
                  style={[styles.input, styles.addressInput, textDirection]}
                  placeholder={t("checkout.addressPlaceholder")}
                  placeholderTextColor="#94A3B8"
                  multiline
                  value={address}
                  onChangeText={setAddress}
                />
              </View>

              {/* PHARMACY NOTE */}

              <Text style={[styles.inputLabel, textDirection]}>
                {t("checkout.pharmacyNote")}
              </Text>

              <View style={[styles.inputWrapper, styles.addressWrapper]}>
                <Ionicons name="create-outline" size={20} color="#64748B" />

                <TextInput
                  style={[styles.input, styles.addressInput, textDirection]}
                  placeholder={t("checkout.notePlaceholder")}
                  placeholderTextColor="#94A3B8"
                  multiline
                  maxLength={300}
                  value={pharmacyNote}
                  onChangeText={setPharmacyNote}
                />
              </View>

              {/* PAYMENT METHOD */}

              <Text style={[styles.inputLabel, textDirection]}>
                {t("checkout.paymentMethod")}
              </Text>

              <TouchableOpacity
                style={[ps.opt, payMethod === "cod" && ps.optOn]}
                onPress={() => setPayMethod("cod")}
              >
                <Ionicons
                  name={payMethod === "cod" ? "radio-button-on" : "radio-button-off"}
                  size={22}
                  color="#0D9488"
                />

                <View style={{ marginLeft: 10, flex: 1 }}>
                  <Text style={[ps.optTitle, textDirection]}>
                    💵 {t("checkout.cashOnDelivery")}
                  </Text>

                  <Text style={[ps.optSub, textDirection]}>
                    {t("checkout.cashDescription")}
                  </Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={[ps.opt, payMethod === "online" && ps.optOn]}
                onPress={() => setPayMethod("online")}
              >
                <Ionicons
                  name={payMethod === "online" ? "radio-button-on" : "radio-button-off"}
                  size={22}
                  color="#0D9488"
                />

                <View style={{ marginLeft: 10, flex: 1 }}>
                  <Text style={[ps.optTitle, textDirection]}>
                    📲 {t("checkout.onlinePayment")}
                  </Text>

                  <Text style={[ps.optSub, textDirection]}>
                    {t("checkout.onlineDescription")}
                  </Text>
                </View>
              </TouchableOpacity>

              <View style={styles.infoBox}>
                <Ionicons
                  name="information-circle-outline"
                  size={20}
                  color="#2563EB"
                />

                <Text style={[styles.infoText, textDirection]}>
                  {t("checkout.deliveryInfoNote")}
                </Text>
              </View>

              {/* CONFIRM */}

              <TouchableOpacity
                style={styles.confirmBtn}
                onPress={() => {
                  if (payMethod === "online") {
                    setShowPaymentSheet(true);
                    return;
                  }

                  placeOrder();
                }}
                disabled={placing}
              >
                {placing ? (
                  <ActivityIndicator color="#0D9488" />
                ) : (
                  <>
                    <Ionicons
                      name="checkmark-circle"
                      size={22}
                      color="#fff"
                    />

                    <Text style={[styles.confirmBtnText, isUrdu && { writingDirection: "rtl" }]}>
                      {t("checkout.confirmOrder")}
                    </Text>
                  </>
                )}
              </TouchableOpacity>

              {/* CANCEL */}

              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setShowDeliveryModal(false)}
                disabled={placing}
              >
                <Text style={[styles.cancelBtnText, textDirection]}>
                  {t("checkout.cancel")}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>


        <PaymentSheet
          visible={showPaymentSheet}
          onClose={() => setShowPaymentSheet(false)}
          amount={total}
          title={t("checkout.onlinePaymentTitle")}
          allowCash={false}
          onConfirm={async (payment: PayInput) => {
            setShowPaymentSheet(false);

            await placeOrder(payment);

            return true;
          }}
        />
      </Modal>
    </>
  );
}

const ps = StyleSheet.create({
  opt: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    backgroundColor: "#fff",
  },
  optOn: { borderColor: "#0D9488", backgroundColor: "#F0FDFA" },
  optTitle: { fontWeight: "800", color: "#0F172A", fontSize: 14 },
  optSub: { color: "#64748B", fontSize: 12, marginTop: 2 },
});

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    padding: 20,
  },

  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },

  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#0F172A",
    marginTop: 20,
    marginBottom: 20,
  },

  emptyText: {
    textAlign: "center",
    color: "#64748B",
    marginTop: 40,
  },

  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    padding: 15,
    marginBottom: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  name: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F172A",
  },

  salt: {
    color: "#64748B",
    marginTop: 3,
  },

  price: {
    fontWeight: "700",
    color: "#0D9488",
  },

  totalBox: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    padding: 18,
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 15,
    elevation: 3,
  },

  totalLabel: {
    fontSize: 18,
    fontWeight: "700",
  },

  totalValue: {
    fontSize: 24,
    fontWeight: "800",
    color: "#0D9488",
  },

  placeBtn: {
    backgroundColor: COLORS.primary,
    marginTop: 20,
    height: 55,
    borderRadius: 15,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },

  placeBtnText: {
    color: "#fff",
    fontSize: 17,
    fontWeight: "700",
    marginLeft: 8,
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },

  modalContainer: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    padding: 22,
    paddingBottom: 30,
  },

  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 22,
  },

  modalTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
  },

  modalSubtitle: {
    fontSize: 13,
    color: "#64748B",
    marginTop: 5,
  },

  replaceText: { color: "#0F766E", fontSize: 12, fontWeight: "700", marginTop: 4 },
  inputLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: "#334155",
    marginBottom: 7,
    marginTop: 5,
  },

  inputWrapper: {
    height: 52,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    marginBottom: 15,
    backgroundColor: "#F8FAFC",
  },

  input: {
    flex: 1,
    marginLeft: 10,
    fontSize: 15,
    color: "#0F172A",
  },

  addressWrapper: {
    height: 90,
    alignItems: "flex-start",
    paddingTop: 14,
  },

  addressInput: {
    textAlignVertical: "top",
  },

  infoBox: {
    flexDirection: "row",
    backgroundColor: "#EFF6FF",
    borderRadius: 12,
    padding: 12,
    marginTop: 2,
    marginBottom: 18,
  },

  infoText: {
    flex: 1,
    marginLeft: 8,
    fontSize: 12,
    lineHeight: 18,
    color: "#475569",
  },

  confirmBtn: {
    height: 52,
    backgroundColor: "#16A34A",
    borderRadius: 13,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },

  confirmBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
    marginLeft: 8,
  },

  cancelBtn: {
    alignItems: "center",
    paddingVertical: 13,
  },

  cancelBtnText: {
    color: "#64748B",
    fontSize: 15,
    fontWeight: "700",
  },
});

