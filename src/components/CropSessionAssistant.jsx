import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Sparkles,
  Send,
  Mic,
  Square,
  RotateCcw,
  Volume2,
  VolumeX,
  AlertCircle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ArrowRight,
  Edit3,
  Globe,
  MapPin,
  Lock,
  StopCircle,
  PlusCircle,
} from 'lucide-react';
import { api } from '../services/api';
import { QUALITY_GRADES, STORAGE_OPTIONS } from '../data/cropsData';
import { formatQuantity, formatDateReadable } from '../utils/formatters';
import { useI18n } from '../context/I18nContext';
import { useApp } from '../context/AppContext';
import { useSpeech } from '../context/SpeechContext';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { getBcp47Locale } from '../i18n';
import ListenButton from './ListenButton';
import MarketPriceDisplay from './MarketPriceDisplay';

const SESSION_STORAGE_KEY = 'neuralroots_crop_session_id';
const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
const MAX_MESSAGE_CHARS = 1500;

const RECORDING_CANDIDATES = [
  { mimeType: 'audio/webm;codecs=opus', ext: 'webm' },
  { mimeType: 'audio/webm', ext: 'webm' },
  { mimeType: 'audio/ogg;codecs=opus', ext: 'ogg' },
  { mimeType: 'audio/ogg', ext: 'ogg' },
  { mimeType: 'audio/mp4', ext: 'mp4' },
  { mimeType: 'audio/wav', ext: 'wav' },
];

const HARVEST_STATUS_OPTIONS = [
  { id: 'harvested', labelKey: 'cropAssistant.harvestedReady' },
  { id: 'still_growing', labelKey: 'cropAssistant.stillGrowing' },
];

function getExtensionForMime(mimeType) {
  const base = (mimeType || '').split(';')[0].trim().toLowerCase();
  if (base === 'audio/ogg') return 'ogg';
  if (base === 'audio/mp4' || base === 'audio/m4a' || base === 'audio/x-m4a') return 'mp4';
  if (base === 'audio/wav' || base === 'audio/x-wav' || base === 'audio/wave') return 'wav';
  if (base === 'audio/mpeg' || base === 'audio/mp3') return 'mp3';
  if (base === 'audio/aac') return 'aac';
  if (base === 'audio/flac') return 'flac';
  return 'webm';
}

function pickRecorderMimeType() {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return { mimeType: '', ext: 'webm' };
  }
  for (const candidate of RECORDING_CANDIDATES) {
    if (MediaRecorder.isTypeSupported(candidate.mimeType)) {
      return candidate;
    }
  }
  return { mimeType: '', ext: 'webm' };
}

function formatErrorInfo(err, t, fallback) {
  const status = typeof err?.status === 'number' ? err.status : null;
  const serverMsg = err?.message;

  if (status === 429) {
    return {
      status,
      title: t('cropAssistant.errors.rateLimitTitle'),
      message: serverMsg || t('cropAssistant.errors.rateLimitMsg'),
      code: err?.details?.code || 'quota_exceeded',
    };
  }
  if (status === 504) {
    return {
      status,
      title: t('cropAssistant.errors.timeoutTitle'),
      message: serverMsg || t('cropAssistant.errors.timeoutMsg'),
      code: err?.details?.code || 'timeout',
    };
  }
  if (status === 502) {
    return {
      status,
      title: t('cropAssistant.errors.badGatewayTitle'),
      message: serverMsg || t('cropAssistant.errors.badGatewayMsg'),
      code: err?.details?.code || 'api_error',
    };
  }
  if (status === 503) {
    if (err?.details?.code === 'missing_api_key') {
      return {
        status,
        title: t('integration.geminiNotConfiguredTitle'),
        message: t('integration.geminiNotConfiguredDesc'),
        code: 'missing_api_key',
      };
    }
    return {
      status,
      title: t('cropAssistant.errors.unavailableTitle'),
      message: serverMsg || t('cropAssistant.errors.unavailableMsg'),
      code: err?.details?.code || 'ai_unavailable',
    };
  }
  if (status === 409) {
    return {
      status,
      title: t('cropAssistant.errors.alreadySubmittedTitle'),
      message: serverMsg || t('cropAssistant.errors.alreadySubmittedMsg'),
      code: err?.details?.code || 'already_submitted',
    };
  }
  if (status === 413) {
    return {
      status,
      title: t('cropAssistant.errors.tooLargeTitle'),
      message: serverMsg || t('cropAssistant.errors.tooLargeMsg'),
      code: 'payload_too_large',
    };
  }
  if (status === 0) {
    return {
      status,
      title: t('cropAssistant.errors.networkTitle'),
      message: serverMsg || t('cropAssistant.errors.networkMsg'),
      code: 'network_error',
    };
  }
  return {
    status,
    title: t('cropAssistant.errors.genericTitle'),
    message: serverMsg || fallback || t('cropAssistant.errors.genericMsg'),
    code: err?.details?.code || 'request_error',
  };
}

