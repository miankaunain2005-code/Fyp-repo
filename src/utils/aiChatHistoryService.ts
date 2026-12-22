import {
    addDoc,
    collection,
    doc,
    getDoc,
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

function makeTitle(message: string): string {
  const clean = message.trim().replace(/\s+/g, " ");
  return clean.length > 45 ? `${clean.slice(0, 45)}...` : clean;
}

export async function createAIChat(
  uid: string,
  firstMessage: string,
): Promise<string> {
  if (!uid) throw new Error("Login required.");

  const chatRef = doc(chatsCollection);

  await setDoc(chatRef, {
    ownerUid: uid,
    title: makeTitle(firstMessage) || "New Chat",
    lastMessage: firstMessage.trim().slice(0, 500),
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
  if (!uid || !chatId) {
    throw new Error("Invalid chat information.");
  }

  const cleanText = text.trim();
  if (!cleanText) return;

  const chatRef = doc(db, "aiChats", chatId);
  const chatSnapshot = await getDoc(chatRef);

  if (!chatSnapshot.exists() || chatSnapshot.data().ownerUid !== uid) {
    throw new Error("You do not have access to this chat.");
  }

  const messagesRef = collection(chatRef, "messages");

  await addDoc(messagesRef, {
    ownerUid: uid,
    role,
    text: cleanText,
    createdAt: serverTimestamp(),
  });

  await updateDoc(chatRef, {
    lastMessage: cleanText.slice(0, 500),
    updatedAt: serverTimestamp(),
  });
}

export async function getAIChats(uid: string): Promise<AIChatSummary[]> {
  if (!uid) throw new Error("Login required.");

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
      title: data.title || "New Chat",
      lastMessage: data.lastMessage || "",
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
    };
  });
}

export async function getAIChatMessages(
  uid: string,
  chatId: string,
): Promise<AIChatMessage[]> {
  if (!uid || !chatId) {
    throw new Error("Invalid chat information.");
  }

  const chatRef = doc(db, "aiChats", chatId);
  const chatSnapshot = await getDoc(chatRef);

  if (!chatSnapshot.exists() || chatSnapshot.data().ownerUid !== uid) {
    throw new Error("You do not have access to this chat.");
  }

  const messagesRef = collection(chatRef, "messages");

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
      text: data.text || "",
      createdAt: data.createdAt,
    };
  });
}
