import { db } from "@/src/config/firebaseConfig";
import { appText } from "@/src/utils/appLanguage";
import { infoNotif, notify, roleLabel } from "@/src/utils/notificationService";
import * as Clipboard from "expo-clipboard";
import {
    collection, deleteDoc, doc, getDoc, serverTimestamp,
    setDoc, updateDoc, writeBatch,
} from "firebase/firestore";
import { Alert } from "react-native";

export const normalizeTid = (t: string) =>
    String(t || "").replace(/\s+/g, "").toUpperCase();

export const copyText = async (text: string, msg = "Copied") => {
    try {
        await Clipboard.setStringAsync(String(text));
        Alert.alert("✅", msg);
    } catch {
        Alert.alert(
            appText("Copy failed", "کاپی نہیں ہو سکا"),
            String(text),
        );
    }
};

export const feeOf = (d: any) => {
    const n = Number(d?.consultationFee ?? d?.fee ?? 0);
    return Number.isFinite(n) && n > 0 ? n : 0;
};

export type PayAccounts = {
    jazzcash: { number: string; title: string };
    easypaisa: { number: string; title: string };
    bank: { bankName: string; title: string; account: string; iban: string };
    note: string;
};

export const EMPTY_ACCOUNTS: PayAccounts = {
    jazzcash: { number: "", title: "" },
    easypaisa: { number: "", title: "" },
    bank: { bankName: "", title: "", account: "", iban: "" },
    note: "",
};

export const getPaymentAccounts = async (): Promise<PayAccounts> => {
    try {
        const s = await getDoc(doc(db, "settings", "payments"));
        const d: any = s.exists() ? s.data() : {};

        return {
            jazzcash: { ...EMPTY_ACCOUNTS.jazzcash, ...(d.jazzcash || {}) },
            easypaisa: { ...EMPTY_ACCOUNTS.easypaisa, ...(d.easypaisa || {}) },
            bank: { ...EMPTY_ACCOUNTS.bank, ...(d.bank || {}) },
            note: d.note || "",
        };
    } catch (e) {
        console.log("PAY ACCOUNTS:", e);
        return EMPTY_ACCOUNTS;
    }
};

export const savePaymentAccounts = async (a: PayAccounts, uid: string) => {
    await setDoc(
        doc(db, "settings", "payments"),
        { ...a, updatedBy: uid, updatedAt: serverTimestamp() },
        { merge: true },
    );
};

export const APPT_PAY_STYLE: Record<string, { bg: string; fg: string; label: string }> = {
    Free: { bg: "#E2E8F0", fg: "#475569", label: "Free" },
    Unpaid: { bg: "#FEF3C7", fg: "#B45309", label: "Cash Pending" },
    "Pending Verification": { bg: "#DBEAFE", fg: "#1D4ED8", label: "Verification Pending" },
    Paid: { bg: "#DCFCE7", fg: "#15803D", label: "Paid ✅" },
    Rejected: { bg: "#FEE2E2", fg: "#B91C1C", label: "Payment Rejected" },
};

const appointmentPaymentLabel = (status: string) => {
    switch (status) {
        case "Free":
            return appText("Free", "مفت");
        case "Unpaid":
            return appText("Cash Pending", "نقد ادائیگی باقی ہے");
        case "Pending Verification":
            return appText("Verification Pending", "تصدیق زیرِ التوا");
        case "Paid":
            return appText("Paid ✅", "ادا شدہ ✅");
        case "Rejected":
            return appText("Payment Rejected", "ادائیگی مسترد کر دی گئی");
        default:
            return "";
    }
};

export const apptPayLabel = (a: any) => {
    if (!a?.paymentStatus) return null;

    const style = APPT_PAY_STYLE[a.paymentStatus];

    return style
        ? { ...style, label: appointmentPaymentLabel(a.paymentStatus) }
        : null;
};

export const assertTidFree = async (tid: string) => {
    if (!tid || tid.length < 6) {
        throw new Error(appText(
            "TID must contain at least 6 characters.",
            "TID کم از کم 6 حروف یا نمبروں پر مشتمل ہونی چاہیے۔",
        ));
    }

    const s = await getDoc(doc(db, "paymentTxns", tid));

    if (s.exists()) {
        throw new Error(appText(
            "This TID has already been used. Please enter the correct TID.",
            "یہ TID پہلے استعمال ہو چکی ہے۔ درست TID درج کریں۔",
        ));
    }
};

type Pay = {
    method: "cash" | "online";
    gateway?: string;
    tid?: string;
    sender?: string;
    free?: boolean;
    paidNow?: boolean;
};

