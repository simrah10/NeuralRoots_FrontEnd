import { useState, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { RotateCcw, TrendingUp, TrendingDown, Minus, ArrowRight, Info } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../context/I18nContext';
import { calculateSimulation } from '../utils/calculations';
import { formatCurrency, formatSignedCurrency } from '../utils/formatters';
import { api } from '../services/api';
import JourneySteps from '../components/JourneySteps';
import SampleDataBanner from '../components/SampleDataBanner';
import RevenueBreakdownChart from '../components/RevenueBreakdownChart';
import Tooltip from '../components/Tooltip';
import ListenButton from '../components/ListenButton';

export default function SimulatorPage() {
  const { activeCrop, bestMarket, backendOnline } = useApp();
  const { t } = useI18n();

  const baselineHasTransport =
    typeof bestMarket?.transportCost === 'number' && Number.isFinite(bestMarket.transportCost);
  const baselineIsActual =
    Boolean(bestMarket) &&
    bestMarket.isActualPrice === true &&
    bestMarket.isDemoFallback !== true &&
    String(bestMarket.priceType || '').toLowerCase() !== 'demo';

  const baseline = useMemo(
    () => ({
      pricePerQuintal:
        typeof bestMarket?.pricePerQuintal === 'number' && Number.isFinite(bestMarket.pricePerQuintal)
          ? bestMarket.pricePerQuintal
          : typeof activeCrop?.referencePricePerQuintal === 'number' && activeCrop.referencePricePerQuintal > 0
          ? activeCrop.referencePricePerQuintal
          : 2000,
      quantityQuintals:
        typeof bestMarket?.quantityQuintals === 'number' && Number.isFinite(bestMarket.quantityQuintals)
          ? bestMarket.quantityQuintals
          : 10,
      transportCost: baselineHasTransport ? bestMarket.transportCost : 0,
      storageCost: 0,
      spoilagePct:
        typeof bestMarket?.spoilagePct === 'number' && Number.isFinite(bestMarket.spoilagePct)
          ? bestMarket.spoilagePct
          : 0,
      loadingPerQuintal:
        (typeof bestMarket?.loadingPerQuintal === 'number' && Number.isFinite(bestMarket.loadingPerQuintal)
          ? bestMarket.loadingPerQuintal
          : 0) +
        (typeof bestMarket?.unloadingPerQuintal === 'number' && Number.isFinite(bestMarket.unloadingPerQuintal)
          ? bestMarket.unloadingPerQuintal
          : 0),
      marketFeeRate:
        typeof bestMarket?.marketFeeRate === 'number' && Number.isFinite(bestMarket.marketFeeRate)
          ? bestMarket.marketFeeRate
          : 0.02,
    }),
    [bestMarket, activeCrop, baselineHasTransport]
  );

  const [sim, setSim] = useState(baseline);
  const [simError, setSimError] = useState(null);

  // Sync baseline whenever user switches active crop
  useEffect(() => {
    setSim(baseline);
  }, [baseline]);

  const baselineResult = useMemo(() => calculateSimulation(baseline), [baseline]);
  const localSimResult = useMemo(() => calculateSimulation(sim), [sim]);
  const [apiSimResult, setApiSimResult] = useState(null);

  useEffect(() => {
    if (!backendOnline) {
      setApiSimResult(null);
      setSimError(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      api
        .calculateSimulation({
          scenario: sim,
          baseline,
          cropId: activeCrop?.id,
          marketId: bestMarket?.id,
        })
        .then((res) => {
          if (!cancelled && res?.simulation) {
            setApiSimResult(res.simulation);
            setSimError(null);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setApiSimResult(null);
            setSimError(err?.message || t('integration.simOfflineNotice'));
          }
        });
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [backendOnline, sim, baseline, activeCrop?.id, bestMarket?.id, t]);

  const simResult = apiSimResult || localSimResult;
  const diffNet = simResult.netProceeds - baselineResult.netProceeds;

  function update(key, rawValue) {
    const val = Number(rawValue);
    setSim((prev) => ({
      ...prev,
      [key]: Number.isNaN(val) ? 0 : val,
    }));
  }

  function handleReset() {
    setSim(baseline);
  }

  const priceMin = Math.max(200, Math.round(baseline.pricePerQuintal * 0.65));
  const priceMax = Math.round(baseline.pricePerQuintal * 1.45);
  const qtyMax = Math.max(100, Math.round(baseline.quantityQuintals * 2.5));
  const transportMax = Math.max(10000, Math.round(baseline.transportCost * 3));

  const marketLabel = bestMarket?.name || t('nav.compare');
  const subtitleText = t('simulator.subtitle', { market: marketLabel, crop: activeCrop.name });

  return (
    <div>
      <SampleDataBanner compact />
      <div className="page-wrapper">
        <div className="container">
          <div className="breadcrumb">
            <Link to="/">{t('common.home')}</Link> / <Link to="/recommendation">{t('simulator.breadcrumbParent')}</Link> / <span>{t('simulator.breadcrumbCurrent')}</span>
          </div>

          <JourneySteps activeStep={4} />

          <div className="page-header">
            <div>
              <h1>{t('simulator.title')}</h1>
              <p>{subtitleText}</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`badge ${baselineIsActual ? 'badge-emerald' : 'badge-gold'}`}>
                <Info size={12} />{' '}
                {baselineIsActual
                  ? t('integration.simActualBaseline', { date: bestMarket?.priceDateDisplay || 'AGMARKNET' })
                  : t('integration.simDemoBaseline')}
              </span>
              <ListenButton id="sim-intro" text={subtitleText} />
              <button type="button" className="btn btn-outline" onClick={handleReset}>
                <RotateCcw size={16} /> {t('simulator.resetBaseline')}
              </button>
            </div>
          </div>

          {!baselineHasTransport && (
            <div className="field-help-box mb-4 text-xs" role="note">
              {t('integration.transportExcludedNote')}
            </div>
          )}

          {simError && (
            <div className="field-help-box mb-4 text-xs" role="status">
              {t('integration.simOfflineNotice')} ({simError})
            </div>
          )}

          <div className="simulator-layout">
            {/* Controls Panel */}
            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">{t('simulator.controlsTitle')}</h2>
                  <p className="card-subtitle">{t('simulator.controlsSubtitle')}</p>
                </div>
                <span className="badge badge-emerald">{t('simulator.interactiveBadge')}</span>
              </div>

              {/* Selling Price */}
              <div className="sim-control-row">
                <div className="sim-control-header">
                  <label htmlFor="sim-price" className="form-label">
                    {t('simulator.priceLabel')}
                    <Tooltip text={t('simulator.priceTooltip')} />
                  </label>
                  <input
                    id="sim-price"
                    type="number"
                    className="sim-number-input tabular-nums"
                    min="100"
                    step="10"
                    value={sim.pricePerQuintal}
                    onChange={(e) => update('pricePerQuintal', e.target.value)}
                  />
                </div>
                <input
                  type="range"
                  className="range-slider"
                  min={priceMin}
                  max={priceMax}
                  step="10"
                  aria-label={t('simulator.priceSliderAria')}
                  value={Math.min(priceMax, Math.max(priceMin, sim.pricePerQuintal))}
                  onChange={(e) => update('pricePerQuintal', e.target.value)}
                />
                <div className="flex justify-between text-xs text-light mt-1">
                  <span>{formatCurrency(priceMin)}</span>
                  <span>{t('simulator.baseline', { val: formatCurrency(baseline.pricePerQuintal) })}</span>
                  <span>{formatCurrency(priceMax)}</span>
                </div>
              </div>

              {/* Crop Quantity */}
              <div className="sim-control-row">
                <div className="sim-control-header">
                  <label htmlFor="sim-qty" className="form-label">
                    {t('simulator.qtyLabel')}
                    <Tooltip text={t('simulator.qtyTooltip')} />
                  </label>
                  <input
                    id="sim-qty"
                    type="number"
                    className="sim-number-input tabular-nums"
                    min="0.5"
                    step="0.5"
                    value={sim.quantityQuintals}
                    onChange={(e) => update('quantityQuintals', e.target.value)}
                  />
                </div>
                <input
                  type="range"
                  className="range-slider"
                  min="1"
                  max={qtyMax}
                  step="1"
                  aria-label={t('simulator.qtySliderAria')}
                  value={Math.min(qtyMax, Math.max(1, sim.quantityQuintals))}
                  onChange={(e) => update('quantityQuintals', e.target.value)}
                />
                <div className="flex justify-between text-xs text-light mt-1">
                  <span>1 {t('common.qtl')}</span>
                  <span>{t('simulator.baseline', { val: `${baseline.quantityQuintals.toFixed(1)} ${t('common.qtl')}` })}</span>
                  <span>{qtyMax} {t('common.qtl')}</span>
                </div>
              </div>

              {/* Transportation Cost */}
              <div className="sim-control-row">
                <div className="sim-control-header">
                  <label htmlFor="sim-transport" className="form-label">
                    {t('simulator.transportLabel')}
                    <Tooltip text={t('terms.transportCost')} />
                  </label>
                  <input
                    id="sim-transport"
                    type="number"
                    className="sim-number-input tabular-nums"
                    min="0"
                    step="100"
                    value={sim.transportCost}
                    onChange={(e) => update('transportCost', e.target.value)}
                  />
                </div>
                <input
                  type="range"
                  className="range-slider"
                  min="0"
                  max={transportMax}
                  step="100"
                  aria-label={t('simulator.transportSliderAria')}
                  value={Math.min(transportMax, Math.max(0, sim.transportCost))}
                  onChange={(e) => update('transportCost', e.target.value)}
                />
                <div className="flex justify-between text-xs text-light mt-1">
                  <span>₹0</span>
                  <span>{t('simulator.baseline', { val: formatCurrency(baseline.transportCost) })}</span>
                  <span>{formatCurrency(transportMax)}</span>
                </div>
              </div>

              {/* Storage Cost */}
              <div className="sim-control-row">
                <div className="sim-control-header">
                  <label htmlFor="sim-storage" className="form-label">
                    {t('simulator.storageLabel')}
                    <Tooltip text={t('terms.storageCost')} />
                  </label>
                  <input
                    id="sim-storage"
                    type="number"
                    className="sim-number-input tabular-nums"
                    min="0"
                    step="100"
                    value={sim.storageCost}
                    onChange={(e) => update('storageCost', e.target.value)}
                  />
                </div>
                <input
                  type="range"
                  className="range-slider"
                  min="0"
                  max="12000"
                  step="100"
                  aria-label={t('simulator.storageSliderAria')}
                  value={Math.min(12000, Math.max(0, sim.storageCost))}
                  onChange={(e) => update('storageCost', e.target.value)}
                />
                <div className="flex justify-between text-xs text-light mt-1">
                  <span>{t('simulator.noWait')}</span>
                  <span>₹6,000</span>
                  <span>₹12,000</span>
                </div>
              </div>

              {/* Expected Spoilage */}
              <div className="sim-control-row">
                <div className="sim-control-header">
                  <label htmlFor="sim-spoilage" className="form-label">
                    {t('simulator.spoilageLabel')}
                    <Tooltip text={t('terms.spoilageLoss')} />
                  </label>
                  <input
                    id="sim-spoilage"
                    type="number"
                    className="sim-number-input tabular-nums"
                    min="0"
                    max="40"
                    step="0.5"
                    value={sim.spoilagePct}
                    onChange={(e) => update('spoilagePct', e.target.value)}
                  />
                </div>
                <input
                  type="range"
                  className="range-slider"
                  min="0"
                  max="25"
                  step="0.5"
                  aria-label={t('simulator.spoilageSliderAria')}
                  value={Math.min(25, Math.max(0, sim.spoilagePct))}
                  onChange={(e) => update('spoilagePct', e.target.value)}
                />
                <div className="flex justify-between text-xs text-light mt-1">
                  <span>{t('simulator.noLoss')}</span>
                  <span>12.5%</span>
                  <span>25%</span>
                </div>
              </div>
            </section>

            {/* Live Result Panel */}
            <aside className="sim-result-panel flex-col gap-5">
              <div className="card card-forest">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-xs" style={{ color: 'rgba(255,255,255,0.75)' }}>
                    {t('simulator.resultLabel')}
                  </div>
                  <ListenButton
                    id="sim-result"
                    text={t('simulator.resultSpeech', {
                      net: formatCurrency(simResult.netProceeds),
                      diff: formatSignedCurrency(diffNet),
                    })}
                    onDark
                    compact
                  />
                </div>
                <div
                  className="font-bold tabular-nums mt-1"
                  style={{ fontSize: 'clamp(2rem, 3.8vw, 2.75rem)', color: '#FFFFFF', lineHeight: 1.1 }}
                >
                  {formatCurrency(simResult.netProceeds)}
                </div>

                <div className="flex items-center gap-3 flex-wrap mt-3">
                  <span
                    className={`delta-pill ${
                      diffNet > 0 ? 'positive' : diffNet < 0 ? 'negative' : 'neutral'
                    }`}
                  >
                    {diffNet > 0 ? (
                      <TrendingUp size={15} />
                    ) : diffNet < 0 ? (
                      <TrendingDown size={15} />
                    ) : (
                      <Minus size={15} />
                    )}
                    {t('simulator.vsBaseline', { diff: formatSignedCurrency(diffNet) })}
                  </span>
                  <span className="text-xs" style={{ color: 'rgba(255,255,255,0.82)' }}>
                    {t('simulator.netPerQtl', { amount: formatCurrency(simResult.netPerQuintal) })}
                  </span>
                </div>

                <div
                  className="mt-5 pt-4"
                  style={{ borderTop: '1px solid rgba(255,255,255,0.18)', fontSize: 'var(--text-sm)' }}
                >
                  <div className="flex justify-between mb-1">
                    <span style={{ color: 'rgba(255,255,255,0.76)' }}>{t('simulator.baselineNet')}</span>
                    <span className="tabular-nums font-semibold">{formatCurrency(baselineResult.netProceeds)}</span>
                  </div>
                  <div className="flex justify-between mb-1">
                    <span style={{ color: 'rgba(255,255,255,0.76)' }}>{t('simulator.grossValue')}</span>
                    <span className="tabular-nums font-semibold">{formatCurrency(simResult.grossRevenue)}</span>
                  </div>
                  <div className="flex justify-between mb-1">
                    <span style={{ color: 'rgba(255,255,255,0.76)' }}>{t('simulator.totalDeductions')}</span>
                    <span className="tabular-nums font-semibold">-{formatCurrency(simResult.totalExpenses)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span style={{ color: 'rgba(255,255,255,0.76)' }}>{t('simulator.retainedShare')}</span>
                    <span className="tabular-nums font-semibold">{simResult.profitMarginPct}%</span>
                  </div>
                </div>
              </div>

              <div className="card">
                <h3 className="card-title mb-3">{t('simulator.visualTitle')}</h3>
                <RevenueBreakdownChart breakdown={simResult} height={220} />
                <div className="flex items-center justify-between gap-2 flex-wrap mt-4 pt-4" style={{ borderTop: '1px solid var(--color-border)' }}>
                  <button type="button" className="btn btn-subtle btn-sm" onClick={handleReset}>
                    <RotateCcw size={14} /> {t('common.reset')}
                  </button>
                  <Link to="/recommendation" className="btn btn-primary btn-sm">
                    {t('simulator.backToRec')} <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </div>
    </div>
  );
}
