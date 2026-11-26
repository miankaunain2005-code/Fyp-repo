import { getApp, getApps, initializeApp } from "firebase/app";
// @ts-ignore (getReactNativePersistence ki typing kabhi missing hoti hai)
import { Auth, getAuth, getReactNativePersistence, initializeAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { createMMKV } from "react-native-mmkv";

export const firebaseConfig = {
  apiKey: "AIzaSyB9HOgUcdcPgLcLGBRqeFQ2NmNScp2uygU",
  authDomain: "agentic-healthcare-opd.firebaseapp.com",
  projectId: "agentic-healthcare-opd",
  storageBucket: "agentic-healthcare-opd.firebasestorage.app",
  messagingSenderId: "459137852030",
  appId: "1:459137852030:web:ed89955808ba48cfa1ae2f",
};

// duplicate app na bane
const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

// Firebase ke login token ke liye alag MMKV store
const authStorage = createMMKV({ id: "firebase-auth" });

// MMKV ko Firebase ke persistence format (AsyncStorage jaisa) mein badalna
const mmkvPersistence = {
  getItem: (key: string) => Promise.resolve(authStorage.getString(key) ?? null),
  setItem: (key: string, value: string) => {
    authStorage.set(key, value);
    return Promise.resolve();
  },
  removeItem: (key: string) => {
    authStorage.remove(key);
    return Promise.resolve();
  },
};

let authInstance: Auth;
try {
  authInstance = initializeAuth(app, {
    persistence: getReactNativePersistence(mmkvPersistence),
  });
} catch {
  // Fast Refresh par dobara initialize nahi ho sakta, pehla wala le lo
  authInstance = getAuth(app);
}

export const auth = authInstance;
export const db = getFirestore(app);