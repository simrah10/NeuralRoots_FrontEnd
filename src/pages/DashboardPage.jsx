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
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CROPS } from '../data/cropsData';
import { FARMING_TIPS } from '../data/tipsAndHistory';
import PriceTrendChart from '../components/PriceTrendChart';
import SampleDataBanner from '../components/SampleDataBanner';
import { EmptyState } from '../components/EmptyState';
import { formatCurrency, formatQuantity } from '../utils/formatters';

export default function DashboardPage() {
  const { recentComparisons, cropInput, activeCrop, loadComparisonFromHistory } = useApp();
  const [chartCropId, setChartCropId] = useState(activeCrop.id);
  const navigate = useNavigate();

  const chartCrop = CROPS.find((c) => c.id === chartCropId) || CROPS[0];

  function handleOpenHistory(entry) {
    loadComparisonFromHistory(entry);
    navigate('/recommendation');
  }

  return (
    <div>
      <SampleDataBanner compact />
      <div className="page-wrapper">
        <div className="container">
          {/* Welcome Banner */}
          <section className="dashboard-welcome">
            <div>
              <span className="badge" style={{ backgroundColor: 'rgba(255,255,255,0.16)', color: '#FFFFFF', marginBottom: '0.75rem' }}>
                Farmer Dashboard
              </span>
              <h1>Welcome back, Farmer</h1>
              <p>
                Plan your next harvest sale with clarity. Your current active location is{' '}
                <strong style={{ color: '#FFFFFF' }}>{cropInput.location}</strong>. Start a new comparison or review recent sample checks below.
              </p>
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <Link
                to="/crop-details"
                className="btn btn-lg"
                style={{ backgroundColor: 'var(--color-gold)', color: 'var(--color-charcoal)' }}
              >
                <PlusCircle size={18} />
                Start New Comparison
              </Link>
              <Link
                to="/compare"
                className="btn btn-lg"
                style={{ backgroundColor: 'rgba(255,255,255,0.14)', color: '#FFFFFF', borderColor: 'rgba(255,255,255,0.3)' }}
              >
                Compare Markets
              </Link>
            </div>
          </section>

          {/* Market Price Overview */}
          <section className="mb-8">
            <div className="flex items-center justify-between gap-4 flex-wrap mb-4">
              <div>
                <h2 style={{ fontSize: 'var(--text-xl)' }}>Market Price Overview</h2>
                <p className="text-sm">Sample rates per quintal — click any crop card to update the trend chart.</p>
              </div>
              <span className="badge badge-gold">Sample Reference Data</span>
            </div>

            <div className="market-ticker-grid">
              {CROPS.slice(0, 4).map((crop) => {
                const isSelected = crop.id === chartCrop.id;
                const isUp = crop.trend7DayPct > 1.2;
                const isDown = crop.trend7DayPct < 0;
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
                    <div className="font-bold text-forest tabular-nums" style={{ fontSize: 'var(--text-2xl)' }}>
                      {formatCurrency(crop.referencePricePerQuintal)}
                      <span className="text-xs text-light font-semibold"> /qtl</span>
                    </div>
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
                      {crop.trend7DayPct >= 0 ? '+' : ''}
                      {crop.trend7DayPct}% (7d sample trend)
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
                  <h2 className="card-title">{chartCrop.name} Price Trend</h2>
                  <p className="card-subtitle">Sample history &amp; estimated next 14 days (₹/quintal)</p>
                </div>
                <select
                  className="form-control"
                  style={{ width: 'auto', minHeight: 38, padding: '0.35rem 0.7rem', fontSize: 'var(--text-sm)' }}
                  value={chartCropId}
                  onChange={(e) => setChartCropId(e.target.value)}
                  aria-label="Select crop for trend chart"
                >
                  {CROPS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <PriceTrendChart data={chartCrop.priceHistory} cropName={chartCrop.name} height={260} />
              <div className="divider" />
              <p className="text-xs text-light">
                Note: Values after &ldquo;Today&rdquo; are sample estimates, never guaranteed future market prices.
              </p>
            </section>

            {/* Recently Viewed Comparisons */}
            <section className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">Recently Viewed Comparisons</h2>
                  <p className="card-subtitle">Click any entry to view its full recommendation</p>
                </div>
                <Link to="/crop-details" className="btn btn-subtle btn-sm">
                  + New
                </Link>
              </div>

              {recentComparisons.length === 0 ? (
                <EmptyState
                  title="No comparisons yet"
                  description="Enter your crop details to compare nearby agricultural markets."
                  actionLabel="Start New Comparison"
                  actionTo="/crop-details"
                />
              ) : (
                <div className="flex-col gap-3">
                  {recentComparisons.slice(0, 4).map((entry) => (
                    <div key={entry.id} className="comparison-history-item">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-forest">{entry.cropName}</span>
                          <span className="text-xs text-muted">
                            {formatQuantity(entry.quantity, entry.unit)} • Grade {entry.qualityGrade}
                          </span>
                          <span className="badge badge-emerald">{entry.recommendation}</span>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-light mt-1 flex-wrap">
                          <span className="flex items-center gap-1">
                            <MapPin size={12} /> {entry.bestMarketName}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock size={12} /> {entry.dateLabel}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <div className="text-xs text-light">Est. Net</div>
                          <div className="font-bold text-forest tabular-nums">
                            {formatCurrency(entry.estimatedNetProceeds)}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => handleOpenHistory(entry)}
                        >
                          Open <ArrowRight size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Helpful Farming Tips */}
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Helpful Selling Tips for Farmers</h2>
                <p className="card-subtitle">Simple practical reminders to protect your earnings at sale time</p>
              </div>
            </div>
            <div className="grid grid-2 gap-4">
              {FARMING_TIPS.map((tip) => (
                <div key={tip.id} className="tip-card">
                  <div className="tip-icon">
                    <Lightbulb size={18} />
                  </div>
                  <div>
                    <h3 style={{ fontSize: 'var(--text-base)' }} className="mb-1">
                      {tip.title}
                    </h3>
                    <p className="text-sm">{tip.description}</p>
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
