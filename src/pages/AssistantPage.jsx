import { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Sprout, Scale, Award, Send, Info, Mic, Square, Loader2, Globe } from 'lucide-react';
import { useApp } from '../context/AppContext';
import GeminiAdvisorCard from '../components/GeminiAdvisorCard';
import SampleDataBanner from '../components/SampleDataBanner';
import ActiveCropBar from '../components/ActiveCropBar';
import { api } from '../services/api';

const QUICK_PROMPTS = [
  'Which market should I sell my crop in?',
  'Why is this market more profitable?',
  'Should I sell now or wait?',
  'How much money will I receive after expenses?',
  'What does net profit mean?',
];

const ASSISTANT_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'Hindi (हिन्दी)' },
  { code: 'te', label: 'Telugu (తెలుగు)' },
];

export default function AssistantPage() {
  const { cropInput, activeCrop, bestMarket, runnerUpMarket, sellDecision, language, setLanguage, backendOnline, geminiConfigured } = useApp();
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [isSending, setIsSending] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);

  async function handleAsk(e) {
    e.preventDefault();
    const cleaned = question.trim();
    if (!cleaned || isSending) return;

    setStatusMessage(null);
    setQuestion('');
    setMessages((prev) => [...prev, { id: `q-${Date.now()}`, role: 'user', text: cleaned }]);
    setIsSending(true);

    try {
      const res = await api.askAssistant({ question: cleaned, cropInput, language });
      setMessages((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: res.answer },
      ]);
    } catch (err) {
      setStatusMessage(
        err.message ||
          'Google Gemini is currently unavailable. Please review the sample questions and market breakdown below.'
      );
    } finally {
      setIsSending(false);
    }
  }

  async function handleVoiceToggle() {
    if (isSending) return;

    if (isRecording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setStatusMessage('Voice recording is not supported in this browser. You can still type your question.');
      return;
    }

    setStatusMessage(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size === 0) {
          setStatusMessage('No audio recorded. Please hold/tap the mic and speak clearly.');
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
          setStatusMessage(
            err.message || 'Could not process voice recording. You can type your question instead.'
          );
        } finally {
          setIsSending(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setStatusMessage('Microphone permission denied. Please allow mic access or type your question.');
    }
  }

  return (
    <div>
      <SampleDataBanner compact />
      <div className="page-wrapper">
        <div className="container">
          <div className="page-header">
            <div>
              <h1>AI Assistant</h1>
              <p>
                Ask simple questions about your crop, market choice, or selling time. Prepared for future <strong>Google Gemini</strong> support.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Link to="/recommendation" className="btn btn-outline">
                <Award size={17} /> My Recommendation
              </Link>
              <Link to="/crop-details" className="btn btn-primary">
                <Sprout size={17} /> Sell My Crop
              </Link>
            </div>
          </div>

          <ActiveCropBar />

          {/* Question & Push-to-Talk Voice Box */}
          <section className="card mb-6">
            <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
              <h2 className="card-title">Ask a Question (Text or Voice)</h2>
              <div className="flex items-center gap-2 flex-wrap">
                <label htmlFor="assistant-lang" className="text-xs font-semibold text-muted flex items-center gap-1">
                  <Globe size={13} /> Language:
                </label>
                <select
                  id="assistant-lang"
                  className="form-control"
                  style={{ width: 'auto', minHeight: 36, padding: '0.25rem 0.6rem', fontSize: 'var(--text-xs)' }}
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                >
                  {ASSISTANT_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label}
                    </option>
                  ))}
                </select>
                <span className={`badge ${backendOnline && geminiConfigured ? 'badge-emerald' : 'badge-gold'}`}>
                  <Info size={13} />{' '}
                  {backendOnline && geminiConfigured
                    ? 'Google Gemini Connected'
                    : 'Demo Preview — Gemini Not Connected'}
                </span>
              </div>
            </div>
            <p className="text-sm mb-4">
              Type a question or tap the microphone to speak in English, Hindi, or Telugu. Tap the mic again to send.
            </p>

            <form onSubmit={handleAsk} className="flex gap-2 flex-wrap">
              <label htmlFor="ai-question-input" className="sr-only">
                Type your farming or selling question
              </label>
              <input
                id="ai-question-input"
                type="text"
                className="form-control"
                style={{ flex: '1 1 240px', minHeight: 52 }}
                placeholder={`Ask about selling ${activeCrop.name}...`}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                disabled={isSending}
              />
              <button type="submit" className="btn btn-primary btn-lg" disabled={!question.trim() || isSending}>
                {isSending ? <Loader2 size={17} /> : <Send size={17} />} Send
              </button>
              <button
                type="button"
                className={`btn btn-lg ${isRecording ? 'btn-primary' : 'btn-subtle'}`}
                style={isRecording ? { backgroundColor: 'var(--color-danger)', borderColor: 'var(--color-danger)' } : undefined}
                title={isRecording ? 'Stop recording and send' : 'Push-to-talk voice question'}
                aria-label={isRecording ? 'Stop recording and send voice question' : 'Record voice question'}
                onClick={handleVoiceToggle}
                disabled={isSending}
              >
                {isRecording ? <Square size={18} /> : <Mic size={18} />}
                {isRecording ? ' Stop' : ''}
              </button>
            </form>

            <div className="quick-chips mt-4">
              {QUICK_PROMPTS.map((prompt) => (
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
                    <div className="text-xs font-bold text-forest mb-1">
                      {msg.role === 'user' ? (msg.isVoice ? 'Your Voice Question (Transcript)' : 'Your Question') : 'NeuralRoots AI Advisor'}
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
                <h3 style={{ fontSize: 'var(--text-lg)' }}>Compare Markets</h3>
                <p className="text-sm">Check prices, travel costs, and money you take home.</p>
              </div>
            </Link>

            <Link to="/recommendation" className="card card-interactive flex items-center gap-4">
              <span className="farmer-action-icon">
                <Award size={24} />
              </span>
              <div>
                <h3 style={{ fontSize: 'var(--text-lg)' }}>My Recommendation</h3>
                <p className="text-sm">See the best place and time to sell your crop.</p>
              </div>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
