import { Info } from 'lucide-react';
import { useI18n } from '../context/I18nContext';
import { formatCurrency } from '../utils/formatters';
import Tooltip from './Tooltip';

/**
 * Reusable Market Price Display component.
 * Renders:
 *   ₹2,450 / quintal
 *   DEMO ESTIMATE  (with tooltip when price is a demo fallback)
 */
export default function MarketPriceDisplay({
  pricePerQuintal,
  isActual = false,
  isDemo = false,
  showBadge = true,
  showTooltip = true,
  inline = false,
  size = 'md',
}) {
  const { t } = useI18n();
  const num = Number(pricePerQuintal);
  const validPrice = Number.isFinite(num) && num > 0 ? num : 2450;
  const effectiveIsDemo = isDemo || !isActual;

  const fontSize =
    size === 'lg'
      ? 'var(--text-2xl)'
      : size === 'sm'
      ? 'var(--text-base)'
      : 'var(--text-xl)';

  const badgeText = effectiveIsDemo
    ? t('priceFallback.demoBadge')
    : t('priceFallback.liveBadge');
  const tooltipText = t('priceFallback.demoTooltip');

  return (
    <div
      className={inline ? 'flex items-center gap-2 flex-wrap' : 'flex-col'}
      style={inline ? undefined : { display: 'inline-flex', alignItems: 'flex-end', gap: 2 }}
    >
      <div className="font-bold text-forest tabular-nums" style={{ fontSize, lineHeight: 1.2 }}>
        {formatCurrency(validPrice)}
        <span className="text-xs text-light font-semibold"> {t('priceFallback.perQuintal')}</span>
      </div>
      {showBadge && (
        <div className="flex items-center gap-1 flex-wrap">
          <span
            className={`badge ${effectiveIsDemo ? 'badge-gold' : 'badge-emerald'}`}
            style={{ fontSize: '0.7rem', padding: '0.15rem 0.45rem' }}
            title={effectiveIsDemo ? tooltipText : undefined}
          >
            {badgeText}
          </span>
          {effectiveIsDemo && showTooltip && (
            <Tooltip content={tooltipText} label={badgeText}>
              <Info size={13} className="text-muted" style={{ cursor: 'help' }} />
            </Tooltip>
          )}
        </div>
      )}
    </div>
  );
}
