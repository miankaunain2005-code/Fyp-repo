
import {
    AppLanguage,
    lookupTranslation,
    TranslationKey,
    TranslationParams,
} from "@/src/i18n";
import { storage } from "@/src/utils/storage";

export type { AppLanguage };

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

export const appTranslate = (
    key: TranslationKey,
    params?: TranslationParams,
): string => {
    return lookupTranslation(getAppLanguage(), key, params);
};

export const appLocale = (): string =>
    getAppLanguage() === "ur" ? "ur-PK" : "en-GB";
