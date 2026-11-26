
import { storage } from "@/src/utils/storage";

export type AppLanguage = "en" | "ur";

export const getAppLanguage = (): AppLanguage => {
    return storage.getString("app_language") === "ur" ? "ur" : "en";
};

export const appText = (english: string, urdu: string): string => {
    return getAppLanguage() === "ur" ? urdu : english;
};

export const appTextWithValues = (
    english: string,
    urdu: string,
    values: Record<string, string | number>,
): string => {
    const template = appText(english, urdu);

    return Object.entries(values).reduce(
        (result, [key, value]) =>
            result.replaceAll(`{${key}}`, String(value)),
        template,
    );
};