function formatTimer(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function CropSessionAssistant({
  crops,
  form,
  language,
  onLanguageChange,
  initialManualData,
  manualEditedFields,
  onSessionFieldsSync,
  onManualFieldEdit,
  onSwitchToManual,
  onPopulateForm,
  onConfirmed,
}) {
  const { backendOnline, geminiConfigured } = useApp();
  const { t, languages } = useI18n();
  const { supported: speechSupported, isSpeaking, speakingId, speak, stop: stopSpeech } = useSpeech();

  const effectiveLang = languages.some((l) => l.code === language) ? language : 'en';

  const [session, setSession] = useState(null);
  const [inputText, setInputText] = useState('');
  const [isStarting, setIsStarting] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isRepeating, setIsRepeating] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [errorInfo, setErrorInfo] = useState(null);
  const [failedAction, setFailedAction] = useState(null);
  const [confirmErrors, setConfirmErrors] = useState({});
  const [syncState, setSyncState] = useState('idle'); // idle | saving | saved | error
  const [syncError, setSyncError] = useState(null);
  const [pendingRestartConfirm, setPendingRestartConfirm] = useState(false);
  const [sessionFieldsOpen, setSessionFieldsOpen] = useState(true);
  const [notice, setNotice] = useState(null);

  const threadEndRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const chunksRef = useRef([]);
  const recordTimerRef = useRef(null);
  const patchTimerRef = useRef(null);
  const pendingPatchFieldsRef = useRef({});
  const pendingClearFieldsRef = useRef(new Set());
  const sessionRef = useRef(null);
  const mutedRef = useRef(false);
  const initRanRef = useRef(false);
  const mountedRef = useRef(true);
  const lastSpokenIdRef = useRef(null);
  const prevGlobalLangRef = useRef(effectiveLang);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    mutedRef.current = isMuted;
  }, [isMuted]);

  // Reflect global navbar language changes cleanly inside an active session
  useEffect(() => {
    if (prevGlobalLangRef.current !== effectiveLang) {
      prevGlobalLangRef.current = effectiveLang;
      if (sessionRef.current && sessionRef.current.language !== effectiveLang) {
        const langNative = languages.find((l) => l.code === effectiveLang)?.native || effectiveLang;
        setNotice(t('cropAssistant.langChangedNotice', { lang: langNative }));
      }
    }
  }, [effectiveLang, languages, t]);

  const stopRecordingTracks = useCallback(() => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((tr) => tr.stop());
      mediaStreamRef.current = null;
    }
  }, []);

  const sendTextMessageRef = useRef(null);

  const handleSpeechResult = useCallback((transcript) => {
    const cleaned = (transcript || '').trim();
    if (!cleaned || !mountedRef.current) return;
    setInputText(cleaned);
    sendTextMessageRef.current?.(cleaned);
  }, []);

  const handleSpeechError = useCallback(
    (code) => {
      if (!mountedRef.current) return;
      if (code === 'not-allowed' || code === 'permission-denied') {
        setErrorInfo({
          status: null,
          title: t('cropAssistant.errors.micDeniedTitle'),
          message: t('cropAssistant.errors.micDeniedMsg'),
          code: 'mic_denied',
        });
        return;
      }
      if (code === 'no-speech') {
        setNotice(t('cropAssistant.errors.emptyAudioMsg'));
        return;
      }
      setErrorInfo({
        status: null,
        title: t('cropAssistant.errors.micFailedTitle'),
        message: t('cropAssistant.errors.micFailedMsg'),
        code: `speech_${code}`,
      });
    },
    [t]
  );

  const {
    supported: webSpeechSupported,
    isListening: isSpeechListening,
    interimTranscript,
    start: startSpeechRecognition,
    stop: stopSpeechRecognition,
    abort: abortSpeechRecognition,
  } = useSpeechRecognition({
    language: effectiveLang,
    onFinalTranscript: handleSpeechResult,
    onError: handleSpeechError,
  });

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopSpeech();
      abortSpeechRecognition();
      stopRecordingTracks();
      if (patchTimerRef.current) {
        clearTimeout(patchTimerRef.current);
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, [abortSpeechRecognition, stopRecordingTracks, stopSpeech]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [session?.messages?.length, isSending]);

  const applySessionUpdate = useCallback(
    (nextSession, { explicitCorrections = [], shouldAutoSpeak = false } = {}) => {
      if (!nextSession || !mountedRef.current) return;
      setSession(nextSession);
      if (nextSession.sessionId) {
        try {
          sessionStorage.setItem(SESSION_STORAGE_KEY, nextSession.sessionId);
        } catch {
          // ignore storage errors
        }
      }
      if (nextSession.formFields) {
        onSessionFieldsSync(nextSession.formFields, nextSession.fieldSources || {}, explicitCorrections);
      }

      if (shouldAutoSpeak && !mutedRef.current && nextSession.tts?.shouldSpeak && nextSession.tts?.text) {
        const lastAssistantId =
          nextSession.lastReply?.id || nextSession.messages?.[nextSession.messages.length - 1]?.id;
        if (lastAssistantId && lastAssistantId !== lastSpokenIdRef.current) {
          lastSpokenIdRef.current = lastAssistantId;
          speak(nextSession.tts.text, {
            id: lastAssistantId,
            langOverride: nextSession.language || effectiveLang,
            bcp47Override: nextSession.tts.bcp47 || getBcp47Locale(nextSession.language || effectiveLang),
          });
        }
      }
    },
    [effectiveLang, onSessionFieldsSync, speak]
  );

  const startNewSession = useCallback(
    async (langOverride, { useInitialManual = false } = {}) => {
      const lang = langOverride || effectiveLang;
      stopSpeech();
      setIsStarting(true);
      setErrorInfo(null);
      setFailedAction(null);
      setConfirmErrors({});
      setNotice(null);
      setSyncState('idle');
      setSyncError(null);
      setPendingRestartConfirm(false);

      const initialPayload =
        useInitialManual && initialManualData && Object.keys(initialManualData).length > 0
          ? initialManualData
          : undefined;

      try {
        const started = await api.startCropSession({
          language: lang,
          initialFormData: initialPayload,
        });
        lastSpokenIdRef.current = null;
        applySessionUpdate(started, { shouldAutoSpeak: true });
      } catch (err) {
        if (!mountedRef.current) return;
        setErrorInfo(formatErrorInfo(err, t, t('cropAssistant.errors.unavailableMsg')));
        setFailedAction({ type: 'start', payload: { lang, useInitialManual } });
      } finally {
        if (mountedRef.current) setIsStarting(false);
      }
    },
    [applySessionUpdate, effectiveLang, initialManualData, stopSpeech, t]
  );

  // Restore existing active session via GET or start a fresh one on first open
  useEffect(() => {
    if (initRanRef.current) return;
    initRanRef.current = true;

    async function initialize() {
      let savedId = null;
      try {
        savedId = sessionStorage.getItem(SESSION_STORAGE_KEY);
      } catch {
        savedId = null;
      }

      if (savedId) {
        setIsStarting(true);
        try {
          const existing = await api.getCropSession(savedId);
          if (!mountedRef.current) return;
          if (existing && existing.status !== 'submitted' && existing.status !== 'cancelled') {
            lastSpokenIdRef.current = existing.lastReply?.id || null;
            applySessionUpdate(existing, { shouldAutoSpeak: false });
            setIsStarting(false);
            return;
          }
          sessionStorage.removeItem(SESSION_STORAGE_KEY);
        } catch (err) {
          if (!mountedRef.current) return;
          if (err?.status === 404 || err?.status === 400) {
            try {
              sessionStorage.removeItem(SESSION_STORAGE_KEY);
            } catch {
              // ignore
            }
          } else {
            setErrorInfo(formatErrorInfo(err, t, t('cropAssistant.errors.networkMsg')));
            setFailedAction({ type: 'restore', payload: { sessionId: savedId } });
            setIsStarting(false);
            return;
          }
        } finally {
          if (mountedRef.current) setIsStarting(false);
        }
      }

      await startNewSession(effectiveLang, { useInitialManual: true });
    }

    initialize();
  }, [applySessionUpdate, effectiveLang, startNewSession, t]);

  const flushPendingPatches = useCallback(async () => {
    if (patchTimerRef.current) {
      clearTimeout(patchTimerRef.current);
      patchTimerRef.current = null;
    }

    const active = sessionRef.current;
    if (!active?.sessionId || active.status === 'submitted') return true;

    const fieldsToSend = { ...pendingPatchFieldsRef.current };
    const clearsToSend = Array.from(pendingClearFieldsRef.current);

    if (Object.keys(fieldsToSend).length === 0 && clearsToSend.length === 0) {
      return true;
    }

    pendingPatchFieldsRef.current = {};
    pendingClearFieldsRef.current = new Set();
    setSyncState('saving');
    setSyncError(null);

    try {
      const updated = await api.patchCropSession(active.sessionId, {
        fields: fieldsToSend,
        clearFields: clearsToSend,
      });
      if (!mountedRef.current) return true;
      setSession((prev) =>
        prev
          ? {
              ...prev,
              ...updated,
              messages: updated.messages || prev.messages,
            }
          : updated
      );
      if (updated.validationFeedback?.length) {
        setSyncError(updated.validationFeedback.join(' '));
      }
      setSyncState('saved');
      return true;
    } catch (err) {
      if (!mountedRef.current) return false;
      pendingPatchFieldsRef.current = { ...fieldsToSend, ...pendingPatchFieldsRef.current };
      clearsToSend.forEach((k) => pendingClearFieldsRef.current.add(k));
      const info = formatErrorInfo(err, t, t('cropAssistant.errors.networkMsg'));
      setSyncState('error');
      setSyncError(info.message);
      setFailedAction({ type: 'patch' });
      return false;
    }
  }, [t]);

  const queuePatch = useCallback(
    (fieldKey, value, { immediate = false } = {}) => {
      if (value === '' || value === null || value === undefined) {
        delete pendingPatchFieldsRef.current[fieldKey];
        pendingClearFieldsRef.current.add(fieldKey);
      } else {
        pendingClearFieldsRef.current.delete(fieldKey);
        pendingPatchFieldsRef.current[fieldKey] = value;
      }

      if (patchTimerRef.current) {
        clearTimeout(patchTimerRef.current);
        patchTimerRef.current = null;
      }

      if (immediate) {
        flushPendingPatches();
      } else {
        patchTimerRef.current = setTimeout(() => {
          flushPendingPatches();
        }, 550);
      }
    },
    [flushPendingPatches]
  );

  function handleFieldChange(key, value, { immediate = false } = {}) {
    stopSpeech();
    if (confirmErrors[key]) {
      setConfirmErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
    onManualFieldEdit(key, value);

    if (sessionRef.current?.sessionId && sessionRef.current.status !== 'submitted') {
      let patchValue = value;
      if (key === 'quantity' || key === 'maxWaitDays') {
        patchValue = value === '' ? '' : Number(value);
      }
      queuePatch(key, patchValue, { immediate });
    }
  }

  function handleCropSelectChange(newCropId) {
    stopSpeech();
    const matched = crops.find((c) => c.id === newCropId);
    onManualFieldEdit('cropId', newCropId);
    if (matched?.name) {
      onManualFieldEdit('cropName', matched.name);
    }
    if (sessionRef.current?.sessionId && sessionRef.current.status !== 'submitted') {
      if (!newCropId) {
        queuePatch('cropId', '', { immediate: true });
      } else {
        pendingClearFieldsRef.current.delete('cropId');
        pendingClearFieldsRef.current.delete('cropName');
        pendingPatchFieldsRef.current.cropId = newCropId;
        if (matched?.name) pendingPatchFieldsRef.current.cropName = matched.name;
        flushPendingPatches();
      }
    }
  }

  async function sendTextMessage(messageText) {
    const active = sessionRef.current;
    const cleaned = (messageText || '').trim();
    if (!cleaned || !active?.sessionId || isSending) return;
    if (cleaned.length > MAX_MESSAGE_CHARS) {
      setErrorInfo({
        status: 400,
        title: t('cropAssistant.errors.messageTooLongTitle'),
        message: t('cropAssistant.errors.messageTooLongMsg', { max: MAX_MESSAGE_CHARS }),
        code: 'message_too_long',
      });
      return;
    }

    stopSpeech();
    setErrorInfo(null);
    setFailedAction(null);
    setNotice(null);
    setIsSending(true);
    await flushPendingPatches();

    try {
      const updated = await api.sendCropSessionMessage({
        sessionId: active.sessionId,
        message: cleaned,
        language: effectiveLang,
      });
      setInputText('');
      const corrections = updated?.turnResult?.correctionFields || [];
      applySessionUpdate(updated, {
        explicitCorrections: corrections,
        shouldAutoSpeak: true,
      });
    } catch (err) {
      if (!mountedRef.current) return;
      setErrorInfo(formatErrorInfo(err, t, t('cropAssistant.errors.badGatewayMsg')));
      setFailedAction({ type: 'text', payload: { text: cleaned } });
    } finally {
      if (mountedRef.current) setIsSending(false);
    }
  }

  sendTextMessageRef.current = sendTextMessage;

  async function uploadAudioBlob(audioBlob, filename) {
    const active = sessionRef.current;
    if (!active?.sessionId || !audioBlob) return;

    if (audioBlob.size === 0) {
      setErrorInfo({
        status: 400,
        title: t('cropAssistant.errors.emptyAudioTitle'),
        message: t('cropAssistant.errors.emptyAudioMsg'),
        code: 'empty_audio',
      });
      return;
    }
    if (audioBlob.size > MAX_AUDIO_BYTES) {
      setErrorInfo({
        status: 413,
        title: t('cropAssistant.errors.tooLargeTitle'),
        message: t('cropAssistant.errors.tooLargeMsg'),
        code: 'payload_too_large',
      });
      return;
    }

    stopSpeech();
    setErrorInfo(null);
    setFailedAction(null);
    setNotice(null);
    setIsSending(true);
    await flushPendingPatches();

    try {
      const updated = await api.sendCropSessionMessage({
        sessionId: active.sessionId,
        language: effectiveLang,
        audioBlob,
        filename,
      });
      const corrections = updated?.turnResult?.correctionFields || [];
      applySessionUpdate(updated, {
        explicitCorrections: corrections,
        shouldAutoSpeak: true,
      });
    } catch (err) {
      if (!mountedRef.current) return;
      setErrorInfo(formatErrorInfo(err, t, t('cropAssistant.errors.badGatewayMsg')));
      setFailedAction({ type: 'voice', payload: { audioBlob, filename } });
    } finally {
      if (mountedRef.current) setIsSending(false);
    }
  }

  async function handleToggleRecording() {
    if (isSending || isStarting || !session?.sessionId) return;

    stopSpeech();

    // Stop active Web Speech API recognition if listening
    if (isSpeechListening) {
      stopSpeechRecognition();
      return;
    }

    // Stop active MediaRecorder fallback if recording
    if (isRecording && mediaRecorderRef.current) {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        stopRecordingTracks();
        setIsRecording(false);
      }
      return;
    }

    setErrorInfo(null);
    setFailedAction(null);
    setNotice(null);

    // Prefer browser Web Speech API (en-IN, hi-IN, te-IN) when supported
    if (webSpeechSupported) {
      const started = startSpeechRecognition(effectiveLang);
      if (started) return;
    }

    // Fallback to MediaRecorder audio upload when Web Speech API is unavailable
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorInfo({
        status: null,
        title: t('cropAssistant.errors.micUnsupportedTitle'),
        message: t('cropAssistant.errors.micUnsupportedMsg'),
        code: 'unsupported_mic',
      });
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const picked = pickRecorderMimeType();
      const recorder = picked.mimeType
        ? new MediaRecorder(stream, { mimeType: picked.mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onerror = () => {
        stopRecordingTracks();
        if (mountedRef.current) {
          setIsRecording(false);
          setErrorInfo({
            status: null,
            title: t('cropAssistant.errors.micFailedTitle'),
            message: t('cropAssistant.errors.micFailedMsg'),
            code: 'recorder_error',
          });
        }
      };

      recorder.onstop = () => {
        stopRecordingTracks();
        if (!mountedRef.current) return;
        setIsRecording(false);
        const actualMime = recorder.mimeType || picked.mimeType || 'audio/webm';
        const ext = getExtensionForMime(actualMime);
        const blob = new Blob(chunksRef.current, { type: actualMime });
        chunksRef.current = [];
        uploadAudioBlob(blob, `answer.${ext}`);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordSeconds(0);
      setIsRecording(true);
      recordTimerRef.current = setInterval(() => {
        setRecordSeconds((prev) => prev + 1);
      }, 1000);
    } catch {
      stopRecordingTracks();
      setIsRecording(false);
      setErrorInfo({
        status: null,
        title: t('cropAssistant.errors.micDeniedTitle'),
        message: t('cropAssistant.errors.micDeniedMsg'),
        code: 'mic_denied',
      });
    }
  }

  async function handleRepeatQuestion(messageOverride = null) {
    const active = sessionRef.current;
    stopSpeech();

    if (messageOverride && messageOverride.id !== active?.lastReply?.id) {
      const msgLang = messageOverride.language || effectiveLang;
      speak(messageOverride.speechText || messageOverride.text, {
        id: messageOverride.id,
        langOverride: msgLang,
        bcp47Override: getBcp47Locale(msgLang),
      });
      return;
    }

    if (!active?.sessionId || isRepeating) return;
    setIsRepeating(true);
    setErrorInfo(null);
    setFailedAction(null);

    try {
      const res = await api.repeatCropSessionQuestion(active.sessionId);
      const speakPayload = res?.tts?.text || res?.message?.speechText || res?.message?.text;
      const msgLang = res?.language || effectiveLang;
      const bcp47 = res?.tts?.bcp47 || getBcp47Locale(msgLang);
      if (speakPayload) {
        if (!speechSupported) {
          setNotice(t('cropAssistant.currentQuestionNotice', { text: speakPayload }));
        } else {
          speak(speakPayload, {
            id: res?.message?.id || 'repeat',
            langOverride: msgLang,
            bcp47Override: bcp47,
          });
        }
      }
      if (res?.progress) {
        setSession((prev) => (prev ? { ...prev, progress: res.progress } : prev));
      }
    } catch (err) {
      if (!mountedRef.current) return;
      setErrorInfo(formatErrorInfo(err, t, t('cropAssistant.errors.genericMsg')));
      setFailedAction({ type: 'repeat' });
    } finally {
      if (mountedRef.current) setIsRepeating(false);
    }
  }

  function buildCurrentOverrides() {
    const overrides = {};
    const keys = [
      'cropId',
      'cropName',
      'quantity',
      'unit',
      'state',
      'district',
      'market',
      'harvestStatus',
      'harvestDate',
      'sellTimeline',
      'maxWaitDays',
      'storageAvailability',
      'variety',
      'gradeLabel',
      'qualityGrade',
    ];
    keys.forEach((k) => {
      if (!manualEditedFields.has(k)) return;
      const val = form[k];
      if (val === '' || val === null || val === undefined) return;
      overrides[k] = k === 'quantity' || k === 'maxWaitDays' ? Number(val) : val;
    });
    return overrides;
  }

  async function handleConfirmAndCompare() {
    const active = sessionRef.current;
    if (!active?.sessionId || isConfirming) return;

    stopSpeech();
    setErrorInfo(null);
    setFailedAction(null);
    setConfirmErrors({});
    setNotice(null);
    setIsConfirming(true);

    await flushPendingPatches();

    const overrides = buildCurrentOverrides();
    try {
      const result = await api.confirmCropSession(active.sessionId, {
        confirmed: true,
        overrides,
        language: effectiveLang,
        sortBy: 'netProceeds',
      });

      try {
        sessionStorage.removeItem(SESSION_STORAGE_KEY);
      } catch {
        // ignore
      }

      const confirmedPayload = result?.session?.submission?.payload || {};
      const nextCropInput = {
        ...form,
        cropId: confirmedPayload.cropId || form.cropId,
        cropName: result?.crop?.name || result?.session?.formFields?.cropName || form.cropName || '',
        location: confirmedPayload.location || form.location,
        state: confirmedPayload.state ?? form.state,
        district: confirmedPayload.district ?? form.district,
        market: confirmedPayload.market ?? form.market,
        quantity: confirmedPayload.quantity ?? Number(form.quantity),
        unit: confirmedPayload.unit || form.unit,
        qualityGrade: confirmedPayload.qualityGrade || form.qualityGrade,
        variety: confirmedPayload.variety ?? form.variety,
        gradeLabel: confirmedPayload.gradeLabel ?? form.gradeLabel,
        harvestDate: confirmedPayload.harvestDate || form.harvestDate,
        maxWaitDays: confirmedPayload.maxWaitDays ?? Number(form.maxWaitDays),
        storageAvailability: confirmedPayload.storageAvailability || form.storageAvailability,
      };
      onConfirmed(result, nextCropInput);
    } catch (err) {
      if (!mountedRef.current) return;
      const details = err?.details;
      if (details?.validationErrors && typeof details.validationErrors === 'object') {
        setConfirmErrors(details.validationErrors);
      }
      if (details?.submission) {
        setSession((prev) => (prev ? { ...prev, submission: details.submission } : prev));
      }
      setErrorInfo(formatErrorInfo(err, t, t('cropAssistant.requiredMissingTitle')));
      setFailedAction({ type: 'confirm' });
    } finally {
      if (mountedRef.current) setIsConfirming(false);
    }
  }

  async function handleRetry() {
    if (!failedAction) return;
    const { type, payload } = failedAction;
    if (type === 'start') {
      await startNewSession(payload?.lang, { useInitialManual: payload?.useInitialManual });
    } else if (type === 'restore') {
      setIsStarting(true);
      setErrorInfo(null);
      setFailedAction(null);
      try {
        const existing = await api.getCropSession(payload.sessionId);
        if (existing && existing.status !== 'submitted' && existing.status !== 'cancelled') {
          applySessionUpdate(existing, { shouldAutoSpeak: false });
        } else {
          try {
            sessionStorage.removeItem(SESSION_STORAGE_KEY);
          } catch {
            // ignore
          }
          await startNewSession(effectiveLang, { useInitialManual: true });
        }
      } catch (err) {
        setErrorInfo(formatErrorInfo(err, t, t('cropAssistant.errors.networkMsg')));
        setFailedAction({ type: 'restore', payload });
      } finally {
        if (mountedRef.current) setIsStarting(false);
      }
    } else if (type === 'text') {
      await sendTextMessage(payload?.text);
    } else if (type === 'voice') {
      await uploadAudioBlob(payload?.audioBlob, payload?.filename);
    } else if (type === 'repeat') {
      await handleRepeatQuestion();
    } else if (type === 'patch') {
      setErrorInfo(null);
      setFailedAction(null);
      await flushPendingPatches();
    } else if (type === 'confirm') {
      await handleConfirmAndCompare();
    }
  }

  function handleLanguageSelect(newLang) {
    onLanguageChange(newLang);
    stopSpeech();
    if (!session) {
      startNewSession(newLang, { useInitialManual: true });
      return;
    }
    if (session.language !== newLang) {
      const langNative = languages.find((l) => l.code === newLang)?.native || newLang;
      setNotice(t('cropAssistant.langChangedNotice', { lang: langNative }));
    }
  }

  function handleToggleMute() {
    setIsMuted((prev) => {
      const next = !prev;
      if (next) stopSpeech();
      return next;
    });
  }

  function handleRestartSession() {
    stopSpeech();
    try {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // ignore
    }
    startNewSession(effectiveLang, { useInitialManual: false });
  }

  const cropOptions = useMemo(() => {
    const list = [...crops];
    const currentId = form.cropId || session?.formFields?.cropId;
    const currentName = form.cropName || session?.formFields?.cropName;
    if (currentId && !list.some((c) => c.id === currentId)) {
      list.unshift({ id: currentId, name: currentName || currentId, category: 'Mandi Crop' });
    }
    return list;
  }, [crops, form.cropId, form.cropName, session?.formFields?.cropId, session?.formFields?.cropName]);

  const progress = session?.progress;
  const progressPct = progress?.percentComplete ?? 0;
  const suggestedMarkets = session?.suggestedMarkets || [];
  const missingForSubmission = session?.submission?.missingForSubmission || [];
  const showConfirmPanel =
    Boolean(session) &&
    (session.status === 'confirming' ||
      session.status === 'confirmed' ||
      Boolean(progress?.allStepsAddressed));

  const displayCropName =
    cropOptions.find((c) => c.id === form.cropId)?.name || form.cropName || t('common.notSetYet');
  const gradeKey = form.qualityGrade ? `grades.${form.qualityGrade}.label` : '';
  const displayGrade = form.qualityGrade
    ? (t(gradeKey) !== gradeKey ? t(gradeKey) : form.qualityGrade)
    : form.gradeLabel || t('common.notSetYet');
  const storageKey = form.storageAvailability ? `storage.${form.storageAvailability}.label` : '';
  const displayStorage = form.storageAvailability
    ? (t(storageKey) !== storageKey ? t(storageKey) : form.storageAvailability)
    : t('common.notSetYet');
  const composedLocation =
    [form.market, form.district, form.state].filter(Boolean).join(', ') || form.location || '';

  const confirmReviewSpeech = `${t('cropAssistant.confirmTitle')}. ${t('cropAssistant.cropAndQty')}: ${displayCropName}${
    form.quantity !== '' && form.unit ? `, ${formatQuantity(form.quantity, form.unit, t)}` : ''
  }. ${t('cropAssistant.locationAndMandi')}: ${composedLocation || t('cropAssistant.notProvidedYet')}. ${displayStorage}. ${displayGrade}.`;

  const isAnyListening = isRecording || isSpeechListening;
  const isBusy = isStarting || isSending || isConfirming;
  const marketPricePreview = session?.marketPricePreview || null;
  const previewIsActual =
    Boolean(marketPricePreview) &&
    marketPricePreview.isActualPrice === true &&
    marketPricePreview.isDemoFallback !== true &&
    String(marketPricePreview.priceType || '').toLowerCase() !== 'demo';

  return (
    <div className="ai-session-stack">
      {/* Main Conversational Card */}
      <section className="ai-chat-card" aria-label={t('cropAssistant.cardAria')}>
        {/* Header */}
        <div className="ai-chat-header">
          <div className="flex items-center gap-3">
            <span className="ai-avatar-mark" aria-hidden="true">
              <Sparkles size={20} />
            </span>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 style={{ fontSize: 'var(--text-lg)', color: 'var(--color-forest)' }}>
                  {t('cropAssistant.title')}
                </h2>
                <span className={`badge ${backendOnline && geminiConfigured ? 'badge-emerald' : 'badge-gold'}`}>
                  {backendOnline && geminiConfigured
                    ? t('cropAssistant.liveGeminiBadge')
                    : t('integration.geminiNotConfiguredBadge')}
                </span>
              </div>
              <p className="text-xs text-muted">{t('cropAssistant.subtitle')}</p>
            </div>
          </div>

          <div className="ai-header-controls">
            <label htmlFor="crop-ai-lang" className="ai-lang-pill">
              <Globe size={14} className="text-forest" />
              <span className="sr-only">{t('cropAssistant.langAria')}</span>
              <select
                id="crop-ai-lang"
                value={effectiveLang}
                onChange={(e) => handleLanguageSelect(e.target.value)}
                disabled={isStarting}
              >
                {languages.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.native}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              className={`btn btn-sm ${isMuted ? 'btn-outline' : 'btn-subtle'}`}
              onClick={handleToggleMute}
              title={isMuted ? t('cropAssistant.unmuteTitle') : t('cropAssistant.muteTitle')}
              aria-pressed={isMuted}
              disabled={!speechSupported}
            >
              {isMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
              <span>{isMuted ? t('cropAssistant.muted') : t('cropAssistant.voiceOn')}</span>
            </button>

            {isSpeaking && (
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={stopSpeech}
                aria-label={t('a11y.stopAria')}
              >
                <StopCircle size={15} /> {t('common.stop')}
              </button>
            )}

            {session && !pendingRestartConfirm && (
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setPendingRestartConfirm(true)}
                disabled={isBusy}
                title={t('cropAssistant.newChatTitle')}
              >
                <PlusCircle size={15} /> {t('cropAssistant.newChat')}
              </button>
            )}
          </div>
        </div>

        {/* Confirm Restart Inline Prompt */}
        {pendingRestartConfirm && (
          <div className="ai-inline-confirm" role="alert">
            <span className="text-sm text-charcoal">{t('cropAssistant.restartPrompt')}</span>
            <div className="flex items-center gap-2">
              <button type="button" className="btn btn-sm btn-primary" onClick={handleRestartSession}>
                {t('cropAssistant.startFresh')}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setPendingRestartConfirm(false)}
              >
                {t('common.cancel')}
              </button>
            </div>
          </div>
        )}

        {/* Progress Bar */}
        {progress && (
          <div className="ai-progress-strip" role="region" aria-label={t('cropAssistant.progressAria')}>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="badge badge-forest">{progress.progressLabel}</span>
                {progress.nextStep?.label && (
                  <span className="text-xs text-muted font-semibold">
                    {t('cropAssistant.currentTopic', { label: progress.nextStep.label })}
                    {progress.nextStep.required === false ? ` ${t('cropAssistant.optionalTag')}` : ''}
                  </span>
                )}
              </div>
              <span className="text-xs text-muted font-semibold tabular-nums">
                {t('cropAssistant.answeredCount', {
                  done: progress.completedCount,
                  total: progress.totalSteps,
                  pct: progressPct,
                })}
              </span>
            </div>
            <div
              className="wizard-progress-track"
              style={{ marginTop: 'var(--space-2)', height: 8 }}
              role="progressbar"
              aria-valuenow={progress.completedCount}
              aria-valuemin={0}
              aria-valuemax={progress.totalSteps}
            >
              <div className="wizard-progress-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        )}

        {/* Error & Fallback Banner */}
        {errorInfo && (
          <div className="ai-error-banner" role="alert">
            <div className="flex items-start gap-2">
              <AlertCircle size={18} style={{ color: 'var(--color-danger)', flexShrink: 0, marginTop: 2 }} />
              <div style={{ flex: 1 }}>
                <div className="font-semibold text-sm text-charcoal">
                  {errorInfo.title}
                  {errorInfo.status ? ` (HTTP ${errorInfo.status})` : ''}
                </div>
                <p className="text-xs text-muted mt-1">{errorInfo.message}</p>
                <div className="flex items-center gap-2 flex-wrap mt-3">
                  {failedAction && (
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={handleRetry}
                      disabled={isBusy || isRepeating}
                    >
                      <RefreshCw size={14} /> {t('common.retry')}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={() => {
                      stopSpeech();
                      onSwitchToManual(t('cropDetails.switchedToManual'));
                    }}
                  >
                    {t('cropAssistant.continueManual')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Subtle Notice */}
        {notice && !errorInfo && (
          <div className="ai-notice-bar" role="status">
            <span>{notice}</span>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              style={{ minHeight: 28, padding: '0 8px' }}
              onClick={() => setNotice(null)}
            >
              {t('common.dismiss')}
            </button>
          </div>
        )}

        {/* Conversation Thread */}
        <div className="ai-chat-thread" aria-live="polite">
          {isStarting && !session && (
            <div className="ai-loading-state">
              <Loader2 size={24} className="text-forest spin-icon" />
              <div>
                <div className="font-semibold text-sm text-forest">
                  {t('cropAssistant.startingTitle')}
                </div>
                <p className="text-xs text-muted">{t('cropAssistant.startingDesc')}</p>
              </div>
            </div>
          )}

          {!isStarting && !session && (
            <div className="ai-loading-state">
              <Sparkles size={22} className="text-emerald" />
              <div>
                <div className="font-semibold text-sm text-charcoal">
                  {t('cropAssistant.notStartedTitle')}
                </div>
                <p className="text-xs text-muted mt-1">{t('cropAssistant.notStartedDesc')}</p>
                <div className="flex items-center gap-2 flex-wrap mt-3">
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => startNewSession(effectiveLang, { useInitialManual: true })}
                  >
                    {t('cropAssistant.startBtn')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={() => {
                      stopSpeech();
                      onSwitchToManual(t('cropDetails.usingManualForm'));
                    }}
                  >
                    {t('cropAssistant.useManualForm')}
                  </button>
                </div>
              </div>
            </div>
          )}

          {session?.messages?.map((msg) => {
            const isAssistant = msg.role === 'assistant';
            const isThisSpeaking = isSpeaking && speakingId === msg.id;
            return (
              <div key={msg.id} className={`ai-msg-row ${isAssistant ? 'assistant' : 'user'}`}>
                <div className={`ai-msg-bubble ${isAssistant ? 'ai-bubble-assistant' : 'ai-bubble-user'}`}>
                  <div className="ai-msg-meta">
                    <span className="font-semibold">
                      {isAssistant
                        ? t('cropAssistant.assistantLabel')
                        : msg.inputMode === 'voice'
                        ? t('cropAssistant.youVoice')
                        : t('cropAssistant.you')}
                    </span>
                    {isAssistant && (
                      <button
                        type="button"
                        className="ai-replay-btn"
                        onClick={() => handleRepeatQuestion(msg)}
                        disabled={isRepeating}
                        aria-label={t('cropAssistant.replayAria')}
                        title={t('cropAssistant.replayTitle')}
                      >
                        {isThisSpeaking ? <Volume2 size={13} /> : <RotateCcw size={13} />}
                        <span>{isThisSpeaking ? t('a11y.speaking') : t('cropAssistant.replay')}</span>
                      </button>
                    )}
                  </div>
                  <p className="ai-msg-text">{msg.text}</p>
                  {!isAssistant && Array.isArray(msg.extractedFields) && msg.extractedFields.length > 0 && (
                    <div className="ai-extracted-hint">
                      {t('cropAssistant.updatedFields', { fields: msg.extractedFields.join(', ') })}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {isSending && (
            <div className="ai-msg-row assistant">
              <div className="ai-msg-bubble ai-bubble-assistant ai-thinking-bubble">
                <Loader2 size={16} className="spin-icon text-forest" />
                <span className="text-sm text-muted">{t('cropAssistant.thinking')}</span>
              </div>
            </div>
          )}

          <div ref={threadEndRef} />
        </div>

        {/* Suggested AGMARKNET Markets Quick Chips */}
        {suggestedMarkets.length > 0 && (
          <div className="ai-suggested-strip">
            <div className="text-xs font-semibold text-forest flex items-center gap-1 mb-2">
              <MapPin size={13} /> {t('cropAssistant.suggestedTitle')}
            </div>
            <div className="quick-chips">
              {suggestedMarkets.map((mkt) => {
                const selected = form.market?.trim().toLowerCase() === mkt.toLowerCase();
                return (
                  <button
                    key={mkt}
                    type="button"
                    className={`quick-chip${selected ? ' selected' : ''}`}
                    style={{ minHeight: 36, fontSize: 'var(--text-xs)' }}
                    onClick={() => handleFieldChange('market', mkt, { immediate: true })}
                  >
                    {mkt}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Composer: Text + Mic + Repeat */}
        <div className="ai-composer">
          {isAnyListening && (
            <div className="ai-recording-bar" role="status">
              <span className="ai-rec-dot" aria-hidden="true" />
              <span className="text-sm font-semibold">
                {isSpeechListening
                  ? t('cropAssistant.listeningStatus')
                  : t('cropAssistant.recordingStatus', { time: formatTimer(recordSeconds) })}
              </span>
              <span className="text-xs text-muted">
                {isSpeechListening
                  ? interimTranscript || t('cropAssistant.speakNowHint')
                  : t('cropAssistant.tapStopUpload')}
              </span>
            </div>
          )}

          <form
            className="ai-composer-form"
            onSubmit={(e) => {
              e.preventDefault();
              sendTextMessage(inputText);
            }}
          >
            <label htmlFor="crop-ai-input" className="sr-only">
              {t('cropAssistant.inputAria')}
            </label>
            <input
              id="crop-ai-input"
              type="text"
              className="form-control"
              style={{ flex: '1 1 200px', minHeight: 48 }}
              placeholder={
                session
                  ? t('cropAssistant.inputPlaceholder')
                  : t('cropAssistant.inputDisabledPlaceholder')
              }
              maxLength={MAX_MESSAGE_CHARS}
              value={isSpeechListening && interimTranscript ? interimTranscript : inputText}
              disabled={!session || isBusy || isAnyListening}
              onFocus={() => stopSpeech()}
              onChange={(e) => {
                if (isSpeaking) stopSpeech();
                setInputText(e.target.value);
              }}
            />

            <button
              type="button"
              className={`btn ${isAnyListening ? 'btn-danger-solid' : 'btn-subtle'}`}
              style={{ minHeight: 48 }}
              onClick={handleToggleRecording}
              disabled={!session || isBusy}
              aria-label={isAnyListening ? t('cropAssistant.stopRecordAria') : t('cropAssistant.startRecordAria')}
              title={isAnyListening ? t('cropAssistant.stopRecordAria') : t('cropAssistant.startRecordAria')}
            >
              {isAnyListening ? <Square size={17} /> : <Mic size={18} />}
              <span className="ai-btn-label">{isAnyListening ? t('common.stop') : t('common.speak')}</span>
            </button>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ minHeight: 48 }}
              disabled={!session || isBusy || isAnyListening || !inputText.trim()}
              aria-label={t('cropAssistant.sendAria')}
            >
              {isSending ? <Loader2 size={17} className="spin-icon" /> : <Send size={17} />}
              <span className="ai-btn-label">{t('common.send')}</span>
            </button>
          </form>

          <div className="ai-composer-footer">
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => handleRepeatQuestion()}
              disabled={!session?.lastReply || isRepeating || isAnyListening}
            >
              <RotateCcw size={14} /> {isRepeating ? t('cropAssistant.loadingShort') : t('cropAssistant.repeatQuestion')}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => {
                stopSpeech();
                onSwitchToManual(t('cropDetails.switchedToManual'));
              }}
            >
              <Edit3 size={14} /> {t('cropAssistant.editInWizard')}
            </button>
          </div>
        </div>
      </section>

      {/* Final Confirmation & Missing-Field Warning Card */}
      {showConfirmPanel && (
        <section className="card ai-confirm-card" aria-label={t('cropAssistant.confirmAria')}>
          <div className="card-header">
            <div>
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className="badge badge-gold">
                  <CheckCircle2 size={13} /> {t('cropAssistant.finalReviewBadge')}
                </span>
                {session?.status === 'confirmed' && (
                  <span className="badge badge-emerald">{t('cropAssistant.approvedBadge')}</span>
                )}
              </div>
              <h3 className="card-title">{t('cropAssistant.confirmTitle')}</h3>
              <p className="card-subtitle">{t('cropAssistant.confirmSubtitle')}</p>
            </div>
            <ListenButton id="crop-ai-confirm-summary" text={confirmReviewSpeech} />
          </div>

          {(missingForSubmission.length > 0 || Object.keys(confirmErrors).length > 0) && (
            <div className="ai-warning-box mb-4" role="alert">
              <div className="flex items-start gap-2">
                <AlertCircle size={18} style={{ color: 'var(--color-gold-dark)', flexShrink: 0, marginTop: 2 }} />
                <div>
                  <div className="font-semibold text-sm text-charcoal">
                    {t('cropAssistant.requiredMissingTitle')}
                  </div>
                  <ul className="ai-missing-list">
                    {missingForSubmission.map((key) => (
                      <li key={key}>
                        {t(`cropAssistant.missingLabels.${key}`) !== `cropAssistant.missingLabels.${key}`
                          ? t(`cropAssistant.missingLabels.${key}`)
                          : key}
                      </li>
                    ))}
                    {Object.entries(confirmErrors)
                      .filter(([k]) => !missingForSubmission.includes(k))
                      .map(([k, msg]) => (
                        <li key={k}>{msg}</li>
                      ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          <div className="review-grid mb-4">
            <div className="review-item">
              <div>
                <div className="text-xs text-light font-semibold">{t('cropAssistant.cropAndQty')}</div>
                <div className="font-bold text-forest">
                  {displayCropName}
                  {form.quantity !== '' && form.unit
                    ? ` • ${formatQuantity(form.quantity, form.unit, t)}`
                    : ` • ${t('cropAssistant.qtyUnitMissing')}`}
                </div>
              </div>
              <span className="badge badge-neutral">
                {manualEditedFields.has('cropId') || manualEditedFields.has('quantity')
                  ? t('cropAssistant.editedBadge')
                  : t('cropAssistant.aiBadge')}
              </span>
            </div>

            <div className="review-item">
              <div>
                <div className="text-xs text-light font-semibold">{t('cropAssistant.locationAndMandi')}</div>
                <div className="font-semibold text-charcoal">
                  {composedLocation || t('cropAssistant.notProvidedYet')}
                </div>
              </div>
              {session?.skippedOptionalFields?.includes('market') && !form.market && (
                <span className="badge badge-neutral">{t('cropAssistant.mandiSkipped')}</span>
              )}
            </div>

            <div className="review-item">
              <div>
                <div className="text-xs text-light font-semibold">{t('cropAssistant.harvestAndTimeline')}</div>
                <div className="font-semibold text-charcoal">
                  {form.harvestStatus === 'harvested'
                    ? t('cropAssistant.harvestedReady')
                    : form.harvestStatus === 'still_growing'
                    ? t('cropAssistant.stillGrowing')
                    : t('cropAssistant.statusNotSet')}
                  {' • '}
                  {form.harvestDate
                    ? formatDateReadable(form.harvestDate)
                    : t('cropAssistant.harvestDateMissing')}
                </div>
                <div className="text-xs text-muted">
                  {t('cropAssistant.timelineSummary', {
                    timeline: form.sellTimeline || t('common.notSpecified'),
                    days:
                      form.maxWaitDays !== ''
                        ? t('common.days', { count: form.maxWaitDays })
                        : t('common.notSetYet'),
                  })}
                </div>
              </div>
            </div>

            <div className="review-item">
              <div>
                <div className="text-xs text-light font-semibold">{t('cropAssistant.storageVarietyQuality')}</div>
                <div className="font-semibold text-charcoal">
                  {displayStorage} • {displayGrade}
                </div>
                {form.variety && (
                  <div className="text-xs text-muted">
                    {t('cropAssistant.varietyLabel', { variety: form.variety })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {marketPricePreview && (
            <div className="field-help-box mb-4 flex items-center justify-between gap-3 flex-wrap">
              <div>
                <div className="text-xs font-bold text-forest">
                  {t('cropAssistant.marketPricePreviewLabel')}
                </div>
                <div className="text-xs text-muted mt-1">
                  {previewIsActual
                    ? (marketPricePreview.source || t('priceFallback.realSourceLabel'))
                    : t('priceFallback.sellRefNote')}
                </div>
              </div>
              <MarketPriceDisplay
                pricePerQuintal={marketPricePreview.pricePerQuintal}
                isActual={previewIsActual}
                isDemo={!previewIsActual}
                size="sm"
              />
            </div>
          )}

          {(missingForSubmission.includes('harvestDate') || missingForSubmission.includes('qualityGrade')) && (
            <div className="form-grid mb-4">
              {missingForSubmission.includes('harvestDate') && (
                <div className="form-group">
                  <label htmlFor="confirm-harvest-date" className="form-label">
                    {t('cropAssistant.harvestDateField')} <span className="req">*</span>
                  </label>
                  <input
                    id="confirm-harvest-date"
                    type="date"
                    className={`form-control${confirmErrors.harvestDate ? ' error' : ''}`}
                    value={form.harvestDate || ''}
                    onChange={(e) => handleFieldChange('harvestDate', e.target.value, { immediate: true })}
                  />
                  {confirmErrors.harvestDate && (
                    <span className="form-error">
                      <AlertCircle size={14} /> {confirmErrors.harvestDate}
                    </span>
                  )}
                </div>
              )}

              {missingForSubmission.includes('qualityGrade') && (
                <div className="form-group">
                  <label htmlFor="confirm-quality-grade" className="form-label">
                    {t('cropAssistant.qualityField')} <span className="req">*</span>
                  </label>
                  <select
                    id="confirm-quality-grade"
                    className={`form-control${confirmErrors.qualityGrade ? ' error' : ''}`}
                    value={form.qualityGrade || ''}
                    onChange={(e) => handleFieldChange('qualityGrade', e.target.value, { immediate: true })}
                  >
                    <option value="">{t('cropAssistant.selectGrade')}</option>
                    {QUALITY_GRADES.map((g) => (
                      <option key={g.id} value={g.id}>
                        {t(`grades.${g.id}.label`)}
                      </option>
                    ))}
                  </select>
                  {confirmErrors.qualityGrade && (
                    <span className="form-error">
                      <AlertCircle size={14} /> {confirmErrors.qualityGrade}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              {typeof onPopulateForm === 'function' && (
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    stopSpeech();
                    onPopulateForm(form, session?.formFields || {});
                  }}
                >
                  <Edit3 size={16} /> {t('cropAssistant.populateFormBtn')}
                </button>
              )}
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setSessionFieldsOpen(true)}
              >
                {t('cropAssistant.editDetailsBelow')}
              </button>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-lg"
              onClick={handleConfirmAndCompare}
              disabled={isConfirming || isSending || isStarting}
            >
              {isConfirming ? (
                <>
                  <Loader2 size={18} className="spin-icon" /> {t('cropAssistant.submitting')}
                </>
              ) : (
                <>
                  {t('cropAssistant.confirmAndCompare')} <ArrowRight size={18} />
                </>
              )}
            </button>
          </div>
        </section>
      )}

      {/* Synchronized Editable Sell My Crop Fields */}
      <section className="card" aria-label={t('cropAssistant.syncedTitle')}>
        <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
          <div>
            <h3 className="card-title">{t('cropAssistant.syncedTitle')}</h3>
            <p className="card-subtitle">{t('cropAssistant.syncedSubtitle')}</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {syncState === 'saving' && (
              <span className="badge badge-neutral">
                <Loader2 size={12} className="spin-icon" /> {t('cropAssistant.syncing')}
              </span>
            )}
            {syncState === 'saved' && (
              <span className="badge badge-emerald">
                <CheckCircle2 size={12} /> {t('cropAssistant.synced')}
              </span>
            )}
            {syncState === 'error' && (
              <button type="button" className="btn btn-sm btn-outline" onClick={flushPendingPatches}>
                <RefreshCw size={13} /> {t('cropAssistant.retrySync')}
              </button>
            )}
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => setSessionFieldsOpen((prev) => !prev)}
            >
              {sessionFieldsOpen ? t('cropAssistant.hideFields') : t('cropAssistant.showFields')}
            </button>
          </div>
        </div>

        {syncError && (
          <div className="ai-warning-box mb-4 text-xs" role="status">
            {syncError}
          </div>
        )}

        {sessionFieldsOpen && (
          <div className="form-grid">
            {/* Crop */}
            <div className="form-group">
              <label htmlFor="sync-cropId" className="form-label">
                {t('cropAssistant.cropField')}
                {manualEditedFields.has('cropId') && (
                  <span className="ai-lock-tag">
                    <Lock size={11} /> {t('cropAssistant.editedBadge')}
                  </span>
                )}
              </label>
              <select
                id="sync-cropId"
                className="form-control"
                value={form.cropId || ''}
                onChange={(e) => handleCropSelectChange(e.target.value)}
              >
                <option value="">{t('cropAssistant.notSelectedYet')}</option>
                {cropOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Quantity + Unit */}
            <div className="form-group">
              <label htmlFor="sync-quantity" className="form-label">
                {t('cropAssistant.qtyUnitField')}
                {(manualEditedFields.has('quantity') || manualEditedFields.has('unit')) && (
                  <span className="ai-lock-tag">
                    <Lock size={11} /> {t('cropAssistant.editedBadge')}
                  </span>
                )}
              </label>
              <div className="input-with-addon">
                <input
                  id="sync-quantity"
                  type="number"
                  min="0"
                  step="any"
                  className="form-control"
                  placeholder="25"
                  value={form.quantity === undefined || form.quantity === null ? '' : form.quantity}
                  onChange={(e) => handleFieldChange('quantity', e.target.value)}
                />
                <select
                  aria-label={t('cropDetails.unitAria')}
                  className="form-control input-addon-select"
                  value={form.unit || ''}
                  onChange={(e) => handleFieldChange('unit', e.target.value, { immediate: true })}
                >
                  <option value="">{t('cropAssistant.unitPlaceholder')}</option>
                  <option value="quintals">{t('common.quintals')}</option>
                  <option value="kg">{t('common.kg')}</option>
                </select>
              </div>
            </div>

            {/* State */}
            <div className="form-group">
              <label htmlFor="sync-state" className="form-label">
                {t('cropAssistant.stateField')}
                {manualEditedFields.has('state') && (
                  <span className="ai-lock-tag">
                    <Lock size={11} /> {t('cropAssistant.editedBadge')}
                  </span>
                )}
              </label>
              <input
                id="sync-state"
                type="text"
                className="form-control"
                placeholder={t('cropAssistant.statePlaceholder')}
                value={form.state || ''}
                onChange={(e) => handleFieldChange('state', e.target.value)}
              />
            </div>

            {/* District */}
            <div className="form-group">
              <label htmlFor="sync-district" className="form-label">
                {t('cropAssistant.districtField')}
                {manualEditedFields.has('district') && (
                  <span className="ai-lock-tag">
                    <Lock size={11} /> {t('cropAssistant.editedBadge')}
                  </span>
                )}
              </label>
              <input
                id="sync-district"
                type="text"
                className="form-control"
                placeholder={t('cropAssistant.districtPlaceholder')}
                value={form.district || ''}
                onChange={(e) => handleFieldChange('district', e.target.value)}
              />
            </div>

            {/* Preferred Mandi */}
            <div className="form-group">
              <label htmlFor="sync-market" className="form-label">
                {t('cropAssistant.marketField')}
                {manualEditedFields.has('market') && (
                  <span className="ai-lock-tag">
                    <Lock size={11} /> {t('cropAssistant.editedBadge')}
                  </span>
                )}
              </label>
              <input
                id="sync-market"
                type="text"
                list="sync-suggested-markets"
                className="form-control"
                placeholder={t('cropAssistant.marketPlaceholder')}
                value={form.market || ''}
                onChange={(e) => handleFieldChange('market', e.target.value)}
              />
              <datalist id="sync-suggested-markets">
                {suggestedMarkets.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </div>

            {/* Harvest Status */}
            <div className="form-group">
              <label htmlFor="sync-harvestStatus" className="form-label">
                {t('cropAssistant.harvestStatusField')}
                {manualEditedFields.has('harvestStatus') && (
                  <span className="ai-lock-tag">
                    <Lock size={11} /> {t('cropAssistant.editedBadge')}
                  </span>
                )}
              </label>
              <select
                id="sync-harvestStatus"
                className="form-control"
                value={form.harvestStatus || ''}
                onChange={(e) =>
                  handleFieldChange('harvestStatus', e.target.value, { immediate: true })
                }
              >
                <option value="">{t('common.notAnsweredYet')}</option>
                {HARVEST_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {t(opt.labelKey)}
                  </option>
                ))}
              </select>
            </div>

            {/* Harvest Date */}
            <div className="form-group">
              <label htmlFor="sync-harvestDate" className="form-label">
                {t('cropAssistant.harvestDateField')}
                {manualEditedFields.has('harvestDate') && (
                  <span className="ai-lock-tag">
                    <Lock size={11} /> {t('cropAssistant.editedBadge')}
                  </span>
                )}
              </label>
              <input
                id="sync-harvestDate"
                type="date"
                className="form-control"
                value={form.harvestDate || ''}
                onChange={(e) =>
                  handleFieldChange('harvestDate', e.target.value, { immediate: true })
                }
              />
            </div>

            {/* Max Wait Days */}
            <div className="form-group">
              <label htmlFor="sync-maxWaitDays" className="form-label">
                {t('cropAssistant.maxWaitField')}
                {manualEditedFields.has('maxWaitDays') && (
                  <span className="ai-lock-tag">
                    <Lock size={11} /> {t('cropAssistant.editedBadge')}
                  </span>
                )}
              </label>
              <input
                id="sync-maxWaitDays"
                type="number"
                min="0"
                max="90"
                className="form-control"
                placeholder={t('cropAssistant.maxWaitPlaceholder')}
                value={
                  form.maxWaitDays === undefined || form.maxWaitDays === null ? '' : form.maxWaitDays
                }
                onChange={(e) => handleFieldChange('maxWaitDays', e.target.value)}
              />
            </div>

            {/* Storage */}
            <div className="form-group">
              <label htmlFor="sync-storageAvailability" className="form-label">
                {t('cropAssistant.storageField')}
                {manualEditedFields.has('storageAvailability') && (
                  <span className="ai-lock-tag">
                    <Lock size={11} /> {t('cropAssistant.editedBadge')}
                  </span>
                )}
              </label>
              <select
                id="sync-storageAvailability"
                className="form-control"
                value={form.storageAvailability || ''}
                onChange={(e) =>
                  handleFieldChange('storageAvailability', e.target.value, { immediate: true })
                }
              >
                <option value="">{t('common.notAnsweredYet')}</option>
                {STORAGE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {t(`storage.${opt.id}.label`)}
                  </option>
                ))}
              </select>
            </div>

            {/* Quality Grade */}
            <div className="form-group">
              <label htmlFor="sync-qualityGrade" className="form-label">
                {t('cropAssistant.qualityField')}
                {manualEditedFields.has('qualityGrade') && (
                  <span className="ai-lock-tag">
                    <Lock size={11} /> {t('cropAssistant.editedBadge')}
                  </span>
                )}
              </label>
              <select
                id="sync-qualityGrade"
                className="form-control"
                value={form.qualityGrade || ''}
                onChange={(e) =>
                  handleFieldChange('qualityGrade', e.target.value, { immediate: true })
                }
              >
                <option value="">{t('common.notSetYet')}</option>
                {QUALITY_GRADES.map((g) => (
                  <option key={g.id} value={g.id}>
                    {t(`grades.${g.id}.label`)}
                  </option>
                ))}
              </select>
            </div>

            {/* Variety (optional) */}
            <div className="form-group">
              <label htmlFor="sync-variety" className="form-label">
                {t('cropAssistant.varietyField')}
                {manualEditedFields.has('variety') && (
                  <span className="ai-lock-tag">
                    <Lock size={11} /> {t('cropAssistant.editedBadge')}
                  </span>
                )}
              </label>
              <input
                id="sync-variety"
                type="text"
                className="form-control"
                placeholder={t('cropAssistant.varietyPlaceholder')}
                value={form.variety || ''}
                onChange={(e) => handleFieldChange('variety', e.target.value)}
              />
            </div>

            {/* Selling Timeline */}
            <div className="form-group">
              <label htmlFor="sync-sellTimeline" className="form-label">
                {t('cropAssistant.timelineField')}
                {manualEditedFields.has('sellTimeline') && (
                  <span className="ai-lock-tag">
                    <Lock size={11} /> {t('cropAssistant.editedBadge')}
                  </span>
                )}
              </label>
              <input
                id="sync-sellTimeline"
                type="text"
                className="form-control"
                placeholder={t('cropAssistant.timelinePlaceholder')}
                value={form.sellTimeline || ''}
                onChange={(e) => handleFieldChange('sellTimeline', e.target.value)}
              />
            </div>
          </div>
        )}

        {composedLocation && (
          <div className="field-help-box mt-4 text-xs">
            <strong>{t('cropAssistant.composedLocation')}</strong> {composedLocation}
          </div>
        )}
      </section>
    </div>
  );
}
