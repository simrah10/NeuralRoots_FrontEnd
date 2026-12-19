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

const SESSION_STORAGE_KEY = 'neuralroots_crop_session_id';
const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
const MAX_MESSAGE_CHARS = 1500;

const INTERVIEW_LANGUAGES = [
  { code: 'en', label: 'English', bcp47: 'en-IN' },
  { code: 'hi', label: 'Hindi (हिन्दी)', bcp47: 'hi-IN' },
  { code: 'te', label: 'Telugu (తెలుగు)', bcp47: 'te-IN' },
];

const RECORDING_CANDIDATES = [
  { mimeType: 'audio/webm;codecs=opus', ext: 'webm' },
  { mimeType: 'audio/webm', ext: 'webm' },
  { mimeType: 'audio/ogg;codecs=opus', ext: 'ogg' },
  { mimeType: 'audio/ogg', ext: 'ogg' },
  { mimeType: 'audio/mp4', ext: 'mp4' },
  { mimeType: 'audio/wav', ext: 'wav' },
];

const MISSING_FIELD_LABELS = {
  location: 'Farm location (State & District)',
  cropId: 'Crop selection',
  quantity: 'Quantity & unit (kg or quintals)',
  harvestDate: 'Harvest date',
  maxWaitDays: 'Maximum wait days (0–90)',
  storageAvailability: 'Storage availability',
  qualityGrade: 'Crop quality grade (A, B, or C)',
};

const HARVEST_STATUS_OPTIONS = [
  { id: 'harvested', label: 'Harvested & ready' },
  { id: 'still_growing', label: 'Still growing' },
];

function getBcp47(langCode) {
  return INTERVIEW_LANGUAGES.find((l) => l.code === langCode)?.bcp47 || 'en-IN';
}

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

function formatErrorInfo(err, fallback) {
  const status = typeof err?.status === 'number' ? err.status : null;
  const serverMsg = err?.message;

  if (status === 429) {
    return {
      status,
      title: 'Rate limit or quota reached',
      message:
        serverMsg ||
        'Gemini API quota or rate limit was reached. Wait a moment and retry, or continue with the manual form.',
      code: err?.details?.code || 'quota_exceeded',
    };
  }
  if (status === 504) {
    return {
      status,
      title: 'Assistant request timed out',
      message:
        serverMsg ||
        'Gemini took too long to respond. Please retry, or continue with the manual form—your answers are kept.',
      code: err?.details?.code || 'timeout',
    };
  }
  if (status === 502) {
    return {
      status,
      title: 'Gemini service issue',
      message:
        serverMsg ||
        'Could not get a valid response from Gemini right now. Please retry or continue with the manual form.',
      code: err?.details?.code || 'api_error',
    };
  }
  if (status === 503) {
    return {
      status,
      title: 'Gemini AI assistant unavailable',
      message:
        serverMsg ||
        'The AI assistant is currently unavailable. Your collected answers are preserved—you can retry or continue with the manual form.',
      code: err?.details?.code || 'ai_unavailable',
    };
  }
  if (status === 413) {
    return {
      status,
      title: 'Recording too large',
      message: serverMsg || 'Audio file exceeds the 10 MB limit. Record a shorter answer or type it.',
      code: 'payload_too_large',
    };
  }
  if (status === 0) {
    return {
      status,
      title: 'Network connection error',
      message:
        serverMsg ||
        'Unable to reach the backend server. Your collected answers are kept—retry or switch to the manual form.',
      code: 'network_error',
    };
  }
  return {
    status,
    title: 'Request could not be completed',
    message: serverMsg || fallback || 'Please try again or continue with the manual form.',
    code: err?.details?.code || 'request_error',
  };
}

