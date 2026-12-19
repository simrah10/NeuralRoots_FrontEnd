import { useState } from 'react';
import { HelpCircle } from 'lucide-react';
import { useI18n } from '../context/I18nContext';

export default function Tooltip({ text, label }) {
  const [open, setOpen] = useState(false);
  const { t } = useI18n();

  return (
    <span
      className="tooltip-wrap"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        className="tooltip-trigger"
        aria-label={label || t('common.moreInfo')}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen((prev) => !prev)}
      >
        <HelpCircle size={14} />
      </button>
      {open && (
        <span className="tooltip-box" role="tooltip">
          {text}
        </span>
      )}
    </span>
  );
}
