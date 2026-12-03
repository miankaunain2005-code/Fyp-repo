
import DocActions from "@/src/components/DocActions";
import { useLanguage } from "@/src/context/LanguageContext";
import { useTranslation } from "@/src/hooks/useTranslation";
import { slipHtml } from "@/src/utils/docExport";
import React from "react";
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

export default function SlipPopup({ visible, data, onClose }: any) {
  const { t } = useTranslation();
  const { isUrdu } = useLanguage();

  const textDirection = isUrdu
    ? {
      writingDirection: "rtl" as const,
      textAlign: "right" as const,
    }
    : {
      writingDirection: "ltr" as const,
      textAlign: "left" as const,
    };

  const rowDirection = isUrdu ? "row-reverse" as const : "row" as const;

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View
            style={[
              styles.titleRow,
              { flexDirection: rowDirection },
            ]}
          >
            <Text style={[styles.title, textDirection]}>
              🏥 {t("slip.title")}
            </Text>

            <DocActions
              tone="dark"
              disabled={!data}
              title={`${t("slip.title")} ${data?.token || ""}`.trim()}
              build={() => slipHtml(data)}
            />
          </View>

          <Text style={styles.token}>
            {t("slip.token")}: {data?.token}
          </Text>

          <Text style={styles.patientId}>
            {t("slip.patientId")}: {data?.patientId}
          </Text>

          <View style={styles.details}>
            <Text style={[styles.detailText, textDirection]}>
              {t("slip.name")}: {data?.name}
            </Text>

            <Text style={[styles.detailText, textDirection]}>
              {t("slip.age")}: {data?.age}
            </Text>

            <Text style={[styles.detailText, textDirection]}>
              {t("slip.dob")}: {data?.DOB}
            </Text>

            <Text style={[styles.detailText, textDirection]}>
              {t("slip.gender")}: {data?.gender}
            </Text>

            <Text style={[styles.detailText, textDirection]}>
              {t("slip.phone")}: {data?.phone}
            </Text>

            <Text style={[styles.detailText, textDirection]}>
              {t("slip.doctor")}: {data?.doctorName}
            </Text>

            {data?.fee ? (
              <Text style={[styles.detailText, textDirection]}>
                {t("slip.fee")}: Rs {data.fee} • {data.paymentStatus}
              </Text>
            ) : null}
          </View>

          {data?.activationCode ? (
            <View style={styles.codeBox}>
              <Text style={[styles.codeLabel, textDirection]}>
                {t("slip.activationCode")}
              </Text>

              <Text style={styles.codeValue}>
                {data.activationCode}
              </Text>

              <Text style={[styles.codeHint, textDirection]}>
                {t("slip.activationHint")}
              </Text>
            </View>
          ) : null}

          <Text style={[styles.symptoms, textDirection]}>
            {t("slip.symptoms")}: {data?.symptoms || "-"}
          </Text>

          <Text style={styles.time}>
            📅 {data?.date} | 🕒 {data?.time}
          </Text>

          <TouchableOpacity
            style={styles.btn}
            onPress={onClose}
          >
            <Text style={styles.btnText}>
              {t("slip.close")}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  card: {
    width: "85%",
    backgroundColor: "#fff",
    padding: 20,
    borderRadius: 20,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    flex: 1,
  },
  token: {
    fontSize: 18,
    fontWeight: "700",
    color: "#2563EB",
    writingDirection: "ltr",
    textAlign: "left",
  },
  patientId: {
    fontSize: 16,
    fontWeight: "700",
    color: "#16A34A",
    marginTop: 6,
    marginBottom: 6,
    writingDirection: "ltr",
    textAlign: "left",
  },
  details: {
    gap: 7,
    marginTop: 5,
  },
  detailText: {
    fontSize: 14,
    color: "#334155",
  },
  symptoms: {
    marginTop: 10,
    color: "#334155",
  },
  time: {
    marginTop: 10,
    color: "#555",
    writingDirection: "ltr",
    textAlign: "left",
  },
  btn: {
    marginTop: 15,
    backgroundColor: "#2563EB",
    padding: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  btnText: {
    color: "#fff",
    fontWeight: "700",
  },
  codeBox: {
    marginTop: 12,
    backgroundColor: "#ECFDF5",
    borderRadius: 12,
    padding: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#A7F3D0",
  },
  codeLabel: {
    color: "#065F46",
    fontWeight: "700",
    fontSize: 12,
  },
  codeValue: {
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: 6,
    color: "#047857",
    marginVertical: 4,
    writingDirection: "ltr",
  },
  codeHint: {
    color: "#065F46",
    fontSize: 11,
    textAlign: "center",
  },
});
