import {
    addDoc,
    collection,
    doc,
    getDocs,
    limit,
    orderBy,
    query,
    serverTimestamp,
    setDoc,
    updateDoc,
    where,
} from "firebase/firestore";

import { db } from "../config/firebaseConfig";

export type AIMessageRole = "user" | "model";

export type AIChatMessage = {
    id: string;
    role: AIMessageRole;
    text: string;
    createdAt?: any;
};

export type AIChatSummary = {
    id: string;
    title: string;
    lastMessage: string;
    createdAt?: any;
    updatedAt?: any;
};

const chatsCollection = collection(db, "aiChats");

export async function createAIChat(
    uid: string,
    firstMessage: string,
): Promise<string> {
    const chatRef = doc(chatsCollection);

    const title =
        firstMessage.trim().length > 45
            ? `${firstMessage.trim().slice(0, 45)}...`
            : firstMessage.trim();

    await setDoc(chatRef, {
        ownerUid: uid,
        title: title || "New chat",
        lastMessage: firstMessage.trim(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    });

    return chatRef.id;
}

export async function saveAIChatMessage(
    uid: string,
    chatId: string,
    role: AIMessageRole,
    text: string,
): Promise<void> {
    const cleanText = text.trim();

    if (!cleanText) {
        throw new Error("Message cannot be empty.");
    }

    const chatRef = doc(db, "aiChats", chatId);

    await addDoc(collection(chatRef, "messages"), {
        ownerUid: uid,
        role,
        text: cleanText,
        createdAt: serverTimestamp(),
    });

    await updateDoc(chatRef, {
        lastMessage: cleanText,
        updatedAt: serverTimestamp(),
    });
}

export async function getAIChats(
    uid: string,
): Promise<AIChatSummary[]> {
    const chatsQuery = query(
        chatsCollection,
        where("ownerUid", "==", uid),
        orderBy("updatedAt", "desc"),
        limit(50),
    );

    const snapshot = await getDocs(chatsQuery);

    return snapshot.docs.map((item) => {
        const data = item.data();

        return {
            id: item.id,
            title: data.title ?? "New chat",
            lastMessage: data.lastMessage ?? "",
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
        };
    });
}

export async function getAIChatMessages(
    uid: string,
    chatId: string,
): Promise<AIChatMessage[]> {
    // UID parameter is retained so callers always provide the signed-in owner.
    if (!uid) {
        throw new Error("You must be signed in to view chat history.");
    }

    const messagesRef = collection(db, "aiChats", chatId, "messages");

    const messagesQuery = query(
        messagesRef,
        orderBy("createdAt", "asc"),
        limit(100),
    );

    const snapshot = await getDocs(messagesQuery);

    return snapshot.docs.map((item) => {
        const data = item.data();

        return {
            id: item.id,
            role: data.role as AIMessageRole,
            text: data.text ?? "",
            createdAt: data.createdAt,
        };
    });
}