import { useState, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, LayoutGrid, Table as TableIcon, Award, MapPin, Loader2, CheckCircle2, Info, AlertCircle, RefreshCw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../context/I18nContext';
import { MARKET_TYPES } from '../data/marketsData';
import { findPublishedCoordinates } from '../data/mandiLocationsData';
import { buildCompareMarketsWithDemoFallback } from '../data/mockMandiPrices';
import { formatCurrency } from '../utils/formatters';
import {
  resolveDistanceAndTransport,
  formatDistanceKm,
  formatTransportCost,
} from '../utils/distanceTransport';
import { api } from '../services/api';
import JourneySteps from '../components/JourneySteps';
import ActiveCropBar from '../components/ActiveCropBar';
import SampleDataBanner from '../components/SampleDataBanner';
import MarketCard from '../components/MarketCard';
import MarketPriceDisplay from '../components/MarketPriceDisplay';
import ListenButton from '../components/ListenButton';
import { EmptyState } from '../components/EmptyState';

function toFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/**
 * Check whether an API market row has both a matching coordinate entry in
 * PUBLISHED_MANDI_COORDINATES and an actual AGMARKNET CSV price record.
 */
export function isQualifyingCompareMarket(market) {
  if (!market || typeof market !== 'object') return false;
  if (market.isDirectoryOnly === true) return false;
  if (market.isActualPrice !== true) return false;
  if (market.isDemoFallback === true) return false;
  if (
    typeof market.pricePerQuintal !== 'number' ||
    !Number.isFinite(market.pricePerQuintal) ||
    market.pricePerQuintal <= 0
  ) {
    return false;
  }
  return Boolean(findPublishedCoordinates(market));
}

function buildMapLink(market) {
  const params = new URLSearchParams();
  if (market.state) params.set('state', market.state);
  if (market.district) params.set('district', market.district);
  if (market.market || market.name) params.set('market', market.market || market.name);
  return `/mandi-map?${params.toString()}`;
}

export default function MarketComparisonPage() {
  const {
    cropInput,
    activeCrop,
    backendOnline,
    confirmedComparison,
    comparisonDataSourceInfo,
    comparisonLoading,
    comparisonError,
    retryComparison,
  } = useApp();
  const { t } = useI18n();
  const [sortBy, setSortBy] = useState('netProceeds'); // netProceeds | pricePerQuintal | distanceKm
  const [selectedType, setSelectedType] = useState('All');
  const [viewMode, setViewMode] = useState('cards'); // cards | table
  const [previewWaitDays, setPreviewWaitDays] = useState(0);
  const [apiMarkets, setApiMarkets] = useState([]);
  const [localLoading, setLocalLoading] = useState(false);
  const [localError, setLocalError] = useState(null);
  const [localDataSourceInfo, setLocalDataSourceInfo] = useState(null);
  const [waitRetryTick, setWaitRetryTick] = useState(0);

  useEffect(() => {
    if (previewWaitDays === 0) {
      setLocalError(null);
      setLocalLoading(false);
      setLocalDataSourceInfo(null);
      if (confirmedComparison?.markets?.length > 0) {
        setApiMarkets(confirmedComparison.markets);
      } else {
        setApiMarkets([]);
      }
      return;
    }
    if (!backendOnline) {
      setApiMarkets([]);
      setLocalDataSourceInfo(null);
      setLocalError(null);
      setLocalLoading(false);
      return;
    }
    let cancelled = false;
    setLocalLoading(true);
    setLocalError(null);
    api
      .compareMarkets({
        cropInput,
        waitDays: previewWaitDays,
        sortBy: 'netProceeds',
        marketType: 'All',
        demoSource: 'mapped_mandis',
      })
      .then((res) => {
        if (cancelled) return;
        const rows = Array.isArray(res?.actualMarkets)
          ? res.actualMarkets
          : Array.isArray(res?.markets)
          ? res.markets
          : [];
        setApiMarkets(rows);
        setLocalDataSourceInfo(res?.dataSourceInfo || null);
      })
      .catch((err) => {
        if (cancelled) return;
        setApiMarkets([]);
        setLocalDataSourceInfo(null);
        setLocalError(err?.message || t('integration.compareErrorDesc'));
      })
      .finally(() => {
        if (!cancelled) setLocalLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [backendOnline, confirmedComparison, cropInput, previewWaitDays, waitRetryTick, t]);

  const { marketResults: contextMarkets } = useApp();
  const isLoading = previewWaitDays === 0 ? comparisonLoading : localLoading;
  const activeError = previewWaitDays === 0 ? comparisonError : localError;
  const activeSourceInfo = previewWaitDays === 0 ? comparisonDataSourceInfo : localDataSourceInfo;

  const { actualMarkets, demoMarkets, markets: combinedMarkets } = useMemo(() => {
    if (previewWaitDays === 0 && apiMarkets.length === 0 && Array.isArray(contextMarkets) && contextMarkets.length > 0) {
      return {
        actualMarkets: contextMarkets.filter((m) => m.priceType === 'actual'),
        demoMarkets: contextMarkets.filter((m) => m.priceType !== 'actual'),
        markets: contextMarkets,
      };
    }
    return buildCompareMarketsWithDemoFallback({
      actualMarkets: apiMarkets,
      cropInput,
      crop: activeCrop,
      waitDays: previewWaitDays,
    });
  }, [previewWaitDays, apiMarkets, contextMarkets, cropInput, activeCrop]);

  const hasDemoMarkets = demoMarkets.length > 0;
  const bestMarket = combinedMarkets[0] || null;
  const bestId = bestMarket?.id;
  const runnerUpId = combinedMarkets[1]?.id;
  const priceSpread = useMemo(() => {
    const prices = combinedMarkets
      .map((m) => toFiniteNumber(m.pricePerQuintal))
      .filter((p) => p !== null && p > 0);
    if (prices.length < 2) return 0;
    return Math.round(Math.max(...prices) - Math.min(...prices));
  }, [combinedMarkets]);

  const filteredAndSorted = useMemo(() => {
    const filtered =
      selectedType === 'All'
        ? combinedMarkets
        : combinedMarkets.filter((m) => m.type === selectedType);

    // Keep actual AGMARKNET prices strictly ahead of demo prices, sorting within each source group.
    const compareMetric = (a, b) => {
      if (sortBy === 'distanceKm') {
        const da = toFiniteNumber(a.distanceKm);
        const db = toFiniteNumber(b.distanceKm);
        return (da !== null && da > 0 ? da : Infinity) - (db !== null && db > 0 ? db : Infinity);
      }
      if (sortBy === 'pricePerQuintal') {
        return (toFiniteNumber(b.pricePerQuintal) ?? -Infinity) - (toFiniteNumber(a.pricePerQuintal) ?? -Infinity);
      }
      return (toFiniteNumber(b.netProceeds) ?? -Infinity) - (toFiniteNumber(a.netProceeds) ?? -Infinity);
    };

    return [...filtered].sort((a, b) => {
      const aActual = a.priceType === 'actual' ? 0 : 1;
      const bActual = b.priceType === 'actual' ? 0 : 1;
      if (aActual !== bActual) return aActual - bActual;
      return compareMetric(a, b);
    });
  }, [combinedMarkets, selectedType, sortBy]);

  const marketTypeLabel = (type) =>
    t(`marketTypes.${type}`) !== `marketTypes.${type}` ? t(`marketTypes.${type}`) : type;

  const compareSpeech = bestMarket
    ? t('compare.speechSummary', {
        crop: activeCrop.name,
        market: bestMarket.name,
        amount: formatCurrency(bestMarket.netProceeds),
      })
    : t('compare.noQualifiedDesc');

  return (
    <div>
      <SampleDataBanner compact />
      <div className="page-wrapper">
        <div className="container">
          <div className="breadcrumb">
            <Link to="/">{t('common.home')}</Link> / <Link to="/crop-details">{t('nav.sell')}</Link> / <span>{t('compare.breadcrumbCurrent')}</span>
          </div>

          <JourneySteps activeStep={2} />

          <div className="page-header">
            <div>
              <h1>{t('compare.title', { crop: activeCrop.name })}</h1>
              <p>{t('compare.subtitle')}</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <ListenButton id="compare-summary" text={compareSpeech} />
              <Link to="/recommendation" className="btn btn-primary btn-lg">
                {t('nav.recommendation')}
                <ArrowRight size={18} />
              </Link>
            </div>
          </div>

          <ActiveCropBar />

          {activeError && (
            <div className="ai-error-banner mb-5" style={{ marginLeft: 0, marginRight: 0 }} role="alert">
              <div className="flex items-start justify-between gap-3 flex-wrap">
                <div className="flex items-start gap-2">
                  <AlertCircle size={18} style={{ color: 'var(--color-danger)', flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <div className="font-semibold text-sm text-charcoal">{t('integration.compareErrorTitle')}</div>
                    <p className="text-xs text-muted mt-1">{activeError}</p>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-sm btn-outline"
                  onClick={() => (previewWaitDays === 0 ? retryComparison() : setWaitRetryTick((n) => n + 1))}
                >
                  <RefreshCw size={14} /> {t('common.retry')}
                </button>
              </div>
            </div>
          )}

          {activeSourceInfo?.priceDateDisplay && actualMarkets.length > 0 && (
            <div className="field-help-box mb-4 flex items-center justify-between gap-2 flex-wrap text-xs" role="note">
              <span>
                <strong>{activeSourceInfo.dataSourceLabel || 'AGMARKNET CSV Import'}</strong>
                {' • '}
                {activeSourceInfo.priceFreshnessLabel || t('integration.reportedDate', { date: activeSourceInfo.priceDateDisplay })}
              </span>
            </div>
          )}

          {/* Visible demo-price disclaimer whenever fallback demo prices are displayed */}
          {hasDemoMarkets && (
            <div className="field-help-box mb-5 flex items-start gap-2" role="note">
              <Info size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span className="text-sm font-semibold">{t('compare.demoDisclaimer')}</span>
            </div>
          )}

          {/* Simple Controls Bar */}
          <div className="controls-bar">
            <div>
              <div className="text-xs font-semibold text-muted mb-2">{t('compare.showBy')}</div>
              <div className="sort-buttons" role="group" aria-label={t('compare.sortAria')}>
                <button
                  type="button"
                  className={`sort-btn${sortBy === 'netProceeds' ? ' active' : ''}`}
                  onClick={() => setSortBy('netProceeds')}
                >
                  <Award size={15} /> {t('compare.sortEarnings')}
                </button>
                <button
                  type="button"
                  className={`sort-btn${sortBy === 'distanceKm' ? ' active' : ''}`}
                  onClick={() => setSortBy('distanceKm')}
                >
                  {t('compare.sortNearest')}
                </button>
                <button
                  type="button"
                  className={`sort-btn${sortBy === 'pricePerQuintal' ? ' active' : ''}`}
                  onClick={() => setSortBy('pricePerQuintal')}
                >
                  {t('compare.sortPrice')}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <label htmlFor="wait-days-preview" className="text-xs font-semibold text-muted">
                  {t('compare.storageDaysLabel')}
                </label>
                <select
                  id="wait-days-preview"
                  className="form-control"
                  style={{ width: 'auto', minHeight: 42, padding: '0.35rem 0.7rem', fontSize: 'var(--text-sm)' }}
                  value={previewWaitDays}
                  onChange={(e) => setPreviewWaitDays(Number(e.target.value))}
                >
                  <option value={0}>{t('compare.waitOption0')}</option>
                  <option value={3}>{t('compare.waitOption3')}</option>
                  <option value={7}>{t('compare.waitOption7')}</option>
                  <option value={14}>{t('compare.waitOption14')}</option>
                </select>
              </div>

              <div className="flex items-center gap-1" style={{ border: '1px solid var(--color-border-strong)', borderRadius: 8, padding: 3 }}>
                <button
                  type="button"
                  className={`btn btn-sm${viewMode === 'cards' ? ' btn-primary' : ' btn-ghost'}`}
                  style={{ padding: '0.3rem 0.6rem' }}
                  onClick={() => setViewMode('cards')}
                  aria-label={t('compare.cardViewAria')}
                >
                  <LayoutGrid size={15} />
                </button>
                <button
                  type="button"
                  className={`btn btn-sm${viewMode === 'table' ? ' btn-primary' : ' btn-ghost'}`}
                  style={{ padding: '0.3rem 0.6rem' }}
                  onClick={() => setViewMode('table')}
                  aria-label={t('compare.tableViewAria')}
                >
                  <TableIcon size={15} />
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 flex-wrap mb-5">
            <div className="filter-pills" role="group" aria-label={t('compare.filterAria')}>
              {MARKET_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  className={`filter-pill${selectedType === type ? ' active' : ''}`}
                  onClick={() => setSelectedType(type)}
                >
                  {marketTypeLabel(type)}
                </button>
              ))}
            </div>
            {!isLoading && combinedMarkets.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap">
                {actualMarkets.length > 0 && (
                  <span className="badge badge-emerald">
                    <CheckCircle2 size={13} />{' '}
                    {t('compare.actualCount', { count: actualMarkets.length })}
                  </span>
                )}
                {demoMarkets.length > 0 && (
                  <span className="badge badge-gold">
                    {t('compare.demoCount', { count: demoMarkets.length })}
                  </span>
                )}
                {priceSpread > 0 && (
                  <span className="badge badge-neutral tabular-nums">
                    {t('compare.priceSpread', { amount: formatCurrency(priceSpread) })}
                  </span>
                )}
              </div>
            )}
          </div>

          {previewWaitDays > 0 && combinedMarkets.length > 0 && (
            <div className="card card-sage mb-6" style={{ padding: 'var(--space-3) var(--space-5)' }}>
              <p className="text-sm text-forest">
                {t('compare.waitNotice', { days: previewWaitDays })}{' '}
                <Link to="/recommendation" style={{ textDecoration: 'underline', fontWeight: 600 }}>
                  {t('compare.waitNoticeLink')}
                </Link>
              </p>
            </div>
          )}

          {isLoading ? (
            <div className="card flex items-center justify-center gap-2" style={{ padding: 'var(--space-8)' }} role="status">
              <Loader2 size={18} className="spin-icon text-forest" />
              <span className="text-sm font-semibold text-forest">{t('compare.loadingText')}</span>
            </div>
          ) : combinedMarkets.length === 0 ? (
            <EmptyState
              title={t('compare.noQualifiedTitle')}
              description={t('compare.noQualifiedDesc')}
              actionLabel={t('compare.noQualifiedAction')}
              actionTo="/mandi-map"
            />
          ) : filteredAndSorted.length === 0 ? (
            <EmptyState
              title={t('compare.emptyTitle')}
              description={t('compare.emptyDesc')}
              actionLabel={t('compare.emptyAction')}
              onAction={() => setSelectedType('All')}
            />
          ) : viewMode === 'cards' ? (
            <div className="flex-col gap-5">
              {filteredAndSorted.map((market) => (
                <MarketCard
                  key={market.id}
                  market={market}
                  isBest={market.id === bestId}
                  isRunnerUp={market.id === runnerUpId}
                />
              ))}
            </div>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{t('compare.tableMarket')}</th>
                    <th>{t('compare.tableDistance')}</th>
                    <th>{actualMarkets.length > 0 && !hasDemoMarkets ? t('compare.tableActualPrice') : t('compare.tablePrice')}</th>
                    <th>{t('compare.tableTransport')}</th>
                    <th>{t('compare.tableLoadFees')}</th>
                    <th>{t('compare.tableStorageLoss')}</th>
                    <th>{t('compare.tableNet')}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAndSorted.map((m) => {
                    const isBest = m.id === bestId;
                    const isRunner = m.id === runnerUpId;
                    const isActual =
                      m.isActualPrice === true &&
                      m.isDemoFallback !== true &&
                      String(m.priceType || '').toLowerCase() !== 'demo';
                    const { distanceKm, transportCost } = resolveDistanceAndTransport({
                      market: m,
                      farmerLocation: cropInput?.location || '',
                    });
                    return (
                      <tr key={m.id} className={isBest ? 'row-best' : ''}>
                        <td>
                          <div className="font-semibold text-forest">{m.name}</div>
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            <span
                              className={`badge ${isActual ? 'badge-emerald' : 'badge-gold'}`}
                              style={{ padding: '0.1rem 0.5rem' }}
                              title={!isActual ? t('priceFallback.demoTooltip') : undefined}
                            >
                              {isActual ? t('priceFallback.liveBadge') : t('priceFallback.demoBadge')}
                            </span>
                            {m.type && <span className="text-xs text-light">{marketTypeLabel(m.type)}</span>}
                            {isBest && (
                              <span className="badge badge-forest" style={{ padding: '0.1rem 0.5rem' }}>
                                <Award size={11} /> {t('compare.badgeBest')}
                              </span>
                            )}
                            {isRunner && (
                              <span className="badge badge-gold" style={{ padding: '0.1rem 0.5rem' }}>
                                {t('compare.badgeRunnerUp')}
                              </span>
                            )}
                            <Link
                              to={buildMapLink(m)}
                              className="text-xs font-semibold text-forest"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: 3, textDecoration: 'underline' }}
                            >
                              <MapPin size={11} /> {t('compare.viewOnMap')}
                            </Link>
                          </div>
                        </td>
                        <td className="tabular-nums">{formatDistanceKm(distanceKm)}</td>
                        <td className="tabular-nums font-semibold">
                          <MarketPriceDisplay
                            pricePerQuintal={m.pricePerQuintal}
                            isActual={isActual}
                            isDemo={!isActual}
                            showBadge={false}
                            size="sm"
                          />
                        </td>
                        <td className="tabular-nums">-{formatTransportCost(transportCost)}</td>
                        <td className="tabular-nums">
                          -
                          {formatCurrency(
                            (Number(m.loadingCost) || 0) +
                              (Number(m.unloadingCost) || 0) +
                              (Number(m.marketFees) || 0)
                          )}
                        </td>
                        <td className="tabular-nums">
                          -{formatCurrency(m.storageCost + m.spoilageLoss)}{' '}
                          <span className="text-xs text-light">({m.spoilagePct}%)</span>
                        </td>
                        <td className="tabular-nums font-bold text-forest" style={{ fontSize: 'var(--text-base)' }}>
                          {formatCurrency(m.netProceeds)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Next Step Banner */}
          <div className="card card-sage mt-8 flex items-center justify-between gap-4 flex-wrap">
            <div>
              <h3 style={{ fontSize: 'var(--text-lg)' }}>{t('compare.nextTitle')}</h3>
              <p className="text-sm">{t('compare.nextDesc')}</p>
            </div>
            <Link to="/recommendation" className="btn btn-primary">
              {t('compare.nextBtn')}
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
