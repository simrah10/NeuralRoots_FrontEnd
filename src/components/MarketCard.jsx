import { Link } from 'react-router-dom';
import { Award, MapPin, Clock, ArrowRight, CheckCircle2 } from 'lucide-react';
import Tooltip from './Tooltip';
import { TERM_EXPLANATIONS } from '../utils/calculations';
import { formatCurrency } from '../utils/formatters';

export default function MarketCard({ market, isBest, isRunnerUp }) {
  const rankClass = isBest ? 'rank-1' : isRunnerUp ? 'rank-2' : '';

  return (
    <article className={`market-card ${rankClass}`}>
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <div className="flex items-center gap-2 flex-wrap mb-2">
            {isBest && (
              <span className="badge badge-forest">
                <Award size={13} /> Best Choice
              </span>
            )}
            {isRunnerUp && (
              <span className="badge badge-gold">
                <Award size={13} /> 2nd Best
              </span>
            )}
            <span className="badge badge-neutral">{market.type}</span>
          </div>
          <h3 style={{ fontSize: 'var(--text-xl)' }}>{market.name}</h3>
          <div className="flex items-center gap-4 text-sm text-muted mt-1 flex-wrap">
            <span className="flex items-center gap-1">
              <MapPin size={14} className="text-emerald" />
              {market.location} • <strong>{market.distanceKm} km away</strong>
            </span>
            <span className="flex items-center gap-1">
              <Clock size={14} className="text-emerald" />
              Payment: {market.paymentSpeed}
            </span>
          </div>
        </div>

        <div className="text-right" style={{ minWidth: 130 }}>
          <div className="text-xs text-light">Sample market price</div>
          <div className="font-bold text-forest tabular-nums" style={{ fontSize: 'var(--text-xl)' }}>
            {formatCurrency(market.pricePerQuintal)}
            <span className="text-xs text-light font-semibold"> / qtl</span>
          </div>
          <div className="text-xs text-muted">≈ ₹{market.pricePerKg} per kg</div>
        </div>
      </div>

      <div className="market-net-box">
        <div>
          <div className="net-label flex items-center gap-1">
            Money You Take Home (Est.)
            <Tooltip text={TERM_EXPLANATIONS.netProceeds} label="Explain take-home earnings" />
          </div>
          <div className="net-amount tabular-nums">{formatCurrency(market.netProceeds)}</div>
        </div>
        <div className="text-right">
          <div className="net-sub tabular-nums">
            {formatCurrency(market.netPerQuintal)} per quintal left
          </div>
          <div className="net-label">
            Total costs: {formatCurrency(market.totalExpenses)} ({market.expenseRatioPct}%)
          </div>
        </div>
      </div>

      <div className="expense-grid">
        <div className="expense-item">
          <span className="expense-item-label">
            Total sale value
            <Tooltip text={TERM_EXPLANATIONS.grossRevenue} />
          </span>
          <span className="expense-item-val tabular-nums text-emerald">
            {formatCurrency(market.grossRevenue)}
          </span>
        </div>
        <div className="expense-item">
          <span className="expense-item-label">
            Travel cost
            <Tooltip text={TERM_EXPLANATIONS.transportCost} />
          </span>
          <span className="expense-item-val tabular-nums">
            -{formatCurrency(market.transportCost)}
          </span>
        </div>
        <div className="expense-item">
          <span className="expense-item-label">
            Loading &amp; unloading
            <Tooltip text={TERM_EXPLANATIONS.loadingCost} />
          </span>
          <span className="expense-item-val tabular-nums">
            -{formatCurrency(market.loadingCost)}
          </span>
        </div>
        <div className="expense-item">
          <span className="expense-item-label">
            Market charges ({(market.marketFeeRate * 100).toFixed(1)}%)
            <Tooltip text={TERM_EXPLANATIONS.marketFees} />
          </span>
          <span className="expense-item-val tabular-nums">
            -{formatCurrency(market.marketFees)}
          </span>
        </div>
        <div className="expense-item">
          <span className="expense-item-label">
            Storage cost ({market.waitDays} days)
            <Tooltip text={TERM_EXPLANATIONS.storageCost} />
          </span>
          <span className="expense-item-val tabular-nums">
            {market.storageCost > 0 ? `-${formatCurrency(market.storageCost)}` : '₹0'}
          </span>
        </div>
        <div className="expense-item">
          <span className="expense-item-label">
            Possible crop loss ({market.spoilagePct}%)
            <Tooltip text={TERM_EXPLANATIONS.spoilageLoss} />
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

        <Link
          to={isBest ? '/recommendation' : '/simulator'}
          className={`btn ${isBest ? 'btn-primary' : 'btn-subtle'}`}
        >
          {isBest ? 'See My Recommendation' : 'Try Different Prices'}
          <ArrowRight size={16} />
        </Link>
      </div>
    </article>
  );
}
