import { useState, useRef } from 'react';
import { Mic, Square, Loader2 } from 'lucide-react';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import { useI18n } from '../context/I18nContext';

/**
 * Push-to-talk voice input button connected to Flask + Gemini voice API.
 */
export default function VoiceInputStub({ fieldLabel = 'this field', onTranscript }) {
  const { cropInput, language } = useApp();
  const { t } = useI18n();
  const [recording, setRecording] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [notice, setNotice] = useState(null);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);

  async function toggleRecording() {
    if (processing) return;

    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setNotice(t('voiceStub.unsupported'));
      return;
    }

    setNotice(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size === 0) {
          setNotice(t('voiceStub.emptyAudio'));
          return;
        }
        setProcessing(true);
        try {
          const res = await api.askAssistantVoice({
            audioBlob: blob,
            filename: 'voice.webm',
            cropInput,
            language,
          });
          if (res?.transcript && onTranscript) {
            onTranscript(res.transcript, res.answer);
          }
          setNotice(res?.answer || res?.transcript || t('voiceStub.processed'));
        } catch (err) {
          setNotice(err.message || t('voiceStub.unavailable'));
        } finally {
          setProcessing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setNotice(t('voiceStub.denied'));
    }
  }

  return (
    <div>
      <button
        type="button"
        className="voice-btn"
        title={recording ? t('voiceStub.stopTitle') : t('voiceStub.speakTitle', { field: fieldLabel })}
        aria-label={
          recording
            ? t('voiceStub.stopAria', { field: fieldLabel })
            : t('voiceStub.speakAria', { field: fieldLabel })
        }
        onClick={toggleRecording}
        disabled={processing}
        style={recording ? { backgroundColor: 'var(--color-danger)', color: '#FFFFFF' } : undefined}
      >
        {processing ? <Loader2 size={18} className="spin-icon" /> : recording ? <Square size={16} /> : <Mic size={18} />}
      </button>
      {notice && (
        <div className="voice-toast" role="status">
          {notice}
        </div>
      )}
    </div>
  );
}
