import { useState } from 'react';
import { Mic } from 'lucide-react';

/**
 * Placeholder button preparing for future regional-language voice input integration.
 */
export default function VoiceInputStub({ fieldLabel = 'this field' }) {
  const [noticeOpen, setNoticeOpen] = useState(false);

  return (
    <div>
      <button
        type="button"
        className="voice-btn"
        title="Voice input (planned feature)"
        aria-label={`Voice input planned for ${fieldLabel}`}
        onClick={() => setNoticeOpen((prev) => !prev)}
      >
        <Mic size={18} />
      </button>
      {noticeOpen && (
        <div className="voice-toast" role="status">
          Voice input in English and regional languages is planned for the next release.
        </div>
      )}
    </div>
  );
}
