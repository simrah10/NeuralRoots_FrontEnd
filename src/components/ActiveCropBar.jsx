import { Link } from 'react-router-dom';
import { Edit3 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../context/I18nContext';
import { formatQuantity } from '../utils/formatters';

export default function ActiveCropBar() {
  const { cropInput, activeCrop } = useApp();
  const { t } = useI18n();
  const storageId = cropInput.storageAvailability || 'basic';
  const storageKey = `storage.${storageId}.label`;
  const storageTranslated = t(storageKey);
  const storageLabel = storageTranslated !== storageKey ? storageTranslated : t('activeCropBar.basicFallback');

  return (
    <div className="active-crop-bar">
      <div className="active-crop-chips">
        <span className="badge badge-forest">{t('activeCropBar.badge')}</span>
        <span className="active-crop-chip">
          <strong>{activeCrop.name}</strong> ({formatQuantity(cropInput.quantity, cropInput.unit, t)})
        </span>
        <span className="active-crop-chip">
          {t('activeCropBar.grade')} <strong>{cropInput.qualityGrade}</strong>
        </span>
        <span className="active-crop-chip">
          {t('activeCropBar.from')} <strong>{cropInput.location}</strong>
        </span>
        <span className="active-crop-chip">
          {t('activeCropBar.maxWait')} <strong>{t('common.days', { count: cropInput.maxWaitDays })}</strong>
        </span>
        <span className="active-crop-chip">
          {t('activeCropBar.storage')} <strong>{storageLabel.split('/')[0].trim()}</strong>
        </span>
      </div>
      <Link to="/crop-details" className="btn btn-outline">
        <Edit3 size={16} /> {t('activeCropBar.editDetails')}
      </Link>
    </div>
  );
}
