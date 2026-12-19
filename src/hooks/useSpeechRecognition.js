import { useState, useRef, useEffect, useCallback } from 'react';
import { getBcp47Locale } from '../i18n';

function getSpeechRecognitionConstructor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

/**
 * Reusable browser Web Speech API hook for English (en-IN), Hindi (hi-IN), and Telugu (te-IN).
 * Falls back gracefully when unsupported or when microphone permission is denied.
 * Never touches or sends any API keys to the browser.
 */
export function useSpeechRecognition({ language = 'en', onFinalTranscript, onError } = {}) {
  const [supported] = useState(() => Boolean(getSpeechRecognitionConstructor()));
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');

  const recognitionRef = useRef(null);
  const finalCallbackRef = useRef(onFinalTranscript);
  const errorCallbackRef = useRef(onError);
  const accumulatedRef = useRef('');
  const dispatchedRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    finalCallbackRef.current = onFinalTranscript;
  }, [onFinalTranscript]);

  useEffect(() => {
    errorCallbackRef.current = onError;
  }, [onError]);

  const stop = useCallback(() => {
    const rec = recognitionRef.current;
    if (rec) {
      try {
        rec.stop();
      } catch {
        // ignore if already stopped
      }
    }
  }, []);

  const abort = useCallback(() => {
    const rec = recognitionRef.current;
    recognitionRef.current = null;
    if (rec) {
      try {
        rec.onresult = null;
        rec.onerror = null;
        rec.onend = null;
        rec.abort();
      } catch {
        // ignore abort errors
      }
    }
    if (mountedRef.current) {
      setIsListening(false);
      setInterimTranscript('');
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abort();
    };
  }, [abort]);

  const start = useCallback(
    (langOverride) => {
      const Ctor = getSpeechRecognitionConstructor();
      if (!Ctor) return false;

      abort();
      accumulatedRef.current = '';
      dispatchedRef.current = false;

      const rec = new Ctor();
      rec.lang = getBcp47Locale(langOverride || language);
      rec.continuous = false;
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      rec.onstart = () => {
        if (!mountedRef.current) return;
        setIsListening(true);
        setInterimTranscript('');
      };

      rec.onresult = (event) => {
        if (!mountedRef.current) return;
        let finalText = '';
        let interimText = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result?.[0]?.transcript || '';
          if (result.isFinal) {
            finalText += `${text} `;
          } else {
            interimText += text;
          }
        }
        if (finalText.trim()) {
          accumulatedRef.current = `${accumulatedRef.current} ${finalText}`.trim();
        }
        setInterimTranscript(interimText.trim() || accumulatedRef.current);
      };

      rec.onerror = (event) => {
        const code = event?.error || 'unknown';
        // 'aborted' fires when user clicks Stop or component unmounts; not an error to display
        if (code === 'aborted') return;
        if (mountedRef.current) {
          setIsListening(false);
          setInterimTranscript('');
        }
        recognitionRef.current = null;
        errorCallbackRef.current?.(code);
      };

      rec.onend = () => {
        recognitionRef.current = null;
        const text = accumulatedRef.current.trim();
        accumulatedRef.current = '';
        if (mountedRef.current) {
          setIsListening(false);
          setInterimTranscript('');
        }
        if (text && !dispatchedRef.current) {
          dispatchedRef.current = true;
          finalCallbackRef.current?.(text);
        }
      };

      recognitionRef.current = rec;
      try {
        rec.start();
        return true;
      } catch {
        recognitionRef.current = null;
        if (mountedRef.current) setIsListening(false);
        errorCallbackRef.current?.('start_failed');
        return false;
      }
    },
    [abort, language]
  );

  return {
    supported,
    isListening,
    interimTranscript,
    start,
    stop,
    abort,
  };
}
