import { TRANSLATIONS } from "@/constants/Translations";
import { LanguageManager } from "@/managers/language/LanguageManager";
import type {
  CardTranslation,
  Lang,
  TranslationStructure,
} from "@/types/GameTypes";
import {
  createContext,
  useCallback,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export interface LanguageProviderProps {
  children: ReactNode;
}

export interface LanguageContextValue {
  language: Lang;
  t: TranslationStructure;
  setLanguage: (newLang: Lang) => void;
  getCardTranslation: (cardId: string) => CardTranslation;
}

export const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: LanguageProviderProps) {
  const manager = LanguageManager.getInstance();

  const [language, setLanguageState] = useState<Lang>(manager.currentLang);

  const setLanguage = useCallback(
    (newLang: Lang) => {
      manager.setLanguage(newLang);
      setLanguageState(newLang);
    },
    [manager],
  );

  const getCardTranslation = useCallback(
    (cardId: string) => manager.getCardTranslation(cardId),
    [manager, language],
  );

  const t = TRANSLATIONS[language];

  //to avoid re-rends or create a new provider render
  const value = useMemo(
    () => ({ language, t, setLanguage, getCardTranslation }),
    [language, t, setLanguage, getCardTranslation],
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}
