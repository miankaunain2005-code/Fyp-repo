
import { useLanguage } from "@/src/context/LanguageContext";
import {
    lookupTranslation,
    TranslationKey,
    TranslationParams,
} from "@/src/i18n";

export function useTranslation() {
    const { language } = useLanguage();

    const t = (
        key: TranslationKey,
        params?: TranslationParams,
    ): string => {
        return lookupTranslation(language, key, params);
    };

    return { t, language };
}
