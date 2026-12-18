import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, LayoutGrid, Table as TableIcon, Award, ArrowUpDown } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MARKET_TYPES } from '../data/marketsData';
import { compareAllMarkets } from '../utils/calculations';
import { formatCurrency } from '../utils/formatters';
import JourneySteps from '../components/JourneySteps';
import ActiveCropBar from '../components/ActiveCropBar';
import SampleDataBanner from '../components/SampleDataBanner';
import MarketCard from '../components/MarketCard';
import { EmptyState } from '../components/EmptyState';

export default function MarketComparisonPage() {
  const { cropInput, activeCrop } = useApp();
  const [sortBy, setSortBy] = useState('netProceeds'); // netProceeds | pricePerQuintal | distanceKm
  const [selectedType, setSelectedType] = useState('All');
  const [viewMode, setViewMode] = useState('cards'); // cards | table
  const [previewWaitDays, setPreviewWaitDays] = useState(0);

  const calculatedMarkets = useMemo(
    () => compareAllMarkets(cropInput, previewWaitDays),
    [cropInput, previewWaitDays]
  );

  const bestId = calculatedMarkets[0]?.id;
  const runnerUpId = calculatedMarkets[1]?.id;

  const filteredAndSorted = useMemo(() => {
    const filtered =
      selectedType === 'All'
        ? calculatedMarkets
        : calculatedMarkets.filter((m) => m.type === selectedType);

    return [...filtered].sort((a, b) => {
      if (sortBy === 'distanceKm') return a.distanceKm - b.distanceKm;
      if (sortBy === 'pricePerQuintal') return b.pricePerQuintal - a.pricePerQuintal;
      return b.netProceeds - a.netProceeds;
    });
  }, [calculatedMarkets, selectedType, sortBy]);

  return (
    <div>
      <SampleDataBanner compact />
      <div className="page-wrapper">
        <div className="container">
          <div className="breadcrumb">
            <Link to="/">Home</Link> / <Link to="/crop-details">Crop Details</Link> / <span>Market Comparison</span>
          </div>

          <JourneySteps activeStep={2} />

          <div className="page-header">
            <div>
              <h1>Compare Nearby Markets for {activeCrop.name}</h1>
              <p>
                Every market below shows its sample selling price, total selling expenses, and estimated take-home proceeds. Ranked automatically to highlight your best option.
              </p>
            </div>
            <Link to="/recommendation" className="btn btn-primary">
              View Full Recommendation
              <ArrowRight size={16} />
            </Link>
          </div>

          <ActiveCropBar />

          {/* Controls Bar: Filter + Sort + Wait Preview + View Toggle */}
          <div className="controls-bar">
            <div className="filter-pills" role="group" aria-label="Filter markets by type">
              {MARKET_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  className={`filter-pill${selectedType === type ? ' active' : ''}`}
                  onClick={() => setSelectedType(type)}
                >
                  {type}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <ArrowUpDown size={15} className="text-forest" />
                <label htmlFor="sort-markets" className="text-xs font-semibold text-muted">
                  Sort by:
                </label>
                <select
                  id="sort-markets"
                  className="form-control"
                  style={{ width: 'auto', minHeight: 38, padding: '0.35rem 0.7rem', fontSize: 'var(--text-sm)' }}
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                >
                  <option value="netProceeds">Estimated Net Proceeds (High → Low)</option>
                  <option value="pricePerQuintal">Sample Selling Price (High → Low)</option>
                  <option value="distanceKm">Distance (Nearest First)</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="wait-days-preview" className="text-xs font-semibold text-muted">
                  Holding days:
                </label>
                <select
                  id="wait-days-preview"
                  className="form-control"
                  style={{ width: 'auto', minHeight: 38, padding: '0.35rem 0.7rem', fontSize: 'var(--text-sm)' }}
                  value={previewWaitDays}
                  onChange={(e) => setPreviewWaitDays(Number(e.target.value))}
                >
                  <option value={0}>0 days (Sell Now)</option>
                  <option value={3}>3 days storage</option>
                  <option value={7}>7 days storage</option>
                  <option value={14}>14 days storage</option>
                </select>
              </div>

              <div className="flex items-center gap-1" style={{ border: '1px solid var(--color-border-strong)', borderRadius: 8, padding: 3 }}>
                <button
                  type="button"
                  className={`btn btn-sm${viewMode === 'cards' ? ' btn-primary' : ' btn-ghost'}`}
                  style={{ padding: '0.3rem 0.6rem' }}
                  onClick={() => setViewMode('cards')}
                  aria-label="Card view"
                >
                  <LayoutGrid size={15} />
                </button>
                <button
                  type="button"
                  className={`btn btn-sm${viewMode === 'table' ? ' btn-primary' : ' btn-ghost'}`}
                  style={{ padding: '0.3rem 0.6rem' }}
                  onClick={() => setViewMode('table')}
                  aria-label="Table view"
                >
                  <TableIcon size={15} />
                </button>
              </div>
            </div>
          </div>

          {previewWaitDays > 0 && (
            <div className="card card-sage mb-6" style={{ padding: 'var(--space-3) var(--space-5)' }}>
              <p className="text-sm text-forest">
                <strong>Showing storage &amp; spoilage impact for {previewWaitDays} waiting days</strong> at today&rsquo;s sample price. Visit the{' '}
                <Link to="/recommendation" style={{ textDecoration: 'underline', fontWeight: 600 }}>
                  Selling Recommendation
                </Link>{' '}
                page to compare estimated future prices as well.
              </p>
            </div>
          )}

          {filteredAndSorted.length === 0 ? (
            <EmptyState
              title="No markets match this filter"
              description="Try switching back to 'All' market types to compare every nearby option."
              actionLabel="Show All Markets"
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
                    <th>Market</th>
                    <th>Distance</th>
                    <th>Sample Price/qtl</th>
                    <th>Transport</th>
                    <th>Load &amp; Fees</th>
                    <th>Storage &amp; Loss</th>
                    <th>Est. Net Proceeds</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAndSorted.map((m) => {
                    const isBest = m.id === bestId;
                    const isRunner = m.id === runnerUpId;
                    return (
                      <tr key={m.id} className={isBest ? 'row-best' : ''}>
                        <td>
                          <div className="font-semibold text-forest">{m.name}</div>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-xs text-light">{m.type}</span>
                            {isBest && (
                              <span className="badge badge-forest" style={{ padding: '0.1rem 0.5rem' }}>
                                <Award size={11} /> Best
                              </span>
                            )}
                            {isRunner && (
                              <span className="badge badge-gold" style={{ padding: '0.1rem 0.5rem' }}>
                                Runner-Up
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="tabular-nums">{m.distanceKm} km</td>
                        <td className="tabular-nums font-semibold">{formatCurrency(m.pricePerQuintal)}</td>
                        <td className="tabular-nums">-{formatCurrency(m.transportCost)}</td>
                        <td className="tabular-nums">-{formatCurrency(m.loadingCost + m.marketFees)}</td>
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
              <h3 style={{ fontSize: 'var(--text-lg)' }}>Want to know whether to Sell Now or Wait?</h3>
              <p className="text-sm">
                See our complete recommendation with price trend, waiting risks, and a clear explanation.
              </p>
            </div>
            <Link to="/recommendation" className="btn btn-primary">
              Go to Recommendation
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
