import { Link } from 'react-router-dom';
import { Award, MapPin, Clock, ArrowRight, CheckCircle2 } from 'lucide-react';
import Tooltip from './Tooltip';
import MarketPriceDisplay from './MarketPriceDisplay';
import { useI18n } from '../context/I18nContext';
import { formatCurrency } from '../utils/formatters';
import { hasValidCoordinates } from '../data/mandiLocationsData';
import {
  resolveDistanceAndTransport,
  formatDistanceKm,
  formatTransportCost,
} from '../utils/distanceTransport';
import { useApp } from '../context/AppContext';

export default function MarketCard({ market, isBest, isRunnerUp }) {
  const { t } = useI18n();
  const { cropInput } = useApp();
  const rankClass = isBest ? 'rank-1' : isRunnerUp ? 'rank-2' : '';
  const marketTypeLabel = t(`marketTypes.${market.type}`) !== `marketTypes.${market.type}`
    ? t(`marketTypes.${market.type}`)
    : market.type;
  const isActual =
    market.isActualPrice === true &&
    market.isDemoFallback !== true &&
    String(market.priceType || '').toLowerCase() !== 'demo';
  const isDemo =
    String(market.priceType || '').toLowerCase() === 'demo' ||
    market.isDemoPrice === true ||
    !isActual;
  const { distanceKm, transportCost } = resolveDistanceAndTransport({
    market,
    farmerLocation: cropInput?.location || '',
  });
  const hasDistance = Number.isFinite(distanceKm) && distanceKm > 0;
  const hasPricePerKg =
    typeof market.pricePerKg === 'number' && Number.isFinite(market.pricePerKg) && market.pricePerKg > 0;
  const hasMapCoords = hasValidCoordinates(market);
  const feeRatePct =
    typeof market.marketFeeRate === 'number' && Number.isFinite(market.marketFeeRate)
      ? (market.marketFeeRate * 100).toFixed(1)
      : '0.0';
  const loadingTotal =
    (Number.isFinite(Number(market.loadingCost)) ? Number(market.loadingCost) : 0) +
    (Number.isFinite(Number(market.unloadingCost)) ? Number(market.unloadingCost) : 0);
  const hasMinMax =
    typeof market.minPrice === 'number' &&
    Number.isFinite(market.minPrice) &&
    typeof market.maxPrice === 'number' &&
    Number.isFinite(market.maxPrice);
  const mapParams = new URLSearchParams();
  if (market.state) mapParams.set('state', market.state);
  if (market.district) mapParams.set('district', market.district);
  if (market.market || market.name) mapParams.set('market', market.market || market.name);
  const mapUrl = `/mandi-map?${mapParams.toString()}`;
  const locationLabel =
    market.location || [market.district, market.state].filter(Boolean).join(', ');

  return (
    <article className={`market-card ${rankClass}`}>
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <div className="flex items-center gap-2 flex-wrap mb-2">
            {isBest && (
              <span className="badge badge-forest">
                <Award size={13} /> {t('marketCard.bestChoice')}
              </span>
            )}
            {isRunnerUp && (
              <span className="badge badge-gold">
                <Award size={13} /> {t('marketCard.secondBest')}
              </span>
            )}
            {isActual && hasMapCoords && (
              <span className="badge badge-emerald">
                <CheckCircle2 size={13} /> {t('marketCard.verifiedMapBadge')}
              </span>
            )}
            {isDemo && (
              <span className="badge badge-gold">
                {t('marketCard.demoPriceBadge')}
              </span>
            )}
            {marketTypeLabel && <span className="badge badge-neutral">{marketTypeLabel}</span>}
          </div>
          <h3 style={{ fontSize: 'var(--text-xl)' }}>{market.name}</h3>
          <div className="flex items-center gap-4 text-sm text-muted mt-1 flex-wrap">
            {(locationLabel || hasDistance) && (
              <span className="flex items-center gap-1">
                <MapPin size={14} className="text-emerald" />
                {locationLabel}
                {locationLabel && hasDistance ? ' • ' : ''}
                {hasDistance && <strong>{formatDistanceKm(distanceKm)}</strong>}
              </span>
            )}
            {market.paymentSpeed && (
              <span className="flex items-center gap-1">
                <Clock size={14} className="text-emerald" />
                {t('marketCard.payment', { speed: market.paymentSpeed })}
              </span>
            )}
          </div>
        </div>

        <div className="text-right" style={{ minWidth: 130 }}>
          <div className="text-xs text-light">
            {isActual ? t('marketCard.actualMarketPrice') : t('marketCard.demoMarketPrice')}
          </div>
          <MarketPriceDisplay
            pricePerQuintal={market.pricePerQuintal}
            isActual={isActual}
            isDemo={isDemo}
            showBadge={isDemo}
            showTooltip={isDemo}
          />
          {hasPricePerKg && (
            <div className="text-xs text-muted">{t('marketCard.approxPerKg', { price: market.pricePerKg })}</div>
          )}
          {isActual && hasMinMax && (
            <div className="text-xs text-muted tabular-nums">
              {t('integration.priceRange', {
                min: formatCurrency(market.minPrice),
                max: formatCurrency(market.maxPrice),
              })}
            </div>
          )}
          {isActual && market.priceDateDisplay && (
            <div className="text-xs font-semibold" style={{ color: market.isHistorical ? 'var(--color-gold-dark)' : 'var(--color-emerald)', marginTop: 2 }}>
              {market.isHistorical
                ? t('integration.historicalWarning', { date: market.priceDateDisplay })
                : t('integration.reportedDate', { date: market.priceDateDisplay })}
            </div>
          )}
        </div>
      </div>

      {isActual && (market.variety || market.grade) && (
        <div className="text-xs text-muted">
          {t('integration.mandiVarietyGrade', {
            variety: market.variety || t('common.notSpecified'),
            grade: market.grade || t('common.notSpecified'),
          })}
          {market.dataSourceLabel ? ` • ${market.dataSourceLabel}` : ''}
        </div>
      )}

      <div className="market-net-box">
        <div>
          <div className="net-label flex items-center gap-1">
            {t('marketCard.moneyTakeHome')}
            <Tooltip text={t('terms.netProceeds')} label={t('marketCard.explainTakeHome')} />
          </div>
          <div className="net-amount tabular-nums">{formatCurrency(market.netProceeds)}</div>
        </div>
        <div className="text-right">
          <div className="net-sub tabular-nums">
            {t('marketCard.leftPerQuintal', { amount: formatCurrency(market.netPerQuintal) })}
          </div>
          <div className="net-label">
            {t('marketCard.totalCosts', {
              amount: formatCurrency(market.totalExpenses),
              pct: market.expenseRatioPct,
            })}
          </div>
        </div>
      </div>

      <div className="expense-grid">
        <div className="expense-item">
          <span className="expense-item-label">
            {t('marketCard.grossValue')}
            <Tooltip text={t('terms.grossRevenue')} />
          </span>
          <span className="expense-item-val tabular-nums text-emerald">
            {formatCurrency(market.grossRevenue)}
          </span>
        </div>
        <div className="expense-item">
          <span className="expense-item-label">
            {t('marketCard.travelCost')}
            <Tooltip text={t('terms.transportCost')} />
          </span>
          <span className="expense-item-val tabular-nums">
            -{formatTransportCost(transportCost)}
          </span>
        </div>
        <div className="expense-item">
          <span className="expense-item-label">
            {t('marketCard.loadingUnloading')}
            <Tooltip text={t('terms.loadingCost')} />
          </span>
          <span className="expense-item-val tabular-nums">
            -{formatCurrency(loadingTotal)}
          </span>
        </div>
        <div className="expense-item">
          <span className="expense-item-label">
            {t('marketCard.marketCharges', { pct: feeRatePct })}
            <Tooltip text={t('terms.marketFees')} />
          </span>
          <span className="expense-item-val tabular-nums">
            -{formatCurrency(market.marketFees)}
          </span>
        </div>
        <div className="expense-item">
          <span className="expense-item-label">
            {t('marketCard.storageCost', { days: market.waitDays })}
            <Tooltip text={t('terms.storageCost')} />
          </span>
          <span className="expense-item-val tabular-nums">
            {market.storageCost > 0 ? `-${formatCurrency(market.storageCost)}` : '₹0'}
          </span>
        </div>
        <div className="expense-item">
          <span className="expense-item-label">
            {t('marketCard.spoilageLoss', { pct: market.spoilagePct })}
            <Tooltip text={t('terms.spoilageLoss')} />
          </span>
          <span className="expense-item-val tabular-nums">
            -{formatCurrency(market.spoilageLoss)}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap mt-1">
        <div className="flex items-center gap-3 flex-wrap">
          {market.highlights?.map((h, i) => (
            <span key={i} className="flex items-center gap-1 text-xs text-muted">
              <CheckCircle2 size={13} className="text-emerald" />
              {h}
            </span>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {hasMapCoords && (
            <Link to={mapUrl} className="btn btn-outline">
              <MapPin size={15} /> {t('marketCard.viewOnMap')}
            </Link>
          )}
          <Link
            to={isBest ? '/recommendation' : '/simulator'}
            className={`btn ${isBest ? 'btn-primary' : 'btn-subtle'}`}
          >
            {isBest ? t('marketCard.seeRecommendation') : t('marketCard.tryDifferentPrices')}
            <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    </article>
  );
}
