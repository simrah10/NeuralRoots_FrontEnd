import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Sliders,
  ArrowLeft,
  TrendingUp,
  MapPin,
  Info,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../context/I18nContext';
import { api } from '../services/api';
import { formatCurrency, formatQuantity, formatSignedCurrency } from '../utils/formatters';
import { generateDeterministicPriceHistory } from '../services/marketPriceService';
import {
  resolveDistanceAndTransport,
  formatDistanceKm,
  formatTransportCost,
} from '../utils/distanceTransport';
import JourneySteps from '../components/JourneySteps';
import ActiveCropBar from '../components/ActiveCropBar';
import SampleDataBanner from '../components/SampleDataBanner';
import PriceTrendChart from '../components/PriceTrendChart';
import RevenueBreakdownChart from '../components/RevenueBreakdownChart';
import GeminiAdvisorCard from '../components/GeminiAdvisorCard';
import Tooltip from '../components/Tooltip';
import ListenButton from '../components/ListenButton';
import { EmptyState } from '../components/EmptyState';

function localizeRisk(risk, crop, cropInput, t) {
  if (!risk) return risk;
  const storageType = cropInput.storageAvailability || 'basic';
  const safeShelfDays = crop?.shelfLifeDays?.[storageType] ?? 10;
  if (risk.title === 'High Spoilage Sensitivity') {
    return {
      ...risk,
      title: t('recommendation.riskVegTitle'),
      detail: t('recommendation.riskVegDetail', { crop: crop.name }),
    };
  }
  if (risk.title === 'Moisture & Pest Management') {
    return {
      ...risk,
      title: t('recommendation.riskGrainTitle'),
      detail: t('recommendation.riskGrainDetail', { crop: crop.name }),
    };
  }
  if (risk.title === 'No Dedicated Storage') {
    return {
      ...risk,
      title: t('recommendation.riskNoStorageTitle'),
      detail: t('recommendation.riskNoStorageDetail'),
    };
  }
  if (risk.title === 'Approaching Basic Storage Limit') {
    return {
      ...risk,
      title: t('recommendation.riskBasicLimitTitle'),
      detail: t('recommendation.riskBasicLimitDetail', { days: Math.round(safeShelfDays * 0.6) }),
    };
  }
  if (risk.title === 'Price Uncertainty') {
    return {
      ...risk,
      title: t('recommendation.riskPriceTitle'),
      detail:
        crop.trendDirection === 'volatile'
          ? t('recommendation.riskPriceVolatile')
          : t('recommendation.riskPriceSteady'),
    };
  }
  return risk;
}

