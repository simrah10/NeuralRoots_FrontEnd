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
import { formatCurrency, formatQuantity, formatSignedCurrency } from '../utils/formatters';
import { TERM_EXPLANATIONS } from '../utils/calculations';
import JourneySteps from '../components/JourneySteps';
import ActiveCropBar from '../components/ActiveCropBar';
import SampleDataBanner from '../components/SampleDataBanner';
import PriceTrendChart from '../components/PriceTrendChart';
import RevenueBreakdownChart from '../components/RevenueBreakdownChart';
import GeminiAdvisorCard from '../components/GeminiAdvisorCard';
import Tooltip from '../components/Tooltip';
import { EmptyState } from '../components/EmptyState';

export default function RecommendationPage() {
  const { cropInput, activeCrop, bestMarket, runnerUpMarket, sellDecision } = useApp();

  if (!bestMarket || !sellDecision) {
    return (
      <div className="page-wrapper">
        <div className="container">
          <EmptyState
            title="No recommendation available yet"
            description="Please enter your crop details first so we can calculate your best market and timing option."
            actionLabel="Enter Crop Details"
            actionTo="/crop-details"
          />
        </div>
      </div>
    );
  }

  const isWaitRecommended = sellDecision.action === 'wait';
  const netGainOverRunnerUp = runnerUpMarket ? bestMarket.netProceeds - runnerUpMarket.netProceeds : 0;

  return (
    <div>
      <SampleDataBanner />
      <div className="page-wrapper">
        <div className="container">
          <div className="breadcrumb">
            <Link to="/">Home</Link> / <Link to="/compare">Compare Markets</Link> / <span>Selling Recommendation</span>
          </div>

          <JourneySteps activeStep={3} />

          <div className="page-header">
            <div>
              <h1>My Best Selling Option</h1>
              <p>
                Simple recommendation for your <strong>{activeCrop.name}</strong> ({formatQuantity(cropInput.quantity, cropInput.unit)}, Grade {cropInput.qualityGrade}) based on sample market prices.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Link to="/compare" className="btn btn-outline">
                <ArrowLeft size={16} /> Compare Markets
              </Link>
              <Link to="/assistant" className="btn btn-subtle">
                Ask AI Assistant
              </Link>
              <Link to="/simulator" className="btn btn-primary">
                <Sliders size={16} /> Try Different Prices
              </Link>
            </div>
          </div>

          <ActiveCropBar />

          {/* 1, 2, 3, 4: Hero Best Market + Recommended Timing */}
          <div className="rec-hero-grid">
            <section className="rec-primary-card">
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-3">
                  <span className="badge badge-gold-solid">
                    <Award size={13} /> #1 Best Market to Sell At
                  </span>
                  <span className="badge" style={{ backgroundColor: 'rgba(255,255,255,0.16)', color: '#FFFFFF' }}>
                    Sample Data Estimate
                  </span>
                </div>
                <h2 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.15rem)' }}>{bestMarket.name}</h2>
                <p className="flex items-center gap-2 text-sm mt-1">
                  <MapPin size={15} /> {bestMarket.location} • {bestMarket.distanceKm} km from {cropInput.location}
                </p>

                <div className="mt-6">
                  <div className="rec-stat-label flex items-center gap-1">
                    Money You Take Home (Sell Now)
                    <Tooltip text={TERM_EXPLANATIONS.netProceeds} />
                  </div>
                  <div className="rec-big-number tabular-nums">
                    {formatCurrency(bestMarket.netProceeds)}
                  </div>
                  {runnerUpMarket && (
                    <p className="text-sm mt-2" style={{ color: '#DCEBDD' }}>
                      Estimated <strong>{formatCurrency(netGainOverRunnerUp)} more</strong> than Runner-Up ({runnerUpMarket.name}) after expenses.
                    </p>
                  )}
                </div>
              </div>

              <div className="rec-stats-strip">
                <div>
                  <div className="rec-stat-label">Sample Price</div>
                  <div className="rec-stat-value tabular-nums">{formatCurrency(bestMarket.pricePerQuintal)}/qtl</div>
                </div>
                <div>
                  <div className="rec-stat-label">Total Costs</div>
                  <div className="rec-stat-value tabular-nums">-{formatCurrency(bestMarket.totalExpenses)}</div>
                </div>
                <div>
                  <div className="rec-stat-label">Left per Quintal</div>
                  <div className="rec-stat-value tabular-nums">{formatCurrency(bestMarket.netPerQuintal)}/qtl</div>
                </div>
              </div>
            </section>

            {/* Recommended Selling Time Card */}
            <aside className="rec-timing-card">
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <span className="badge badge-gold">
                    <Clock size={13} /> Recommended Selling Time
                  </span>
                </div>
                <h2 style={{ color: 'var(--color-forest)', fontSize: 'var(--text-2xl)' }}>
                  {sellDecision.headline}
                </h2>
                <p className="text-sm mt-3">{sellDecision.reason}</p>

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
                    <Info size={13} /> Price Estimates Notice
                  </div>
                  <p className="text-xs text-muted mt-1">
                    Future prices are illustrative estimates—never guaranteed. Confirm real mandi rates locally before deciding to store your produce.
                  </p>
                </div>
              </div>

              {runnerUpMarket && (
                <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: 'var(--space-4)' }}>
                  <div className="text-xs text-light font-semibold" style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    #2 Second-Best Market (Runner-Up)
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-1">
                    <div>
                      <div className="font-semibold text-charcoal">{runnerUpMarket.name}</div>
                      <div className="text-xs text-muted">{runnerUpMarket.distanceKm} km away • {runnerUpMarket.type}</div>
                    </div>
                    <div className="font-bold text-forest tabular-nums" style={{ fontSize: 'var(--text-lg)' }}>
                      {formatCurrency(runnerUpMarket.netProceeds)}
                    </div>
                  </div>
                </div>
              )}
            </aside>
          </div>

          {/* 5: Sell Now vs Wait Comparison */}
          <section className="card mb-6">
            <div className="card-header">
              <div>
                <h2 className="card-title">Sell Now vs. Wait Comparison</h2>
                <p className="card-subtitle">
                  Comparing immediate sale against waiting at {bestMarket.name} (includes storage &amp; spoilage estimates)
                </p>
              </div>
              <span className="badge badge-gold">Estimated Projection</span>
            </div>

            <div className="sell-compare-grid">
              <div className={`sell-option-card${!isWaitRecommended ? ' recommended' : ''}`}>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <h3 style={{ fontSize: 'var(--text-lg)' }}>Option A: Sell Now</h3>
                  {!isWaitRecommended && (
                    <span className="badge badge-forest">
                      <CheckCircle2 size={12} /> Safer Choice
                    </span>
                  )}
                </div>
                <div className="font-bold text-forest tabular-nums" style={{ fontSize: 'var(--text-3xl)' }}>
                  {formatCurrency(sellDecision.sellNow.netProceeds)}
                </div>
                <p className="text-xs text-muted mb-3">Estimated net proceeds today</p>
                <div className="summary-row">
                  <span className="text-muted">Sample Price</span>
                  <span className="font-semibold tabular-nums">{formatCurrency(sellDecision.sellNow.pricePerQuintal)}/qtl</span>
                </div>
                <div className="summary-row">
                  <span className="text-muted">Storage Cost</span>
                  <span className="font-semibold tabular-nums">₹0</span>
                </div>
                <div className="summary-row">
                  <span className="text-muted">Spoilage Est.</span>
                  <span className="font-semibold tabular-nums">
                    -{formatCurrency(sellDecision.sellNow.spoilageLoss)} ({sellDecision.sellNow.spoilagePct}%)
                  </span>
                </div>
                <div className="summary-row">
                  <span className="text-muted">Market Risk</span>
                  <span className="font-semibold text-emerald">Low (locks price today)</span>
                </div>
              </div>

              <div className={`sell-option-card${isWaitRecommended ? ' recommended' : ''}`}>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <h3 style={{ fontSize: 'var(--text-lg)' }}>
                    {sellDecision.waitOption
                      ? `Option B: Wait ~${sellDecision.waitOption.waitDays} Days`
                      : 'Option B: Wait (Not Advised)'}
                  </h3>
                  {isWaitRecommended && (
                    <span className="badge badge-forest">
                      <TrendingUp size={12} /> Potential Upside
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
                        {formatSignedCurrency(sellDecision.estimatedDifference)} est.
                      </span>
                    </div>
                    <p className="text-xs text-muted mb-3">Estimated net proceeds (not guaranteed)</p>
                    <div className="summary-row">
                      <span className="text-muted">Est. Future Price</span>
                      <span className="font-semibold tabular-nums">{formatCurrency(sellDecision.waitOption.pricePerQuintal)}/qtl</span>
                    </div>
                    <div className="summary-row">
                      <span className="text-muted">Storage Cost ({sellDecision.waitOption.waitDays}d)</span>
                      <span className="font-semibold tabular-nums">-{formatCurrency(sellDecision.waitOption.storageCost)}</span>
                    </div>
                    <div className="summary-row">
                      <span className="text-muted">Spoilage Est.</span>
                      <span className="font-semibold tabular-nums">
                        -{formatCurrency(sellDecision.waitOption.spoilageLoss)} ({sellDecision.waitOption.spoilagePct}%)
                      </span>
                    </div>
                    <div className="summary-row">
                      <span className="text-muted">Market Risk</span>
                      <span className="font-semibold text-gold">Moderate–High (price may drop)</span>
                    </div>
                  </>
                ) : (
                  <div className="mt-4">
                    <p className="text-sm text-muted">
                      Waiting is not available or not safe with your current <strong>{cropInput.maxWaitDays}-day limit</strong> and storage setup for {activeCrop.name}. Selling now protects your produce from spoilage.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* 6 & 8: Revenue Breakdown + Price Trend */}
          <div className="grid grid-2 mb-6" style={{ alignItems: 'start' }}>
            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Estimated Price Trend ({activeCrop.name})</h2>
                  <p className="card-subtitle">Sample 14-day history &amp; projected estimate (₹/quintal)</p>
                </div>
              </div>
              <PriceTrendChart data={activeCrop.priceHistory} cropName={activeCrop.name} height={250} />
              <p className="text-xs text-light mt-3">
                Dashed line marks &ldquo;Today&rdquo;. Points to the right are sample estimates—never guaranteed prices.
              </p>
            </section>

            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Revenue &amp; Expense Breakdown</h2>
                  <p className="card-subtitle">Best market ({bestMarket.name}) — Sell Now</p>
                </div>
              </div>
              <RevenueBreakdownChart breakdown={bestMarket} height={250} />
              <div className="divider" />
              <div className="expense-grid">
                <div className="expense-item">
                  <span className="expense-item-label">Gross Revenue</span>
                  <span className="expense-item-val tabular-nums text-emerald">{formatCurrency(bestMarket.grossRevenue)}</span>
                </div>
                <div className="expense-item">
                  <span className="expense-item-label">Transport</span>
                  <span className="expense-item-val tabular-nums">-{formatCurrency(bestMarket.transportCost)}</span>
                </div>
                <div className="expense-item">
                  <span className="expense-item-label">Loading &amp; Mandi Fees</span>
                  <span className="expense-item-val tabular-nums">-{formatCurrency(bestMarket.loadingCost + bestMarket.marketFees)}</span>
                </div>
                <div className="expense-item">
                  <span className="expense-item-label">Net Proceeds</span>
                  <span className="expense-item-val tabular-nums text-forest">{formatCurrency(bestMarket.netProceeds)}</span>
                </div>
              </div>
            </section>
          </div>

          {/* 7 & 8: Why Recommended + Potential Risks */}
          <div className="grid grid-2 mb-6" style={{ alignItems: 'start' }}>
            <section className="card">
              <h2 className="card-title mb-3">Why {bestMarket.name} Was Recommended</h2>
              <div className="flex-col gap-3">
                <div className="tip-card">
                  <CheckCircle2 size={18} className="text-emerald" style={{ flexShrink: 0, marginTop: 2 }} />
                  <p className="text-sm">
                    <strong>Highest Net Take-Home:</strong> Even after deducting transport ({formatCurrency(bestMarket.transportCost)}), loading ({formatCurrency(bestMarket.loadingCost)}), and market fees ({formatCurrency(bestMarket.marketFees)}), it ranks #1 among all 5 sample markets.
                  </p>
                </div>
                <div className="tip-card">
                  <CheckCircle2 size={18} className="text-emerald" style={{ flexShrink: 0, marginTop: 2 }} />
                  <p className="text-sm">
                    <strong>Balanced Distance &amp; Demand:</strong> At {bestMarket.distanceKm} km away with <em>{bestMarket.demandLevel.toLowerCase()}</em> buyer demand, it earns more net money than both the closest local mandi and the farthest terminal market.
                  </p>
                </div>
                <div className="tip-card">
                  <CheckCircle2 size={18} className="text-emerald" style={{ flexShrink: 0, marginTop: 2 }} />
                  <p className="text-sm">
                    <strong>Reliable Payment Window:</strong> Sample payment turnaround is <em>{bestMarket.paymentSpeed}</em>.
                  </p>
                </div>
              </div>
            </section>

            <section className="card">
              <h2 className="card-title mb-3">Potential Risks of Waiting</h2>
              <div className="flex-col gap-3">
                {sellDecision.risks.map((risk, idx) => (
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

          {/* Dedicated Google Gemini API Future Integration Placeholder */}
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
