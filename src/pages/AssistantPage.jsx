import { useState, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Sprout, Scale, Award, Send, Info, Mic, Square, Loader2, Globe, RefreshCw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../context/I18nContext';
import { useSpeech } from '../context/SpeechContext';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import GeminiAdvisorCard from '../components/GeminiAdvisorCard';
import SampleDataBanner from '../components/SampleDataBanner';
import ActiveCropBar from '../components/ActiveCropBar';
import ListenButton from '../components/ListenButton';
import { api } from '../services/api';

export default function AssistantPage() {
  const { cropInput, activeCrop, bestMarket, runnerUpMarket, sellDecision, language, setLanguage, backendOnline, geminiConfigured, retryBackendSync } = useApp();
  const { t, languages } = useI18n();
  const { stop: stopSpeech } = useSpeech();
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [isSending, setIsSending] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);

  const quickPrompts = t('assistant.quickPrompts');

  const submitQuestion = useCallback(
    async (rawText) => {
      const cleaned = (rawText || '').trim();
      if (!cleaned || isSending) return;

      stopSpeech();
      setStatusMessage(null);
      setQuestion('');

      const historyPayload = messages.slice(-10).map((m) => ({
        role: m.role,
        text: m.text,
      }));
      setMessages((prev) => [...prev, { id: `q-${Date.now()}`, role: 'user', text: cleaned }]);
      setIsSending(true);

      try {
        const res = await api.askAssistant({
          question: cleaned,
          cropInput,
          language,
          history: historyPayload,
        });
        setMessages((prev) => [
          ...prev,
          { id: `a-${Date.now()}`, role: 'assistant', text: res.answer },
        ]);
      } catch (err) {
        setStatusMessage(err.message || t('assistant.unavailableFallback'));
      } finally {
        setIsSending(false);
      }
    },
    [cropInput, isSending, language, messages, stopSpeech, t]
  );

  const handleSpeechResult = useCallback(
    (transcript) => {
      const cleaned = (transcript || '').trim();
      if (!cleaned) return;
      setQuestion(cleaned);
      submitQuestion(cleaned);
    },
    [submitQuestion]
  );

  const handleSpeechError = useCallback(
    (code) => {
      if (code === 'not-allowed' || code === 'permission-denied') {
        setStatusMessage(t('assistant.micDenied'));
      } else if (code === 'no-speech') {
        setStatusMessage(t('assistant.emptyAudio'));
      } else {
        setStatusMessage(t('assistant.voiceError'));
      }
    },
    [t]
  );

  const {
    supported: webSpeechSupported,
    isListening: isSpeechListening,
    interimTranscript,
    start: startSpeechRecognition,
    stop: stopSpeechRecognition,
  } = useSpeechRecognition({
    language,
    onFinalTranscript: handleSpeechResult,
    onError: handleSpeechError,
  });

  const isAnyListening = isRecording || isSpeechListening;

  async function handleAsk(e) {
    e.preventDefault();
    await submitQuestion(question);
  }

  async function handleVoiceToggle() {
    if (isSending) return;
    stopSpeech();

    if (isSpeechListening) {
      stopSpeechRecognition();
      return;
    }

    if (isRecording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      return;
    }

    setStatusMessage(null);
    if (webSpeechSupported) {
      const started = startSpeechRecognition(language);
      if (started) return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setStatusMessage(t('assistant.micUnsupported'));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size === 0) {
          setStatusMessage(t('assistant.emptyAudio'));
          return;
        }
        setIsSending(true);
        try {
          const res = await api.askAssistantVoice({
            audioBlob: blob,
            filename: 'question.webm',
            cropInput,
            language,
          });
          setMessages((prev) => [
            ...prev,
            { id: `vq-${Date.now()}`, role: 'user', text: res.transcript, isVoice: true },
            { id: `va-${Date.now()}`, role: 'assistant', text: res.answer },
          ]);
        } catch (err) {
          setStatusMessage(err.message || t('assistant.voiceError'));
        } finally {
          setIsSending(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setStatusMessage(t('assistant.micDenied'));
    }
  }

  return (
    <div>
      <SampleDataBanner compact />
      <div className="page-wrapper">
        <div className="container">
          <div className="page-header">
            <div>
              <h1>{t('assistant.title')}</h1>
              <p>{t('assistant.subtitle')}</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Link to="/recommendation" className="btn btn-outline">
                <Award size={17} /> {t('nav.recommendation')}
              </Link>
              <Link to="/crop-details" className="btn btn-primary">
                <Sprout size={17} /> {t('nav.sell')}
              </Link>
            </div>
          </div>

          <ActiveCropBar />

          {/* Question & Push-to-Talk Voice Box */}
          <section className="card mb-6">
            <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="card-title">{t('assistant.askCardTitle')}</h2>
                <ListenButton id="assistant-instructions" text={t('assistant.instructions')} compact />
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <label htmlFor="assistant-lang" className="text-xs font-semibold text-muted flex items-center gap-1">
                  <Globe size={13} /> {t('assistant.langLabel')}
                </label>
                <select
                  id="assistant-lang"
                  className="form-control"
                  style={{ width: 'auto', minHeight: 36, padding: '0.25rem 0.6rem', fontSize: 'var(--text-xs)' }}
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                >
                  {languages.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.native}
                    </option>
                  ))}
                </select>
                <span className={`badge ${backendOnline && geminiConfigured ? 'badge-emerald' : 'badge-gold'}`}>
                  <Info size={13} />{' '}
                  {backendOnline && geminiConfigured
                    ? t('assistant.connectedBadge')
                    : t('integration.geminiNotConfiguredBadge')}
                </span>
                {(!backendOnline || !geminiConfigured) && (
                  <button type="button" className="btn btn-sm btn-ghost" onClick={retryBackendSync} style={{ minHeight: 32 }}>
                    <RefreshCw size={13} /> {t('integration.geminiCheckStatus')}
                  </button>
                )}
              </div>
            </div>
            {(!backendOnline || !geminiConfigured) && (
              <div className="field-help-box mb-4 text-xs" role="status">
                <strong>{t('integration.geminiNotConfiguredTitle')}:</strong>{' '}
                {t('integration.geminiNotConfiguredDesc')}
              </div>
            )}
            <p className="text-sm mb-4">{t('assistant.instructions')}</p>

            <form onSubmit={handleAsk} className="flex gap-2 flex-wrap">
              <label htmlFor="ai-question-input" className="sr-only">
                {t('assistant.inputAria')}
              </label>
              <input
                id="ai-question-input"
                type="text"
                className="form-control"
                style={{ flex: '1 1 240px', minHeight: 52 }}
                placeholder={t('assistant.placeholder', { crop: activeCrop.name })}
                value={isSpeechListening && interimTranscript ? interimTranscript : question}
                onFocus={() => stopSpeech()}
                onChange={(e) => setQuestion(e.target.value)}
                disabled={isSending || isAnyListening}
              />
              <button type="submit" className="btn btn-primary btn-lg" disabled={!question.trim() || isSending || isAnyListening}>
                {isSending ? <Loader2 size={17} className="spin-icon" /> : <Send size={17} />} {t('common.send')}
              </button>
              <button
                type="button"
                className={`btn btn-lg ${isAnyListening ? 'btn-primary' : 'btn-subtle'}`}
                style={isAnyListening ? { backgroundColor: 'var(--color-danger)', borderColor: 'var(--color-danger)' } : undefined}
                title={isAnyListening ? t('assistant.voiceStopTitle') : t('assistant.voiceStartTitle')}
                aria-label={isAnyListening ? t('assistant.voiceStopAria') : t('assistant.voiceStartAria')}
                onClick={handleVoiceToggle}
                disabled={isSending}
              >
                {isAnyListening ? <Square size={18} /> : <Mic size={18} />}
                {isAnyListening ? ` ${t('common.stop')}` : ''}
              </button>
            </form>

            {Array.isArray(quickPrompts) && (
              <div className="quick-chips mt-4">
                {quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    className="quick-chip"
                    onClick={() => setQuestion(prompt)}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {messages.length > 0 && (
              <div className="flex-col gap-3 mt-5" aria-live="polite">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className="card"
                    style={{
                      padding: 'var(--space-3) var(--space-4)',
                      backgroundColor: msg.role === 'user' ? 'var(--color-sage-soft)' : 'var(--color-ivory)',
                      borderColor: msg.role === 'user' ? 'var(--color-emerald)' : 'var(--color-border)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="text-xs font-bold text-forest">
                        {msg.role === 'user'
                          ? msg.isVoice
                            ? t('assistant.yourVoiceQuestion')
                            : t('assistant.yourQuestion')
                          : t('assistant.advisorLabel')}
                      </div>
                      {msg.role === 'assistant' && (
                        <ListenButton id={`assistant-msg-${msg.id}`} text={msg.text} compact />
                      )}
                    </div>
                    <p className="text-sm" style={{ whiteSpace: 'pre-line' }}>
                      {msg.text}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {statusMessage && (
              <div className="field-help-box mt-4" role="status">
                {statusMessage}
              </div>
            )}
          </section>

          {/* Reuse existing GeminiAdvisorCard */}
          <GeminiAdvisorCard
            crop={activeCrop}
            bestMarket={bestMarket}
            runnerUpMarket={runnerUpMarket}
            decision={sellDecision}
            quantityQuintals={bestMarket?.quantityQuintals || 1}
          />

          {/* Clear Next Actions */}
          <div className="grid grid-2 mt-6 gap-4">
            <Link to="/compare" className="card card-interactive flex items-center gap-4">
              <span className="farmer-action-icon">
                <Scale size={24} />
              </span>
              <div>
                <h3 style={{ fontSize: 'var(--text-lg)' }}>{t('nav.compare')}</h3>
                <p className="text-sm">{t('assistant.compareCardDesc')}</p>
              </div>
            </Link>

            <Link to="/recommendation" className="card card-interactive flex items-center gap-4">
              <span className="farmer-action-icon">
                <Award size={24} />
              </span>
              <div>
                <h3 style={{ fontSize: 'var(--text-lg)' }}>{t('nav.recommendation')}</h3>
                <p className="text-sm">{t('assistant.recCardDesc')}</p>
              </div>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
