import { db } from "@/src/config/firebaseConfig";
import { appTranslate } from "@/src/utils/appLanguage";
import { infoNotif, notify, roleLabel } from "@/src/utils/notificationService";
import { normalizeTid } from "@/src/utils/paymentService";
import {
    collection, deleteDoc, doc, serverTimestamp, updateDoc, writeBatch,
} from "firebase/firestore";

export const orderAmount = (o: any) =>
    Number(o?.paymentAmount ?? o?.dispensedTotal ?? o?.requestedTotal ?? o?.total ?? 0);

export const ORDER_PAY_STYLE: Record<string, { bg: string; fg: string; label: string }> = {
    Unpaid: { bg: "#FEF3C7", fg: "#B45309", label: "Cash on Delivery" },
    "Awaiting Bill": { bg: "#E0E7FF", fg: "#4338CA", label: "Online - pay after bill" },
    "Payment Due": { bg: "#FFEDD5", fg: "#C2410C", label: "Payment Due" },
    "Pending Verification": { bg: "#DBEAFE", fg: "#1D4ED8", label: "Verifying" },
    Paid: { bg: "#DCFCE7", fg: "#15803D", label: "Paid" },
    Rejected: { bg: "#FEE2E2", fg: "#B91C1C", label: "Payment Rejected" },
};

const paymentLabel = (status: string) => {
    switch (status) {
        case "Unpaid":
            return appTranslate("payment.cashOnDelivery");
        case "Awaiting Bill":
            return appTranslate("payment.onlineAfterBill");
        case "Payment Due":
            return appTranslate("payment.paymentDue");
        case "Pending Verification":
            return appTranslate("payment.verifying");
        case "Paid":
            return appTranslate("payment.paidStatus");
        case "Rejected":
            return appTranslate("payment.paymentRejected");
        default:
            return appTranslate("payment.cashOnDelivery");
    }
};

export const orderPayLabel = (o: any) => {
    if (!o?.paymentMethod) return null;

    const style = ORDER_PAY_STYLE[o.paymentStatus] || ORDER_PAY_STYLE.Unpaid;

    return {
        ...style,
        label: paymentLabel(o.paymentStatus),
    };
};

export const canPayOnline = (o: any) =>
    o?.paymentMethod === "online" &&
    (o?.paymentStatus === "Payment Due" || o?.paymentStatus === "Rejected") &&
    o?.status !== "Cancelled";

export const dispensePaymentPatch = (order: any, total: number) => {
    if (!order?.paymentMethod) return {};

    const patch: any = { paymentAmount: Number(total) };

    if (
        order.paymentMethod === "online" &&
        (!order.paymentStatus || order.paymentStatus === "Awaiting Bill")
    ) {
        patch.paymentStatus = "Payment Due";
    }

    return patch;
};

export async function submitPaymentForOrder(

    order: any,
    pay: { tid: string; sender: string; method: string },
    fromUid: string,
) {
    const tid = normalizeTid(pay.tid);
    const amount = orderAmount(order);
    const batch = writeBatch(db);

    batch.set(doc(db, "paymentTxns", tid), {
        kind: "order",
        refId: order.id,
        userId: fromUid,
        createdAt: serverTimestamp(),
    });

    batch.set(doc(collection(db, "notifications")), {
        toRole: "pharmacy",
        type: "payment",
        refType: "order",
        refId: order.id,
        billId: order.billId || "",
        title: `${appTranslate("payment.onlinePayment")} Rs ${amount}`,
        body: `${order.patientName || appTranslate("common.roles.patient")} • Order #${order.id.slice(0, 8).toUpperCase()} • ${pay.method} • TID ${tid}`, amount,
        txnId: tid,
        sender: pay.sender,
        method: pay.method,
        patientName: order.patientName || "",
        patientId: order.patientId || "",
        phone: order.patientPhone || "",
        fromUid,
        status: "new",
        createdAt: serverTimestamp(),
    });

    await batch.commit();
}

