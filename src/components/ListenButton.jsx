import { Volume2, Square } from 'lucide-react';
import { useSpeech } from '../context/SpeechContext';
import { useI18n } from '../context/I18nContext';

/**
 * Reusable accessible Read-Aloud button powered by the browser Web Speech API.
 */
export default function ListenButton({
  id,
  text,
  compact = false,
  className = '',
  onDark = false,
}) {
  const { supported, isSpeaking, speakingId, lastAttemptId, statusMessage, speak, stop } = useSpeech();
  const { languageMeta, t } = useI18n();

  const isThisSpeaking = isSpeaking && speakingId === id;

  function handleClick() {
    if (isThisSpeaking) {
      stop();
    } else {
      speak(text, { id });
    }
  }

  return (
    <span className="listen-btn-wrap">
      <button
        type="button"
        className={`listen-btn${isThisSpeaking ? ' active' : ''}${onDark ? ' on-dark' : ''}${compact ? ' compact' : ''} ${className}`.trim()}
        onClick={handleClick}
        aria-pressed={isThisSpeaking}
        aria-label={
          isThisSpeaking
            ? t('a11y.stopAria')
            : t('a11y.listenAria', { lang: languageMeta.native })
        }
        title={
          !supported
            ? t('a11y.ttsUnsupported')
            : isThisSpeaking
            ? t('a11y.stop')
            : t('a11y.listen')
        }
        disabled={!supported}
      >
        {isThisSpeaking ? <Square size={14} aria-hidden="true" /> : <Volume2 size={15} aria-hidden="true" />}
        {!compact && <span>{isThisSpeaking ? t('a11y.stop') : t('a11y.listen')}</span>}
      </button>
      {statusMessage && (isThisSpeaking || lastAttemptId === id) && (
        <span className="listen-note" role="status">
          {statusMessage}
        </span>
      )}
    </span>
  );
}
