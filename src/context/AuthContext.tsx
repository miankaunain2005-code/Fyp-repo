import {
  createUserWithEmailAndPassword, onAuthStateChanged, sendEmailVerification,
  signInWithEmailAndPassword, signOut, User,
} from "firebase/auth";
import { deleteField, doc, getDoc, onSnapshot, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { Alert } from "react-native";
import { auth, db } from "../config/firebaseConfig";
import { appTranslate } from "../utils/appLanguage";
import { normalizeDigits } from "../utils/inputFormatters";
import { createPatient, generatePatientId, linkPatientToUser } from "../utils/patientService";
import { storage } from "../utils/storage";
type Role = "patient" | "doctor" | "pharmacy" | "reception" | "admin" | "lab" | null;

type AuthContextType = {
  user: User | null;
  role: Role;
  profile: any;
  loading: boolean;
  emailPromptSkipped: boolean;
  skipEmailPrompt: () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (
    name: string, email: string, password: string, phone: string,
    DOB: string, gender: string, age: string,
    existingPatientId?: string | null, activationCode?: string,
  ) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<any>(null);
  const [role, setRole] = useState<Role>(null);
  const [loading, setLoading] = useState(true);
  const [emailPromptSkipped, setEmailPromptSkipped] = useState(false);
  const loginBusy = useRef(false);

  // Account band (deactivate ya delete)
  const blockUser = async (showAlert: boolean) => {
    try { await signOut(auth); } catch { }
    storage.remove("user");
    setUser(null);
    setRole(null);
    setProfile(null);
    setEmailPromptSkipped(false);
    if (showAlert) {
      Alert.alert(
        appTranslate("auth.accountDisabled"),
        appTranslate("auth.accountDisabledMessage")
      );
    }
  };

  useEffect(() => {
    const cached = storage.getString("user");
    if (cached) {
      try { setRole(JSON.parse(cached).role); } catch { }
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const ref = doc(db, "users", firebaseUser.uid);
          const snap = await getDoc(ref);
          let d: any = snap.data();

          if (d?.active === false || d?.deleted === true) {
            await blockUser(!loginBusy.current);
            setLoading(false);
            return;
          }

          // Email badal chuki ho (staff ne link click kiya) to record mein bhi update
          const authEmail = (firebaseUser.email || "").toLowerCase();
          if (d && authEmail && String(d.email || "").toLowerCase() !== authEmail) {
            const patch: any = { email: authEmail };
            if (String(d.pendingEmail || "").toLowerCase() === authEmail) {
              patch.pendingEmail = deleteField();
              patch.pendingEmailBy = deleteField();
              patch.pendingEmailAt = deleteField();
            }
            await updateDoc(ref, patch).catch((e) => console.log("EMAIL SYNC:", e?.code));
            d = { ...d, email: authEmail };
            if (patch.pendingEmail) {
              delete d.pendingEmail; delete d.pendingEmailBy; delete d.pendingEmailAt;
            }
          }

          setUser(firebaseUser);
          setRole((d?.role as Role) ?? null);
          setProfile(d ?? null);
          storage.set("user", JSON.stringify({
            uid: firebaseUser.uid, email: firebaseUser.email,
            role: d?.role, patientId: d?.patientId,
          }));
        } catch (e) {
          setUser(firebaseUser);
          console.log("AUTH PROFILE LOAD ERROR:", e);
        }
      } else {
        setUser(null);
        storage.remove("user");
        setRole(null);
        setProfile(null);
      }
      setLoading(false);
    });
    return unsub;
  }, []);

  // Profile live: deactivate/delete par foran logout, admin ki email request live
  useEffect(() => {
    if (!user?.uid) return;
    const unsub = onSnapshot(
      doc(db, "users", user.uid),
      (snap) => {
        const d = snap.data();
        if (!d) return;
        if (d.active === false || d.deleted === true) {
          blockUser(!loginBusy.current);
          return;
        }
        setProfile(d);
        setRole((d.role as Role) ?? null);
      },
      (e) => console.log("PROFILE LISTEN:", e?.code),
    );
    return unsub;
  }, [user?.uid]);

  const refreshProfile = async () => {
    if (!auth.currentUser) return;
    const snap = await getDoc(doc(db, "users", auth.currentUser.uid));
    setProfile(snap.data() ? { ...snap.data() } : null);
  };

  const login = async (email: string, password: string) => {
    loginBusy.current = true;
    setEmailPromptSkipped(false);
    try {
      const res = await signInWithEmailAndPassword(auth, email, password);
      const snap = await getDoc(doc(db, "users", res.user.uid));
      const d = snap.data();

      if (d?.active === false || d?.deleted === true) {
        await signOut(auth);
        throw new Error(appTranslate("auth.accountDisabledError"));
      }

      setRole((d?.role as Role) ?? null);
      setProfile(d ?? null);
      storage.set("user", JSON.stringify({
        uid: res.user.uid, email: res.user.email, role: d?.role, patientId: d?.patientId,
      }));
      setUser(res.user);
    } finally {
      loginBusy.current = false;
    }
  };

  const register = async (
    name: string, email: string, password: string, phone: string,
    DOB: string, gender: string, age: string,
    existingPatientId?: string | null, activationCode?: string,
  ) => {
    const cleanEmail = email.trim().toLowerCase();
    const res = await createUserWithEmailAndPassword(auth, cleanEmail, password);
    const cleanPhone = normalizeDigits(phone);
    const cleanDOB = normalizeDigits(DOB);
    const withCode = !!(existingPatientId && activationCode);
    let patientId = "";

    try {
      if (withCode) {
        patientId = existingPatientId!.trim().toUpperCase();
        await linkPatientToUser(patientId, activationCode!, res.user.uid);
      } else {
        patientId = await generatePatientId();
        await createPatient({
          patientId, name, phone: cleanPhone, gender, DOB: cleanDOB, age,
          linkedUserId: res.user.uid,
        });
      }

      await setDoc(doc(db, "users", res.user.uid), {
        uid: res.user.uid, name, phone: cleanPhone, email: cleanEmail,
        role: "patient", patientId,
        recordLinked: withCode,
        createdAt: serverTimestamp(),
      });
    } catch (e) {
      await res.user.delete().catch(() => { });
      throw e;
    }

    await sendEmailVerification(res.user).catch((e) => console.log("VERIFY MAIL:", e));

    storage.set("user", JSON.stringify({
      uid: res.user.uid, email: cleanEmail, role: "patient", patientId,
    }));
    setRole("patient");
    setProfile({
      uid: res.user.uid, name, email: cleanEmail, role: "patient",
      patientId, recordLinked: withCode,
    });
    setUser(res.user);
  };

  const logout = async () => {
    await signOut(auth);
    storage.remove("user");
    setUser(null);
    setRole(null);
    setProfile(null);
    setEmailPromptSkipped(false);
  };

  const skipEmailPrompt = () => setEmailPromptSkipped(true);

  return (
    <AuthContext.Provider
      value={{
        user, role, loading, profile, emailPromptSkipped, skipEmailPrompt,
        login, register, logout, refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
};