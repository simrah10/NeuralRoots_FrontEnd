import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  PlusCircle,
  TrendingUp,
  TrendingDown,
  Minus,
  Lightbulb,
  ArrowRight,
  Clock,
  MapPin,
  Database,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../context/I18nContext';
import { CROPS } from '../data/cropsData';
import PriceTrendChart from '../components/PriceTrendChart';
import SampleDataBanner from '../components/SampleDataBanner';
import ListenButton from '../components/ListenButton';
import { EmptyState } from '../components/EmptyState';
import MarketPriceDisplay from '../components/MarketPriceDisplay';
import {
  resolveMarketPrice,
  generateDeterministicPriceHistory,
} from '../services/marketPriceService';
import { formatCurrency, formatQuantity } from '../utils/formatters';
import {
  resolveDistanceAndTransport,
  formatDistanceKm,
  formatTransportCost,
} from '../utils/distanceTransport';

const TIP_KEYS = ['tip1', 'tip2', 'tip3', 'tip4'];

export default function DashboardPage() {
  const {
    recentComparisons,
    cropInput,
    crops,
    mandiCommodities,
    mandiSummary,
    dashboardSummary,
    backendOnline,
    backendError,
    retryBackendSync,
    activeCrop,
    loadComparisonFromHistory,
  } = useApp();
  const { t } = useI18n();
  const availableCrops = Array.isArray(crops) && crops.length > 0 ? crops : CROPS;
  const [chartCropId, setChartCropId] = useState(activeCrop?.id || availableCrops[0].id);
  const navigate = useNavigate();

  const chartCrop = availableCrops.find((c) => c.id === chartCropId) || availableCrops[0];
  const chartHistory =
    Array.isArray(chartCrop?.priceHistory) && chartCrop.priceHistory.length > 1
      ? chartCrop.priceHistory
      : generateDeterministicPriceHistory({
          crop: chartCrop?.id || chartCrop?.name || 'wheat',
          modalPrice: chartCrop?.referencePricePerQuintal,
          minBound: chartCrop?.typicalRange?.[0],
          maxBound: chartCrop?.typicalRange?.[1],
        });
  const hasChartHistory = chartHistory.length > 1;
  const dbCounts = dashboardSummary?.databaseCounts;
  const dirCounts = dashboardSummary?.directoryCounts;

  function handleOpenHistory(entry) {
    loadComparisonFromHistory(entry);
    navigate('/recommendation');
  }

  const tipsSpeechText = TIP_KEYS.map(
    (k) => `${t(`tips.${k}.title`)}. ${t(`tips.${k}.description`)}`
  ).join(' ');

  return (
    <div>
      <SampleDataBanner compact />
      <div className="page-wrapper">
        <div className="container">
          {/* Welcome Banner */}
          <section className="dashboard-welcome">
            <div>
              <div className="flex items-center gap-2 flex-wrap mb-3">
                <span className="badge" style={{ backgroundColor: 'rgba(255,255,255,0.16)', color: '#FFFFFF' }}>
                  {t('dashboard.badge')}
                </span>
                <ListenButton
                  id="dashboard-welcome"
                  text={t('dashboard.welcomeSpeech', { location: cropInput.location })}
                  onDark
                />
              </div>
              <h1>{t('dashboard.welcome')}</h1>
              <p>{t('dashboard.welcomeDesc', { location: cropInput.location })}</p>
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <Link
                to="/crop-details"
                className="btn btn-lg"
                style={{ backgroundColor: 'var(--color-gold)', color: 'var(--color-charcoal)' }}
              >
                <PlusCircle size={18} />
                {t('nav.sell')}
              </Link>
              <Link
                to="/assistant"
                className="btn btn-lg"
                style={{ backgroundColor: 'rgba(255,255,255,0.14)', color: '#FFFFFF', borderColor: 'rgba(255,255,255,0.3)' }}
              >
                {t('nav.assistant')}
              </Link>
            </div>
          </section>

          {/* Real AGMARKNET & MongoDB Dataset Status */}
          <section className="card mb-8" aria-label={t('integration.mandiStatsTitle')}>
            <div className="flex items-center justify-between gap-3 flex-wrap mb-4">
              <div>
                <h2 style={{ fontSize: 'var(--text-lg)' }} className="flex items-center gap-2">
                  <Database size={18} className="text-forest" /> {t('integration.mandiStatsTitle')}
                </h2>
                <p className="text-xs text-muted">{t('integration.mandiStatsSubtitle')}</p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`badge ${backendOnline ? 'badge-emerald' : 'badge-gold'}`}>
                  {backendOnline ? t('mandiMap.liveLabel') : t('banner.offlineDemo')}
                </span>
                <button type="button" className="btn btn-sm btn-outline" onClick={retryBackendSync}>
                  <RefreshCw size={13} /> {t('common.retry')}
                </button>
              </div>
            </div>

            {backendError && !backendOnline && (
              <div className="field-help-box mb-4 flex items-center gap-2 text-xs" role="status">
                <AlertCircle size={15} style={{ color: 'var(--color-gold-dark)', flexShrink: 0 }} />
                <span>{backendError}</span>
              </div>
            )}

            <div className="expense-grid">
              <div className="expense-item">
                <span className="expense-item-label">{t('integration.statRecords')}</span>
                <span className="expense-item-val tabular-nums text-forest">
                  {mandiSummary?.totalRecords ?? t('integration.unavailableValue')}
                </span>
              </div>
              <div className="expense-item">
                <span className="expense-item-label">{t('integration.statCommodities')}</span>
                <span className="expense-item-val tabular-nums text-forest">
                  {mandiSummary?.totalCommodities ?? (mandiCommodities.length || t('integration.unavailableValue'))}
                </span>
              </div>
              <div className="expense-item">
                <span className="expense-item-label">{t('integration.statMarkets')}</span>
                <span className="expense-item-val tabular-nums text-forest">
                  {mandiSummary?.totalMarkets ?? t('integration.unavailableValue')}
                </span>
              </div>
              <div className="expense-item">
                <span className="expense-item-label">{t('integration.statMapped')}</span>
                <span className="expense-item-val tabular-nums text-forest">
                  {dirCounts?.mapped ?? 23}
                </span>
              </div>
              <div className="expense-item">
                <span className="expense-item-label">{t('integration.statLatestDate')}</span>
                <span className="expense-item-val tabular-nums">
                  {mandiSummary?.latestArrivalDateDisplay || mandiSummary?.latestArrivalDate || t('integration.unavailableValue')}
                </span>
              </div>
              <div className="expense-item">
                <span className="expense-item-label">{t('integration.statSavedChecks')}</span>
                <span className="expense-item-val tabular-nums">
                  {dbCounts?.savedComparisons ?? recentComparisons.length}
                </span>
              </div>
            </div>
            <p className="text-xs text-muted mt-3">{t('integration.unavailableStatsNote')}</p>
          </section>

          {/* Market Price Overview */}
          <section className="mb-8">
            <div className="flex items-center justify-between gap-4 flex-wrap mb-4">
              <div>
                <h2 style={{ fontSize: 'var(--text-xl)' }}>{t('dashboard.marketOverview')}</h2>
                <p className="text-sm">{t('dashboard.marketOverviewDesc')}</p>
              </div>
              <span className="badge badge-gold">{t('common.sampleReferenceData')}</span>
            </div>

            <div className="market-ticker-grid">
              {availableCrops.slice(0, 4).map((crop) => {
                const isSelected = crop.id === chartCrop.id;
                const isUp = crop.trend7DayPct > 1.2;
                const isDown = crop.trend7DayPct < 0;
                const resolved = resolveMarketPrice({
                  crop: crop.id || crop.name,
                  realPrice: crop.isActualPrice ? crop.referencePricePerQuintal : null,
                  isActual: crop.isActualPrice === true && crop.isDemoFallback !== true,
                  referencePrice: crop.referencePricePerQuintal,
                  typicalRange: crop.typicalRange,
                });
                return (
                  <button
                    key={crop.id}
                    type="button"
                    className={`price-overview-tile text-left${isSelected ? ' selected' : ''}`}
                    onClick={() => setChartCropId(crop.id)}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-semibold text-charcoal">{crop.name}</span>
                      <span className="badge badge-neutral">{crop.category}</span>
                    </div>
                    <MarketPriceDisplay
                      pricePerQuintal={resolved.pricePerQuintal}
                      isActual={resolved.isActualPrice}
                      isDemo={resolved.isDemoFallback}
                      inline
                      size="lg"
                    />
                    <div
                      className="flex items-center gap-1 text-xs font-semibold mt-1"
                      style={{
                        color: isDown
                          ? 'var(--color-danger)'
                          : isUp
                          ? 'var(--color-emerald)'
                          : 'var(--color-text-muted)',
                      }}
                    >
                      {isDown ? (
                        <TrendingDown size={14} />
                      ) : isUp ? (
                        <TrendingUp size={14} />
                      ) : (
                        <Minus size={14} />
                      )}
                      {t('dashboard.trend7d', {
                        pct: `${crop.trend7DayPct >= 0 ? '+' : ''}${crop.trend7DayPct}`,
                      })}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Main Grid: Trend Chart + Recent Comparisons */}
          <div className="grid grid-2 mb-8" style={{ alignItems: 'start' }}>
            {/* Price Trend Chart */}
            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">{t('dashboard.trendTitle', { crop: chartCrop.name })}</h2>
                  <p className="card-subtitle">{t('dashboard.trendSubtitle')}</p>
                </div>
                <select
                  className="form-control"
                  style={{ width: 'auto', minHeight: 38, padding: '0.35rem 0.7rem', fontSize: 'var(--text-sm)' }}
                  value={chartCropId}
                  onChange={(e) => setChartCropId(e.target.value)}
                  aria-label={t('dashboard.trendAria')}
                >
                  {availableCrops.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              {hasChartHistory ? (
                <PriceTrendChart data={chartHistory} cropName={chartCrop.name} height={260} />
              ) : (
                <div className="field-help-box text-xs" style={{ minHeight: 160, display: 'flex', alignItems: 'center' }}>
                  {t('integration.noHistoryDesc')}
                </div>
              )}
              <div className="divider" />
              <p className="text-xs text-light">{t('dashboard.trendNote')}</p>
            </section>

            {/* Recently Viewed Comparisons */}
            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">{t('dashboard.recentTitle')}</h2>
                  <p className="card-subtitle">{t('dashboard.recentSubtitle')}</p>
                </div>
                <Link to="/crop-details" className="btn btn-subtle btn-sm">
                  {t('dashboard.newBtn')}
                </Link>
              </div>

              {recentComparisons.length === 0 ? (
                <EmptyState
                  title={t('dashboard.emptyTitle')}
                  description={t('dashboard.emptyDesc')}
                  actionLabel={t('dashboard.emptyAction')}
                  actionTo="/crop-details"
                />
              ) : (
                <div className="flex-col gap-3">
                  {recentComparisons.slice(0, 4).map((entry) => {
                    const dt = resolveDistanceAndTransport({
                      market: { name: entry.bestMarketName, market: entry.bestMarketName },
                      farmerLocation: entry.location || cropInput?.location || '',
                    });
                    return (
                    <div key={entry.id} className="comparison-history-item">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-forest">{entry.cropName}</span>
                          <span className="text-xs text-muted">
                            {formatQuantity(entry.quantity, entry.unit, t)} • {t('common.gradeLabel', { grade: entry.qualityGrade })}
                          </span>
                          <span className="badge badge-emerald">{entry.recommendation}</span>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-light mt-1 flex-wrap">
                          <span className="flex items-center gap-1">
                            <MapPin size={12} /> {entry.bestMarketName}
                          </span>
                          <span className="tabular-nums">
                            {formatDistanceKm(dt.distanceKm)} • {formatTransportCost(dt.transportCost)}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock size={12} /> {entry.dateLabel}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <div className="text-xs text-light">{t('dashboard.estNet')}</div>
                          <div className="font-bold text-forest tabular-nums">
                            {formatCurrency(entry.estimatedNetProceeds)}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => handleOpenHistory(entry)}
                        >
                          {t('common.open')} <ArrowRight size={14} />
                        </button>
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Helpful Farming Tips */}
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">{t('dashboard.tipsTitle')}</h2>
                <p className="card-subtitle">{t('dashboard.tipsSubtitle')}</p>
              </div>
              <ListenButton id="dashboard-tips" text={tipsSpeechText} />
            </div>
            <div className="grid grid-2 gap-4">
              {TIP_KEYS.map((key) => (
                <div key={key} className="tip-card">
                  <div className="tip-icon">
                    <Lightbulb size={18} />
                  </div>
                  <div>
                    <h3 style={{ fontSize: 'var(--text-base)' }} className="mb-1">
                      {t(`tips.${key}.title`)}
                    </h3>
                    <p className="text-sm">{t(`tips.${key}.description`)}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
