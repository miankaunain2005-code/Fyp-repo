import { db } from "@/src/config/firebaseConfig";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { useEffect, useState } from "react";

export function useUnread(by: { role?: string; uid?: string }) {
    const [n, setN] = useState(0);
    useEffect(() => {
        const field = by.uid ? "toUid" : "toRole";
        const val = by.uid || by.role;
        if (!val) return;
        const q = query(collection(db, "notifications"), where(field, "==", val), where("status", "==", "new"));
        return onSnapshot(q, (s) => setN(s.size), (e) => console.log("[unread]", e.code));
    }, [by.uid, by.role]);
    return n;
}