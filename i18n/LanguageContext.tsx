import React, { createContext, useContext, useEffect, useState } from 'react';
import { I18nManager } from 'react-native';
import { SupportedLanguage } from '@/types';
import { preferencesService } from '@/services/preferencesService';
import { translations, TranslationKey } from './translations';

interface LanguageContextType {
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => void;
  cycleLanguage: () => void;
  t: (key: TranslationKey) => string;
  isRTL: boolean;
}

const LanguageContext = createContext<LanguageContextType>({
  language: 'en',
  setLanguage: () => {},
  cycleLanguage: () => {},
  t: (key: TranslationKey) => translations.en[key] || '',
  isRTL: false,
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<SupportedLanguage>('en');

  useEffect(() => {
    let mounted = true;
    preferencesService.getPreferences().then((prefs) => {
      if (mounted) {
        setLanguageState(prefs.language);
        try {
          I18nManager.allowRTL(prefs.language === 'ar');
        } catch {}
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const setLanguage = (lang: SupportedLanguage) => {
    setLanguageState(lang);
    try {
      I18nManager.allowRTL(lang === 'ar');
    } catch {}
    preferencesService.updatePreferences({ language: lang }).catch(() => {});
  };

  const cycleLanguage = () => {
    const order: SupportedLanguage[] = ['en', 'am', 'ar'];
    const next = order[(order.indexOf(language) + 1) % order.length];
    setLanguage(next);
  };

  const t = (key: TranslationKey): string => {
    const langDict = translations[language] || translations.en;
    return (langDict as Record<string, string>)[key] || translations.en[key] || key;
  };

  const isRTL = language === 'ar';

  return (
    <LanguageContext.Provider value={{ language, setLanguage, cycleLanguage, t, isRTL }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => useContext(LanguageContext);
