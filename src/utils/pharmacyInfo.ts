import { db } from "@/src/config/firebaseConfig";
import { appText, appTranslate } from "@/src/utils/appLanguage";
import { doc, getDoc } from "firebase/firestore";
import { Alert, Linking } from "react-native";

export type PharmacyInfo = {
    name: string;
    phone: string;
    phone2: string;
    whatsapp: string;
    email: string;
    address: string;
    timings: string;
};

export const DEFAULT_PHARMACY: PharmacyInfo = {
    name: "MediCare AI Pharmacy",
    phone: "03001234567",
    phone2: "",
    whatsapp: "",
    email: "",
    address: "",
    timings: "Mon - Sat: 9:00 AM - 10:00 PM",
};

export const mergePharmacy = (data: any): PharmacyInfo => ({
    ...DEFAULT_PHARMACY,
    ...Object.fromEntries(
        Object.entries(data || {}).filter(([, v]) => typeof v === "string" && v.trim()),
    ),
});

export const getPharmacyInfo = async (): Promise<PharmacyInfo> => {
    try {
        const snap = await getDoc(doc(db, "settings", "pharmacy"));
        return mergePharmacy(snap.exists() ? snap.data() : null);
    } catch (e) {
        console.log("PHARMACY INFO ERROR:", e);
        return DEFAULT_PHARMACY;
    }
};

const clean = (n: string) => (n || "").replace(/[^\d+]/g, "");

const intl = (n: string) => {
    const c = clean(n);

    if (c.startsWith("+")) return c.slice(1);
    if (c.startsWith("0")) return "92" + c.slice(1);

    return c;
};

const safeOpen = async (url: string, failTitle: string, failMsg: string) => {
    try {
        await Linking.openURL(url);
    } catch {
        Alert.alert(failTitle, failMsg);
    }
};
export const callNumber = (number?: string) => {
    const n = clean(number || "");

    if (!n) {
        Alert.alert(
            appTranslate("pharmacyInfo.notAvailable"),
            appTranslate("pharmacyInfo.phoneNotAvailable"),
        );
        return;
    }

    safeOpen(
        `tel:${n}`,
        appTranslate("pharmacyInfo.cannotOpenDialer"),
        appTranslate("pharmacyInfo.dialManually").replace("{number}", n),
    );
};

export const openWhatsApp = (number?: string) => {
    const n = intl(number || "");

    if (!n) return;

    safeOpen(
        `https://wa.me/${n}`,
        "WhatsApp",
        appTranslate("pharmacyInfo.whatsappCouldNotOpen"),
    );
};

export const sendEmail = (email?: string) => {
    if (!email) return;

    safeOpen(
        `mailto:${email}`,
        appTranslate("pharmacyInfo.email"),
        appTranslate("pharmacyInfo.emailManually").replace("{email}", email),
    );
};

export const openMap = (address?: string) => {
    if (!address) return;

    safeOpen(
        `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`,
        appTranslate("pharmacyInfo.map"),
        appTranslate("pharmacyInfo.mapCouldNotOpen"),
    );
};

export const orderTotal = (o: any) =>
    Number(o?.dispensedTotal ?? o?.requestedTotal ?? o?.total ?? 0);

export const orderTotalLabel = (o: any) =>
    o?.dispensedTotal != null
        ? appTranslate("pharmacyInfo.finalAmount")
        : appTranslate("pharmacyInfo.estimatedAmount");

export const STATUS_STYLE: Record<
    string,
    { bg: string; fg: string; icon: string; note: string }
> = {
    Placed: {
        bg: "#FEF3C7",
        fg: "#92400E",
        icon: "time-outline",
        note: "Waiting for pharmacy confirmation.",
    },

    Processing: {
        bg: "#DBEAFE",
        fg: "#1E40AF",
        icon: "construct-outline",
        note: "Pharmacy is preparing your medicines.",
    },
    Dispensed: {
        bg: "#CCFBF1",
        fg: "#0F766E",
        icon: "bag-check-outline",
        note: "Medicines packed. Final bill is ready.",
    },
    Delivered: {
        bg: "#DCFCE7",
        fg: "#166534",
        icon: "checkmark-done-outline",
        note: "Order delivered.",
    },
    Cancelled: {
        bg: "#FEE2E2",
        fg: "#991B1B",
        icon: "close-circle-outline",
        note: "Order was cancelled.",
    },
    "Awaiting Patient": {
        bg: "#FFEDD5",
        fg: "#C2410C",
        icon: "alert-circle-outline",
        note: "Waiting for the patient's approval of an alternate medicine.",
    },
};

export const orderStatusLabel = (status: string) => {
    switch (status) {
        case "Placed":
            return appText("Placed", "موصول");
        case "Processing":
            return appText("Processing", "تیاری جاری ہے");
        case "Dispensed":
            return appText("Dispensed", "ادویات تیار ہیں");
        case "Delivered":
            return appText("Delivered", "ڈیلیور ہو گیا");
        case "Cancelled":
            return appText("Cancelled", "منسوخ");
        case "Awaiting Patient":
            return appText("Awaiting Patient", "مریض کے جواب کا انتظار");
        default:
            return status;
    }
};

export const orderStatusNote = (status: string) => {
    switch (status) {
        case "Placed":
            return appText(
                "Waiting for pharmacy confirmation.",
                "فارمیسی کی تصدیق کا انتظار ہے۔",
            );
        case "Processing":
            return appText(
                "Pharmacy is preparing your medicines.",
                "فارمیسی آپ کی ادویات تیار کر رہی ہے۔",
            );
        case "Dispensed":
            return appText(
                "Medicines packed. Final bill is ready.",
                "ادویات پیک کر دی گئی ہیں۔ حتمی بل تیار ہے۔",
            );
        case "Delivered":
            return appText("Order delivered.", "آرڈر ڈیلیور ہو گیا ہے۔");
        case "Cancelled":
            return appText("Order was cancelled.", "آرڈر منسوخ کر دیا گیا تھا۔");
        default:
            return "";
    }
};

export const fmtDate = (ts: any) => {
    try {
        const d = ts?.toDate ? ts.toDate() : null;
        return d ? d.toLocaleString() : "";
    } catch {
        return "";
    }
};