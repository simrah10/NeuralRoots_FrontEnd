import { useState, useMemo, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { RotateCcw, TrendingUp, TrendingDown, Minus, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { calculateSimulation, TERM_EXPLANATIONS } from '../utils/calculations';
import { formatCurrency, formatSignedCurrency } from '../utils/formatters';
import { api } from '../services/api';
import JourneySteps from '../components/JourneySteps';
import SampleDataBanner from '../components/SampleDataBanner';
import RevenueBreakdownChart from '../components/RevenueBreakdownChart';
import Tooltip from '../components/Tooltip';

export default function SimulatorPage() {
  const { activeCrop, bestMarket, backendOnline } = useApp();

  const baseline = useMemo(
    () => ({
      pricePerQuintal: bestMarket?.pricePerQuintal || activeCrop.referencePricePerQuintal,
      quantityQuintals: bestMarket?.quantityQuintals || 35,
      transportCost: bestMarket?.transportCost || 2200,
      storageCost: 0,
      spoilagePct: bestMarket?.spoilagePct || 0.5,
      loadingPerQuintal: bestMarket?.loadingPerQuintal || 38,
      marketFeeRate: bestMarket?.marketFeeRate || 0.02,
    }),
    [bestMarket, activeCrop]
  );

  const [sim, setSim] = useState(baseline);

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
          }
        })
        .catch(() => {
          if (!cancelled) setApiSimResult(null);
        });
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [backendOnline, sim, baseline, activeCrop?.id, bestMarket?.id]);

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

  return (
    <div>
      <SampleDataBanner compact />
      <div className="page-wrapper">
        <div className="container">
          <div className="breadcrumb">
            <Link to="/">Home</Link> / <Link to="/recommendation">Recommendation</Link> / <span>What-If Simulator</span>
          </div>

          <JourneySteps activeStep={4} />

          <div className="page-header">
            <div>
              <h1>What-If Earnings Simulator</h1>
              <p>
                Explore how changes in selling price, quantity, transport, storage, or spoilage affect your take-home earnings at <strong>{bestMarket?.name || 'the top market'}</strong> ({activeCrop.name}).
              </p>
            </div>
            <button type="button" className="btn btn-outline" onClick={handleReset}>
              <RotateCcw size={16} /> Reset to Baseline
            </button>
          </div>

          <div className="simulator-layout">
            {/* Controls Panel */}
            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Adjust Scenario Inputs</h2>
                  <p className="card-subtitle">Move sliders or type numbers — results update instantly</p>
                </div>
                <span className="badge badge-emerald">Interactive</span>
              </div>

              {/* Selling Price */}
              <div className="sim-control-row">
                <div className="sim-control-header">
                  <label htmlFor="sim-price" className="form-label">
                    Selling Price (₹ / quintal)
                    <Tooltip text="Test what happens if market prices drop or rise from the sample baseline." />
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
                  aria-label="Selling price slider"
                  value={Math.min(priceMax, Math.max(priceMin, sim.pricePerQuintal))}
                  onChange={(e) => update('pricePerQuintal', e.target.value)}
                />
                <div className="flex justify-between text-xs text-light mt-1">
                  <span>{formatCurrency(priceMin)}</span>
                  <span>Baseline: {formatCurrency(baseline.pricePerQuintal)}</span>
                  <span>{formatCurrency(priceMax)}</span>
                </div>
              </div>

              {/* Crop Quantity */}
              <div className="sim-control-row">
                <div className="sim-control-header">
                  <label htmlFor="sim-qty" className="form-label">
                    Crop Quantity (quintals)
                    <Tooltip text="1 quintal = 100 kg. Higher loads increase total sale value and loading costs." />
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
                  aria-label="Crop quantity slider"
                  value={Math.min(qtyMax, Math.max(1, sim.quantityQuintals))}
                  onChange={(e) => update('quantityQuintals', e.target.value)}
                />
                <div className="flex justify-between text-xs text-light mt-1">
                  <span>1 qtl</span>
                  <span>Baseline: {baseline.quantityQuintals.toFixed(1)} qtl</span>
                  <span>{qtyMax} qtl</span>
                </div>
              </div>

              {/* Transportation Cost */}
              <div className="sim-control-row">
                <div className="sim-control-header">
                  <label htmlFor="sim-transport" className="form-label">
                    Transportation Expenses (₹)
                    <Tooltip text={TERM_EXPLANATIONS.transportCost} />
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
                  aria-label="Transportation expense slider"
                  value={Math.min(transportMax, Math.max(0, sim.transportCost))}
                  onChange={(e) => update('transportCost', e.target.value)}
                />
                <div className="flex justify-between text-xs text-light mt-1">
                  <span>₹0</span>
                  <span>Baseline: {formatCurrency(baseline.transportCost)}</span>
                  <span>{formatCurrency(transportMax)}</span>
                </div>
              </div>

              {/* Storage Cost */}
              <div className="sim-control-row">
                <div className="sim-control-header">
                  <label htmlFor="sim-storage" className="form-label">
                    Storage Expenses (₹)
                    <Tooltip text={TERM_EXPLANATIONS.storageCost} />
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
                  aria-label="Storage expense slider"
                  value={Math.min(12000, Math.max(0, sim.storageCost))}
                  onChange={(e) => update('storageCost', e.target.value)}
                />
                <div className="flex justify-between text-xs text-light mt-1">
                  <span>₹0 (No wait)</span>
                  <span>₹6,000</span>
                  <span>₹12,000</span>
                </div>
              </div>

              {/* Expected Spoilage */}
              <div className="sim-control-row">
                <div className="sim-control-header">
                  <label htmlFor="sim-spoilage" className="form-label">
                    Expected Spoilage (%)
                    <Tooltip text={TERM_EXPLANATIONS.spoilageLoss} />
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
                  aria-label="Expected spoilage percentage slider"
                  value={Math.min(25, Math.max(0, sim.spoilagePct))}
                  onChange={(e) => update('spoilagePct', e.target.value)}
                />
                <div className="flex justify-between text-xs text-light mt-1">
                  <span>0% (No loss)</span>
                  <span>12.5%</span>
                  <span>25%</span>
                </div>
              </div>
            </section>

            {/* Live Result Panel */}
            <aside className="sim-result-panel flex-col gap-5">
              <div className="card card-forest">
                <div className="text-xs" style={{ color: 'rgba(255,255,255,0.75)' }}>
                  Simulated Estimated Net Proceeds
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
                    {formatSignedCurrency(diffNet)} vs baseline
                  </span>
                  <span className="text-xs" style={{ color: 'rgba(255,255,255,0.82)' }}>
                    {formatCurrency(simResult.netPerQuintal)} / quintal net
                  </span>
                </div>

                <div
                  className="mt-5 pt-4"
                  style={{ borderTop: '1px solid rgba(255,255,255,0.18)', fontSize: 'var(--text-sm)' }}
                >
                  <div className="flex justify-between mb-1">
                    <span style={{ color: 'rgba(255,255,255,0.76)' }}>Baseline Net Proceeds</span>
                    <span className="tabular-nums font-semibold">{formatCurrency(baselineResult.netProceeds)}</span>
                  </div>
                  <div className="flex justify-between mb-1">
                    <span style={{ color: 'rgba(255,255,255,0.76)' }}>Gross Sale Value</span>
                    <span className="tabular-nums font-semibold">{formatCurrency(simResult.grossRevenue)}</span>
                  </div>
                  <div className="flex justify-between mb-1">
                    <span style={{ color: 'rgba(255,255,255,0.76)' }}>Total Deductions</span>
                    <span className="tabular-nums font-semibold">-{formatCurrency(simResult.totalExpenses)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span style={{ color: 'rgba(255,255,255,0.76)' }}>Net Retained Share</span>
                    <span className="tabular-nums font-semibold">{simResult.profitMarginPct}%</span>
                  </div>
                </div>
              </div>

              <div className="card">
                <h3 className="card-title mb-3">Visual Scenario Breakdown</h3>
                <RevenueBreakdownChart breakdown={simResult} height={220} />
                <div className="flex items-center justify-between gap-2 mt-4 pt-4" style={{ borderTop: '1px solid var(--color-border)' }}>
                  <button type="button" className="btn btn-subtle btn-sm" onClick={handleReset}>
                    <RotateCcw size={14} /> Reset
                  </button>
                  <Link to="/recommendation" className="btn btn-primary btn-sm">
                    Back to Recommendation <ArrowRight size={14} />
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
