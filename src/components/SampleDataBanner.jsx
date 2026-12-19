import { Info } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../context/I18nContext';

export default function SampleDataBanner({ compact = false }) {
  const { backendOnline, geminiConfigured } = useApp();
  const { t } = useI18n();

  return (
    <div className="sample-banner" role="note" aria-label={t('banner.aria')}>
      <div className="container sample-banner-inner">
        <Info size={14} />
        <span>
          <strong>
            {backendOnline
              ? geminiConfigured
                ? t('banner.connectedWithGemini')
                : t('banner.connectedDemo')
              : t('banner.offlineDemo')}
          </strong>{' '}
          {compact ? t('banner.compact') : t('banner.full')}
        </span>
      </div>
    </div>
  );
}