const syncBill = async (billId: string, data: any) => {
    if (!billId) return;

    try {
        await updateDoc(doc(db, "bills", billId), data);
    } catch (e) {
        console.log("BILL SYNC:", e);
    }
};

type By = { uid: string; name: string; role?: string };

export async function verifyOrderPayment(
    notif: { id: string; refId: string; billId?: string; method?: string; fromUid?: string },
    by: By,
) {
    const who = `${by.name} (${roleLabel(by.role)})`;
    const batch = writeBatch(db);

    batch.update(doc(db, "orders", notif.refId), {
        paymentStatus: "Paid",
        paidAt: serverTimestamp(),
        paymentVerifiedBy: by.uid,
        paymentVerifiedByName: by.name,
        paymentVerifiedByRole: roleLabel(by.role),
        paymentRejectReason: "",
    });

    batch.update(doc(db, "notifications", notif.id), {
        status: "done",
        result: "Paid",
        doneBy: by.name,
        doneByRole: roleLabel(by.role),
        doneAt: serverTimestamp(),
    });

    if (notif.fromUid) {
        batch.set(
            doc(collection(db, "notifications")),
            infoNotif({
                toUid: notif.fromUid,
                titleKey: "payment.orderPaymentVerified",
                bodyKey: "payment.orderPaymentConfirmed",
                params: { who },
                refType: "order",
                refId: notif.refId,
            }, by.uid),
        );
    }

    await batch.commit();

    await syncBill(notif.billId || "", {
        paymentStatus: "Paid",
        paymentMethod: notif.method || "online",
    });
}

export async function rejectOrderPayment(
    notif: { id: string; refId: string; txnId?: string; fromUid?: string },
    reason: string,
    by: By,
) {
    const who = `${by.name} (${roleLabel(by.role)})`;
    const batch = writeBatch(db);

    batch.update(doc(db, "orders", notif.refId), {
        paymentStatus: "Rejected",
        paymentRejectReason: reason,
        paymentVerifiedBy: by.uid,
        paymentVerifiedByName: by.name,
        paymentVerifiedByRole: roleLabel(by.role),
    });

    batch.update(doc(db, "notifications", notif.id), {
        status: "done",
        result: "Rejected",
        doneBy: by.name,
        doneByRole: roleLabel(by.role),
        doneAt: serverTimestamp(),
    });

    if (notif.fromUid) {
        batch.set(
            doc(collection(db, "notifications")),
            infoNotif({
                toUid: notif.fromUid,
                titleKey: "payment.orderPaymentRejected",
                bodyKey: "payment.orderPaymentRejectReason",
                params: { reason, who },
                refType: "order",
                refId: notif.refId,
            }, by.uid),
        );
    }

    await batch.commit();

    if (notif.txnId) {
        await deleteDoc(doc(db, "paymentTxns", normalizeTid(notif.txnId))).catch(() => { });
    }
}

export async function markOrderCashReceived(order: any, by: By) {
    await updateDoc(doc(db, "orders", order.id), {
        paymentStatus: "Paid",
        paidAt: serverTimestamp(),
        paymentVerifiedBy: by.uid,
        paymentVerifiedByName: by.name,
        paymentVerifiedByRole: roleLabel(by.role),
        status: "Delivered",
        deliveredAt: serverTimestamp(),
    });

    await syncBill(order.billId || "", {
        paymentStatus: "Paid",
        paymentMethod: "cod",
    });

    if (order.userId) {
        await notify({
            toUid: order.userId,
            titleKey: "payment.orderDelivered",
            bodyKey: "payment.cashReceivedBy",
            params: { name: by.name, role: roleLabel(by.role) },
            refType: "order",
            refId: order.id,
        }, by.uid);
    }
}

export async function markOrderDelivered(order: any, byUid: string) {
    await updateDoc(doc(db, "orders", order.id), {
        status: "Delivered",
        deliveredAt: serverTimestamp(),
    });

    if (order.userId) {
        await notify({
            toUid: order.userId,
            titleKey: "payment.orderDelivered",
            bodyKey: "payment.orderDeliveredMessage",
            refType: "order",
            refId: order.id,
        }, byUid);
    }
}