const apptNotification = (
    id: string,
    data: any,
    fee: number,
    tid: string,
    pay: Pay,
    uid: string,
) => ({
    toRole: "reception",
    type: "payment",
    refType: "appointment",
    refId: id,
    title: `${appText("Consultation payment", "معائنہ فیس کی ادائیگی")} Rs ${fee}`,
    body: `${data.name} • Dr. ${data.doctorName} • ${pay.gateway} • TID ${tid}`,
    amount: fee,
    txnId: tid,
    sender: pay.sender || "",
    method: pay.gateway || "",
    token: data.token || "",
    patientName: data.name || "",
    patientId: data.patientId || "",
    phone: data.phone || "",
    fromUid: uid,
    status: "new",
    createdAt: serverTimestamp(),
});

export async function createAppointmentWithPayment(
    data: any,
    pay: Pay,
    uid: string,
    byName = "",
): Promise<{ id: string; paymentStatus: string }> {
    const ref = doc(collection(db, "appointments"));
    const fee = Number(data.fee || 0);
    const batch = writeBatch(db);
    const base = { ...data, fee, createdAt: serverTimestamp() };

    let paymentStatus = "Unpaid";

    if (pay.free || fee <= 0) {
        paymentStatus = "Free";
        batch.set(ref, { ...base, paymentMethod: "none", paymentStatus });
    } else if (pay.method === "cash") {
        paymentStatus = pay.paidNow ? "Paid" : "Unpaid";

        batch.set(ref, {
            ...base,
            paymentMethod: "cash",
            paymentStatus,
            ...(pay.paidNow
                ? {
                    paidAt: serverTimestamp(),
                    paymentVerifiedByName: byName,
                    paymentVerifiedBy: uid,
                }
                : {}),
        });
    } else {
        const tid = normalizeTid(pay.tid || "");
        await assertTidFree(tid);

        paymentStatus = pay.paidNow ? "Paid" : "Pending Verification";

        batch.set(ref, {
            ...base,
            paymentMethod: "online",
            paymentStatus,
            paymentGateway: pay.gateway || "",
            paymentTxnId: tid,
            paymentSender: pay.sender || "",
            paymentSubmittedAt: serverTimestamp(),
            ...(pay.paidNow
                ? {
                    paidAt: serverTimestamp(),
                    paymentVerifiedByName: byName,
                    paymentVerifiedBy: uid,
                }
                : {}),
        });

        batch.set(doc(db, "paymentTxns", tid), {
            kind: "appointment",
            refId: ref.id,
            userId: uid,
            createdAt: serverTimestamp(),
        });

        if (!pay.paidNow) {
            batch.set(
                doc(collection(db, "notifications")),
                apptNotification(ref.id, data, fee, tid, pay, uid),
            );
        }
    }

    if (data.doctorId) {
        batch.set(
            doc(collection(db, "notifications")),
            infoNotif({
                patientName: data.name,
                patientId: data.patientId,
                phone: data.phone,
                toUid: data.doctorId,
                title: appText("New appointment", "نئی اپائنٹمنٹ"),
                body: `${data.name} • ${appText("Token", "ٹوکن")} ${data.token} • ${data.time}`,
                refType: "appointment",
                refId: ref.id,
            }, uid),
        );
    }

    const onlineAlert =
        pay.method === "online" && !pay.free && fee > 0 && !pay.paidNow;

    if (!pay.paidNow && !onlineAlert) {
        batch.set(
            doc(collection(db, "notifications")),
            infoNotif({
                patientName: data.name,
                patientId: data.patientId,
                phone: data.phone,
                toRole: "reception",
                title: appText("New booking", "نئی بکنگ"),
                body: `${data.name} • Dr. ${data.doctorName} • ${paymentStatus === "Unpaid"
                    ? appText("Collect fee in cash", "فیس نقد وصول کریں")
                    : appText("Free", "مفت")
                    }`,
                refType: "appointment",
                refId: ref.id,
            }, uid),
        );
    }

    await batch.commit();

    return { id: ref.id, paymentStatus };
}

export async function resubmitAppointmentPayment(
    appt: any,
    pay: { gateway: string; tid: string; sender: string },
    uid: string,
) {
    const tid = normalizeTid(pay.tid);
    await assertTidFree(tid);

    const batch = writeBatch(db);

    batch.set(doc(db, "paymentTxns", tid), {
        kind: "appointment",
        refId: appt.id,
        userId: uid,
        createdAt: serverTimestamp(),
    });

    batch.update(doc(db, "appointments", appt.id), {
        paymentMethod: "online",
        paymentStatus: "Pending Verification",
        paymentGateway: pay.gateway,
        paymentTxnId: tid,
        paymentSender: pay.sender,
        paymentSubmittedAt: serverTimestamp(),
        paymentRejectReason: "",
    });

    batch.set(
        doc(collection(db, "notifications")),
        apptNotification(
            appt.id,
            appt,
            Number(appt.fee || 0),
            tid,
            { method: "online", gateway: pay.gateway, sender: pay.sender },
            uid,
        ),
    );

    await batch.commit();
}

