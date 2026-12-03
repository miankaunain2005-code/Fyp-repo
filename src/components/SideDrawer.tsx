
import { useAuth } from "@/src/context/AuthContext";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";
import {
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

type MenuItem = {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
};

type Props = {
  visible: boolean;
  onClose: () => void;
  name: string;
  roleLabel: string;
  accentColor?: string;
  menuItems: MenuItem[];
};

export default function SideDrawer({
  visible,
  onClose,
  name,
  roleLabel,
  accentColor = "#0D9488",
  menuItems,
}: Props) {
  const { logout } = useAuth();
  const { t } = useTranslation();
  const { isUrdu } = useLanguage();

  const textDirection = isUrdu
    ? { writingDirection: "rtl" as const, textAlign: "right" as const }
    : {};

  const rowDirection = isUrdu ? "row-reverse" as const : "row" as const;

  const translateMenuLabel = (label: string) => {
    const labels: Record<string, string> = {
      "My Profile": t("sideDrawer.myProfile"),
      "Prescription History": t("sideDrawer.prescriptionHistory"),
      "My Bills & Orders": t("sideDrawer.myBills"),
      "My Online Orders": t("sideDrawer.myOnlineOrders"),
      "Pharmacy Info": t("sideDrawer.pharmacyInfo"),
      "Lab Info": t("sideDrawer.labInfo"),
      "My Cart": t("sideDrawer.myCart"),
      "Lab Tests & Prices": t("sideDrawer.labTests"),
    };

    return labels[label] || label;
  };

  const translatedRole =
    roleLabel.toLowerCase() === "patient"
      ? t("sideDrawer.patient")
      : roleLabel.toLowerCase() === "doctor"
        ? t("sideDrawer.doctor")
        : roleLabel.toLowerCase() === "pharmacy"
          ? t("sideDrawer.pharmacy")
          : roleLabel;

  const handleLogout = () => {
    onClose();
    setTimeout(() => {
      Alert.alert(t("sideDrawer.logout"), t("sideDrawer.confirmLogout"), [
        { text: t("sideDrawer.cancel"), style: "cancel" },
        {
          text: t("sideDrawer.logout"),
          style: "destructive",
          onPress: async () => {
            await logout();
            router.replace("/(auth)/login");
          },
        },
      ]);
    }, 300);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.overlay} onPress={onClose} />

      <View
        style={[
          styles.drawer,
        ]}
      >
        <View style={[styles.profileSection, { backgroundColor: accentColor }]}>
          <View style={styles.avatar}>
            <Ionicons name="person" size={38} color={accentColor} />
          </View>

          <Text style={[styles.name, textDirection]} numberOfLines={1}>
            {name}
          </Text>

          <View style={styles.roleBadge}>
            <Text style={[styles.roleText, textDirection]}>
              {translatedRole}
            </Text>
          </View>
        </View>

        <View style={styles.menuList}>
          {menuItems.map((item, index) => (
            <TouchableOpacity
              key={index}
              style={[
                styles.menuItem,
                { flexDirection: rowDirection },
              ]}
              onPress={() => {
                onClose();
                setTimeout(item.onPress, 200);
              }}
            >
              <Ionicons name={item.icon} size={22} color="#475569" />

              <Text
                style={[
                  styles.menuLabel,
                  textDirection,
                  {
                    marginLeft: isUrdu ? 0 : 15,
                    marginRight: isUrdu ? 15 : 0,
                  },
                ]}
              >
                {translateMenuLabel(item.label)}
              </Text>

              <Ionicons
                name={isUrdu ? "chevron-back" : "chevron-forward"}
                size={18}
                color="#CBD5E1"
              />
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          style={[
            styles.logoutBtn,
            { flexDirection: rowDirection },
          ]}
          onPress={handleLogout}
        >
          <Ionicons
            name="log-out-outline"
            size={22}
            color="#fff"
            style={isUrdu ? { transform: [{ scaleX: -1 }] } : undefined}
          />

          <Text
            style={[
              styles.logoutText,
              textDirection,
              {
                marginLeft: isUrdu ? 0 : 8,
                marginRight: isUrdu ? 8 : 0,
              },
            ]}
          >
            {t("sideDrawer.logout")}
          </Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  drawer: {
    position: "absolute",
    right: 0,
    top: 0,
    bottom: 0,
    width: "76%",
    backgroundColor: "#fff",
    elevation: 10,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 10,
  },
  profileSection: {
    paddingTop: 70,
    paddingBottom: 25,
    paddingHorizontal: 20,
    alignItems: "center",
    borderBottomLeftRadius: 25,
  },
  avatar: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: "#fff",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  name: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
    maxWidth: "100%",
  },
  roleBadge: {
    marginTop: 8,
    backgroundColor: "rgba(255,255,255,0.25)",
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 20,
  },
  roleText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  menuList: {
    paddingTop: 15,
    paddingHorizontal: 10,
    flex: 1,
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 15,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  menuLabel: {
    flex: 1,
    marginLeft: 15,
    fontSize: 15,
    fontWeight: "600",
    color: "#334155",
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EF4444",
    margin: 15,
    marginBottom: 30,
    paddingVertical: 14,
    borderRadius: 12,
  },
  logoutText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 16,
    marginLeft: 8,
  },
});
