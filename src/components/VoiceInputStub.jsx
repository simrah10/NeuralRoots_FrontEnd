import { useState, useRef } from 'react';
import { Mic, Square, Loader2 } from 'lucide-react';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';

/**
 * Push-to-talk voice input button connected to Flask + Gemini voice API.
 */
export default function VoiceInputStub({ fieldLabel = 'this field', onTranscript }) {
  const { cropInput, language } = useApp();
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
      setNotice('Microphone recording is not supported in this browser.');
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
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size === 0) {
          setNotice('No audio was captured. Please try speaking again.');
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
          setNotice(res?.answer || res?.transcript || 'Voice processed.');
        } catch (err) {
          setNotice(err.message || 'Voice input is unavailable right now.');
        } finally {
          setProcessing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setNotice('Microphone access was denied. Please allow microphone permission or type instead.');
    }
  }

  return (
    <div>
      <button
        type="button"
        className="voice-btn"
        title={recording ? 'Stop recording' : `Speak ${fieldLabel}`}
        aria-label={recording ? `Stop voice recording for ${fieldLabel}` : `Voice input for ${fieldLabel}`}
        onClick={toggleRecording}
        disabled={processing}
        style={recording ? { backgroundColor: 'var(--color-danger)', color: '#FFFFFF' } : undefined}
      >
        {processing ? <Loader2 size={18} /> : recording ? <Square size={16} /> : <Mic size={18} />}
      </button>
      {notice && (
        <div className="voice-toast" role="status">
          {notice}
        </div>
      )}
    </div>
  );
}
