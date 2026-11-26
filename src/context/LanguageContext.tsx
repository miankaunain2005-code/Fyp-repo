import { AppLanguage } from "@/src/i18n";
import { storage } from "@/src/utils/storage";
import React, {
    createContext,
    ReactNode,
    useContext,
    useState,
} from "react";

type LanguageContextType = {
    language: AppLanguage;
    isUrdu: boolean;
    setLanguage: (language: AppLanguage) => void;
};

const LANGUAGE_STORAGE_KEY = "app_language";

const LanguageContext = createContext<LanguageContextType | undefined>(
    undefined
);

export function LanguageProvider({ children }: { children: ReactNode }) {
    const [language, setLanguageState] = useState<AppLanguage>(() => {
        const savedLanguage = storage.getString(LANGUAGE_STORAGE_KEY);

        return savedLanguage === "ur" ? "ur" : "en";
    });

    const setLanguage = (nextLanguage: AppLanguage) => {
        storage.set(LANGUAGE_STORAGE_KEY, nextLanguage);
        setLanguageState(nextLanguage);
    };

    return (
        <LanguageContext.Provider
            value={{
                language,
                isUrdu: language === "ur",
                setLanguage,
            }}
        >
            {children}
        </LanguageContext.Provider>
    );
}

export function useLanguage() {
    const context = useContext(LanguageContext);

    if (!context) {
        throw new Error("useLanguage must be used inside LanguageProvider");
    }

    return context;
}