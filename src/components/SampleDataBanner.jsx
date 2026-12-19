import { Info } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../context/I18nContext';

export default function SampleDataBanner({ compact = false }) {
  const { backendOnline, actualMarketCount, comparisonDataSourceInfo, mandiSummary } = useApp();
  const { t } = useI18n();

  const showingActual = backendOnline && actualMarketCount > 0;
  const latestDate =
    comparisonDataSourceInfo?.priceDateDisplay ||
    mandiSummary?.latestArrivalDateDisplay ||
    mandiSummary?.latestArrivalDate ||
    '';

  let headline = t('banner.offlineDemo');
  let body = compact ? t('banner.compact') : t('banner.full');

  if (showingActual) {
    headline = t('integration.bannerActual');
    body = t('integration.bannerActualCompact', { date: latestDate || 'AGMARKNET CSV' });
  } else if (backendOnline) {
    headline = t('integration.bannerDemoFallback');
    body = compact
      ? t('integration.bannerDemoFallbackCompact')
      : t('banner.full');
  }

  return (
    <div
      className="sample-banner"
      role="note"
      aria-label={t('banner.aria')}
      style={
        showingActual
          ? { backgroundColor: '#E5F4EC', borderBottomColor: '#B8DFCA', color: '#174D36' }
          : undefined
      }
    >
      <div className="container sample-banner-inner">
        <Info size={14} />
        <span>
          <strong>{headline}</strong> {body}
        </span>
      </div>
    </div>
  );
}
