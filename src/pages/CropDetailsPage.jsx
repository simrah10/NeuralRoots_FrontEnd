import { useState, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowRight, RotateCcw, MapPin, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CROPS, QUALITY_GRADES, STORAGE_OPTIONS, SAMPLE_LOCATIONS, getCropById } from '../data/cropsData';
import { DEFAULT_CROP_FORM } from '../data/tipsAndHistory';
import { validateCropForm } from '../utils/validation';
import { compareAllMarkets, toQuintals } from '../utils/calculations';
import { formatCurrency, formatQuantity } from '../utils/formatters';
import JourneySteps from '../components/JourneySteps';
import SampleDataBanner from '../components/SampleDataBanner';
import VoiceInputStub from '../components/VoiceInputStub';
import { LoadingState } from '../components/EmptyState';

export default function CropDetailsPage() {
  const { cropInput, submitCropComparison } = useApp();
  const [form, setForm] = useState(cropInput);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();

  const selectedCrop = useMemo(() => getCropById(form.cropId), [form.cropId]);

  // Live preview estimate (only when core values are valid)
  const previewResult = useMemo(() => {
    const qtyQ = toQuintals(form.quantity, form.unit);
    if (!qtyQ || qtyQ <= 0) return null;
    const ranked = compareAllMarkets(form, 0);
    return ranked[0] || null;
  }, [form]);

  function updateField(name, value) {
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      if (touched) {
        setErrors(validateCropForm(next));
      }
      return next;
    });
  }

  function handleUnitSwitch(newUnit) {
    if (newUnit === form.unit) return;
    const numeric = Number(form.quantity) || 0;
    const converted =
      newUnit === 'kg'
        ? Math.round(numeric * 100)
        : Number((numeric / 100).toFixed(1));
    setForm((prev) => ({ ...prev, unit: newUnit, quantity: converted || '' }));
  }

  function handleReset() {
    setForm(DEFAULT_CROP_FORM);
    setErrors({});
    setTouched(false);
  }

  function handleSubmit(e) {
    e.preventDefault();
    setTouched(true);
    const validationErrors = validateCropForm(form);
    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    // Short friendly transition so farmers see the comparison being prepared
    setTimeout(() => {
      submitCropComparison({
        ...form,
        quantity: Number(form.quantity),
        maxWaitDays: Number(form.maxWaitDays),
      });
      setIsSubmitting(false);
      navigate('/compare');
    }, 450);
  }

  return (
    <div>
      <SampleDataBanner compact />
      <div className="page-wrapper">
        <div className="container">
          <div className="breadcrumb">
            <Link to="/">Home</Link> / <Link to="/dashboard">Dashboard</Link> / <span>Crop Details</span>
          </div>

          <JourneySteps activeStep={1} />

          <div className="page-header">
            <div>
              <h1>Enter Your Crop &amp; Location Details</h1>
              <p>
                Fill in a few simple details about your harvest. We will compare nearby sample markets and calculate your estimated take-home earnings.
              </p>
            </div>
          </div>

          {isSubmitting ? (
            <LoadingState message={`Comparing markets for ${selectedCrop.name}...`} />
          ) : (
            <div className="form-layout">
              <form className="card" onSubmit={handleSubmit} noValidate>
                <div className="form-grid">
                  {/* Location */}
                  <div className="form-group form-group-full">
                    <label htmlFor="location" className="form-label">
                      <MapPin size={15} className="text-emerald" />
                      Your Village, Town or District <span className="req">*</span>
                    </label>
                    <div className="input-with-addon">
                      <input
                        id="location"
                        type="text"
                        list="location-suggestions"
                        className={`form-control${errors.location ? ' error' : ''}`}
                        placeholder="e.g., Nashik, Maharashtra"
                        value={form.location}
                        onChange={(e) => updateField('location', e.target.value)}
                      />
                      <VoiceInputStub fieldLabel="location" />
                    </div>
                    <datalist id="location-suggestions">
                      {SAMPLE_LOCATIONS.map((loc) => (
                        <option key={loc} value={loc} />
                      ))}
                    </datalist>
                    {errors.location ? (
                      <span className="form-error">
                        <AlertCircle size={13} /> {errors.location}
                      </span>
                    ) : (
                      <span className="form-hint">
                        Used to estimate distances and transport charges to nearby agricultural markets.
                      </span>
                    )}
                  </div>

                  {/* Crop Name */}
                  <div className="form-group">
                    <label htmlFor="cropId" className="form-label">
                      Crop Name <span className="req">*</span>
                    </label>
                    <select
                      id="cropId"
                      className={`form-control${errors.cropId ? ' error' : ''}`}
                      value={form.cropId}
                      onChange={(e) => updateField('cropId', e.target.value)}
                    >
                      {CROPS.map((crop) => (
                        <option key={crop.id} value={crop.id}>
                          {crop.name} ({crop.category})
                        </option>
                      ))}
                    </select>
                    <span className="form-hint">
                      Sample reference rate: {formatCurrency(selectedCrop.referencePricePerQuintal)} / quintal
                    </span>
                  </div>

                  {/* Quantity + Unit */}
                  <div className="form-group">
                    <label htmlFor="quantity" className="form-label">
                      Quantity Available for Sale <span className="req">*</span>
                    </label>
                    <div className="input-with-addon">
                      <input
                        id="quantity"
                        type="number"
                        min="1"
                        step="any"
                        className={`form-control${errors.quantity ? ' error' : ''}`}
                        placeholder="e.g., 35"
                        value={form.quantity}
                        onChange={(e) => updateField('quantity', e.target.value)}
                      />
                      <select
                        className="form-control input-addon-select"
                        aria-label="Quantity unit"
                        value={form.unit}
                        onChange={(e) => handleUnitSwitch(e.target.value)}
                      >
                        <option value="quintals">Quintals</option>
                        <option value="kg">Kilograms</option>
                      </select>
                    </div>
                    {errors.quantity ? (
                      <span className="form-error">
                        <AlertCircle size={13} /> {errors.quantity}
                      </span>
                    ) : (
                      <span className="form-hint">
                        1 quintal = 100 kg. Current load: {toQuintals(form.quantity, form.unit).toFixed(1)} quintals.
                      </span>
                    )}
                  </div>

                  {/* Quality Grade */}
                  <div className="form-group form-group-full">
                    <span className="form-label">
                      Crop Quality or Grade <span className="req">*</span>
                    </span>
                    <div className="radio-cards" role="radiogroup" aria-label="Crop quality grade">
                      {QUALITY_GRADES.map((grade) => {
                        const selected = form.qualityGrade === grade.id;
                        return (
                          <button
                            key={grade.id}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            className={`radio-card${selected ? ' selected' : ''}`}
                            onClick={() => updateField('qualityGrade', grade.id)}
                          >
                            <div className="radio-card-title">{grade.label}</div>
                            <div className="radio-card-desc">{grade.description}</div>
                          </button>
                        );
                      })}
                    </div>
                    {errors.qualityGrade && (
                      <span className="form-error">
                        <AlertCircle size={13} /> {errors.qualityGrade}
                      </span>
                    )}
                  </div>

                  {/* Harvest Date */}
                  <div className="form-group">
                    <label htmlFor="harvestDate" className="form-label">
                      Harvest Date <span className="req">*</span>
                    </label>
                    <input
                      id="harvestDate"
                      type="date"
                      className={`form-control${errors.harvestDate ? ' error' : ''}`}
                      value={form.harvestDate}
                      onChange={(e) => updateField('harvestDate', e.target.value)}
                    />
                    {errors.harvestDate ? (
                      <span className="form-error">
                        <AlertCircle size={13} /> {errors.harvestDate}
                      </span>
                    ) : (
                      <span className="form-hint">Helps judge freshness and safe waiting time.</span>
                    )}
                  </div>

                  {/* Maximum Days to Wait */}
                  <div className="form-group">
                    <label htmlFor="maxWaitDays" className="form-label">
                      Maximum Days You Can Wait <span className="req">*</span>
                    </label>
                    <input
                      id="maxWaitDays"
                      type="number"
                      min="0"
                      max="90"
                      className={`form-control${errors.maxWaitDays ? ' error' : ''}`}
                      value={form.maxWaitDays}
                      onChange={(e) => updateField('maxWaitDays', e.target.value)}
                    />
                    {errors.maxWaitDays ? (
                      <span className="form-error">
                        <AlertCircle size={13} /> {errors.maxWaitDays}
                      </span>
                    ) : (
                      <span className="form-hint">
                        Enter 0 if you need to sell immediately, or up to 90 days.
                      </span>
                    )}
                  </div>

                  {/* Storage Availability */}
                  <div className="form-group form-group-full">
                    <span className="form-label">
                      Storage Availability <span className="req">*</span>
                    </span>
                    <div className="radio-cards" role="radiogroup" aria-label="Storage availability">
                      {STORAGE_OPTIONS.map((opt) => {
                        const selected = form.storageAvailability === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            className={`radio-card${selected ? ' selected' : ''}`}
                            onClick={() => updateField('storageAvailability', opt.id)}
                          >
                            <div className="radio-card-title">{opt.label}</div>
                            <div className="radio-card-desc">{opt.description}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="divider" />

                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <button type="button" className="btn btn-ghost" onClick={handleReset}>
                    <RotateCcw size={16} /> Reset to Sample Values
                  </button>
                  <button type="submit" className="btn btn-primary btn-lg">
                    Compare Markets Now
                    <ArrowRight size={18} />
                  </button>
                </div>
              </form>

              {/* Live Preview Sidebar */}
              <aside className="summary-sticky flex-col gap-4">
                <div className="card card-sage">
                  <div className="flex items-center justify-between mb-3">
                    <h2 style={{ fontSize: 'var(--text-lg)' }}>Quick Estimate Preview</h2>
                    <span className="badge badge-gold">Sample</span>
                  </div>
                  <div className="summary-row">
                    <span className="text-muted">Crop</span>
                    <span className="font-semibold text-charcoal">{selectedCrop.name}</span>
                  </div>
                  <div className="summary-row">
                    <span className="text-muted">Quantity</span>
                    <span className="font-semibold text-charcoal tabular-nums">
                      {formatQuantity(form.quantity || 0, form.unit)}
                    </span>
                  </div>
                  <div className="summary-row">
                    <span className="text-muted">Grade</span>
                    <span className="font-semibold text-charcoal">Grade {form.qualityGrade}</span>
                  </div>
                  <div className="summary-row">
                    <span className="text-muted">Safe Shelf Life</span>
                    <span className="font-semibold text-charcoal">
                      ~{selectedCrop.shelfLifeDays[form.storageAvailability]} days
                    </span>
                  </div>
                  {previewResult && (
                    <div
                      className="mt-4"
                      style={{
                        backgroundColor: 'var(--color-forest)',
                        color: '#FFFFFF',
                        padding: 'var(--space-4)',
                        borderRadius: 'var(--radius-md)',
                      }}
                    >
                      <div className="text-xs" style={{ color: 'rgba(255,255,255,0.78)' }}>
                        Leading sample market (Sell Now)
                      </div>
                      <div className="font-semibold mt-1">{previewResult.name}</div>
                      <div className="font-bold tabular-nums" style={{ fontSize: 'var(--text-2xl)', marginTop: 2 }}>
                        {formatCurrency(previewResult.netProceeds)}
                      </div>
                      <div className="text-xs" style={{ color: 'rgba(255,255,255,0.78)' }}>
                        Estimated net take-home after expenses
                      </div>
                    </div>
                  )}
                </div>

                <div className="card">
                  <h3 style={{ fontSize: 'var(--text-base)' }} className="mb-2">
                    Crop Advice: {selectedCrop.name}
                  </h3>
                  <p className="text-sm mb-3">{selectedCrop.tip}</p>
                  <div className="flex items-center gap-2 text-xs text-forest font-semibold">
                    <CheckCircle2 size={14} className="text-emerald" />
                    Future voice &amp; regional language input ready
                  </div>
                </div>
              </aside>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