export async function switchAppointmentToCash(apptId: string) {
    await updateDoc(doc(db, "appointments", apptId), {
        paymentMethod: "cash",
        paymentStatus: "Unpaid",
        paymentRejectReason: "",
    });
}

type By = { uid: string; name: string; role?: string };

export async function markAppointmentCashReceived(appt: any, by: By) {
    await updateDoc(doc(db, "appointments", appt.id), {
        paymentMethod: "cash",
        paymentStatus: "Paid",
        paidAt: serverTimestamp(),
        paymentVerifiedBy: by.uid,
        paymentVerifiedByName: by.name,
        paymentVerifiedByRole: roleLabel(by.role),
    });

    if (appt.userId) {
        await notify({
            toUid: appt.userId,
            title: appText("Cash received ✅", "نقد رقم وصول ہو گئی ✅"),
            body: appText(
                `Consultation fee Rs ${appt.fee} paid. Received by: ${by.name} (${roleLabel(by.role)})`,
                `معائنہ فیس Rs ${appt.fee} ادا ہو گئی۔ وصول کرنے والا: ${by.name} (${roleLabel(by.role)})`,
            ),
            refType: "appointment",
            refId: appt.id,
        }, by.uid);
    }
}

export async function verifyAppointmentPayment(
    notif: {
        id: string; refId: string; fromUid?: string; amount?: number;
        txnId?: string; method?: string; sender?: string;
    },
    by: By,
) {
    const who = `${by.name} (${roleLabel(by.role)})`;
    const batch = writeBatch(db);

    batch.update(doc(db, "appointments", notif.refId), {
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
                title: appText("Payment verified ✅", "ادائیگی کی تصدیق ہو گئی ✅"),
                body: appText(
                    `Your consultation fee has been paid. Verified by: ${who}`,
                    `آپ کی معائنہ فیس ادا ہونے کی تصدیق ہو گئی ہے۔ تصدیق کنندہ: ${who}`,
                ),
                refType: "appointment",
                refId: notif.refId,
                extra: {
                    result: "Paid",
                    amount: notif.amount || 0,
                    txnId: notif.txnId || "",
                    method: notif.method || "",
                    sender: notif.sender || "",
                    doneBy: by.name,
                    doneByRole: roleLabel(by.role),
                    doneAt: serverTimestamp(),
                },
            }, by.uid),
        );
    }

    await batch.commit();
}

export async function rejectAppointmentPayment(
    notif: {
        id: string; refId: string; txnId?: string; fromUid?: string;
        amount?: number; method?: string; sender?: string;
    },
    reason: string,
    by: By,
) {
    const who = `${by.name} (${roleLabel(by.role)})`;
    const batch = writeBatch(db);

    batch.update(doc(db, "appointments", notif.refId), {
        paymentStatus: "Rejected",
        paymentRejectReason: reason,
        paymentVerifiedBy: by.uid,
        paymentVerifiedByName: by.name,
        paymentVerifiedByRole: roleLabel(by.role),
    });

    batch.update(doc(db, "notifications", notif.id), {
        status: "done",
        result: "Rejected",
        reason,
        doneBy: by.name,
        doneByRole: roleLabel(by.role),
        doneAt: serverTimestamp(),
    });

    if (notif.fromUid) {
        batch.set(
            doc(collection(db, "notifications")),
            infoNotif({
                toUid: notif.fromUid,
                title: appText("Payment rejected ❌", "ادائیگی مسترد کر دی گئی ❌"),
                body: appText(
                    `Reason: ${reason}. Rejected by: ${who}. Resubmit your TID in Appointments or switch to cash.`,
                    `وجہ: ${reason}۔ مسترد کرنے والا: ${who}۔ اپائنٹمنٹس میں دوبارہ TID بھیجیں یا نقد ادائیگی منتخب کریں۔`,
                ),
                refType: "appointment",
                refId: notif.refId,
                extra: {
                    result: "Rejected",
                    reason,
                    amount: notif.amount || 0,
                    txnId: notif.txnId || "",
                    method: notif.method || "",
                    sender: notif.sender || "",
                    doneBy: by.name,
                    doneByRole: roleLabel(by.role),
                    doneAt: serverTimestamp(),
                },
            }, by.uid),
        );
    }

    await batch.commit();

    if (notif.txnId) {
        await deleteDoc(doc(db, "paymentTxns", normalizeTid(notif.txnId))).catch(() => { });
    }
}