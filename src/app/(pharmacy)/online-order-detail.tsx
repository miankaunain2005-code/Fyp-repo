
import BackButton from "@/src/components/BackButton";
import DocShareCard from "@/src/components/DocShareCard";
import { db } from "@/src/config/firebaseConfig";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { pharmacyBillHtml } from "@/src/utils/docExport";
import { infoNotif } from "@/src/utils/notificationService";
import {
  dispensePaymentPatch,
  markOrderCashReceived,
  markOrderDelivered,
  orderPayLabel,
} from "@/src/utils/orderPayment";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  Timestamp,
  writeBatch,
} from "firebase/firestore";
import React, { useEffect, useMemo, useRef, useState } from "react";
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

export default function OnlineOrderDetail() {
  const { t } = useTranslation();
  const { isUrdu } = useLanguage();

  const rtlText = isUrdu
    ? { writingDirection: "rtl" as const, textAlign: "right" as const }
    : {};

  const params = useLocalSearchParams<{
    orderId?: string | string[];
  }>();

  const { user, profile } = useAuth();

  const orderId = Array.isArray(params.orderId)
    ? params.orderId[0]
    : params.orderId;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const [order, setOrder] = useState<any>(null);

  const [medicines, setMedicines] = useState<any[]>([]);
  const [cart, setCart] = useState<any[]>([]);
  const [search, setSearch] = useState("");

  useEffect(() => {
    loadData();
  }, [orderId]);

  const loadData = async () => {
    try {
      setLoading(true);

      if (!orderId) {
        console.log("ORDER ID MISSING");
        console.log("PARAMS:", params);

        Alert.alert(
          t("pharmacy.onlineOrderDetail.orderError"),
          t("pharmacy.onlineOrderDetail.orderIdMissing"),
        );

        return;
      }

      console.log("LOADING ORDER ID:", orderId);

      const orderSnap = await getDoc(doc(db, "orders", orderId));

      console.log("ORDER EXISTS:", orderSnap.exists());

      if (!orderSnap.exists()) {
        console.log("ORDER NOT FOUND FOR ID:", orderId);
        return;
      }

      const orderData = {
        id: orderSnap.id,
        ...orderSnap.data(),
      };

      console.log("ORDER DATA:", orderData);

      setOrder(orderData);

      const medicineSnap = await getDocs(collection(db, "medicines"));

      const medicineData = medicineSnap.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      }));

      setMedicines(medicineData);
    } catch (error) {
      console.log("ONLINE ORDER LOAD ERROR:", error);

      Alert.alert(
        t("common.error"),
        t("pharmacy.onlineOrderDetail.loadOrderFailed"),
      );
    } finally {
      setLoading(false);
    }
  };

  const addToCart = (medicine: any, requestedQty?: number) => {
    const availableStock = Number(medicine.stock) || 0;

    if (availableStock <= 0) {
      Alert.alert(
        t("pharmacy.onlineOrderDetail.outOfStock"),
        t("pharmacy.onlineOrderDetail.medicineOutOfStock"),
      );

      return;
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.medicineId === medicine.id);

      const qtyToAdd = Number(requestedQty) > 0 ? Number(requestedQty) : 1;

      if (existing) {
        const newQty = Number(existing.qty) + qtyToAdd;

        if (newQty > availableStock) {
          Alert.alert(
            t("pharmacy.onlineOrderDetail.stockLimit"),
            t("pharmacy.onlineOrderDetail.onlyItemsAvailable"),
          );

          return prev;
        }

        return prev.map((item) =>
          item.medicineId === medicine.id
            ? {
              ...item,
              qty: newQty,
            }
            : item,
        );
      }

      if (qtyToAdd > availableStock) {
        Alert.alert(
          t("pharmacy.onlineOrderDetail.insufficientStock"),
          t("pharmacy.onlineOrderDetail.onlyItemsAvailable"),
        );

        return prev;
      }

      return [
        ...prev,
        {
          medicineId: medicine.id,
          name: medicine.name || "",
          salt: medicine.salt || "",
          strength: medicine.strength || "",
          price: Number(medicine.price) || 0,
          qty: qtyToAdd,
          stock: availableStock,
        },
      ];
    });
  };

  const addRequestedMedicine = (requestedItem: any) => {
    const medicine = medicines.find(
      (item) =>
        item.id === requestedItem.medicineId ||
        item.name?.toLowerCase()?.trim() ===
        requestedItem.name?.toLowerCase()?.trim(),
    );

    if (!medicine) {
      Alert.alert(
        t("pharmacy.onlineOrderDetail.medicineNotFound"),
        t("pharmacy.onlineOrderDetail.medicineUnavailableInInventory"),
      );

      return;
    }

    if (Number(medicine.stock) <= 0) {
      Alert.alert(
        t("pharmacy.onlineOrderDetail.outOfStock"),
        t("pharmacy.onlineOrderDetail.medicineOutOfStock"),
      );

      return;
    }

    addToCart(medicine, Number(requestedItem.qty) || 1);
  };

  const updateQty = (medicineId: string, value: string) => {
    setCart((prev) =>
      prev.map((item) => {
        if (item.medicineId !== medicineId) {
          return item;
        }

        return {
          ...item,
          qty: value,
        };
      }),
    );
  };

  const removeFromCart = (medicineId: string) => {
    setCart((prev) => prev.filter((item) => item.medicineId !== medicineId));
  };

  const total = useMemo(() => {
    return cart.reduce((sum, item) => {
      return sum + Number(item.price) * Number(item.qty || 0);
    }, 0);
  }, [cart]);

  const filteredMedicines = useMemo(() => {
    if (!search.trim()) {
      return medicines;
    }

    const keyword = search.toLowerCase();

    return medicines.filter(
      (item) =>
        item.name?.toLowerCase().includes(keyword) ||
        item.salt?.toLowerCase().includes(keyword) ||
        item.manufacturer?.toLowerCase().includes(keyword),
    );
  }, [search, medicines]);

  const validateCart = () => {
    if (cart.length === 0) {
      Alert.alert(
        t("pharmacy.onlineOrderDetail.cartEmpty"),
        t("pharmacy.onlineOrderDetail.addMedicinesToDispense"),
      );

      return false;
    }

    for (const item of cart) {
      const medicine = medicines.find((m) => m.id === item.medicineId);

      if (!medicine) {
        Alert.alert(
          t("pharmacy.onlineOrderDetail.medicineMissing"),
          t("pharmacy.onlineOrderDetail.medicineNoLongerExists"),
        );

        return false;
      }

      const qty = Number(item.qty);
      const currentStock = Number(medicine.stock);

      if (!Number.isFinite(qty) || qty <= 0) {
        Alert.alert(
          t("pharmacy.onlineOrderDetail.invalidQuantity"),
          t("pharmacy.onlineOrderDetail.enterValidQuantity"),
        );

        return false;
      }

      if (!Number.isInteger(qty)) {
        Alert.alert(
          t("pharmacy.onlineOrderDetail.invalidQuantity"),
          t("pharmacy.onlineOrderDetail.wholeNumberQuantity"),
        );

        return false;
      }

      if (qty > currentStock) {
        Alert.alert(
          t("pharmacy.onlineOrderDetail.insufficientStock"),
          t("pharmacy.onlineOrderDetail.stockAvailable"),
        );

        return false;
      }
    }

    return true;
  };

  const dispenseOrder = async () => {
    if (!order) {
      Alert.alert(
        t("pharmacy.onlineOrderDetail.orderError"),
        t("pharmacy.onlineOrderDetail.orderInformationMissing"),
      );

      return;
    }

    if (order.status === "Dispensed" || order.status === "Delivered") {
      Alert.alert(
        t("pharmacy.onlineOrderDetail.alreadyDispensed"),
        t("pharmacy.onlineOrderDetail.orderAlreadyDispensed"),
      );

      return;
    }

    if (!validateCart()) {
      return;
    }

    if (busy.current) return;
    busy.current = true;

    setSaving(true);

    try {
      const batch = writeBatch(db);
      const dispensedAt = Timestamp.now();

      const payPatch = dispensePaymentPatch(order, total);

      const finalItems = cart.map((item) => ({
        medicineId: item.medicineId,
        name: item.name || "",
        salt: item.salt || "",
        strength: item.strength || "",
        price: Number(item.price) || 0,
        qty: Number(item.qty),
        subtotal: (Number(item.price) || 0) * Number(item.qty),
      }));

      for (const item of cart) {
        const medicine = medicines.find((m) => m.id === item.medicineId);

        if (!medicine) {
          throw new Error(
            t("pharmacy.onlineOrderDetail.medicineNoLongerExists"),
          );
        }

        const currentStock = Number(medicine.stock);
        const dispenseQty = Number(item.qty);
        const remainingStock = currentStock - dispenseQty;

        if (remainingStock < 0) {
          throw new Error(
            t("pharmacy.onlineOrderDetail.insufficientStockForMedicine"),
          );
        }

        const medicineRef = doc(db, "medicines", item.medicineId);

        batch.update(medicineRef, {
          stock: remainingStock,
        });

        const historyRef = doc(collection(db, "stockHistory"));

        batch.set(historyRef, {
          billNumber: `ON-${Date.now()}`,
          source: "online",
          status: "Dispensed",
          orderId: order.id,
          userId: order.userId || "",
          patientId: order.patientId || "",
          patientName: order.patientName || "",
          patientPhone: order.patientPhone || "",
          deliveryAddress: order.deliveryAddress || "",
          items: finalItems,
          total: Number(total),
          pharmacistId: user?.uid || "",
          pharmacistName:
            profile?.name || user?.email?.split("@")[0] || "Pharmacist",
          createdAt: dispensedAt,
          dispensedAt: dispensedAt,
        });
      }

      const billRef = doc(collection(db, "bills"));

      batch.set(billRef, {
        billNumber: `ON-${Date.now()}`,
        source: "online",
        status: "Dispensed",
        orderId: order.id,
        userId: order.userId || "",
        patientId: order.patientId || "",
        patientName: order.patientName || "",
        patientPhone: order.patientPhone || "",
        deliveryAddress: order.deliveryAddress || "",
        items: finalItems,
        pharmacistId: user?.uid || "",
        pharmacistName:
          profile?.name || user?.email?.split("@")[0] || "Pharmacist",
        total: Number(total),
        createdAt: dispensedAt,
        dispensedAt: dispensedAt,
        paymentMethod: order.paymentMethod || "",
        paymentStatus:
          (payPatch as any).paymentStatus || order.paymentStatus || "",
      });

      const orderRef = doc(db, "orders", order.id);

      batch.update(orderRef, {
        ...payPatch,
        status: "Dispensed",
        dispensedItems: finalItems,
        dispensedTotal: Number(total),
        billId: billRef.id,
        dispensedById: user?.uid || "",
        dispensedByName:
          profile?.name || user?.email?.split("@")[0] || "Pharmacist",
        dispensedAt: dispensedAt,
      });

      const rxIds = new Set<string>([
        ...(((order as any).prescriptionIds || []) as string[]),
        ...(((order as any).items || []) as any[])
          .map((i) => i.prescriptionId)
          .filter(Boolean),
      ]);

      rxIds.forEach((rxId) => {
        batch.update(doc(db, "prescriptions", rxId), {
          dispensedAtPharmacy: true,
          dispensedAt: dispensedAt,
          dispensedVia: "online",
          dispensedOrderId: order.id,
        });
      });

      if (order.userId) {
        batch.set(
          doc(collection(db, "notifications")),
          infoNotif(
            {
              toUid: order.userId,
              title: t("pharmacy.onlineOrderDetail.orderReadyNotification"),
              body:
                order.paymentMethod === "online"
                  ? t("pharmacy.onlineOrderDetail.onlinePaymentNotification")
                  : t("pharmacy.onlineOrderDetail.cashPaymentNotification"),
              refType: "order",
              refId: order.id,
            },
            user?.uid || "",
          ),
        );
      }

      await batch.commit();

      Alert.alert(
        t("pharmacy.onlineOrderDetail.orderDispensedSuccess"),
        t("pharmacy.onlineOrderDetail.billGeneratedSuccessfully"),
        [
          {
            text: t("common.ok"),
            onPress: () => router.replace("/(pharmacy)/online-orders"),
          },
        ],
      );
    } catch (error: any) {
      console.log("DISPENSE ORDER ERROR:", error);

      Alert.alert(
        t("pharmacy.onlineOrderDetail.dispensingFailed"),
        error?.message || t("pharmacy.onlineOrderDetail.unableToDispense"),
      );
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  const me = {
    uid: user?.uid || "",
    name: profile?.name || user?.email?.split("@")[0] || "Pharmacist",
    role: "pharmacy",
  };

  const cashReceived = () => {
    Alert.alert(
      t("pharmacy.onlineOrderDetail.cashReceived"),
      t("pharmacy.onlineOrderDetail.confirmCashAndDelivery"),
      [
        {
          text: t("common.no"),
          style: "cancel",
        },
        {
          text: t("common.yes"),
          onPress: async () => {
            try {
              await markOrderCashReceived(order, me);
              await loadData();
            } catch (e) {
              console.log(e);
              Alert.alert(
                t("common.error"),
                t("pharmacy.onlineOrderDetail.updateFailed"),
              );
            }
          },
        },
      ],
    );
  };

  const deliverOrder = async () => {
    try {
      await markOrderDelivered(order, me.uid);
      await loadData();
    } catch (e) {
      console.log(e);
      Alert.alert(
        t("common.error"),
        t("pharmacy.onlineOrderDetail.updateFailed"),
      );
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0D9488" />
      </View>
    );
  }

  if (!order) {
    return (
      <View style={styles.center}>
        <Ionicons name="alert-circle-outline" size={70} color="#94A3B8" />
        <Text style={[styles.notFound, rtlText]}>
          {t("pharmacy.onlineOrderDetail.orderNotFound")}
        </Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.header}>
        <BackButton />

        <View style={{ marginLeft: 14 }}>
          <Text style={[styles.headerTitle, rtlText]}>
            {t("pharmacy.onlineOrderDetail.title")}
          </Text>

          <Text style={styles.headerSub}>
            {t("pharmacy.onlineOrderDetail.orderId")}: {order.id.slice(0, 8)}
          </Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={[styles.cardTitle, rtlText]}>
          👤 {t("pharmacy.onlineOrderDetail.patientInformation")}
        </Text>

        <Text style={[styles.info, rtlText]}>
          {order.patientName || t("pharmacy.onlineOrderDetail.patient")}
        </Text>

        <Text style={[styles.subInfo, rtlText]}>
          {t("pharmacy.onlineOrderDetail.patientId")}:{" "}
          {order.patientId || "N/A"}
        </Text>

        <Text style={styles.subInfo}>
          📞 {order.patientPhone || "N/A"}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={[styles.cardTitle, rtlText]}>
          📍 {t("pharmacy.onlineOrderDetail.deliveryAddress")}
        </Text>

        <Text style={[styles.address, rtlText]}>
          {order.deliveryAddress ||
            t("pharmacy.onlineOrderDetail.addressUnavailable")}
        </Text>
      </View>

      {!!order.billId && (
        <DocShareCard
          icon="receipt"
          title={t("pharmacy.onlineOrderDetail.pharmacyBill")}
          subtitle={`Rs ${Number(order.dispensedTotal || 0).toFixed(0)}`}
          fileName={`Pharmacy_Bill_${order.id.slice(0, 8).toUpperCase()}`}
          build={async () => {
            const s = await getDoc(doc(db, "bills", order.billId));
            return pharmacyBillHtml({ id: s.id, ...(s.data() as any) });
          }}
        />
      )}

      {!!order.paymentMethod && (
        <View style={styles.card}>
          <Text style={[styles.cardTitle, rtlText]}>
            💳 {t("pharmacy.onlineOrderDetail.payment")}
          </Text>

          <Text style={[styles.info, rtlText]}>
            {order.paymentMethod === "cod"
              ? t("pharmacy.onlineOrderDetail.cashOnDelivery")
              : `${t("pharmacy.onlineOrderDetail.online")}${order.paymentGateway ? " • " + order.paymentGateway : ""
              }`}
          </Text>

          {!!orderPayLabel(order) && (
            <View
              style={{
                alignSelf: "flex-start",
                backgroundColor: orderPayLabel(order)!.bg,
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 14,
                marginTop: 8,
              }}
            >
              <Text
                style={{
                  color: orderPayLabel(order)!.fg,
                  fontWeight: "800",
                  fontSize: 12,
                }}
              >
                {orderPayLabel(order)!.label}
              </Text>
            </View>
          )}

          {order.paymentMethod === "online" &&
            order.paymentStatus === "Awaiting Bill" && (
              <Text style={[styles.subInfo, rtlText]}>
                {t("pharmacy.onlineOrderDetail.payOnlineAfterDispensing")}
              </Text>
            )}

          {order.paymentStatus === "Payment Due" && (
            <Text style={[styles.subInfo, rtlText]}>
              {t("pharmacy.onlineOrderDetail.waitingForPatientPayment")}
            </Text>
          )}

          {order.paymentStatus === "Pending Verification" && (
            <Text style={[styles.subInfo, rtlText]}>
              {t("pharmacy.onlineOrderDetail.tidVerificationMessage")}
            </Text>
          )}

          {order.paymentStatus === "Rejected" &&
            !!order.paymentRejectReason && (
              <Text style={[styles.subInfo, rtlText]}>
                {t("pharmacy.onlineOrderDetail.rejectionReason")}:{" "}
                {order.paymentRejectReason}
              </Text>
            )}

          {order.status === "Dispensed" &&
            order.paymentMethod === "cod" &&
            order.paymentStatus !== "Paid" && (
              <TouchableOpacity
                style={{
                  backgroundColor: "#16A34A",
                  height: 48,
                  borderRadius: 12,
                  justifyContent: "center",
                  alignItems: "center",
                  marginTop: 14,
                }}
                onPress={cashReceived}
              >
                <Text style={{ color: "#fff", fontWeight: "800" }}>
                  {t("pharmacy.onlineOrderDetail.cashReceivedDelivered")}
                </Text>
              </TouchableOpacity>
            )}

          {order.status === "Dispensed" &&
            order.paymentMethod === "online" &&
            order.paymentStatus === "Paid" && (
              <TouchableOpacity
                style={{
                  backgroundColor: "#0D9488",
                  height: 48,
                  borderRadius: 12,
                  justifyContent: "center",
                  alignItems: "center",
                  marginTop: 14,
                }}
                onPress={deliverOrder}
              >
                <Text style={{ color: "#fff", fontWeight: "800" }}>
                  {t("pharmacy.onlineOrderDetail.markDelivered")}
                </Text>
              </TouchableOpacity>
            )}
        </View>
      )}

      <View style={styles.card}>
        <Text style={[styles.cardTitle, rtlText]}>
          💊 {t("pharmacy.onlineOrderDetail.patientRequestedMedicines")}
        </Text>

        {!order.items || order.items.length === 0 ? (
          <Text style={[styles.emptyText, rtlText]}>
            {t("pharmacy.onlineOrderDetail.noRequestedMedicines")}
          </Text>
        ) : (
          order.items.map((item: any, index: number) => {
            const inventoryMedicine = medicines.find(
              (m) =>
                m.id === item.medicineId ||
                m.name?.toLowerCase()?.trim() ===
                item.name?.toLowerCase()?.trim(),
            );

            const available =
              inventoryMedicine && Number(inventoryMedicine.stock) > 0;

            return (
              <View
                key={item.medicineId || index}
                style={styles.requestedItem}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.medName}>{item.name}</Text>

                  {!!item.salt && (
                    <Text style={styles.medSalt}>{item.salt}</Text>
                  )}

                  {!!item.strength && (
                    <Text style={styles.medSalt}>{item.strength}</Text>
                  )}

                  <Text style={[styles.requestQty, rtlText]}>
                    {t("pharmacy.onlineOrderDetail.requestedQuantity")}:{" "}
                    {item.qty}
                  </Text>
                </View>

                {available ? (
                  <TouchableOpacity
                    style={styles.addRequestedBtn}
                    onPress={() => addRequestedMedicine(item)}
                  >
                    <Ionicons name="add" size={18} color="#fff" />
                    <Text style={styles.addRequestedText}>
                      {t("common.add")}
                    </Text>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.outBadge}>
                    <Text style={styles.outText}>
                      {t("pharmacy.onlineOrderDetail.outOfStockBadge")}
                    </Text>
                  </View>
                )}
              </View>
            );
          })
        )}
      </View>

      <View style={styles.card}>
        <Text style={[styles.cardTitle, rtlText]}>
          ➕ {t("pharmacy.onlineOrderDetail.addMedicineManually")}
        </Text>

        <View style={styles.searchBox}>
          <Ionicons name="search" size={20} color="#64748B" />

          <TextInput
            placeholder={t("pharmacy.onlineOrderDetail.searchMedicine")}
            value={search}
            onChangeText={setSearch}
            style={[styles.searchInput, rtlText]}
            placeholderTextColor="#94A3B8"
          />
        </View>

        {filteredMedicines.map((medicine: any) => (
          <View key={medicine.id} style={styles.inventoryRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.medName}>{medicine.name}</Text>

              {!!medicine.salt && (
                <Text style={styles.medSalt}>{medicine.salt}</Text>
              )}

              {!!medicine.strength && (
                <Text style={styles.medSalt}>{medicine.strength}</Text>
              )}

              <Text style={styles.stockText}>
                {t("pharmacy.onlineOrderDetail.stock")}: {medicine.stock}
              </Text>

              <Text style={styles.priceText}>Rs {medicine.price}</Text>
            </View>

            <TouchableOpacity
              disabled={Number(medicine.stock) <= 0}
              style={[
                styles.manualAddBtn,
                Number(medicine.stock) <= 0 && styles.disabledBtn,
              ]}
              onPress={() => addToCart(medicine)}
            >
              <Ionicons name="cart" size={18} color="#fff" />
              <Text style={styles.manualAddText}>{t("common.add")}</Text>
            </TouchableOpacity>
          </View>
        ))}
      </View>

      <View style={styles.card}>
        <Text style={[styles.cardTitle, rtlText]}>
          🛒 {t("pharmacy.onlineOrderDetail.dispensingCart")}
        </Text>

        {cart.length === 0 ? (
          <Text style={[styles.emptyText, rtlText]}>
            {t("pharmacy.onlineOrderDetail.noMedicinesAdded")}
          </Text>
        ) : (
          cart.map((item) => (
            <View key={item.medicineId} style={styles.cartItem}>
              <View style={{ flex: 1 }}>
                <Text style={styles.medName}>{item.name}</Text>

                {!!item.salt && (
                  <Text style={styles.medSalt}>{item.salt}</Text>
                )}

                {!!item.strength && (
                  <Text style={styles.medSalt}>{item.strength}</Text>
                )}

                <Text style={styles.priceText}>Rs {item.price}</Text>
              </View>

              <View style={styles.cartRight}>
                <TextInput
                  value={String(item.qty)}
                  keyboardType="number-pad"
                  onChangeText={(value) =>
                    updateQty(item.medicineId, value)
                  }
                  style={styles.qtyInput}
                />

                <TouchableOpacity
                  onPress={() => removeFromCart(item.medicineId)}
                >
                  <Ionicons
                    name="trash-outline"
                    size={24}
                    color="#DC2626"
                  />
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </View>

      <View style={styles.totalCard}>
        <Text style={[styles.totalLabel, rtlText]}>
          {t("pharmacy.onlineOrderDetail.dispensedTotal")}
        </Text>

        <Text style={styles.totalValue}>Rs {total.toFixed(0)}</Text>
      </View>

      <TouchableOpacity
        style={[styles.dispenseBtn, saving && styles.disabledBtn]}
        onPress={dispenseOrder}
        disabled={saving}
      >
        {saving ? (
          <ActivityIndicator color="#0D9488" />
        ) : (
          <>
            <Ionicons name="checkmark-circle" size={22} color="#fff" />
            <Text style={styles.dispenseBtnText}>
              {t("pharmacy.onlineOrderDetail.generateBillAndDispense")}
            </Text>
          </>
        )}
      </TouchableOpacity>

      <View style={{ height: 120 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#EEF5FF",
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  notFound: {
    marginTop: 15,
    fontSize: 17,
    fontWeight: "700",
    color: "#64748B",
  },
  header: {
    backgroundColor: "#0D9488",
    paddingTop: 55,
    paddingBottom: 25,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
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
  headerSub: {
    color: "#DBEAFE",
    marginTop: 4,
    fontSize: 12,
  },
  card: {
    backgroundColor: "#fff",
    marginHorizontal: 15,
    marginTop: 15,
    borderRadius: 18,
    padding: 16,
    elevation: 4,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: "#0F172A",
    marginBottom: 12,
  },
  info: {
    fontSize: 17,
    fontWeight: "700",
    color: "#0F172A",
  },
  subInfo: {
    color: "#64748B",
    marginTop: 5,
  },
  address: {
    color: "#475569",
    lineHeight: 22,
  },
  requestedItem: {
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    paddingTop: 12,
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
  },
  medName: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F172A",
  },
  medSalt: {
    color: "#64748B",
    marginTop: 3,
    fontSize: 13,
  },
  requestQty: {
    color: "#0D9488",
    marginTop: 6,
    fontWeight: "600",
    fontSize: 13,
  },
  addRequestedBtn: {
    backgroundColor: "#0D9488",
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
  },
  addRequestedText: {
    color: "#fff",
    marginLeft: 4,
    fontWeight: "700",
  },
  outBadge: {
    backgroundColor: "#FEE2E2",
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  outText: {
    color: "#DC2626",
    fontSize: 10,
    fontWeight: "800",
  },
  searchBox: {
    height: 50,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    color: "#0F172A",
  },
  inventoryRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },
  stockText: {
    marginTop: 4,
    color: "#64748B",
    fontSize: 12,
  },
  priceText: {
    marginTop: 4,
    color: "#16A34A",
    fontWeight: "700",
  },
  manualAddBtn: {
    backgroundColor: "#16A34A",
    paddingHorizontal: 12,
    height: 40,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  manualAddText: {
    color: "#fff",
    marginLeft: 5,
    fontWeight: "700",
  },
  disabledBtn: {
    opacity: 0.5,
  },
  emptyText: {
    color: "#94A3B8",
    textAlign: "center",
    paddingVertical: 15,
  },
  cartItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    paddingVertical: 12,
  },
  cartRight: {
    flexDirection: "row",
    alignItems: "center",
  },
  qtyInput: {
    width: 55,
    height: 42,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    textAlign: "center",
    marginRight: 12,
    color: "#0F172A",
  },
  totalCard: {
    backgroundColor: "#fff",
    margin: 15,
    borderRadius: 18,
    padding: 18,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    elevation: 4,
  },
  totalLabel: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
  },
  totalValue: {
    fontSize: 24,
    fontWeight: "800",
    color: "#0D9488",
  },
  dispenseBtn: {
    height: 56,
    marginHorizontal: 15,
    backgroundColor: "#16A34A",
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
  },
  dispenseBtnText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "800",
    marginLeft: 8,
  },
});
