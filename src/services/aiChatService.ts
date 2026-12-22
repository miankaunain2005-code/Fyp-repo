import { auth } from "../config/firebaseConfig";

export type AIChatRole =
  | "patient"
  | "doctor"
  | "pharmacy"
  | "reception"
  | "lab"
  | "admin";

export type AIChatHistoryItem = {
  role: "user" | "model";
  text: string;
};

export type AIImageInput = {
  base64: string;
  mimeType: "image/jpeg" | "image/png" | "image/webp";
};

export type MedicalChatError = Error & {
  code?: string;
  resetAt?: string;
};

export type MedicalChatSession = {
  role: AIChatRole;
  history: AIChatHistoryItem[];
};

const AI_WORKER_URL =
  "https://sparkling-sound-8c79.devtrial-kaunain.workers.dev";

const MAX_IMAGE_BASE64 = 4_500_000;
const MAX_MESSAGE_LENGTH = 8_000;

export async function createMedicalChatSession(
  role: AIChatRole,
  history: AIChatHistoryItem[] = [],
): Promise<MedicalChatSession> {
  return {
    role,
    history: history.slice(-30).map((item) => ({
      role: item.role,
      text: String(item.text || "").slice(0, MAX_MESSAGE_LENGTH),
    })),
  };
}

export async function sendMedicalMessage(
  chat: MedicalChatSession,
  message: string,
  image?: AIImageInput,
): Promise<string> {
  const cleanMessage = message.trim();

  if (!cleanMessage && !image) {
    throw new Error("Please enter a message or select an image.");
  }

  if (cleanMessage.length > MAX_MESSAGE_LENGTH) {
    throw new Error("Message is too long. Please shorten it and try again.");
  }

  const currentUser = auth.currentUser;

  if (!currentUser) {
    throw new Error("Please sign in again.");
  }

  if (image) {
    if (!image.base64 || image.base64.length > MAX_IMAGE_BASE64) {
      throw new Error("Image is too large. Please select a smaller image.");
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(image.mimeType)) {
      throw new Error("Unsupported image format.");
    }
  }

  const idToken = await currentUser.getIdToken();

  const response = await fetch(AI_WORKER_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      history: chat.history.slice(-30),
      message: cleanMessage || "Please explain the uploaded image.",
      ...(image
        ? {
            image: {
              mimeType: image.mimeType,
              data: image.base64,
            },
          }
        : {}),
    }),
  });

  let data: any;

  try {
    data = await response.json();
  } catch {
    throw new Error(
      "The AI service returned an invalid response. Please try again.",
    );
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error(
        "Your session is invalid or your account has no AI access. Please sign in again.",
      );
    }

    if (response.status === 413) {
      throw new Error(
        "The image or message is too large. Please try a smaller image.",
      );
    }

    if (response.status === 429) {
      const limitError = new Error(
        typeof data?.error === "string"
          ? data.error
          : "Daily AI limit reached.",
      ) as MedicalChatError;

      if (
        data?.code === "USER_DAILY_LIMIT" ||
        data?.code === "GLOBAL_DAILY_LIMIT"
      ) {
        limitError.code = data.code;
        limitError.resetAt =
          typeof data?.resetAt === "string" ? data.resetAt : undefined;
      }

      throw limitError;
    }

    throw new Error(
      typeof data?.error === "string"
        ? data.error
        : "Unable to get AI response. Please try again.",
    );
  }

  const answer = String(data?.answer || "").trim();

  if (!answer) {
    throw new Error("The AI could not generate a response. Please try again.");
  }

  if (!image) {
    chat.history.push(
      { role: "user", text: cleanMessage },
      { role: "model", text: answer },
    );

    if (chat.history.length > 30) {
      chat.history.splice(0, chat.history.length - 30);
    }
  }

  return answer;
}
