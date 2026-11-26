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