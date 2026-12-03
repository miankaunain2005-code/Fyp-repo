
import en from "./en";
import ur from "./ur";

export type AppLanguage = "en" | "ur";

export const translations = {
    en,
    ur,
};

type NestedKeys<T> = {
    [K in keyof T & string]: T[K] extends object
    ? `${K}.${NestedKeys<T[K]>}`
    : K;
}[keyof T & string];

export type TranslationKey = NestedKeys<typeof en>;

export type TranslationParams = Record<
    string,
    string | number | null | undefined
>;

export const interpolate = (
    text: string,
    params?: TranslationParams,
): string => {
    if (!params) return text;

    return text.replace(/\{(\w+)\}/g, (match, name) => {
        const value = params[name];

        return value === undefined || value === null
            ? match
            : String(value);
    });
};

export const lookupTranslation = (
    language: AppLanguage,
    key: TranslationKey,
    params?: TranslationParams,
): string => {
    const find = (lang: AppLanguage) =>
        key.split(".").reduce(
            (current: any, part) => current?.[part],
            translations[lang] as any,
        );

    const value = find(language);
    const fallback = typeof value === "string" ? value : find("en");

    return typeof fallback === "string"
        ? interpolate(fallback, params)
        : key;
};
