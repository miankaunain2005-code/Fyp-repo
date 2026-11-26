import { db } from "@/src/config/firebaseConfig";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";

export type NotifInput = {
    toRole?: string;
    toUid?: string;
    title: string;
    body: string;
    refType?: string;  // appointment | order | prescription | labOrder
    refId?: string;
    cat?: "payment" | "general";
    patientName?: string;
    patientId?: string;
    phone?: string;
    // Snapshot: amount, txnId, method, sender, result, reason, doneBy ...
    extra?: Record<string, any>;
};

const PAY_RE = /payment|cash|bill|fee|pay online|paid/i;

export const isPaymentNotif = (n: any) => {
    if (n?.type === "payment" || n?.cat === "payment") return true;
    if (n?.cat === "general") return false;
    return n?.type === "info" && PAY_RE.test(`${n.title || ""} ${n.body || ""}`);
};

export const infoNotif = (n: NotifInput, fromUid: string) => ({
    ...(n.extra || {}),
    toRole: n.toRole || "",
    toUid: n.toUid || "",
    type: "info",
    cat: n.cat || (PAY_RE.test(`${n.title} ${n.body}`) ? "payment" : "general"),
    title: n.title,
    body: n.body,
    refType: n.refType || "",
    refId: n.refId || "",
    patientName: n.patientName || "",
    patientId: n.patientId || "",
    phone: n.phone || "",
    fromUid,
    status: "new",
    createdAt: serverTimestamp(),
});

export const notify = async (n: NotifInput, fromUid: string) => {
    if (!n.toRole && !n.toUid) return;
    try {
        await addDoc(collection(db, "notifications"), infoNotif(n, fromUid));
    } catch (e) {
        console.log("NOTIFY:", e);
    }
};

export const roleLabel = (r?: string) =>
    ({ reception: "Reception", pharmacy: "Pharmacy", lab: "Lab", admin: "Admin", doctor: "Doctor", patient: "Patient" } as any)[r || ""] || "Staff";

export const patientOf = (n: any) => {
    let name = n?.patientName || "";
    if (!name && n?.type === "payment") name = String(n?.body || "").split(" • ")[0];
    return [name, n?.patientId, n?.phone].filter(Boolean).join(" • ");
};

// Notification ki apni halat (jab bani thi / jab verify hui). Linked record ki abhi ki halat se alag.
export const notifKind = (n: any): "paid" | "rejected" | "pending" | "info" => {
    const title = String(n?.title || "");
    if (n?.result === "Rejected" || /reject/i.test(title)) return "rejected";
    if (n?.result === "Paid" || /verify|paid|cash receive|deliver/i.test(title)) return "paid";
    if (n?.type === "payment" && n?.status === "new") return "pending";
    return "info";
};

export type Route = { pathname: string; params?: Record<string, string> };

// Asal screen jahan ye notification le jati hai
export const routeFor = (n: any, role?: string): Route | null => {
    const t = n?.refType;
    const id = String(n?.refId || "");
    if (!t) return null;
    switch (role) {
        case "patient":
            if (t === "order" && id) return { pathname: "/(main)/order-success", params: { orderId: id } };
            if (t === "appointment") return { pathname: "/(main)/my-appointments" };
            if (t === "prescription" && id) return { pathname: "/(main)/prescription-details", params: { prescriptionId: id } };
            if (t === "labOrder" && id) return { pathname: "/(main)/lab-report-details", params: { orderId: id } };
            return null;
        case "pharmacy":
            if (t === "order" && id) return { pathname: "/(pharmacy)/online-order-detail", params: { orderId: id } };
            return null;
        case "lab":
            if (t === "labOrder" && id) return { pathname: "/(lab)/order-detail", params: { orderId: id } };
            return null;
        case "reception":
            if (t === "appointment") return { pathname: "/(reception)/appointments" };
            return null;
        case "doctor":
            if (t === "labOrder" && id) return { pathname: "/(doctor)/lab-report-view", params: { orderId: id } };
            if (t === "prescription" && id) return { pathname: "/(doctor)/prescription-view", params: { prescriptionId: id } };
            return { pathname: "/(doctor)" };
    }
    return null;
};