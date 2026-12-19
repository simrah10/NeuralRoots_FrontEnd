import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from 'react';
import { useLocation } from 'react-router-dom';
import { useI18n } from './I18nContext';
import { getBcp47Locale, SUPPORTED_LANGUAGES } from '../i18n';

const SpeechContext = createContext(null);

function isSpeechSupported() {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

function findBestVoice(voices, bcp47) {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  const target = (bcp47 || 'en-IN').toLowerCase();
  const baseLang = target.split('-')[0];
  return (
    voices.find((v) => (v.lang || '').toLowerCase() === target) ||
    voices.find((v) => (v.lang || '').toLowerCase().startsWith(`${baseLang}-`)) ||
    voices.find((v) => (v.lang || '').toLowerCase() === baseLang) ||
    null
  );
}

export function SpeechProvider({ children }) {
  const { language, t } = useI18n();
  const { pathname } = useLocation();
  const [supported] = useState(isSpeechSupported);
  const [voices, setVoices] = useState([]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingId, setSpeakingId] = useState(null);
  const [lastAttemptId, setLastAttemptId] = useState(null);
  const [statusMessage, setStatusMessage] = useState(null);

  const tokenRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    if (!supported) return undefined;

    const loadVoices = () => {
      try {
        setVoices(window.speechSynthesis.getVoices() || []);
      } catch {
        setVoices([]);
      }
    };

    loadVoices();
    window.speechSynthesis.addEventListener?.('voiceschanged', loadVoices);
    return () => {
      mountedRef.current = false;
      window.speechSynthesis.removeEventListener?.('voiceschanged', loadVoices);
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore cancel errors on unmount
      }
    };
  }, [supported]);

  const stop = useCallback(() => {
    tokenRef.current += 1;
    if (supported) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore browser cancel errors
      }
    }
    if (mountedRef.current) {
      setIsSpeaking(false);
      setSpeakingId(null);
      setLastAttemptId(null);
    }
  }, [supported]);

  // Stop speech whenever user navigates to another route or switches language
  useEffect(() => {
    stop();
    setStatusMessage(null);
  }, [pathname, language, stop]);

  const speak = useCallback(
    (text, { id = null, langOverride = null, bcp47Override = null } = {}) => {
      const cleaned = typeof text === 'string' ? text.replace(/[*_`#>]+/g, '').trim() : '';
      if (!cleaned) return false;

      if (!supported) {
        setLastAttemptId(id);
        setStatusMessage(t('a11y.ttsUnsupported'));
        return false;
      }

      stop();
      setLastAttemptId(id);
      setStatusMessage(null);

      const effectiveLang = langOverride || language;
      const targetLocale = bcp47Override || getBcp47Locale(effectiveLang);
      const currentVoices =
        voices.length > 0 ? voices : window.speechSynthesis.getVoices?.() || [];
      const matchedVoice = findBestVoice(currentVoices, targetLocale);

      if (currentVoices.length > 0 && !matchedVoice) {
        const langNative =
          SUPPORTED_LANGUAGES.find((l) => l.code === effectiveLang)?.native || effectiveLang;
        setStatusMessage(t('a11y.ttsVoiceMissing', { lang: langNative }));
      }

      const myToken = tokenRef.current;

      try {
        const utterance = new window.SpeechSynthesisUtterance(cleaned);
        utterance.lang = targetLocale;
        if (matchedVoice) {
          utterance.voice = matchedVoice;
        }
        utterance.rate = 0.96;

        utterance.onstart = () => {
          if (!mountedRef.current || tokenRef.current !== myToken) return;
          setIsSpeaking(true);
          setSpeakingId(id);
        };
        utterance.onend = () => {
          if (!mountedRef.current || tokenRef.current !== myToken) return;
          setIsSpeaking(false);
          setSpeakingId(null);
        };
        utterance.onerror = () => {
          if (!mountedRef.current || tokenRef.current !== myToken) return;
          setIsSpeaking(false);
          setSpeakingId(null);
        };

        window.speechSynthesis.speak(utterance);
        return true;
      } catch {
        if (mountedRef.current) {
          setIsSpeaking(false);
          setSpeakingId(null);
          setStatusMessage(t('a11y.ttsUnsupported'));
        }
        return false;
      }
    },
    [language, stop, supported, t, voices]
  );

  const voiceAvailable = useMemo(() => {
    if (!supported) return false;
    if (voices.length === 0) return true; // voices may not have loaded yet
    return Boolean(findBestVoice(voices, getBcp47Locale(language)));
  }, [language, supported, voices]);

  const value = useMemo(
    () => ({
      supported,
      isSpeaking,
      speakingId,
      lastAttemptId,
      voiceAvailable,
      statusMessage,
      clearStatus: () => setStatusMessage(null),
      speak,
      stop,
    }),
    [supported, isSpeaking, speakingId, lastAttemptId, voiceAvailable, statusMessage, speak, stop]
  );

  return <SpeechContext.Provider value={value}>{children}</SpeechContext.Provider>;
}

export function useSpeech() {
  const ctx = useContext(SpeechContext);
  if (!ctx) {
    throw new Error('useSpeech must be used inside SpeechProvider');
  }
  return ctx;
}
