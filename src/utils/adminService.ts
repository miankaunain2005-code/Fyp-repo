import { auth, db, firebaseConfig } from "@/src/config/firebaseConfig";
import { deleteApp, initializeApp } from "firebase/app";
import {
    createUserWithEmailAndPassword,
    getAuth,
    sendEmailVerification,
    sendPasswordResetEmail,
    signOut,
} from "firebase/auth";
import {
    collection, deleteField, doc, getDoc, getDocs, query,
    serverTimestamp, setDoc, updateDoc, where,
} from "firebase/firestore";
import { appTranslate } from "./appLanguage";
export type StaffRole = "doctor" | "pharmacy" | "reception" | "lab";

export const STAFF_ROLES: { key: StaffRole; label: string; icon: any; color: string }[] = [
    { key: "doctor", label: "Doctor", icon: "medkit", color: "#2563EB" },
    { key: "pharmacy", label: "Pharmacy", icon: "medical", color: "#16A34A" },
    { key: "reception", label: "Reception", icon: "desktop", color: "#EA580C" },
    { key: "lab", label: "Lab", icon: "flask", color: "#0D9488" },
];

export const roleMeta = (role: string) =>
    STAFF_ROLES.find((r) => r.key === role) || { key: role, label: role, icon: "person", color: "#64748B" };

export type Field = {
    key: string;
    label: string;
    placeholder?: string;
    keyboard?: "default" | "number-pad" | "email-address";
    required?: boolean;
    multiline?: boolean;
};

const COMMON: Field[] = [
    { key: "name", label: "Full Name (without Dr.)", placeholder: "Ali Khan", required: true }, { key: "phone", label: "Phone", placeholder: "03xx-xxxxxxx", keyboard: "number-pad", required: true },
    { key: "cnic", label: "CNIC", placeholder: "3520212345671", keyboard: "number-pad" },
    { key: "address", label: "Address", multiline: true },
];

const DOCTOR: Field[] = [
    { key: "specialization", label: "Specialization", placeholder: "Cardiologist", required: true },
    { key: "qualification", label: "Qualification", placeholder: "MBBS, FCPS", required: true },
    { key: "licenseNo", label: "PMDC License No" },
    { key: "department", label: "Department / Clinic", placeholder: "OPD - Room 3" },
    { key: "experience", label: "Experience", placeholder: "5 years" },
    { key: "fee", label: "Consultation Fee", placeholder: "1500", keyboard: "number-pad" },
    { key: "timings", label: "Timings", placeholder: "Mon-Sat 10am - 2pm" },
];

const OTHER: Field[] = [
    { key: "designation", label: "Designation", placeholder: "Senior Pharmacist" },
    { key: "shift", label: "Shift", placeholder: "Morning / Evening" },
];

export const staffFields = (role: string): Field[] => [
    ...COMMON,
    ...(role === "doctor" ? DOCTOR : OTHER),
];

// Temporary password: 10 characters, saaf dikhne wale
export function generatePassword(len = 10) {
    const U = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    const L = "abcdefghijkmnpqrstuvwxyz";
    const D = "23456789";
    const S = "@#$%";
    const pick = (s: string) => s[Math.floor(Math.random() * s.length)];
    const chars = [pick(U), pick(L), pick(D), pick(S)];
    const all = U + L + D;
    while (chars.length < len) chars.push(pick(all));
    return chars.sort(() => Math.random() - 0.5).join("");
}

// Form ki jaanch: add aur edit dono mein use hoti hai
export function validateStaff(
    fields: Field[],
    vals: Record<string, string>
): string | null {
    for (const f of fields) {
        if (f.required && !(vals[f.key] || "").trim()) {
            return appTranslate("adminService.required")
                .replace("{field}", f.label);
        }
    }

    if ((vals.name || "").trim().length < 3) {
        return appTranslate("adminService.invalidName");
    }

    const phone = (vals.phone || "").replace(/\D/g, "");
    if (phone.length < 10 || phone.length > 13) {
        return appTranslate("adminService.invalidPhone");
    }

    const cnic = (vals.cnic || "").replace(/\D/g, "");
    if (cnic && cnic.length !== 13) {
        return appTranslate("adminService.invalidCnic");
    }

    if (vals.fee && !/^\d+$/.test(vals.fee.trim())) {
        return appTranslate("adminService.invalidFee");
    }

    return null;
}

export const isValidEmail = (e: string) => /^\S+@\S+\.\S+$/.test(e.trim());

