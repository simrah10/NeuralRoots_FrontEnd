import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import { formatCurrency } from '../utils/formatters';
import { useI18n } from '../context/I18nContext';

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div
      style={{
        background: '#FFFFFF',
        border: '1px solid #CDD6CE',
        borderRadius: 10,
        padding: '0.6rem 0.85rem',
        boxShadow: '0 8px 20px rgba(23,77,54,0.12)',
        fontSize: '0.82rem',
      }}
    >
      <div style={{ fontWeight: 700, color: '#26332C' }}>{item.label}</div>
      <div style={{ color: item.color, fontWeight: 700 }}>{formatCurrency(item.value)}</div>
    </div>
  );
}

export default function RevenueBreakdownChart({ breakdown, height = 240 }) {
  const { t } = useI18n();
  if (!breakdown) return null;

  const chartData = [
    { label: t('charts.grossSale'), value: breakdown.grossRevenue, color: '#258653' },
    ...(typeof breakdown.transportCost === 'number' && Number.isFinite(breakdown.transportCost)
      ? [{ label: t('charts.transport'), value: breakdown.transportCost, color: '#D9A441' }]
      : []),
    {
      label: t('charts.loadAndFees'),
      value:
        (Number(breakdown.loadingCost) || 0) +
        (Number(breakdown.unloadingCost) || 0) +
        (Number(breakdown.marketFees) || 0),
      color: '#B58932',
    },
    { label: t('charts.storeAndLoss'), value: breakdown.storageCost + breakdown.spoilageLoss, color: '#A63A3A' },
    { label: t('charts.netProceeds'), value: Math.max(0, breakdown.netProceeds), color: '#174D36' },
  ];

  return (
    <div style={{ width: '100%', height }} aria-label={t('charts.revenueAria')}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E8ECE8" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: '#526158' }}
            axisLine={{ stroke: '#E8ECE8' }}
            tickLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: '#526158' }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => (v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`)}
            width={52}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(220,235,221,0.35)' }} />
          <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={54}>
            {chartData.map((entry, idx) => (
              <Cell key={idx} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
