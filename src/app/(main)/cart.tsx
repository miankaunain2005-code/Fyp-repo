
import BackButton from "@/src/components/BackButton";
import { db } from "@/src/config/firebaseConfig";
import { COLORS, RADIUS } from "@/src/constants/theme";
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { useFocusEffect } from "@react-navigation/native";
import { router } from "expo-router";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  updateDoc,
  where,
} from "firebase/firestore";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

export default function CartScreen() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const { isUrdu } = useLanguage();

  const textDirection = isUrdu
    ? { writingDirection: "rtl" as const, textAlign: "right" as const }
    : {};

  const [cart, setCart] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchCart = async () => {
    try {
      const q = query(collection(db, "cart"), where("userId", "==", user?.uid));
      const snap = await getDocs(q);

      const data = snap.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

      setCart(
        data.map((item: any) => ({
          ...item,
          quantity: item.quantity || 1,
        })),
      );
    } catch (e) {
      console.log(e);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchCart();
    }, []),
  );

  const increaseQty = async (
    id: string,
    currentQty: number,
    maxQty?: number,
  ) => {
    const newQty = currentQty + 1;

    setCart((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, quantity: newQty } : item,
      ),
    );

    try {
      await updateDoc(doc(db, "cart", id), { quantity: newQty });
    } catch (error) {
      console.log(error);
    }
  };

  const decreaseQty = async (id: string, currentQty: number) => {
    if (currentQty <= 1) return;

    const newQty = currentQty - 1;

    setCart((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, quantity: newQty } : item,
      ),
    );

    try {
      await updateDoc(doc(db, "cart", id), { quantity: newQty });
    } catch (error) {
      console.log(error);
    }
  };

  const removeItem = async (id: string) => {
    try {
      await deleteDoc(doc(db, "cart", id));
      setCart((prev) => prev.filter((item) => item.id !== id));
    } catch (error) {
      console.log(error);
    }
  };

  const total = cart.reduce(
    (sum, item) => sum + Number(item.price) * item.quantity,
    0,
  );

  const handleQtyInputChange = (id: string, text: string) => {
    const numeric = text.replace(/[^0-9]/g, "");

    setCart((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, quantity: numeric } : item,
      ),
    );
  };

  const commitQty = async (id: string, rawValue: any, maxQty?: number) => {
    let qty = parseInt(String(rawValue), 10);

    if (isNaN(qty) || qty < 1) {
      qty = 1;
    }

    if (maxQty && qty > maxQty) {
      Alert.alert(
        t("cart.limitReached"),
        t("cart.prescribedLimit").replace("{maxQty}", String(maxQty)),
      );
      qty = maxQty;
    }

    setCart((prev) =>
      prev.map((item) => (item.id === id ? { ...item, quantity: qty } : item)),
    );

    try {
      await updateDoc(doc(db, "cart", id), { quantity: qty });
    } catch (error) {
      console.log(error);
    }
  };

  const renderItem = ({ item }: any) => (
    <View style={styles.card}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.name, textDirection]}>{item.name}</Text>
        <Text style={[styles.salt, textDirection]}>{item.salt}</Text>
        <Text style={styles.price}>
          Rs {item.price * item.quantity}
        </Text>
      </View>

      <View style={styles.right}>
        <View style={styles.qtyInputContainer}>
          <Text style={[styles.qtyInputLabel, textDirection]}>
            {t("cart.quantity")}
          </Text>

          <TextInput
            keyboardType="number-pad"
            value={String(item.quantity)}
            onChangeText={(text) => handleQtyInputChange(item.id, text)}
            onEndEditing={() =>
              commitQty(item.id, item.quantity, item.maxQuantity)
            }
            style={styles.qtyInput}
          />

          {item.maxQuantity ? (
            <Text style={styles.maxQtyHint}>
              {t("cart.max")}: {item.maxQuantity}
            </Text>
          ) : null}
        </View>

        <TouchableOpacity
          style={styles.removeBtn}
          onPress={() => removeItem(item.id)}
        >
          <Text style={{ color: "#fff", fontWeight: "700" }}>
            {t("cart.remove")}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#0D9488" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <BackButton />
        <Text style={[styles.headerTitle, textDirection]}>
          🛒 {t("cart.title")}
        </Text>
      </View>

      {cart.length === 0 ? (
        <View style={styles.center}>
          <Text style={[styles.emptyText, textDirection]}>
            {t("cart.empty")}
          </Text>
        </View>
      ) : (
        <>
          <FlatList
            data={cart}
            renderItem={renderItem}
            keyExtractor={(item) => item.id}
          />

          <View style={styles.totalBox}>
            <Text style={[styles.totalLabel, textDirection]}>
              {t("cart.total")}
            </Text>

            <Text style={styles.totalAmount}>
              Rs {total}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.checkoutBtn}
            onPress={() => router.push("/(main)/checkout")}
          >
            <Text style={{ color: "#fff", fontSize: 18, fontWeight: "700" }}>
              {t("cart.checkout")}
            </Text>
          </TouchableOpacity>
        </>
      )}

      <View style={{ height: 120 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },

  header: {
    backgroundColor: "#0D9488",
    paddingTop: 55,
    gap: 10,
    paddingBottom: 25,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },

  headerTitle: {
    color: "#fff",
    fontSize: 22,
    fontWeight: "700",
  },

  headerSub: {
    color: "#DBEAFE",
    marginTop: 4,
  },

  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 15,
    margin: 10,
    flexDirection: "row",
    justifyContent: "space-between",
  },

  name: { fontSize: 18, fontWeight: "700" },
  salt: { color: "#666", marginTop: 5 },
  price: { marginTop: 8, color: "#0D9488", fontWeight: "700" },

  limitText: {
    marginTop: 4,
    color: "#F59E0B",
    fontSize: 12,
    fontWeight: "600",
  },

  right: { alignItems: "center" },

  qtyContainer: { flexDirection: "row", alignItems: "center" },

  qtyBtn: {
    width: 35,
    height: 35,
    backgroundColor: "#0D9488",
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 8,
  },

  qtyText: { color: COLORS.surface, fontSize: 20, fontWeight: "700" },
  qtyValue: { marginHorizontal: 12, fontSize: 18, fontWeight: "700" },

  removeBtn: {
    marginTop: 10,
    backgroundColor: "#EF4444",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },

  totalBox: {
    padding: 18,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 10,
  },

  totalLabel: { fontSize: 18, fontWeight: "700" },

  totalAmount: {
    fontSize: 22,
    fontWeight: "800",
    color: "#2563EB",
  },

  checkoutBtn: {
    backgroundColor: "#22C55E",
    padding: 16,
    borderRadius: 15,
    alignItems: "center",
    marginTop: 15,
    marginBottom: 80,
  },

  center: { flex: 1, justifyContent: "center", alignItems: "center" },

  emptyText: { fontSize: 20, fontWeight: "700" },

  qtyInputContainer: {
    alignItems: "center",
  },

  qtyInputLabel: {
    fontSize: 11,
    color: "#94A3B8",
    marginBottom: 4,
  },

  qtyInput: {
    width: 60,
    height: 42,
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 8,
    textAlign: "center",
    fontSize: 16,
    fontWeight: "700",
    backgroundColor: "#F8FAFC",
  },

  maxQtyHint: {
    fontSize: 10,
    color: "#F59E0B",
    marginTop: 4,
  },
});
