import { useState } from 'react';
import { HelpCircle } from 'lucide-react';

export default function Tooltip({ text, label = 'More information' }) {
  const [open, setOpen] = useState(false);

  return (
    <span
      className="tooltip-wrap"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        className="tooltip-trigger"
        aria-label={label}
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
