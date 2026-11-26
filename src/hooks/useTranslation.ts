import { useLanguage } from "@/src/context/LanguageContext";
import { TranslationKey, translations } from "@/src/i18n";

export function useTranslation() {
    const { language } = useLanguage();

    const t = (key: TranslationKey): string => {
        const dictionary: any = translations[language];

        const value = key
            .split(".")
            .reduce((current: any, part) => current?.[part], dictionary);

        return typeof value === "string" ? value : key;
    };

    return { t, language };
}