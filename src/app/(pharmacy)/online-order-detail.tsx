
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
import {
  orderShortId,
  pharmacistCancelOrder,
  sendSubstitutions,
} from "@/src/utils/orderSubstitution";
import { callNumber } from "@/src/utils/pharmacyInfo";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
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
  const [picks, setPicks] = useState<Record<string, any>>({});
  const [skipped, setSkipped] = useState<Record<string, boolean>>({});
  const prefillKey = useRef("");
  // Pharmacist ka patient ke liye note
  const [replyNote, setReplyNote] = useState("");
  // Jab note chip se bana ho aur edit na hua ho, uski translation key
  const [replyKey, setReplyKey] = useState("");
  const notePrefilled = useRef(false);

  const normSalt = (v: any) =>
    String(v || "").toLowerCase().trim().replace(/\s+/g, " ");
  useEffect(() => {
    loadData();
  }, [orderId]);
  useEffect(() => {
    if (!orderId) return;

    return onSnapshot(doc(db, "orders", orderId), (snap) => {
      if (snap.exists()) setOrder({ id: snap.id, ...(snap.data() as any) });
    });
  }, [orderId]);

  const itemInfo = (item: any) => {
    const inv = medicines.find(
      (m) =>
        m.id === item.medicineId ||
        m.name?.toLowerCase()?.trim() === item.name?.toLowerCase()?.trim(),
    );
    const qty = Number(item.qty) || 1;
    const available = !!inv && Number(inv.stock) >= qty;
    const salt = normSalt(item.salt || inv?.salt);

    const alternates =
      !available && salt
        ? medicines.filter(
          (m) =>
            m.id !== inv?.id &&
            normSalt(m.salt) === salt &&
            Number(m.stock) >= qty,
        )
        : [];

    return { inv, qty, available, alternates };
  };

  // Cart khud bharti hai: available dawaiyan + patient ke approve kiye alternates
  useEffect(() => {
    if (!order || medicines.length === 0) return;
    if (order.status !== "Placed" && order.status !== "Processing") return;

    const key = order.substitutions?.length ? "subs" : "plain";
    if (prefillKey.current === key) return;
    prefillKey.current = key;

    const next: any[] = [];

    (order.items || []).forEach((it: any, i: number) => {
      const sub = (order.substitutions || []).find((s: any) => s.itemIndex === i);

      if (sub) {
        if (sub.status !== "approved") return;

        const m = medicines.find((x) => x.id === sub.medicineId);
        if (m && Number(m.stock) >= Number(sub.qty)) {
          next.push({
            medicineId: m.id,
            name: m.name || "",
            salt: m.salt || "",
            strength: m.strength || "",
            price: Number(m.price) || 0,
            qty: Number(sub.qty),
            stock: Number(m.stock),
            replaced: true,
            originalName: sub.originalName,
          });
        }
        return;
      }

      const info = itemInfo(it);
      if (info.available && info.inv) {
        next.push({
          medicineId: info.inv.id,
          name: info.inv.name || "",
          salt: info.inv.salt || "",
          strength: info.inv.strength || "",
          price: Number(info.inv.price) || 0,
          qty: info.qty,
          stock: Number(info.inv.stock),
          // Patient ne cart se khud alternate chuna tha to bill mein "Replaced from" aaye
          replaced: !!it.replacesName,
          originalName: it.replacesName || "",
        });
      }
    });

    if (next.length) setCart(next);
  }, [order, medicines]);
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
    if (order.status === "Awaiting Patient") {
      Alert.alert(
        t("pharmacy.onlineOrderDetail.orderError"),
        t("substitution.cannotDispenseWhileWaiting"),
      );
      return;
    }

    if (order.status === "Cancelled") {
      Alert.alert(
        t("pharmacy.onlineOrderDetail.orderError"),
        t("substitution.orderIsCancelled"),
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
        replaced: !!item.replaced,
        originalName: item.originalName || "",
        selectedName: item.name || "",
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
        ...(replyNote.trim()
          ? { pharmacyNote: replyNote.trim(), pharmacyNoteKey: replyKey }
          : {}),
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
              titleKey: "pharmacy.onlineOrderDetail.orderReadyNotification",
              bodyKey:
                order.paymentMethod === "online"
                  ? "pharmacy.onlineOrderDetail.onlinePaymentNotification"
                  : "pharmacy.onlineOrderDetail.cashPaymentNotification",
              refType: "order",
              refId: order.id,
            },
            user?.uid || "",
          ),
        );
      }

      // Jo dawai order se hat gayi (na asli, na alternate), patient ko batayein
      const removedNames = ((order as any).items || [])
        .filter((it: any, i: number) => {
          const approved = (order.substitutions || []).find(
            (s: any) => s.itemIndex === i && s.status === "approved",
          );
          const original = String(it.replacesName || it.name || "").toLowerCase();

          return !cart.some(
            (c) =>
              (it.medicineId && c.medicineId === it.medicineId) ||
              (approved && c.medicineId === approved.medicineId) ||
              String(c.originalName || "").toLowerCase() === original ||
              String(c.name || "").toLowerCase() === original,
          );
        })
        .map((it: any) => it.name || "");

      if (order.userId && removedNames.length > 0) {
        batch.set(
          doc(collection(db, "notifications")),
          infoNotif(
            {
              toUid: order.userId,
              titleKey: "substitution.notifItemsRemovedTitle",
              bodyKey: "substitution.notifItemsRemovedBody",
              params: {
                order: orderShortId(order.id),
                items: removedNames.join(", "),
              },
              refType: "order",
              refId: order.id,
              cat: "general",
            },
            user?.uid || "",
          ),
        );
      }

      // Pharmacist ka note ho to patient ko alag se batayein (note order screen par dikhta hai)
      if (order.userId && replyNote.trim()) {
        batch.set(
          doc(collection(db, "notifications")),
          infoNotif(
            {
              toUid: order.userId,
              titleKey: "substitution.notifNoteTitle",
              bodyKey: "substitution.notifNoteBody",
              params: { order: orderShortId(order.id) },
              refType: "order",
              refId: order.id,
              cat: "general",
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
  const hasLowStock = (order?.items || []).some((it: any) => !!it.lowStock);

  // Kam quantity wale order par pehle se tayyar note, pharmacist badal sakta hai
  useEffect(() => {
    if (!order || notePrefilled.current) return;
    if (order.status !== "Placed" && order.status !== "Processing") return;

    notePrefilled.current = true;

    if (hasLowStock && !replyNote) {
      setReplyNote(t("pharmacy.onlineOrderDetail.noteQuick1"));
      setReplyKey("pharmacy.onlineOrderDetail.noteQuick1");
    }
  }, [order]);

  const canSuggest =
    !!order &&
    (order.status === "Placed" || order.status === "Processing") &&
    !order.substitutions?.length;

  const sendToPatient = () => {
    const unavailable = (order.items || [])
      .map((it: any, i: number) => ({ it, i, info: itemInfo(it) }))
      .filter((x: any) => !x.info.available);

    if (unavailable.some((x: any) => !picks[x.i] && !skipped[x.i])) {
      Alert.alert(t("common.error"), t("substitution.sendNeedChoice"));
      return;
    }

    const subs = unavailable
      .filter((x: any) => picks[x.i])
      .map((x: any) => ({
        itemIndex: x.i,
        originalName: x.it.name || "",
        originalMedicineId: x.it.medicineId || "",
        medicineId: picks[x.i].id,
        name: picks[x.i].name || "",
        salt: picks[x.i].salt || "",
        strength: picks[x.i].strength || "",
        price: Number(picks[x.i].price) || 0,
        qty: x.info.qty,
      }));

    if (subs.length === 0) return;

    const removed = unavailable
      .filter((x: any) => skipped[x.i])
      .map((x: any) => x.it.name || "");

    Alert.alert(
      t("substitution.sendConfirmTitle"),
      t("substitution.sendConfirmBody", { count: subs.length }),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("substitution.sendToPatient"),
          onPress: async () => {
            try {
              setSaving(true);
              await sendSubstitutions(order, subs, removed, me, replyNote, replyKey);
              setPicks({});
              setSkipped({});
              Alert.alert(t("substitution.sent"), t("substitution.sentBody"));
            } catch (e) {
              console.log(e);
              Alert.alert(t("common.error"), t("substitution.failed"));
            } finally {
              setSaving(false);
            }
          },
        },
      ],
    );
  };

  const cancelNoReply = () => {
    Alert.alert(
      t("substitution.cancelConfirmTitle"),
      t("substitution.cancelConfirmBody"),
      [
        { text: t("common.no"), style: "cancel" },
        {
          text: t("common.yes"),
          style: "destructive",
          onPress: async () => {
            try {
              await pharmacistCancelOrder(order, me);
              Alert.alert(t("substitution.cancelled"));
            } catch (e) {
              console.log(e);
              Alert.alert(t("common.error"), t("substitution.failed"));
            }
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

      {!!order.patientNote && (
        <View style={[styles.card, styles.waitCard]}>
          <Text style={[styles.cardTitle, rtlText]}>
            📝 {t("pharmacy.onlineOrderDetail.patientNote")}
          </Text>

          <Text style={[styles.info, rtlText]}>{order.patientNote}</Text>
        </View>
      )}

      <View style={styles.card}>
        <Text style={[styles.cardTitle, rtlText]}>
          📍 {t("pharmacy.onlineOrderDetail.deliveryAddress")}
        </Text>

        <Text style={[styles.address, rtlText]}>
          {order.deliveryAddress ||
            t("pharmacy.onlineOrderDetail.addressUnavailable")}
        </Text>
      </View>
      {order.status === "Awaiting Patient" && (
        <View style={[styles.card, styles.waitCard]}>
          <Text style={[styles.cardTitle, rtlText]}>
            ⏳ {t("substitution.awaitingTitle")}
          </Text>

          <Text style={[styles.subInfo, rtlText]}>
            {t("substitution.awaitingBody")}
          </Text>

          {!!order.awaitingSince?.seconds && (
            <Text style={[styles.subInfo, rtlText]}>
              {t("substitution.sentOn")}:{" "}
              {new Date(order.awaitingSince.seconds * 1000).toLocaleString()}
            </Text>
          )}

          {(order.substitutions || []).map((s: any) => (
            <Text key={s.itemIndex} style={[styles.subInfo, rtlText]}>
              • {s.originalName} → {s.name} ({t(`substitution.${s.status}` as any)})
            </Text>
          ))}

          <TouchableOpacity
            style={styles.callPatientBtn}
            onPress={() => callNumber(order.patientPhone)}
          >
            <Ionicons name="call" size={18} color="#fff" />
            <Text style={styles.callPatientText}>{t("substitution.callPatient")}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.cancelNoReplyBtn} onPress={cancelNoReply}>
            <Text style={styles.cancelNoReplyText}>{t("substitution.cancelNoReply")}</Text>
          </TouchableOpacity>
        </View>
      )}
      {(order.status === "Placed" || order.status === "Processing") && (
        <View style={styles.card}>
          <Text style={[styles.cardTitle, rtlText]}>
            ✉️ {t("pharmacy.onlineOrderDetail.noteForPatient")}
          </Text>

          <TextInput
            style={[styles.replyInput, rtlText]}
            placeholder={t("pharmacy.onlineOrderDetail.noteForPatientPlaceholder")}
            placeholderTextColor="#94A3B8"
            multiline
            maxLength={300}
            value={replyNote}
            onChangeText={(text) => {
              setReplyNote(text);
              setReplyKey("");
            }}
          />

          <View style={styles.chipRow}>
            {(
              [
                "pharmacy.onlineOrderDetail.noteQuick1",
                "pharmacy.onlineOrderDetail.noteQuick2",
                "pharmacy.onlineOrderDetail.noteQuick3",
              ] as const
            ).map((k) => (
              <TouchableOpacity
                key={k}
                style={styles.noteChip}
                onPress={() => {
                  setReplyNote(t(k));
                  setReplyKey(k);
                }}
              >
                <Text style={styles.noteChipText}>{t(k)}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}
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
            const info = itemInfo(item);
            const sub = (order.substitutions || []).find(
              (s: any) => s.itemIndex === index,
            );

            return (
              <View key={item.medicineId || index}>
                <View style={styles.requestedItem}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.medName}>{item.name}</Text>

                    {!!item.salt && <Text style={styles.medSalt}>{item.salt}</Text>}
                    {!!item.strength && <Text style={styles.medSalt}>{item.strength}</Text>}

                    <Text style={[styles.requestQty, rtlText]}>
                      {t("pharmacy.onlineOrderDetail.requestedQuantity")}: {item.qty}
                    </Text>

                    {!!item.replacesName && (
                      <Text style={[styles.requestQty, rtlText]}>
                        {t("pharmacy.onlineOrderDetail.patientChose", {
                          alternate: item.name,
                          original: item.replacesName,
                        })}
                      </Text>
                    )}

                    {!!item.note && (
                      <Text style={[styles.requestQty, rtlText]}>
                        {t("pharmacy.onlineOrderDetail.itemNote", { note: item.note })}
                      </Text>
                    )}

                    {!!item.lowStock && (
                      <Text style={[styles.requestQty, rtlText]}>
                        {t("pharmacy.onlineOrderDetail.partialQty", {
                          qty: item.qty,
                          required: item.requiredQty,
                        })}
                      </Text>
                    )}

                    {!!sub && (
                      <Text style={[styles.requestQty, rtlText]}>
                        → {sub.name} ({t(`substitution.${sub.status}` as any)})
                      </Text>
                    )}
                  </View>

                  {info.available ? (
                    <TouchableOpacity
                      style={styles.addRequestedBtn}
                      onPress={() => addRequestedMedicine(item)}
                    >
                      <Ionicons name="add" size={18} color="#fff" />
                      <Text style={styles.addRequestedText}>{t("common.add")}</Text>
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.outBadge}>
                      <Text style={styles.outText}>
                        {t("pharmacy.onlineOrderDetail.outOfStockBadge")}
                      </Text>
                    </View>
                  )}
                </View>

                {canSuggest && !info.available && (
                  <View style={styles.optBox}>
                    <Text style={[styles.optTitle, rtlText]}>
                      {t("substitution.outOfStockSection")}
                    </Text>

                    {skipped[index] ? (
                      <View style={styles.skipRow}>
                        <Text style={[styles.subInfo, { flex: 1 }, rtlText]}>
                          {t("substitution.skipped")}
                        </Text>
                        <TouchableOpacity
                          onPress={() => setSkipped((p) => ({ ...p, [index]: false }))}
                        >
                          <Text style={styles.undoText}>{t("substitution.undo")}</Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <>
                        <Text style={[styles.optLabel, rtlText]}>
                          {t("substitution.suggestAlternate")}
                        </Text>

                        {info.alternates.length === 0 ? (
                          <Text style={[styles.subInfo, rtlText]}>
                            {t("substitution.noAlternate")}
                          </Text>
                        ) : (
                          info.alternates.map((alt: any) => {
                            const on = picks[index]?.id === alt.id;

                            return (
                              <TouchableOpacity
                                key={alt.id}
                                style={[styles.altRow, on && styles.altRowOn]}
                                onPress={() =>
                                  setPicks((p) => ({ ...p, [index]: on ? undefined : alt }))
                                }
                              >
                                <Ionicons
                                  name={on ? "radio-button-on" : "radio-button-off"}
                                  size={20}
                                  color="#0D9488"
                                />
                                <View style={{ flex: 1, marginLeft: 10 }}>
                                  <Text style={styles.medName}>{alt.name}</Text>
                                  <Text style={styles.medSalt}>
                                    {alt.strength} • {t("pharmacy.onlineOrderDetail.stock")}: {alt.stock}
                                  </Text>
                                </View>
                                <Text style={styles.priceText}>Rs {alt.price}</Text>
                              </TouchableOpacity>
                            );
                          })
                        )}

                        <View style={styles.optActions}>
                          <TouchableOpacity
                            style={styles.optBtn}
                            onPress={() => {
                              setSkipped((p) => ({ ...p, [index]: true }));
                              setPicks((p) => ({ ...p, [index]: undefined }));
                            }}
                          >
                            <Text style={styles.optBtnText}>
                              {t("substitution.proceedWithout")}
                            </Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={styles.optBtn}
                            onPress={() => callNumber(order.patientPhone)}
                          >
                            <Ionicons name="call" size={16} color="#0D9488" />
                            <Text style={styles.optBtnText}>
                              {t("substitution.callPatient")}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </>
                    )}
                  </View>
                )}
              </View>
            );
          })
        )}

        {canSuggest && Object.values(picks).some(Boolean) && (
          <TouchableOpacity
            style={styles.sendBtn}
            onPress={sendToPatient}
            disabled={saving}
          >
            <Ionicons name="send" size={18} color="#fff" />
            <Text style={styles.sendBtnText}>{t("substitution.sendToPatient")}</Text>
          </TouchableOpacity>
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
  chipRow: { marginTop: 10, gap: 8 },
  noteChip: {
    backgroundColor: "#CCFBF1",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  noteChipText: { color: "#0F766E", fontSize: 12, fontWeight: "600" },
  replyInput: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 8,
    color: "#0F172A",
    backgroundColor: "#F8FAFC",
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
  waitCard: { borderWidth: 1.5, borderColor: "#FDBA74", backgroundColor: "#FFF7ED" },
  optBox: {
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    padding: 12,
    marginTop: 10,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  optTitle: { fontWeight: "800", color: "#B45309", marginBottom: 8 },
  optLabel: { fontWeight: "700", color: "#0F172A", marginBottom: 6 },
  altRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    padding: 10,
    marginBottom: 8,
  },
  altRowOn: { borderColor: "#0D9488", backgroundColor: "#F0FDFA" },
  optActions: { flexDirection: "row", gap: 8, marginTop: 6 },
  optBtn: {
    flex: 1,
    flexDirection: "row",
    gap: 6,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "#0D9488",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 6,
  },
  optBtnText: { color: "#0D9488", fontWeight: "800", fontSize: 12, textAlign: "center" },
  skipRow: { flexDirection: "row", alignItems: "center" },
  undoText: { color: "#0D9488", fontWeight: "800" },
  sendBtn: {
    marginTop: 14,
    height: 48,
    borderRadius: 12,
    backgroundColor: "#EA580C",
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  sendBtnText: { color: "#fff", fontWeight: "800" },
  callPatientBtn: {
    marginTop: 12,
    height: 46,
    borderRadius: 12,
    backgroundColor: "#16A34A",
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  callPatientText: { color: "#fff", fontWeight: "800" },
  cancelNoReplyBtn: {
    marginTop: 10,
    height: 46,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#DC2626",
    justifyContent: "center",
    alignItems: "center",
  },
  cancelNoReplyText: { color: "#DC2626", fontWeight: "800" },
});