function getSpeechSupport() {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

function pickVoiceForLocale(bcp47) {
  if (!getSpeechSupport()) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;
  const target = (bcp47 || 'en-IN').toLowerCase();
  const baseLang = target.split('-')[0];
  return (
    voices.find((v) => (v.lang || '').toLowerCase() === target) ||
    voices.find((v) => (v.lang || '').toLowerCase().startsWith(`${baseLang}-`)) ||
    voices.find((v) => (v.lang || '').toLowerCase() === baseLang) ||
    null
  );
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
  onConfirmed,
}) {
  const initialLang = INTERVIEW_LANGUAGES.some((l) => l.code === language) ? language : 'en';

  const [selectedLang, setSelectedLang] = useState(initialLang);
  const [session, setSession] = useState(null);
  const [inputText, setInputText] = useState('');
  const [isStarting, setIsStarting] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isRepeating, setIsRepeating] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState(null);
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

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    mutedRef.current = isMuted;
  }, [isMuted]);

  const stopSpeech = useCallback(() => {
    if (getSpeechSupport()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore browser speech cancel errors
      }
    }
    if (mountedRef.current) {
      setIsSpeaking(false);
      setSpeakingMsgId(null);
    }
  }, []);

  const speakText = useCallback(
    (text, bcp47, msgId = null, force = false) => {
      if (!text || (!force && mutedRef.current) || !getSpeechSupport()) return;
      stopSpeech();
      try {
        const utterance = new window.SpeechSynthesisUtterance(text);
        const locale = bcp47 || getBcp47(sessionRef.current?.language || selectedLang);
        utterance.lang = locale;
        const matchedVoice = pickVoiceForLocale(locale);
        if (matchedVoice) utterance.voice = matchedVoice;
        utterance.rate = 0.98;
        utterance.onstart = () => {
          if (!mountedRef.current) return;
          setIsSpeaking(true);
          setSpeakingMsgId(msgId);
        };
        utterance.onend = () => {
          if (!mountedRef.current) return;
          setIsSpeaking(false);
          setSpeakingMsgId(null);
        };
        utterance.onerror = () => {
          if (!mountedRef.current) return;
          setIsSpeaking(false);
          setSpeakingMsgId(null);
        };
        window.speechSynthesis.speak(utterance);
      } catch {
        if (mountedRef.current) {
          setIsSpeaking(false);
          setSpeakingMsgId(null);
        }
      }
    },
    [selectedLang, stopSpeech]
  );

  const stopRecordingTracks = useCallback(() => {
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopSpeech();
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
  }, [stopRecordingTracks, stopSpeech]);

  // Scroll newest message into view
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
      if (nextSession.language && INTERVIEW_LANGUAGES.some((l) => l.code === nextSession.language)) {
        setSelectedLang(nextSession.language);
      }
      if (nextSession.formFields) {
        onSessionFieldsSync(nextSession.formFields, nextSession.fieldSources || {}, explicitCorrections);
      }

      if (shouldAutoSpeak && nextSession.tts?.shouldSpeak && nextSession.tts?.text) {
        const lastAssistantId = nextSession.lastReply?.id || nextSession.messages?.[nextSession.messages.length - 1]?.id;
        if (lastAssistantId && lastAssistantId !== lastSpokenIdRef.current) {
          lastSpokenIdRef.current = lastAssistantId;
          speakText(nextSession.tts.text, nextSession.tts.bcp47, lastAssistantId, false);
        }
      }
    },
    [onSessionFieldsSync, speakText]
  );

  const startNewSession = useCallback(
    async (langOverride, { useInitialManual = false } = {}) => {
      const lang = langOverride || selectedLang;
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
        setErrorInfo(formatErrorInfo(err, 'Could not start the Gemini AI Assistant session.'));
        setFailedAction({ type: 'start', payload: { lang, useInitialManual } });
      } finally {
        if (mountedRef.current) setIsStarting(false);
      }
    },
    [applySessionUpdate, initialManualData, selectedLang, stopSpeech]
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
            setErrorInfo(formatErrorInfo(err, 'Could not restore your previous AI session.'));
            setFailedAction({ type: 'restore', payload: { sessionId: savedId } });
            setIsStarting(false);
            return;
          }
        } finally {
          if (mountedRef.current) setIsStarting(false);
        }
      }

      await startNewSession(initialLang, { useInitialManual: true });
    }

    initialize();
  }, [applySessionUpdate, initialLang, startNewSession]);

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
      // Keep unsynced edits so farmer can retry without losing anything
      pendingPatchFieldsRef.current = { ...fieldsToSend, ...pendingPatchFieldsRef.current };
      clearsToSend.forEach((k) => pendingClearFieldsRef.current.add(k));
      const info = formatErrorInfo(err, 'Could not sync your manual edit with the AI session.');
      setSyncState('error');
      setSyncError(info.message);
      setFailedAction({ type: 'patch' });
      return false;
    }
  }, []);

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
        title: 'Message too long',
        message: `Please keep your message under ${MAX_MESSAGE_CHARS} characters.`,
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
        language: selectedLang,
      });
      setInputText('');
      const corrections = updated?.turnResult?.correctionFields || [];
      applySessionUpdate(updated, {
        explicitCorrections: corrections,
        shouldAutoSpeak: true,
      });
    } catch (err) {
      if (!mountedRef.current) return;
      setErrorInfo(formatErrorInfo(err, 'Could not send your message to Gemini.'));
      setFailedAction({ type: 'text', payload: { text: cleaned } });
    } finally {
      if (mountedRef.current) setIsSending(false);
    }
  }

  async function uploadAudioBlob(audioBlob, filename) {
    const active = sessionRef.current;
    if (!active?.sessionId || !audioBlob) return;

    if (audioBlob.size === 0) {
      setErrorInfo({
        status: 400,
        title: 'No audio captured',
        message: 'No audio was recorded. Please speak clearly and try again.',
        code: 'empty_audio',
      });
      return;
    }
    if (audioBlob.size > MAX_AUDIO_BYTES) {
      setErrorInfo({
        status: 413,
        title: 'Recording too large',
        message: 'Audio recording exceeds 10 MB. Please record a shorter answer or type it.',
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
        language: selectedLang,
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
      setErrorInfo(formatErrorInfo(err, 'Could not process your voice recording.'));
      setFailedAction({ type: 'voice', payload: { audioBlob, filename } });
    } finally {
      if (mountedRef.current) setIsSending(false);
    }
  }

  async function handleToggleRecording() {
    if (isSending || isStarting || !session?.sessionId) return;

    stopSpeech();

    if (isRecording && mediaRecorderRef.current) {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        stopRecordingTracks();
        setIsRecording(false);
      }
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorInfo({
        status: null,
        title: 'Microphone not supported',
        message: 'Voice recording is not supported in this browser. Please type your answer instead.',
        code: 'unsupported_mic',
      });
      return;
    }

    setErrorInfo(null);
    setFailedAction(null);
    setNotice(null);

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
            title: 'Recording failed',
            message: 'Microphone recording stopped unexpectedly. Please try again or type your answer.',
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
        title: 'Microphone access denied',
        message:
          'Please allow microphone permission in your browser settings, or type your answer instead.',
        code: 'mic_denied',
      });
    }
  }

  async function handleRepeatQuestion(messageOverride = null) {
    const active = sessionRef.current;
    stopSpeech();

    // If replaying an older bubble, speak its text directly without altering backend state
    if (messageOverride && messageOverride.id !== active?.lastReply?.id) {
      speakText(
        messageOverride.speechText || messageOverride.text,
        getBcp47(messageOverride.language || selectedLang),
        messageOverride.id,
        true
      );
      return;
    }

    if (!active?.sessionId || isRepeating) return;
    setIsRepeating(true);
    setErrorInfo(null);
    setFailedAction(null);

    try {
      const res = await api.repeatCropSessionQuestion(active.sessionId);
      const speakPayload = res?.tts?.text || res?.message?.speechText || res?.message?.text;
      const bcp47 = res?.tts?.bcp47 || getBcp47(res?.language || selectedLang);
      if (speakPayload) {
        if (!getSpeechSupport()) {
          setNotice(`Current question: ${speakPayload}`);
        } else {
          speakText(speakPayload, bcp47, res?.message?.id || 'repeat', true);
        }
      }
      if (res?.progress) {
        setSession((prev) => (prev ? { ...prev, progress: res.progress } : prev));
      }
    } catch (err) {
      if (!mountedRef.current) return;
      setErrorInfo(formatErrorInfo(err, 'Could not replay the last question.'));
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
        language: selectedLang,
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
      setErrorInfo(
        formatErrorInfo(
          err,
          'Please complete the highlighted required details before comparing markets.'
        )
      );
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
          await startNewSession(selectedLang, { useInitialManual: true });
        }
      } catch (err) {
        setErrorInfo(formatErrorInfo(err, 'Could not restore your previous AI session.'));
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
    setSelectedLang(newLang);
    onLanguageChange(newLang);
    stopSpeech();
    if (!session) {
      startNewSession(newLang, { useInitialManual: true });
      return;
    }
    if (session.language !== newLang) {
      setNotice(
        `Reply language changed to ${
          INTERVIEW_LANGUAGES.find((l) => l.code === newLang)?.label || newLang
        }. Your next message will use this language.`
      );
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
    startNewSession(selectedLang, { useInitialManual: false });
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
    cropOptions.find((c) => c.id === form.cropId)?.name || form.cropName || 'Not set yet';
  const displayGrade =
    QUALITY_GRADES.find((g) => g.id === form.qualityGrade)?.label || form.gradeLabel || 'Not set yet';
  const displayStorage =
    STORAGE_OPTIONS.find((s) => s.id === form.storageAvailability)?.label || 'Not set yet';
  const composedLocation =
    [form.market, form.district, form.state].filter(Boolean).join(', ') || form.location || '';

  const isBusy = isStarting || isSending || isConfirming;
  const speechSupported = getSpeechSupport();

  return (
    <div className="ai-session-stack">
      {/* Main Conversational Card */}
      <section className="ai-chat-card" aria-label="Gemini AI crop interview assistant">
        {/* Header */}
        <div className="ai-chat-header">
          <div className="flex items-center gap-3">
            <span className="ai-avatar-mark" aria-hidden="true">
              <Sparkles size={20} />
            </span>
            <div>
              <h2 style={{ fontSize: 'var(--text-lg)', color: 'var(--color-forest)' }}>
                Gemini AI Crop Assistant
              </h2>
              <p className="text-xs text-muted">
                One question at a time • Voice or text in English, Hindi &amp; Telugu
              </p>
            </div>
          </div>

          <div className="ai-header-controls">
            <label htmlFor="crop-ai-lang" className="ai-lang-pill">
              <Globe size={14} className="text-forest" />
              <span className="sr-only">Interview language</span>
              <select
                id="crop-ai-lang"
                value={selectedLang}
                onChange={(e) => handleLanguageSelect(e.target.value)}
                disabled={isStarting}
              >
                {INTERVIEW_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              className={`btn btn-sm ${isMuted ? 'btn-outline' : 'btn-subtle'}`}
              onClick={handleToggleMute}
              title={isMuted ? 'Unmute automatic speech' : 'Mute automatic speech'}
              aria-pressed={isMuted}
              disabled={!speechSupported}
            >
              {isMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
              <span>{isMuted ? 'Muted' : 'Voice On'}</span>
            </button>

            {isSpeaking && (
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={stopSpeech}
                aria-label="Stop speaking"
              >
                <StopCircle size={15} /> Stop
              </button>
            )}

            {session && !pendingRestartConfirm && (
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setPendingRestartConfirm(true)}
                disabled={isBusy}
                title="Start a new interview session"
              >
                <PlusCircle size={15} /> New Chat
              </button>
            )}
          </div>
        </div>

        {/* Confirm Restart Inline Prompt */}
        {pendingRestartConfirm && (
          <div className="ai-inline-confirm" role="alert">
            <span className="text-sm text-charcoal">
              Start a fresh Gemini interview? Current chat history will be replaced.
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={handleRestartSession}
              >
                Start Fresh
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setPendingRestartConfirm(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Progress Bar */}
        {progress && (
          <div className="ai-progress-strip" role="region" aria-label="Interview progress">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="badge badge-forest">{progress.progressLabel}</span>
                {progress.nextStep?.label && (
                  <span className="text-xs text-muted font-semibold">
                    Current topic: {progress.nextStep.label}
                    {progress.nextStep.required === false ? ' (optional)' : ''}
                  </span>
                )}
              </div>
              <span className="text-xs text-muted font-semibold tabular-nums">
                {progress.completedCount} / {progress.totalSteps} answered ({progressPct}%)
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
                      <RefreshCw size={14} /> Retry
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={() => {
                      stopSpeech();
                      onSwitchToManual('Switched to manual entry. All collected answers are kept.');
                    }}
                  >
                    Continue with Manual Form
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
              Dismiss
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
                  Starting your Gemini AI crop interview...
                </div>
                <p className="text-xs text-muted">Connecting to backend assistant service.</p>
              </div>
            </div>
          )}

          {!isStarting && !session && (
            <div className="ai-loading-state">
              <Sparkles size={22} className="text-emerald" />
              <div>
                <div className="font-semibold text-sm text-charcoal">
                  Session has not started yet
                </div>
                <p className="text-xs text-muted mt-1">
                  Retry connecting to Gemini AI or continue with the manual Sell My Crop form.
                </p>
                <div className="flex items-center gap-2 flex-wrap mt-3">
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => startNewSession(selectedLang, { useInitialManual: true })}
                  >
                    Start AI Assistant
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline"
                    onClick={() => {
                      stopSpeech();
                      onSwitchToManual('Using the manual Sell My Crop form.');
                    }}
                  >
                    Use Manual Form
                  </button>
                </div>
              </div>
            </div>
          )}

          {session?.messages?.map((msg) => {
            const isAssistant = msg.role === 'assistant';
            const isThisSpeaking = isSpeaking && speakingMsgId === msg.id;
            return (
              <div
                key={msg.id}
                className={`ai-msg-row ${isAssistant ? 'assistant' : 'user'}`}
              >
                <div className={`ai-msg-bubble ${isAssistant ? 'ai-bubble-assistant' : 'ai-bubble-user'}`}>
                  <div className="ai-msg-meta">
                    <span className="font-semibold">
                      {isAssistant
                        ? 'Gemini AI Assistant'
                        : msg.inputMode === 'voice'
                        ? 'You (Voice transcript)'
                        : 'You'}
                    </span>
                    {isAssistant && (
                      <button
                        type="button"
                        className="ai-replay-btn"
                        onClick={() => handleRepeatQuestion(msg)}
                        disabled={isRepeating}
                        aria-label="Replay this message"
                        title="Replay spoken question"
                      >
                        {isThisSpeaking ? <Volume2 size={13} /> : <RotateCcw size={13} />}
                        <span>{isThisSpeaking ? 'Speaking' : 'Replay'}</span>
                      </button>
                    )}
                  </div>
                  <p className="ai-msg-text">{msg.text}</p>
                  {!isAssistant && Array.isArray(msg.extractedFields) && msg.extractedFields.length > 0 && (
                    <div className="ai-extracted-hint">
                      Updated: {msg.extractedFields.join(', ')}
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
                <span className="text-sm text-muted">Gemini is listening &amp; updating your form...</span>
              </div>
            </div>
          )}

          <div ref={threadEndRef} />
        </div>

        {/* Suggested AGMARKNET Markets Quick Chips */}
        {suggestedMarkets.length > 0 && (
          <div className="ai-suggested-strip">
            <div className="text-xs font-semibold text-forest flex items-center gap-1 mb-2">
              <MapPin size={13} /> Suggested mandis near your location (tap to choose):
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
          {isRecording && (
            <div className="ai-recording-bar" role="status">
              <span className="ai-rec-dot" aria-hidden="true" />
              <span className="text-sm font-semibold">
                Recording answer… {formatTimer(recordSeconds)}
              </span>
              <span className="text-xs text-muted">Tap Stop to upload</span>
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
              Type your answer to Gemini AI Assistant
            </label>
            <input
              id="crop-ai-input"
              type="text"
              className="form-control"
              style={{ flex: '1 1 200px', minHeight: 48 }}
              placeholder={
                session
                  ? 'Type your answer (English, Hindi, or Telugu)...'
                  : 'Start a session to chat...'
              }
              maxLength={MAX_MESSAGE_CHARS}
              value={inputText}
              disabled={!session || isBusy || isRecording}
              onFocus={() => stopSpeech()}
              onChange={(e) => {
                if (isSpeaking) stopSpeech();
                setInputText(e.target.value);
              }}
            />

            <button
              type="button"
              className={`btn ${isRecording ? 'btn-danger-solid' : 'btn-subtle'}`}
              style={{ minHeight: 48 }}
              onClick={handleToggleRecording}
              disabled={!session || isBusy}
              aria-label={isRecording ? 'Stop recording and send audio' : 'Record voice answer'}
              title={isRecording ? 'Stop recording and send' : 'Speak your answer'}
            >
              {isRecording ? <Square size={17} /> : <Mic size={18} />}
              <span className="ai-btn-label">{isRecording ? 'Stop' : 'Speak'}</span>
            </button>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ minHeight: 48 }}
              disabled={!session || isBusy || isRecording || !inputText.trim()}
              aria-label="Send message"
            >
              {isSending ? <Loader2 size={17} className="spin-icon" /> : <Send size={17} />}
              <span className="ai-btn-label">Send</span>
            </button>
          </form>

          <div className="ai-composer-footer">
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => handleRepeatQuestion()}
              disabled={!session?.lastReply || isRepeating || isRecording}
            >
              <RotateCcw size={14} /> {isRepeating ? 'Loading…' : 'Repeat question'}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => {
                stopSpeech();
                onSwitchToManual('Switched to manual entry. Your answers are preserved.');
              }}
            >
              <Edit3 size={14} /> Edit in Step-by-Step Form
            </button>
          </div>
        </div>
      </section>

      {/* Final Confirmation & Missing-Field Warning Card */}
      {showConfirmPanel && (
        <section className="card ai-confirm-card" aria-label="Confirm collected crop details">
          <div className="card-header">
            <div>
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className="badge badge-gold">
                  <CheckCircle2 size={13} /> Final Review
                </span>
                {session?.status === 'confirmed' && (
                  <span className="badge badge-emerald">Approved in chat — click below to submit</span>
                )}
              </div>
              <h3 className="card-title">Confirm your crop details before comparing markets</h3>
              <p className="card-subtitle">
                Nothing is submitted automatically. Check your answers below, fix anything if needed, then click Confirm &amp; Compare Markets.
              </p>
            </div>
          </div>

          {(missingForSubmission.length > 0 || Object.keys(confirmErrors).length > 0) && (
            <div className="ai-warning-box mb-4" role="alert">
              <div className="flex items-start gap-2">
                <AlertCircle size={18} style={{ color: 'var(--color-gold-dark)', flexShrink: 0, marginTop: 2 }} />
                <div>
                  <div className="font-semibold text-sm text-charcoal">
                    Required details needed before market comparison
                  </div>
                  <ul className="ai-missing-list">
                    {missingForSubmission.map((key) => (
                      <li key={key}>{MISSING_FIELD_LABELS[key] || key}</li>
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
                <div className="text-xs text-light font-semibold">Crop &amp; Quantity</div>
                <div className="font-bold text-forest">
                  {displayCropName}
                  {form.quantity !== '' && form.unit
                    ? ` • ${formatQuantity(form.quantity, form.unit)}`
                    : ' • Quantity/unit missing'}
                </div>
              </div>
              <span className="badge badge-neutral">
                {manualEditedFields.has('cropId') || manualEditedFields.has('quantity') ? 'Edited' : 'AI'}
              </span>
            </div>

            <div className="review-item">
              <div>
                <div className="text-xs text-light font-semibold">Location &amp; Mandi</div>
                <div className="font-semibold text-charcoal">
                  {composedLocation || 'Not provided yet'}
                </div>
              </div>
              {session?.skippedOptionalFields?.includes('market') && !form.market && (
                <span className="badge badge-neutral">Mandi skipped</span>
              )}
            </div>

            <div className="review-item">
              <div>
                <div className="text-xs text-light font-semibold">Harvest &amp; Selling Timeline</div>
                <div className="font-semibold text-charcoal">
                  {form.harvestStatus === 'harvested'
                    ? 'Harvested & ready'
                    : form.harvestStatus === 'still_growing'
                    ? 'Still growing'
                    : 'Status not set'}
                  {' • '}
                  {form.harvestDate ? formatDateReadable(form.harvestDate) : 'Harvest date missing'}
                </div>
                <div className="text-xs text-muted">
                  Timeline: {form.sellTimeline || 'Not specified'} • Max wait:{' '}
                  {form.maxWaitDays !== '' ? `${form.maxWaitDays} days` : 'Not set'}
                </div>
              </div>
            </div>

            <div className="review-item">
              <div>
                <div className="text-xs text-light font-semibold">Storage, Variety &amp; Quality</div>
                <div className="font-semibold text-charcoal">
                  {displayStorage} • {displayGrade}
                </div>
                {form.variety && <div className="text-xs text-muted">Variety: {form.variety}</div>}
              </div>
            </div>
          </div>

          {/* Inline quick-fill for commonly missing fields (harvestDate / qualityGrade) */}
          {(missingForSubmission.includes('harvestDate') || missingForSubmission.includes('qualityGrade')) && (
            <div className="form-grid mb-4">
              {missingForSubmission.includes('harvestDate') && (
                <div className="form-group">
                  <label htmlFor="confirm-harvest-date" className="form-label">
                    Harvest date <span className="req">*</span>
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
                    Crop quality grade <span className="req">*</span>
                  </label>
                  <select
                    id="confirm-quality-grade"
                    className={`form-control${confirmErrors.qualityGrade ? ' error' : ''}`}
                    value={form.qualityGrade || ''}
                    onChange={(e) => handleFieldChange('qualityGrade', e.target.value, { immediate: true })}
                  >
                    <option value="">Select grade...</option>
                    {QUALITY_GRADES.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.label}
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
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => setSessionFieldsOpen(true)}
            >
              <Edit3 size={16} /> Edit Details Below
            </button>
            <button
              type="button"
              className="btn btn-primary btn-lg"
              onClick={handleConfirmAndCompare}
              disabled={isConfirming || isSending || isStarting}
            >
              {isConfirming ? (
                <>
                  <Loader2 size={18} className="spin-icon" /> Submitting…
                </>
              ) : (
                <>
                  Confirm &amp; Compare Markets <ArrowRight size={18} />
                </>
              )}
            </button>
          </div>
        </section>
      )}

      {/* Synchronized Editable Sell My Crop Fields */}
      <section className="card" aria-label="Synchronized crop form fields">
        <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
          <div>
            <h3 className="card-title">Live Crop Details (Synced with Form)</h3>
            <p className="card-subtitle">
              Answers appear here automatically. Edit any field directly—your manual edits stay protected from later AI turns.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {syncState === 'saving' && (
              <span className="badge badge-neutral">
                <Loader2 size={12} className="spin-icon" /> Syncing…
              </span>
            )}
            {syncState === 'saved' && (
              <span className="badge badge-emerald">
                <CheckCircle2 size={12} /> Synced
              </span>
            )}
            {syncState === 'error' && (
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={flushPendingPatches}
              >
                <RefreshCw size={13} /> Retry Sync
              </button>
            )}
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => setSessionFieldsOpen((prev) => !prev)}
            >
              {sessionFieldsOpen ? 'Hide Fields' : 'Show Fields'}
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
                Crop
                {manualEditedFields.has('cropId') && (
                  <span className="ai-lock-tag">
                    <Lock size={11} /> Edited
                  </span>
                )}
              </label>
              <select
                id="sync-cropId"
                className="form-control"
                value={form.cropId || ''}
                onChange={(e) => handleCropSelectChange(e.target.value)}
              >
                <option value="">Not selected yet</option>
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
                Quantity &amp; Unit
                {(manualEditedFields.has('quantity') || manualEditedFields.has('unit')) && (
                  <span className="ai-lock-tag">
                    <Lock size={11} /> Edited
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
                  placeholder="e.g. 25"
                  value={form.quantity === undefined || form.quantity === null ? '' : form.quantity}
                  onChange={(e) => handleFieldChange('quantity', e.target.value)}
                />
                <select
                  aria-label="Quantity unit"
                  className="form-control input-addon-select"
                  value={form.unit || ''}
                  onChange={(e) => handleFieldChange('unit', e.target.value, { immediate: true })}
                >
                  <option value="">Unit…</option>
                  <option value="quintals">Quintals</option>
                  <option value="kg">kg</option>
                </select>
              </div>
            </div>

            {/* State */}
            <div className="form-group">
              <label htmlFor="sync-state" className="form-label">
                State
                {manualEditedFields.has('state') && (
                  <span className="ai-lock-tag">
                    <Lock size={11} /> Edited
                  </span>
                )}
              </label>
              <input
                id="sync-state"
                type="text"
                className="form-control"
                placeholder="e.g. Andhra Pradesh"
                value={form.state || ''}
                onChange={(e) => handleFieldChange('state', e.target.value)}
              />
            </div>

            {/* District */}
            <div className="form-group">
              <label htmlFor="sync-district" className="form-label">
                District
                {manualEditedFields.has('district') && (
                  <span className="ai-lock-tag">
                    <Lock size={11} /> Edited
                  </span>
                )}
              </label>
              <input
                id="sync-district"
                type="text"
                className="form-control"
                placeholder="e.g. Prakasam"
                value={form.district || ''}
                onChange={(e) => handleFieldChange('district', e.target.value)}
              />
            </div>

            {/* Preferred Mandi */}
            <div className="form-group">
              <label htmlFor="sync-market" className="form-label">
                Preferred Mandi (optional)
                {manualEditedFields.has('market') && (
                  <span className="ai-lock-tag">
                    <Lock size={11} /> Edited
                  </span>
                )}
              </label>
              <input
                id="sync-market"
                type="text"
                list="sync-suggested-markets"
                className="form-control"
                placeholder="e.g. Darsi APMC"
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
                Harvest Status
                {manualEditedFields.has('harvestStatus') && (
                  <span className="ai-lock-tag">
                    <Lock size={11} /> Edited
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
                <option value="">Not answered yet</option>
                {HARVEST_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Harvest Date */}
            <div className="form-group">
              <label htmlFor="sync-harvestDate" className="form-label">
                Harvest Date
                {manualEditedFields.has('harvestDate') && (
                  <span className="ai-lock-tag">
                    <Lock size={11} /> Edited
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
                Max Wait Days (0–90)
                {manualEditedFields.has('maxWaitDays') && (
                  <span className="ai-lock-tag">
                    <Lock size={11} /> Edited
                  </span>
                )}
              </label>
              <input
                id="sync-maxWaitDays"
                type="number"
                min="0"
                max="90"
                className="form-control"
                placeholder="0 for today"
                value={
                  form.maxWaitDays === undefined || form.maxWaitDays === null ? '' : form.maxWaitDays
                }
                onChange={(e) => handleFieldChange('maxWaitDays', e.target.value)}
              />
            </div>

            {/* Storage */}
            <div className="form-group">
              <label htmlFor="sync-storageAvailability" className="form-label">
                Storage Availability
                {manualEditedFields.has('storageAvailability') && (
                  <span className="ai-lock-tag">
                    <Lock size={11} /> Edited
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
                <option value="">Not answered yet</option>
                {STORAGE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Quality Grade */}
            <div className="form-group">
              <label htmlFor="sync-qualityGrade" className="form-label">
                Quality Grade
                {manualEditedFields.has('qualityGrade') && (
                  <span className="ai-lock-tag">
                    <Lock size={11} /> Edited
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
                <option value="">Not set yet</option>
                {QUALITY_GRADES.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Variety (optional) */}
            <div className="form-group">
              <label htmlFor="sync-variety" className="form-label">
                Variety (optional)
                {manualEditedFields.has('variety') && (
                  <span className="ai-lock-tag">
                    <Lock size={11} /> Edited
                  </span>
                )}
              </label>
              <input
                id="sync-variety"
                type="text"
                className="form-control"
                placeholder="e.g. BPT, Sona Masuri"
                value={form.variety || ''}
                onChange={(e) => handleFieldChange('variety', e.target.value)}
              />
            </div>

            {/* Selling Timeline */}
            <div className="form-group">
              <label htmlFor="sync-sellTimeline" className="form-label">
                Selling Timeline
                {manualEditedFields.has('sellTimeline') && (
                  <span className="ai-lock-tag">
                    <Lock size={11} /> Edited
                  </span>
                )}
              </label>
              <input
                id="sync-sellTimeline"
                type="text"
                className="form-control"
                placeholder="e.g. within 5 days"
                value={form.sellTimeline || ''}
                onChange={(e) => handleFieldChange('sellTimeline', e.target.value)}
              />
            </div>
          </div>
        )}

        {composedLocation && (
          <div className="field-help-box mt-4 text-xs">
            <strong>Composed location for comparison:</strong> {composedLocation}
          </div>
        )}
      </section>
    </div>
  );
}
