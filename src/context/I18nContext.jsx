import { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import {
  SUPPORTED_LANGUAGES,
  TEXT_SIZES,
  normalizeLanguage,
  translate,
  getBcp47Locale,
} from '../i18n';

const LANG_STORAGE_KEY = 'nr_language';
const TEXT_SIZE_STORAGE_KEY = 'nr_text_size';
const LEGACY_APP_KEY = 'ssnf_state_v1';

const I18nContext = createContext(null);

function loadInitialLanguage() {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved) return normalizeLanguage(saved);
    const legacyRaw = localStorage.getItem(LEGACY_APP_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      if (legacy?.language) return normalizeLanguage(legacy.language);
    }
  } catch {
    // ignore storage errors
  }
  return 'en';
}

function loadInitialTextSize() {
  try {
    const saved = localStorage.getItem(TEXT_SIZE_STORAGE_KEY);
    if (saved === 'normal' || saved === 'large' || saved === 'xlarge') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'normal';
}

export function I18nProvider({ children }) {
  const [language, setLanguageState] = useState(loadInitialLanguage);
  const [textSize, setTextSizeState] = useState(loadInitialTextSize);

  const setLanguage = useCallback((code) => {
    setLanguageState(normalizeLanguage(code));
  }, []);

  const setTextSize = useCallback((size) => {
    if (size === 'normal' || size === 'large' || size === 'xlarge') {
      setTextSizeState(size);
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, language);
    } catch {
      // ignore storage quota errors
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
    }
  }, [language]);

  useEffect(() => {
    try {
      localStorage.setItem(TEXT_SIZE_STORAGE_KEY, textSize);
    } catch {
      // ignore storage quota errors
    }
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.textSize = textSize;
    }
  }, [textSize]);

  const t = useCallback(
    (key, vars) => translate(language, key, vars),
    [language]
  );

  const locale = useMemo(() => getBcp47Locale(language), [language]);
  const languageMeta = useMemo(
    () => SUPPORTED_LANGUAGES.find((l) => l.code === language) || SUPPORTED_LANGUAGES[0],
    [language]
  );

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      languageMeta,
      locale,
      t,
      textSize,
      setTextSize,
      languages: SUPPORTED_LANGUAGES,
      textSizes: TEXT_SIZES,
    }),
    [language, setLanguage, languageMeta, locale, t, textSize, setTextSize]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used inside I18nProvider');
  }
  return ctx;
}
