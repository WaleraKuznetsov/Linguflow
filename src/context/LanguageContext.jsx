import { createContext, useContext, useEffect, useState } from 'react';
import { translations } from '@/i18n/translations';

const LanguageContext = createContext({});

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used within LanguageProvider');
  return context;
};

export const LanguageProvider = ({ children }) => {
  const [lang, setLang] = useState(() => {
    if (typeof window === 'undefined') return 'ru';
    return localStorage.getItem('linguflow_lang') || 'ru';
  });

  useEffect(() => {
    localStorage.setItem('linguflow_lang', lang);
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'ru';
  }, [lang]);

  const t = (key, paramsOrFallback, maybeParams) => {
    let value = translations[lang]?.[key] ?? translations.ru[key] ?? key;
    const params =
      paramsOrFallback && typeof paramsOrFallback === 'object'
        ? paramsOrFallback
        : maybeParams;
    if (params) {
      value = String(value).replace(/\{(\w+)\}/g, (match, name) =>
        params[name] !== undefined ? String(params[name]) : match,
      );
    }
    return value;
  };

  const toggleLang = () => setLang((prev) => (prev === 'ru' ? 'zh' : 'ru'));

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
};
