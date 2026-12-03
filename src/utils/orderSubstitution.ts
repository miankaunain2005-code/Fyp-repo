import { db } from "@/src/config/firebaseConfig";
import { notify } from "@/src/utils/notificationService";
import { doc, serverTimestamp, updateDoc } from "firebase/firestore";

export type SubStatus = "pending" | "approved" | "declined";

export type Substitution = {
    itemIndex: number;
    originalName: string;
    originalMedicineId: string;
    medicineId: string;
    name: string;
    salt: string;
    strength: string;
    price: number;
    qty: number;
    status: SubStatus;
};

type By = { uid: string; name?: string };

export const CANCELLABLE = ["Placed", "Processing", "Awaiting Patient"];

export const orderShortId = (id: string) => String(id || "").slice(0, 8).toUpperCase();

const who = (o: any) => ({
    patientName: o.patientName || "",
    patientId: o.patientId || "",
    phone: o.patientPhone || "",
});

// Patient ke liye naya total: original dawai ki jagah alternate (declined ho to sirf hat jati hai)
export const substitutionTotal = (order: any) => {
    const subs: Substitution[] = order?.substitutions || [];
    const replaced = new Set(subs.map((s) => s.itemIndex));

    const base = (order?.items || []).reduce(
        (sum: number, it: any, i: number) =>
            replaced.has(i)
                ? sum
                : sum + Number(it.requestedPrice || it.price || 0) * Number(it.qty || 1),
        0,
    );

    const alt = subs
        .filter((s) => s.status !== "declined")
        .reduce((sum, s) => sum + Number(s.price) * Number(s.qty), 0);

    return base + alt;
};

// Pharmacy -> patient
export async function sendSubstitutions(
    order: any,
    subs: Omit<Substitution, "status">[],
    unavailable: string[],
    by: By,
    note?: string,
    noteKey?: string,
) {
    await updateDoc(doc(db, "orders", order.id), {
        status: "Awaiting Patient",
        substitutions: subs.map((s) => ({ ...s, status: "pending" })),
        unavailableItems: unavailable,
        awaitingSince: serverTimestamp(),
        awaitingBy: by.uid,
        // Pharmacist ka patient ke liye note (optional)
        pharmacyNote: String(note || "").trim(),
        // Chip se bana note ho to key bhi, taake patient apni zaban mein dekhe
        pharmacyNoteKey: noteKey || "",
    });

    if (order.userId) {
        await notify(
            {
                toUid: order.userId,
                titleKey: "substitution.notifRequestTitle",
                bodyKey: "substitution.notifRequestBody",
                params: { order: orderShortId(order.id), count: subs.length },
                refType: "order",
                refId: order.id,
                cat: "general",
                ...who(order),
            },
            by.uid,
        );
    }
}

// Patient: ek alternate approve / decline
export async function respondSubstitution(
    order: any,
    itemIndex: number,
    approve: boolean,
    uid: string,
) {
    if (order.status !== "Awaiting Patient") return;

    const subs: Substitution[] = (order.substitutions || []).map((s: Substitution) =>
        s.itemIndex === itemIndex
            ? { ...s, status: approve ? "approved" : "declined" }
            : s,
    );

    const target = subs.find((s) => s.itemIndex === itemIndex)!;
    const stillPending = subs.some((s) => s.status === "pending");

    await updateDoc(doc(db, "orders", order.id), {
        substitutions: subs,
        ...(stillPending
            ? {}
            : { status: "Processing", resolvedAt: serverTimestamp() }),
    });

    await notify(
        {
            toRole: "pharmacy",
            titleKey: approve
                ? "substitution.notifApprovedTitle"
                : "substitution.notifDeclinedTitle",
            bodyKey: approve
                ? "substitution.notifApprovedBody"
                : "substitution.notifDeclinedBody",
            params: {
                order: orderShortId(order.id),
                original: target.originalName,
                alternate: target.name,
            },
            refType: "order",
            refId: order.id,
            cat: "general",
            ...who(order),
        },
        uid,
    );
}

// Patient poora order cancel kare
export async function patientCancelOrder(order: any, uid: string) {
    if (!CANCELLABLE.includes(order.status)) return;

    await updateDoc(doc(db, "orders", order.id), {
        status: "Cancelled",
        cancelledAt: serverTimestamp(),
        cancelledBy: "patient",
    });

    await notify(
        {
            toRole: "pharmacy",
            titleKey: "substitution.notifCancelledByPatientTitle",
            bodyKey: "substitution.notifCancelledByPatientBody",
            params: { order: orderShortId(order.id) },
            refType: "order",
            refId: order.id,
            cat: "general",
            ...who(order),
        },
        uid,
    );
}

// Pharmacist: patient ne jawab nahi diya aur call bhi nahi uthayi
export async function pharmacistCancelOrder(order: any, by: By) {
    await updateDoc(doc(db, "orders", order.id), {
        status: "Cancelled",
        cancelledAt: serverTimestamp(),
        cancelledBy: "pharmacy",
        cancelReason: "no_response",
    });

    if (order.userId) {
        await notify(
            {
                toUid: order.userId,
                titleKey: "substitution.notifCancelledByPharmacyTitle",
                bodyKey: "substitution.notifCancelledByPharmacyBody",
                params: { order: orderShortId(order.id) },
                refType: "order",
                refId: order.id,
                cat: "general",
                ...who(order),
            },
            by.uid,
        );
    }
}
