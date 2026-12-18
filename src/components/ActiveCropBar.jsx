import { Link } from 'react-router-dom';
import { Edit3 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatQuantity } from '../utils/formatters';
import { STORAGE_OPTIONS } from '../data/cropsData';

export default function ActiveCropBar() {
  const { cropInput, activeCrop } = useApp();
  const storageLabel =
    STORAGE_OPTIONS.find((s) => s.id === cropInput.storageAvailability)?.label || 'Basic Storage';

  return (
    <div className="active-crop-bar">
      <div className="active-crop-chips">
        <span className="badge badge-forest">Active Crop</span>
        <span className="active-crop-chip">
          <strong>{activeCrop.name}</strong> ({formatQuantity(cropInput.quantity, cropInput.unit)})
        </span>
        <span className="active-crop-chip">
          Grade: <strong>{cropInput.qualityGrade}</strong>
        </span>
        <span className="active-crop-chip">
          From: <strong>{cropInput.location}</strong>
        </span>
        <span className="active-crop-chip">
          Max Wait: <strong>{cropInput.maxWaitDays} days</strong>
        </span>
        <span className="active-crop-chip">
          Storage: <strong>{storageLabel.split(' ')[0]}</strong>
        </span>
      </div>
      <Link to="/crop-details" className="btn btn-outline btn-sm">
        <Edit3 size={14} /> Edit Details
      </Link>
    </div>
  );
}