// ---------------------------------------------------------------
// Naya staff account. Admin logout nahi hota (alag secondary app).
// ---------------------------------------------------------------
export async function createStaffAccount(
    input: { role: StaffRole; email: string; password: string; profile: Record<string, any> },
    adminUid: string,
) {
    const email = input.email.trim().toLowerCase();
    const app2 = initializeApp(firebaseConfig, "staff-" + Date.now());
    const auth2 = getAuth(app2);

    try {
        const cred = await createUserWithEmailAndPassword(auth2, email, input.password);

        try {
            await setDoc(doc(db, "users", cred.user.uid), {
                ...input.profile,
                uid: cred.user.uid,
                email,
                role: input.role,
                active: true,
                createdByAdmin: true,
                mustChangePassword: true,
                createdBy: adminUid,
                createdAt: serverTimestamp(),
            });
        } catch (e) {
            await cred.user.delete().catch(() => { });
            throw e;
        }

        await sendEmailVerification(cred.user).catch((e) => console.log("VERIFY MAIL:", e));
        await signOut(auth2).catch(() => { });
        return cred.user.uid;
    } finally {
        await deleteApp(app2).catch(() => { });
    }
}

// ---------------------------------------------------------------
// DELETE: account band + personal maloomat mita di jati hain.
// Sirf uid, email aur "deleted" ka nishan rehta hai.
// ---------------------------------------------------------------
export async function deleteStaffAccount(uid: string, adminUid: string, extra: Record<string, any> = {}) {
    const ref = doc(db, "users", uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
        throw new Error(appTranslate("adminService.accountNotFound"));
    } const old: any = snap.data();

    await setDoc(ref, {
        uid,
        email: old.email || "",
        role: "deleted",
        previousRole: old.role || "",
        active: false,
        deleted: true,
        deletedAt: serverTimestamp(),
        deletedBy: adminUid,
        ...extra,
    });
}

// Same email dobara add ho to purana delete kiya hua account dhoondna
export async function findDeletedByEmail(email: string): Promise<string | null> {
    const snap = await getDocs(
        query(collection(db, "users"), where("email", "==", email.trim().toLowerCase())),
    );
    const hit = snap.docs.find((d) => (d.data() as any).deleted === true);
    return hit ? hit.id : null;
}

// Delete kiye hue account ko naye role/fields ke saath bahal karna.
// Password: staff khud reset link se rakhta hai.
export async function restoreStaffAccount(
    uid: string,
    email: string,
    role: StaffRole,
    profile: Record<string, any>,
    adminUid: string,
) {
    const clean = email.trim().toLowerCase();
    await setDoc(doc(db, "users", uid), {
        ...profile,
        uid,
        email: clean,
        role,
        active: true,
        createdByAdmin: true,
        mustChangePassword: false,
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        restoredAt: serverTimestamp(),
    });
    await sendPasswordResetEmail(auth, clean);
}

// ---------------------------------------------------------------
// EMAIL galat (staff ne abhi pehla login nahi kiya):
// naye email se naya account, purana delete.
// ---------------------------------------------------------------
export async function reissueStaffAccount(
    oldUid: string,
    newEmail: string,
    password: string,
    adminUid: string,
) {
    const snap = await getDoc(doc(db, "users", oldUid));
    if (!snap.exists()) {
        throw new Error(appTranslate("adminService.oldAccountNotFound"));
    } const old: any = snap.data();

    const profile: Record<string, any> = { gender: old.gender || "" };
    staffFields(old.role).forEach((f) => { profile[f.key] = old[f.key] ?? ""; });

    // Pehle naya banta hai. Fail ho jaye to purana bilkul chhua nahi jata.
    const newUid = await createStaffAccount(
        { role: old.role, email: newEmail, password, profile },
        adminUid,
    );
    await deleteStaffAccount(oldUid, adminUid, { replacedBy: newUid });
    return newUid;
}

// ---------------------------------------------------------------
// EMAIL badalna (staff kaam kar raha hai): admin request rakhta hai,
// staff confirm karta hai, naye email par link jata hai.
// ---------------------------------------------------------------
export async function requestEmailChange(uid: string, newEmail: string, adminUid: string) {
    await updateDoc(doc(db, "users", uid), {
        pendingEmail: newEmail.trim().toLowerCase(),
        pendingEmailBy: adminUid,
        pendingEmailAt: serverTimestamp(),
    });
}

export async function cancelEmailChange(uid: string) {
    await updateDoc(doc(db, "users", uid), {
        pendingEmail: deleteField(),
        pendingEmailBy: deleteField(),
        pendingEmailAt: deleteField(),
    });
}

export const friendlyAuthError = (e: any) => {
    switch (e?.code) {
        case "auth/email-already-in-use":
            return appTranslate("adminService.emailAlreadyUsed");

        case "auth/invalid-email":
            return appTranslate("adminService.invalidEmail");

        case "auth/weak-password":
            return appTranslate("adminService.weakPassword");

        case "auth/network-request-failed":
            return appTranslate("adminService.networkError");

        case "permission-denied":
        case "firestore/permission-denied":
            return appTranslate("adminService.permissionDenied");

        default:
            return e?.message || appTranslate("adminService.generalError");
    }
};