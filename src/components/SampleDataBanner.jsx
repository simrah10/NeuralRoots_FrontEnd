import { Info } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function SampleDataBanner({ compact = false }) {
  const { backendOnline, geminiConfigured } = useApp();

  return (
    <div className="sample-banner" role="note" aria-label="Sample data notice">
      <div className="container sample-banner-inner">
        <Info size={14} />
        <span>
          <strong>
            {backendOnline
              ? geminiConfigured
                ? 'Backend & Gemini Connected:'
                : 'Backend Connected (Demo Prices):'
              : 'Offline Demo Mode:'}
          </strong>{' '}
          {compact
            ? 'Displayed prices and forecasts are sample estimates—not live market prices.'
            : 'All market prices, fees, and future trends shown in this prototype are realistic sample data and estimates, not live mandi prices or guaranteed returns.'}
        </span>
      </div>
    </div>
  );
}
