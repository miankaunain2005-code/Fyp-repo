import { db } from "@/src/config/firebaseConfig";
import { doc, getDoc } from "firebase/firestore";

// Lab ki contact info `settings/hospital` document me rehti hai
// (wohi document jis se lab report ka header banta hai).
export type LabInfo = {
    name: string;
    phone: string;
    phone2: string;
    whatsapp: string;
    email: string;
    address: string;
    timings: string;
    sampleInfo: string;
};

export const DEFAULT_LAB: LabInfo = {
    name: "MediCare AI Laboratory",
    phone: "",
    phone2: "",
    whatsapp: "",
    email: "",
    address: "",
    timings: "Mon - Sat: 8:00 AM - 9:00 PM",
    sampleInfo: "",
};

export const mergeLab = (data: any): LabInfo => ({
    ...DEFAULT_LAB,
    ...Object.fromEntries(
        Object.entries(data || {}).filter(([k, v]) => k in DEFAULT_LAB && typeof v === "string" && v.trim()),
    ),
});

export const getLabInfo = async (): Promise<LabInfo> => {
    try {
        const snap = await getDoc(doc(db, "settings", "hospital"));
        return mergeLab(snap.exists() ? snap.data() : null);
    } catch (e) {
        console.log("LAB INFO ERROR:", e);
        return DEFAULT_LAB;
    }
};