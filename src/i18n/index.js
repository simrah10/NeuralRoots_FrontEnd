import en from './en.js';
import hi from './hi.js';
import te from './te.js';

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English', native: 'English', bcp47: 'en-IN' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी', bcp47: 'hi-IN' },
  { code: 'te', label: 'Telugu', native: 'తెలుగు', bcp47: 'te-IN' },
];

export const LOCALE_MAP = {
  en: 'en-IN',
  hi: 'hi-IN',
  te: 'te-IN',
};

export const TEXT_SIZES = [
  { id: 'normal', shortLabel: 'A', labelKey: 'a11y.textNormal' },
  { id: 'large', shortLabel: 'A+', labelKey: 'a11y.textLarge' },
  { id: 'xlarge', shortLabel: 'A++', labelKey: 'a11y.textXLarge' },
];

const DICTIONARIES = { en, hi, te };

export function normalizeLanguage(code) {
  if (code === 'hi' || code === 'te' || code === 'en') return code;
  return 'en';
}

function getByPath(obj, path) {
  if (!obj || !path) return undefined;
  const parts = path.split('.');
  let cur = obj;
  for (const part of parts) {
    if (cur == null || typeof cur !== 'object') return undefined;
    cur = cur[part];
  }
  return cur;
}

function interpolate(template, vars) {
  if (typeof template !== 'string' || !vars) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_, token) =>
    vars[token] !== undefined && vars[token] !== null ? String(vars[token]) : `{{${token}}}`
  );
}

/**
 * Resolve a translation key for the given language with automatic English fallback.
 * Never mutates API data or identifiers.
 */
export function translate(lang, key, vars) {
  const safeLang = normalizeLanguage(lang);
  const dict = DICTIONARIES[safeLang] || en;
  let value = getByPath(dict, key);
  if (value === undefined && safeLang !== 'en') {
    value = getByPath(en, key);
  }
  if (value === undefined) return key;
  return typeof value === 'string' ? interpolate(value, vars) : value;
}

export function getBcp47Locale(lang) {
  return LOCALE_MAP[normalizeLanguage(lang)] || 'en-IN';
}
