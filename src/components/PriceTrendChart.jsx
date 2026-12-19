import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import { formatCurrency } from '../utils/formatters';
import { useI18n } from '../context/I18nContext';

function CustomTooltip({ active, payload, label, t }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  const isEstimate = point.type === 'estimate';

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
      <div style={{ fontWeight: 700, color: '#26332C', marginBottom: 2 }}>{label}</div>
      <div style={{ color: '#174D36', fontWeight: 600 }}>
        {formatCurrency(point.price)} {t('charts.perQuintal')}
      </div>
      <div style={{ color: isEstimate ? '#8C6419' : '#526158', fontSize: '0.72rem', marginTop: 2 }}>
        {isEstimate ? t('charts.projectedEstimate') : t('charts.sampleHistorical')}
      </div>
    </div>
  );
}

export default function PriceTrendChart({ data, height = 270, cropName = 'Crop' }) {
  const { t } = useI18n();
  if (!data || data.length === 0) return null;

  const prices = data.map((d) => d.price);
  const minVal = Math.floor((Math.min(...prices) - 80) / 50) * 50;
  const maxVal = Math.ceil((Math.max(...prices) + 80) / 50) * 50;

  return (
    <div style={{ width: '100%', height }} aria-label={t('charts.priceTrendAria', { crop: cropName })}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="priceFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#258653" stopOpacity={0.22} />
              <stop offset="95%" stopColor="#DCEBDD" stopOpacity={0.04} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#E8ECE8" vertical={false} />
          <XAxis
            dataKey="day"
            tick={{ fontSize: 12, fill: '#526158' }}
            axisLine={{ stroke: '#E8ECE8' }}
            tickLine={false}
          />
          <YAxis
            domain={[minVal, maxVal]}
            tick={{ fontSize: 12, fill: '#526158' }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(v) => `₹${v}`}
            width={62}
          />
          <Tooltip content={<CustomTooltip t={t} />} />
          <ReferenceLine
            x="Today"
            stroke="#D9A441"
            strokeDasharray="4 4"
            strokeWidth={1.5}
            label={{ value: t('charts.today'), position: 'top', fill: '#8C6419', fontSize: 11, fontWeight: 600 }}
          />
          <Area
            type="monotone"
            dataKey="price"
            stroke="#174D36"
            strokeWidth={2.5}
            fill="url(#priceFill)"
            dot={{ r: 4, fill: '#174D36', stroke: '#FFFFFF', strokeWidth: 2 }}
            activeDot={{ r: 6, fill: '#D9A441', stroke: '#174D36', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