export default function RecommendationPage() {
  const { cropInput, activeCrop, bestMarket, runnerUpMarket, sellDecision, confirmedComparison, backendOnline } = useApp();
  const { t } = useI18n();
  const [realHistory, setRealHistory] = useState(null);

  const bestIsActualFlag =
    Boolean(bestMarket) &&
    bestMarket.isActualPrice === true &&
    bestMarket.isDemoFallback !== true &&
    String(bestMarket.priceType || '').toLowerCase() !== 'demo';

  useEffect(() => {
    if (!backendOnline || !bestIsActualFlag || !activeCrop?.id) {
      setRealHistory(null);
      return;
    }
    let cancelled = false;
    api
      .getMandiPriceHistory({
        crop: activeCrop.id,
        market: bestMarket?.market || bestMarket?.name,
        state: bestMarket?.state,
        district: bestMarket?.district,
      })
      .then((res) => {
        if (!cancelled) setRealHistory(res || null);
      })
      .catch(() => {
        if (!cancelled) setRealHistory(null);
      });
    return () => {
      cancelled = true;
    };
  }, [backendOnline, bestIsActualFlag, activeCrop?.id, bestMarket?.market, bestMarket?.name, bestMarket?.state, bestMarket?.district]);

  if (!bestMarket || !sellDecision) {
    return (
      <div className="page-wrapper">
        <div className="container">
          <EmptyState
            title={t('recommendation.emptyTitle')}
            description={t('recommendation.emptyDesc')}
            actionLabel={t('recommendation.emptyAction')}
            actionTo="/crop-details"
          />
        </div>
      </div>
    );
  }

  const isWaitRecommended = sellDecision.action === 'wait';
  const netGainOverRunnerUp = runnerUpMarket ? bestMarket.netProceeds - runnerUpMarket.netProceeds : 0;

  // Localize static local decision headline/reason cleanly without mutating backend API text
  const isBackendDecision = Boolean(confirmedComparison?.decision);
  let decisionHeadline = sellDecision.headline;
  let decisionReason = sellDecision.reason;

  if (!isBackendDecision) {
    const candidateDays = sellDecision.waitOption?.waitDays || sellDecision.recommendedDays || 0;
    const diff = sellDecision.estimatedDifference || 0;
    if (isWaitRecommended) {
      decisionHeadline = t('recommendation.decisionWaitHeadline', { days: sellDecision.recommendedDays });
      decisionReason = t('recommendation.decisionReasonWaitGood', {
        crop: activeCrop.name,
        days: sellDecision.recommendedDays,
        diff: formatCurrency(diff),
      });
    } else {
      decisionHeadline = t('recommendation.decisionSellNowHeadline');
      if (!sellDecision.waitOption) {
        decisionReason =
          Number(cropInput.maxWaitDays) < 2
            ? t('recommendation.decisionReasonShortWait')
            : t('recommendation.decisionReasonShelfLimit', { crop: activeCrop.name });
      } else if (diff > 0) {
        decisionReason = t('recommendation.decisionReasonSmallGain', {
          days: candidateDays,
          diff: formatCurrency(diff),
        });
      } else {
        decisionReason = t('recommendation.decisionReasonWaitLoss', {
          days: candidateDays,
          diff: formatCurrency(Math.abs(diff)),
        });
      }
    }
  }

  const localizedRisks = (sellDecision.risks || []).map((r) =>
    isBackendDecision ? r : localizeRisk(r, activeCrop, cropInput, t)
  );

  const heroSpeech = t('recommendation.heroSpeech', {
    market: bestMarket.name,
    amount: formatCurrency(bestMarket.netProceeds),
    advice: `${decisionHeadline}. ${decisionReason}`,
  });

  const bestDT = resolveDistanceAndTransport({
    market: bestMarket,
    farmerLocation: cropInput?.location || '',
  });
  const runnerUpDT = runnerUpMarket
    ? resolveDistanceAndTransport({
        market: runnerUpMarket,
        farmerLocation: cropInput?.location || '',
      })
    : null;

  const totalLoadAndFees =
    (Number(bestMarket.loadingCost) || 0) +
    (Number(bestMarket.unloadingCost) || 0) +
    (Number(bestMarket.marketFees) || 0);
  const revenueSpeech = t('recommendation.revenueSpeech', {
    market: bestMarket.name,
    gross: formatCurrency(bestMarket.grossRevenue),
    transport: formatTransportCost(bestDT.transportCost),
    fees: formatCurrency(totalLoadAndFees),
    net: formatCurrency(bestMarket.netProceeds),
  });

  const risksSpeech = localizedRisks.map((r) => `${r.title}. ${r.detail}`).join(' ');

  // Distinguish actual AGMARKNET price from simulated demo/sample prices accurately
  const bestIsActual =
    bestMarket.isActualPrice === true &&
    bestMarket.isDemoFallback !== true &&
    String(bestMarket.priceType || '').toLowerCase() !== 'demo';
  const bestHasDistance = Number.isFinite(bestDT.distanceKm) && bestDT.distanceKm > 0;
  const hasTransport = Number.isFinite(bestDT.transportCost) && bestDT.transportCost >= 0;
  const runnerUpIsActual =
    Boolean(runnerUpMarket) &&
    runnerUpMarket.isActualPrice === true &&
    runnerUpMarket.isDemoFallback !== true &&
    String(runnerUpMarket.priceType || '').toLowerCase() !== 'demo';
  const runnerUpHasDistance =
    Boolean(runnerUpDT) && Number.isFinite(runnerUpDT.distanceKm) && runnerUpDT.distanceKm > 0;
  const anyDemoPrice = !bestIsActual || (Boolean(runnerUpMarket) && !runnerUpIsActual);
  const mapParams = new URLSearchParams();
  if (bestMarket.state) mapParams.set('state', bestMarket.state);
  if (bestMarket.district) mapParams.set('district', bestMarket.district);
  if (bestMarket.market || bestMarket.name) mapParams.set('market', bestMarket.market || bestMarket.name);
  const bestMapUrl = `/mandi-map?${mapParams.toString()}`;
  const bestLocationLabel =
    [bestMarket.district, bestMarket.state].filter(Boolean).join(', ') || bestMarket.location || '';

  return (
    <div>
      <SampleDataBanner />
      <div className="page-wrapper">
        <div className="container">
          <div className="breadcrumb">
            <Link to="/">{t('common.home')}</Link> / <Link to="/compare">{t('nav.compare')}</Link> / <span>{t('recommendation.breadcrumbCurrent')}</span>
          </div>

          <JourneySteps activeStep={3} />

          <div className="page-header">
            <div>
              <h1>{t('recommendation.title')}</h1>
              <p>
                {t('recommendation.subtitle', {
                  crop: activeCrop.name,
                  qty: formatQuantity(cropInput.quantity, cropInput.unit, t),
                  grade: cropInput.qualityGrade,
                })}
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Link to={bestMapUrl} className="btn btn-outline">
                <MapPin size={16} /> {t('recommendation.viewOnMap')}
              </Link>
              <Link to="/compare" className="btn btn-outline">
                <ArrowLeft size={16} /> {t('nav.compare')}
              </Link>
              <Link to="/assistant" className="btn btn-subtle">
                {t('recommendation.askAi')}
              </Link>
              <Link to="/simulator" className="btn btn-primary">
                <Sliders size={16} /> {t('recommendation.tryDifferentPrices')}
              </Link>
            </div>
          </div>

          <ActiveCropBar />

          {anyDemoPrice && (
            <div className="field-help-box mb-5 flex items-start gap-2" role="note">
              <Info size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span className="text-sm font-semibold">{t('compare.demoDisclaimer')}</span>
            </div>
          )}

          {/* Hero Best Market + Recommended Timing */}
          <div className="rec-hero-grid">
            <section className="rec-primary-card">
              <div>
                <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="badge badge-gold-solid">
                      <Award size={13} /> {t('recommendation.bestBadge')}
                    </span>
                    <span className="badge" style={{ backgroundColor: 'rgba(255,255,255,0.16)', color: '#FFFFFF' }}>
                      {bestIsActual ? t('recommendation.actualPriceBadge') : t('recommendation.demoPriceBadge')}
                    </span>
                  </div>
                  <ListenButton id="rec-hero" text={heroSpeech} onDark />
                </div>
                <h2 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.15rem)' }}>{bestMarket.name}</h2>
                <p className="flex items-center gap-2 text-sm mt-1">
                  <MapPin size={15} /> {bestLocationLabel}
                  {bestHasDistance ? ` • ${formatDistanceKm(bestDT.distanceKm)}` : ''}
                </p>

                <div className="mt-6">
                  <div className="rec-stat-label flex items-center gap-1">
                    {t('recommendation.moneyTakeHome')}
                    <Tooltip text={t('terms.netProceeds')} />
                  </div>
                  <div className="rec-big-number tabular-nums">
                    {formatCurrency(bestMarket.netProceeds)}
                  </div>
                  {runnerUpMarket && (
                    <p className="text-sm mt-2" style={{ color: '#DCEBDD' }}>
                      {t('recommendation.moreThanRunnerUp', {
                        amount: formatCurrency(netGainOverRunnerUp),
                        market: runnerUpMarket.name,
                      })}
                    </p>
                  )}
                </div>
              </div>

              <div className="rec-stats-strip">
                <div>
                  <div className="rec-stat-label">
                    {bestIsActual ? t('recommendation.actualPrice') : t('recommendation.demoPrice')}
                  </div>
                  <div className="rec-stat-value tabular-nums">{formatCurrency(bestMarket.pricePerQuintal)}{t('common.perQtl')}</div>
                  {bestIsActual && bestMarket.priceDateDisplay && (
                    <div className="text-xs mt-1" style={{ color: '#DCEBDD' }}>
                      {bestMarket.isHistorical
                        ? t('integration.historicalWarning', { date: bestMarket.priceDateDisplay })
                        : t('integration.reportedDate', { date: bestMarket.priceDateDisplay })}
                    </div>
                  )}
                </div>
                <div>
                  <div className="rec-stat-label">{t('recommendation.totalCosts')}</div>
                  <div className="rec-stat-value tabular-nums">-{formatCurrency(bestMarket.totalExpenses)}</div>
                </div>
                <div>
                  <div className="rec-stat-label">{t('recommendation.leftPerQtl')}</div>
                  <div className="rec-stat-value tabular-nums">{formatCurrency(bestMarket.netPerQuintal)}{t('common.perQtl')}</div>
                </div>
              </div>
              <div className="mt-4">
                <Link
                  to={bestMapUrl}
                  className="btn btn-sm"
                  style={{ backgroundColor: 'rgba(255,255,255,0.16)', color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.32)' }}
                >
                  <MapPin size={14} /> {t('recommendation.viewOnMap')}
                </Link>
              </div>
            </section>

            {/* Recommended Selling Time Card */}
            <aside className="rec-timing-card">
              <div>
                <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
                  <span className="badge badge-gold">
                    <Clock size={13} /> {t('recommendation.timingBadge')}
                  </span>
                  <ListenButton
                    id="rec-timing"
                    text={`${decisionHeadline}. ${decisionReason}`}
                    compact
                  />
                </div>
                <h2 style={{ color: 'var(--color-forest)', fontSize: 'var(--text-2xl)' }}>
                  {decisionHeadline}
                </h2>
                <p className="text-sm mt-3">{decisionReason}</p>

                <div
                  className="mt-4"
                  style={{
                    backgroundColor: 'var(--color-ivory)',
                    border: '1px solid var(--color-border)',
                    borderRadius: 'var(--radius-md)',
                    padding: 'var(--space-3) var(--space-4)',
                  }}
                >
                  <div className="flex items-center gap-2 text-xs text-gold font-semibold">
                    <Info size={13} /> {t('recommendation.estimateNoticeTitle')}
                  </div>
                  <p className="text-xs text-muted mt-1">{t('recommendation.estimateNoticeText')}</p>
                </div>
              </div>

              {runnerUpMarket && (
                <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: 'var(--space-4)' }}>
                  <div className="text-xs text-light font-semibold" style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    {t('recommendation.runnerUpLabel')}
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-1">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <div className="font-semibold text-charcoal">{runnerUpMarket.name}</div>
                        <span className={`badge ${runnerUpIsActual ? 'badge-emerald' : 'badge-gold'}`}>
                          {runnerUpIsActual ? t('recommendation.actualPrice') : t('recommendation.demoPrice')}
                        </span>
                      </div>
                      <div className="text-xs text-muted mt-1">
                        {[
                          [runnerUpMarket.district, runnerUpMarket.state].filter(Boolean).join(', '),
                          runnerUpHasDistance ? formatDistanceKm(runnerUpDT.distanceKm) : null,
                          runnerUpMarket.type
                            ? t(`marketTypes.${runnerUpMarket.type}`) !== `marketTypes.${runnerUpMarket.type}`
                              ? t(`marketTypes.${runnerUpMarket.type}`)
                              : runnerUpMarket.type
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' • ')}
                      </div>
                    </div>
                    <div className="font-bold text-forest tabular-nums" style={{ fontSize: 'var(--text-lg)' }}>
                      {formatCurrency(runnerUpMarket.netProceeds)}
                    </div>
                  </div>
                </div>
              )}
            </aside>
          </div>

          {/* Sell Now vs Wait Comparison */}
          <section className="card mb-6">
            <div className="card-header">
              <div>
                <h2 className="card-title">{t('recommendation.compareSectionTitle')}</h2>
                <p className="card-subtitle">
                  {t('recommendation.compareSectionSubtitle', { market: bestMarket.name })}
                </p>
              </div>
              <span className="badge badge-gold">{t('recommendation.estimatedProjection')}</span>
            </div>

            <div className="sell-compare-grid">
              <div className={`sell-option-card${!isWaitRecommended ? ' recommended' : ''}`}>
                <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
                  <h3 style={{ fontSize: 'var(--text-lg)' }}>{t('recommendation.optionA')}</h3>
                  {!isWaitRecommended && (
                    <span className="badge badge-forest">
                      <CheckCircle2 size={12} /> {t('recommendation.saferChoice')}
                    </span>
                  )}
                </div>
                <div className="font-bold text-forest tabular-nums" style={{ fontSize: 'var(--text-3xl)' }}>
                  {formatCurrency(sellDecision.sellNow.netProceeds)}
                </div>
                <p className="text-xs text-muted mb-3">{t('recommendation.optionASub')}</p>
                <div className="summary-row">
                  <span className="text-muted">
                    {bestIsActual ? t('recommendation.actualPrice') : t('recommendation.demoPrice')}
                  </span>
                  <span className="font-semibold tabular-nums">{formatCurrency(sellDecision.sellNow.pricePerQuintal)}{t('common.perQtl')}</span>
                </div>
                <div className="summary-row">
                  <span className="text-muted">{t('recommendation.storageCost')}</span>
                  <span className="font-semibold tabular-nums">₹0</span>
                </div>
                <div className="summary-row">
                  <span className="text-muted">{t('recommendation.spoilageEst')}</span>
                  <span className="font-semibold tabular-nums">
                    -{formatCurrency(sellDecision.sellNow.spoilageLoss)} ({sellDecision.sellNow.spoilagePct}%)
                  </span>
                </div>
                <div className="summary-row">
                  <span className="text-muted">{t('recommendation.marketRisk')}</span>
                  <span className="font-semibold text-emerald">{t('recommendation.riskLow')}</span>
                </div>
              </div>

              <div className={`sell-option-card${isWaitRecommended ? ' recommended' : ''}`}>
                <div className="flex items-center justify-between gap-2 flex-wrap mb-2">
                  <h3 style={{ fontSize: 'var(--text-lg)' }}>
                    {sellDecision.waitOption
                      ? t('recommendation.optionBWait', { days: sellDecision.waitOption.waitDays })
                      : t('recommendation.optionBNoWait')}
                  </h3>
                  {isWaitRecommended && (
                    <span className="badge badge-forest">
                      <TrendingUp size={12} /> {t('recommendation.potentialUpside')}
                    </span>
                  )}
                </div>

                {sellDecision.waitOption ? (
                  <>
                    <div className="flex items-baseline gap-3 flex-wrap">
                      <span className="font-bold text-forest tabular-nums" style={{ fontSize: 'var(--text-3xl)' }}>
                        {formatCurrency(sellDecision.waitOption.netProceeds)}
                      </span>
                      <span
                        className={`delta-pill ${
                          sellDecision.estimatedDifference >= 0 ? 'positive' : 'negative'
                        }`}
                      >
                        {formatSignedCurrency(sellDecision.estimatedDifference)}
                      </span>
                    </div>
                    <p className="text-xs text-muted mb-3">{t('recommendation.optionBSub')}</p>
                    <div className="summary-row">
                      <span className="text-muted">{t('recommendation.estFuturePrice')}</span>
                      <span className="font-semibold tabular-nums">{formatCurrency(sellDecision.waitOption.pricePerQuintal)}{t('common.perQtl')}</span>
                    </div>
                    <div className="summary-row">
                      <span className="text-muted">{t('recommendation.storageCostDays', { days: sellDecision.waitOption.waitDays })}</span>
                      <span className="font-semibold tabular-nums">-{formatCurrency(sellDecision.waitOption.storageCost)}</span>
                    </div>
                    <div className="summary-row">
                      <span className="text-muted">{t('recommendation.spoilageEst')}</span>
                      <span className="font-semibold tabular-nums">
                        -{formatCurrency(sellDecision.waitOption.spoilageLoss)} ({sellDecision.waitOption.spoilagePct}%)
                      </span>
                    </div>
                    <div className="summary-row">
                      <span className="text-muted">{t('recommendation.marketRisk')}</span>
                      <span className="font-semibold text-gold">{t('recommendation.riskModHigh')}</span>
                    </div>
                  </>
                ) : (
                  <div className="mt-4">
                    <p className="text-sm text-muted">
                      {t('recommendation.waitNotSafe', {
                        days: cropInput.maxWaitDays,
                        crop: activeCrop.name,
                      })}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Revenue Breakdown + Price Trend */}
          <div className="grid grid-2 mb-6" style={{ alignItems: 'start' }}>
            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">{t('recommendation.trendTitle', { crop: activeCrop.name })}</h2>
                  <p className="card-subtitle">
                    {bestIsActual && realHistory?.hasHistory
                      ? t('integration.actualHistorySubtitle')
                      : bestIsActual
                      ? t('integration.singleDateHistoryTitle')
                      : t('recommendation.trendSubtitle')}
                  </p>
                </div>
                {bestIsActual && realHistory?.hasHistory && (
                  <span className="badge badge-emerald">{t('integration.actualHistoryBadge')}</span>
                )}
              </div>
              {bestIsActual ? (
                realHistory?.hasHistory ? (
                  <>
                    <PriceTrendChart data={realHistory.series} cropName={activeCrop.name} height={250} />
                    <p className="text-xs text-light mt-3">{realHistory.message}</p>
                  </>
                ) : (
                  <div className="field-help-box" style={{ minHeight: 160, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8 }}>
                    <div className="font-semibold text-sm text-charcoal">
                      {t('integration.singleDateHistoryTitle')}
                    </div>
                    <p className="text-xs text-muted">
                      {bestMarket.priceDateDisplay
                        ? t('integration.singleDateHistoryDesc', { date: bestMarket.priceDateDisplay })
                        : t('integration.noHistoryDesc')}
                    </p>
                  </div>
                )
              ) : (
                <>
                  <PriceTrendChart
                    data={
                      Array.isArray(activeCrop?.priceHistory) && activeCrop.priceHistory.length > 1
                        ? activeCrop.priceHistory
                        : generateDeterministicPriceHistory({
                            crop: activeCrop?.id || activeCrop?.name || 'wheat',
                            modalPrice: bestMarket?.pricePerQuintal ?? activeCrop?.referencePricePerQuintal,
                            minBound: activeCrop?.typicalRange?.[0],
                            maxBound: activeCrop?.typicalRange?.[1],
                            state: bestMarket?.state,
                            district: bestMarket?.district,
                            market: bestMarket?.market || bestMarket?.name,
                          })
                    }
                    cropName={activeCrop.name}
                    height={250}
                  />
                  <p className="text-xs text-light mt-3">{t('recommendation.trendFootnote')}</p>
                </>
              )}
            </section>

            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">{t('recommendation.revenueTitle')}</h2>
                  <p className="card-subtitle">{t('recommendation.revenueSubtitle', { market: bestMarket.name })}</p>
                </div>
                <ListenButton id="rec-revenue" text={revenueSpeech} compact />
              </div>
              <RevenueBreakdownChart
                breakdown={{ ...bestMarket, transportCost: bestDT.transportCost }}
                height={250}
              />
              <div className="divider" />
              <div className="expense-grid">
                <div className="expense-item">
                  <span className="expense-item-label">{t('recommendation.grossRevenue')}</span>
                  <span className="expense-item-val tabular-nums text-emerald">{formatCurrency(bestMarket.grossRevenue)}</span>
                </div>
                <div className="expense-item">
                  <span className="expense-item-label">{t('recommendation.transport')}</span>
                  <span className="expense-item-val tabular-nums">
                    -{formatTransportCost(bestDT.transportCost)}
                  </span>
                </div>
                <div className="expense-item">
                  <span className="expense-item-label">{t('recommendation.loadingFees')}</span>
                  <span className="expense-item-val tabular-nums">
                    -
                    {formatCurrency(
                      (Number(bestMarket.loadingCost) || 0) +
                        (Number(bestMarket.unloadingCost) || 0) +
                        (Number(bestMarket.marketFees) || 0)
                    )}
                  </span>
                </div>
                <div className="expense-item">
                  <span className="expense-item-label">{t('recommendation.netProceeds')}</span>
                  <span className="expense-item-val tabular-nums text-forest">{formatCurrency(bestMarket.netProceeds)}</span>
                </div>
              </div>
            </section>
          </div>

          {/* Why Recommended + Potential Risks */}
          <div className="grid grid-2 mb-6" style={{ alignItems: 'start' }}>
            <section className="card">
              <h2 className="card-title mb-3">{t('recommendation.whyTitle', { market: bestMarket.name })}</h2>
              <div className="flex-col gap-3">
                <div className="tip-card">
                  <CheckCircle2 size={18} className="text-emerald" style={{ flexShrink: 0, marginTop: 2 }} />
                  <p className="text-sm">
                    <strong>{t('recommendation.why1Title')}</strong>{' '}
                    {hasTransport
                      ? t('recommendation.why1Body', {
                          transport: formatTransportCost(bestDT.transportCost),
                          loading: formatCurrency(bestMarket.loadingCost),
                          fees: formatCurrency(bestMarket.marketFees),
                        })
                      : t('recommendation.why1BodyNoTransport', {
                          loading: formatCurrency(bestMarket.loadingCost),
                          fees: formatCurrency(bestMarket.marketFees),
                        })}
                  </p>
                </div>
                {bestHasDistance && bestMarket.demandLevel ? (
                  <div className="tip-card">
                    <CheckCircle2 size={18} className="text-emerald" style={{ flexShrink: 0, marginTop: 2 }} />
                    <p className="text-sm">
                      <strong>{t('recommendation.why2Title')}</strong>{' '}
                      {t('recommendation.why2Body', {
                        km: bestDT.distanceKm,
                        demand: String(bestMarket.demandLevel).toLowerCase(),
                      })}
                    </p>
                  </div>
                ) : (
                  <div className="tip-card">
                    <CheckCircle2 size={18} className="text-emerald" style={{ flexShrink: 0, marginTop: 2 }} />
                    <p className="text-sm">
                      <strong>{t('recommendation.whyVerifiedLocationTitle')}</strong>{' '}
                      {t('recommendation.whyVerifiedLocationBody', {
                        source: bestMarket.coordinateSource || 'Published Directory',
                      })}
                    </p>
                  </div>
                )}
                {bestMarket.paymentSpeed && (
                  <div className="tip-card">
                    <CheckCircle2 size={18} className="text-emerald" style={{ flexShrink: 0, marginTop: 2 }} />
                    <p className="text-sm">
                      <strong>{t('recommendation.why3Title')}</strong>{' '}
                      {t('recommendation.why3Body', { speed: bestMarket.paymentSpeed })}
                    </p>
                  </div>
                )}
              </div>
            </section>

            <section className="card">
              <div className="card-header">
                <h2 className="card-title">{t('recommendation.risksTitle')}</h2>
                <ListenButton id="rec-risks" text={risksSpeech} compact />
              </div>
              <div className="flex-col gap-3">
                {localizedRisks.map((risk, idx) => (
                  <div key={idx} className={`risk-item${risk.level === 'high' ? ' high' : ''}`}>
                    <AlertTriangle
                      size={18}
                      style={{
                        flexShrink: 0,
                        marginTop: 2,
                        color: risk.level === 'high' ? 'var(--color-danger)' : 'var(--color-gold-dark)',
                      }}
                    />
                    <div>
                      <div className="font-semibold text-sm text-charcoal">{risk.title}</div>
                      <p className="text-xs text-muted mt-1">{risk.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Dedicated Google Gemini API Advisor */}
          <GeminiAdvisorCard
            crop={activeCrop}
            bestMarket={bestMarket}
            runnerUpMarket={runnerUpMarket}
            decision={sellDecision}
            quantityQuintals={bestMarket.quantityQuintals}
          />
        </div>
      </div>
    </div>
  );
}
