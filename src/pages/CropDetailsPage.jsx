import { useState, useMemo, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowLeft,
  RotateCcw,
  MapPin,
  AlertCircle,
  Sprout,
  Scale,
  CheckCircle2,
  Edit3,
  Package,
  Calendar,
  Sparkles,
  ClipboardList,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { CROPS, QUALITY_GRADES, STORAGE_OPTIONS, SAMPLE_LOCATIONS, getCropById } from '../data/cropsData';
import { DEFAULT_CROP_FORM } from '../data/tipsAndHistory';
import { validateCropForm } from '../utils/validation';
import { compareAllMarkets, toQuintals } from '../utils/calculations';
import { formatCurrency, formatQuantity, formatDateReadable } from '../utils/formatters';
import SampleDataBanner from '../components/SampleDataBanner';
import VoiceInputStub from '../components/VoiceInputStub';
import CropSessionAssistant from '../components/CropSessionAssistant';
import { LoadingState } from '../components/EmptyState';

const EMPTY_AI_FORM = {
  cropId: '',
  cropName: '',
  quantity: '',
  unit: '',
  state: '',
  district: '',
  market: '',
  location: '',
  harvestStatus: '',
  harvestDate: '',
  sellTimeline: '',
  maxWaitDays: '',
  storageAvailability: '',
  variety: '',
  gradeLabel: '',
  qualityGrade: '',
};

const AI_SYNC_KEYS = [
  'cropId',
  'cropName',
  'quantity',
  'unit',
  'state',
  'district',
  'market',
  'harvestStatus',
  'harvestDate',
  'sellTimeline',
  'maxWaitDays',
  'storageAvailability',
  'variety',
  'gradeLabel',
  'qualityGrade',
];

const STEP_TITLES = [
  'Select your crop',
  'Enter crop quantity',
  'Choose your location',
  'Selling details & storage',
  'Review & compare markets',
];

export default function CropDetailsPage() {
  const {
    cropInput,
    setCropInput,
    crops,
    language,
    setLanguage,
    submitCropComparison,
    applyConfirmedSessionComparison,
  } = useApp();
  const [entryMode, setEntryMode] = useState('manual'); // manual | assistant
  const [form, setForm] = useState(cropInput);
  const [aiForm, setAiForm] = useState(EMPTY_AI_FORM);
  const [manualEditedFields, setManualEditedFields] = useState(() => new Set());
  const [manualSwitchNotice, setManualSwitchNotice] = useState(null);
  const [step, setStep] = useState(1);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const navigate = useNavigate();

  const manualEditedRef = useRef(manualEditedFields);
  manualEditedRef.current = manualEditedFields;

  const availableCrops = useMemo(() => {
    const base = Array.isArray(crops) && crops.length > 0 ? crops : CROPS;
    if (form.cropId && !base.some((c) => c.id === form.cropId)) {
      return [
        {
          id: form.cropId,
          name: form.cropName || form.cropId,
          category: 'Mandi Crop',
          referencePricePerQuintal: null,
          shelfLifeDays: null,
          tip: 'Compare net earnings across nearby mandis for your crop.',
        },
        ...base,
      ];
    }
    return base;
  }, [crops, form.cropId, form.cropName]);

  const selectedCrop = useMemo(() => {
    const found = availableCrops.find((c) => c.id === form.cropId);
    if (found) return found;
    return getCropById(form.cropId);
  }, [availableCrops, form.cropId]);
  const selectedStorage = STORAGE_OPTIONS.find((s) => s.id === form.storageAvailability);
  const selectedGrade = QUALITY_GRADES.find((g) => g.id === form.qualityGrade);

  const previewResult = useMemo(() => {
    const qtyQ = toQuintals(form.quantity, form.unit);
    if (!qtyQ || qtyQ <= 0) return null;
    return compareAllMarkets(form, 0)[0] || null;
  }, [form]);

  const markManualEdit = useCallback((fieldKey) => {
    setManualEditedFields((prev) => {
      if (prev.has(fieldKey)) return prev;
      const next = new Set(prev);
      next.add(fieldKey);
      return next;
    });
  }, []);

  function updateField(name, value) {
    markManualEdit(name);
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      // Save draft in context immediately so navigating away or back never loses data
      setCropInput(next);
      return next;
    });
    if (errors[name]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[name];
        return copy;
      });
    }
  }

  const handleSessionFieldsSync = useCallback(
    (incomingFields, fieldSources = {}, explicitCorrections = []) => {
      if (!incomingFields || typeof incomingFields !== 'object') return;
      const correctionsSet = new Set(explicitCorrections);

      // Sync manual flag from backend fieldSources when restoring session
      setManualEditedFields((prev) => {
        const next = new Set(prev);
        Object.entries(fieldSources).forEach(([k, src]) => {
          if (src === 'manual' && !correctionsSet.has(k)) {
            next.add(k);
          } else if (src !== 'manual' && correctionsSet.has(k)) {
            next.delete(k);
          }
        });
        return next;
      });

      setAiForm((prev) => {
        const next = { ...prev };
        AI_SYNC_KEYS.forEach((key) => {
          const val = incomingFields[key];
          if (val === undefined || val === null || val === '') return;
          // Never overwrite manually edited fields unless explicitly corrected by the farmer in chat
          if (manualEditedRef.current.has(key) && !correctionsSet.has(key)) return;
          next[key] = val;
        });
        const composedLoc = [next.market, next.district, next.state].filter(Boolean).join(', ');
        if (composedLoc && (!manualEditedRef.current.has('location') || correctionsSet.has('state') || correctionsSet.has('district') || correctionsSet.has('market'))) {
          next.location = composedLoc;
        }
        return next;
      });
    },
    []
  );

  const handleAiManualFieldEdit = useCallback(
    (key, value) => {
      markManualEdit(key);
      setAiForm((prev) => {
        const next = { ...prev, [key]: value };
        if (key === 'state' || key === 'district' || key === 'market') {
          next.location = [next.market, next.district, next.state].filter(Boolean).join(', ');
        }
        return next;
      });
      // Mirror core manual edits straight into the shared Sell My Crop draft
      const sharedKeys = [
        'cropId',
        'cropName',
        'quantity',
        'unit',
        'qualityGrade',
        'harvestDate',
        'maxWaitDays',
        'storageAvailability',
        'state',
        'district',
        'market',
        'variety',
        'gradeLabel',
      ];
      if (sharedKeys.includes(key) && value !== '' && value !== null && value !== undefined) {
        setForm((prev) => {
          const next = { ...prev, [key]: value };
          if (key === 'state' || key === 'district' || key === 'market') {
            const loc = [next.market, next.district, next.state].filter(Boolean).join(', ');
            if (loc) next.location = loc;
          }
          setCropInput(next);
          return next;
        });
      }
    },
    [markManualEdit, setCropInput]
  );

  const initialManualData = useMemo(() => {
    const out = {};
    manualEditedFields.forEach((key) => {
      if (!AI_SYNC_KEYS.includes(key)) return;
      const val = form[key];
      if (val !== '' && val !== null && val !== undefined) {
        out[key] = key === 'quantity' || key === 'maxWaitDays' ? Number(val) : val;
      }
    });
    return out;
  }, [form, manualEditedFields]);

  function handleSwitchToManual(noticeText = null) {
    setForm((prev) => {
      const merged = { ...prev };
      let changed = false;
      [
        'cropId',
        'cropName',
        'quantity',
        'unit',
        'qualityGrade',
        'harvestDate',
        'maxWaitDays',
        'storageAvailability',
        'state',
        'district',
        'market',
        'variety',
        'gradeLabel',
      ].forEach((k) => {
        const val = aiForm[k];
        if (val !== '' && val !== null && val !== undefined) {
          merged[k] = val;
          changed = true;
        }
      });
      const loc = [aiForm.market, aiForm.district, aiForm.state].filter(Boolean).join(', ');
      if (loc) {
        merged.location = loc;
        changed = true;
      }
      if (changed) {
        setCropInput(merged);
      }
      return merged;
    });
    if (noticeText) {
      setManualSwitchNotice(noticeText);
    }
    setEntryMode('manual');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleSelectAssistantMode() {
    setManualSwitchNotice(null);
    setEntryMode('assistant');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleAssistantConfirmed(result, nextCropInput) {
    applyConfirmedSessionComparison(result, nextCropInput);
    navigate('/compare');
  }

  function handleUnitSwitch(newUnit) {
    if (newUnit === form.unit) return;
    const numeric = Number(form.quantity) || 0;
    const converted =
      newUnit === 'kg'
        ? Math.round(numeric * 100)
        : Number((numeric / 100).toFixed(1));
    const next = { ...form, unit: newUnit, quantity: converted || '' };
    setForm(next);
    setCropInput(next);
  }

  function validateCurrentStep(currentStep) {
    const allErrors = validateCropForm(form);
    const stepFields = {
      1: ['cropId'],
      2: ['quantity'],
      3: ['location'],
      4: ['qualityGrade', 'harvestDate', 'maxWaitDays', 'storageAvailability'],
    };
    const fields = stepFields[currentStep] || [];
    const filtered = {};
    fields.forEach((f) => {
      if (allErrors[f]) filtered[f] = allErrors[f];
    });
    return filtered;
  }

  function goNext() {
    const stepErrors = validateCurrentStep(step);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      return;
    }
    setErrors({});
    setStep((prev) => Math.min(5, prev + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function goBack() {
    setErrors({});
    setStep((prev) => Math.max(1, prev - 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function jumpToStep(target) {
    setErrors({});
    setStep(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleReset() {
    setForm(DEFAULT_CROP_FORM);
    setCropInput(DEFAULT_CROP_FORM);
    setAiForm(EMPTY_AI_FORM);
    setManualEditedFields(new Set());
    setManualSwitchNotice(null);
    setErrors({});
    setStep(1);
  }

  function handleCompare() {
    const allErrors = validateCropForm(form);
    if (Object.keys(allErrors).length > 0) {
      setErrors(allErrors);
      if (allErrors.cropId) setStep(1);
      else if (allErrors.quantity) setStep(2);
      else if (allErrors.location) setStep(3);
      else setStep(4);
      return;
    }

    setIsSubmitting(true);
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

  const progressPct = Math.round((step / 6) * 100);

  return (
    <div>
      <SampleDataBanner compact />
      <div className="page-wrapper">
        <div className="container">
          <div className="wizard-shell">
            {/* Entry Mode Switch: Manual Form vs Gemini AI Assistant */}
            <div className="mode-toggle-card" role="tablist" aria-label="Choose how to enter crop details">
              <button
                type="button"
                role="tab"
                aria-selected={entryMode === 'manual'}
                className={`mode-toggle-btn${entryMode === 'manual' ? ' active' : ''}`}
                onClick={() => handleSwitchToManual()}
              >
                <ClipboardList size={18} />
                <span>
                  <strong>Manual Entry</strong>
                  <small>Step-by-step form</small>
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={entryMode === 'assistant'}
                className={`mode-toggle-btn${entryMode === 'assistant' ? ' active' : ''}`}
                onClick={handleSelectAssistantMode}
              >
                <Sparkles size={18} />
                <span>
                  <strong>Gemini AI Assistant</strong>
                  <small>Guided voice or text chat</small>
                </span>
              </button>
            </div>

            {manualSwitchNotice && entryMode === 'manual' && (
              <div className="field-help-box mb-4 flex items-center justify-between gap-3 flex-wrap" role="status">
                <span>{manualSwitchNotice}</span>
                <button
                  type="button"
                  className="btn btn-sm btn-ghost"
                  style={{ minHeight: 30, padding: '0 8px' }}
                  onClick={() => setManualSwitchNotice(null)}
                >
                  Dismiss
                </button>
              </div>
            )}

            {entryMode === 'assistant' ? (
              <CropSessionAssistant
                crops={availableCrops}
                form={aiForm}
                language={language}
                onLanguageChange={setLanguage}
                initialManualData={initialManualData}
                manualEditedFields={manualEditedFields}
                onSessionFieldsSync={handleSessionFieldsSync}
                onManualFieldEdit={handleAiManualFieldEdit}
                onSwitchToManual={handleSwitchToManual}
                onConfirmed={handleAssistantConfirmed}
              />
            ) : (
              <>
                {/* Simple Progress Indicator */}
                <div className="wizard-progress-card" role="region" aria-label="Selling progress">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <span className="badge badge-forest">Step {step} of 6</span>
                  <span className="font-semibold text-charcoal ml-2" style={{ marginLeft: 10 }}>
                    {STEP_TITLES[step - 1]}
                  </span>
                </div>
                <span className="text-sm text-muted font-semibold">
                  Step 6: Results &amp; Best Market
                </span>
              </div>
              <div
                className="wizard-progress-track"
                role="progressbar"
                aria-valuenow={step}
                aria-valuemin={1}
                aria-valuemax={6}
              >
                <div className="wizard-progress-fill" style={{ width: `${progressPct}%` }} />
              </div>
            </div>

            {isSubmitting ? (
              <LoadingState message={`Finding the best market for your ${selectedCrop.name}...`} />
            ) : (
              <div className="wizard-card">
                {/* STEP 1: SELECT CROP */}
                {step === 1 && (
                  <div>
                    <h1 className="wizard-step-title flex items-center gap-2">
                      <Sprout size={28} className="text-emerald" /> Which crop do you want to sell?
                    </h1>
                    <p className="wizard-step-desc">
                      Tap one crop below. We will show nearby market prices for it.
                    </p>

                    <div className="crop-pick-grid" role="radiogroup" aria-label="Select crop">
                      {availableCrops.map((crop) => {
                        const selected = form.cropId === crop.id;
                        return (
                          <button
                            key={crop.id}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            className={`crop-pick-card${selected ? ' selected' : ''}`}
                            onClick={() => updateField('cropId', crop.id)}
                          >
                            <div className="flex items-center justify-between" style={{ width: '100%' }}>
                              <span className="font-bold text-forest" style={{ fontSize: 'var(--text-lg)' }}>
                                {crop.name}
                              </span>
                              {selected && <CheckCircle2 size={20} className="text-forest" />}
                            </div>
                            <span className="text-xs text-muted">{crop.category}</span>
                            {crop.referencePricePerQuintal != null ? (
                              <span className="text-sm font-semibold text-charcoal tabular-nums">
                                Sample: {formatCurrency(crop.referencePricePerQuintal)} / qtl
                              </span>
                            ) : (
                              <span className="text-sm font-semibold text-charcoal">
                                Mandi dataset crop
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {errors.cropId && (
                      <p className="form-error mt-3">
                        <AlertCircle size={15} /> {errors.cropId}
                      </p>
                    )}

                    <div className="field-help-box mt-6">
                      <strong>Tip for {selectedCrop.name}:</strong> {selectedCrop.tip}
                    </div>
                  </div>
                )}

                {/* STEP 2: ENTER QUANTITY */}
                {step === 2 && (
                  <div>
                    <h1 className="wizard-step-title flex items-center gap-2">
                      <Package size={28} className="text-emerald" /> How much {selectedCrop.name} do you have?
                    </h1>
                    <p className="wizard-step-desc">
                      First pick Quintals or Kilograms, then type the total amount you want to sell.
                    </p>

                    <div className="form-group mb-5">
                      <span className="form-label">Choose unit</span>
                      <div className="unit-toggle" role="radiogroup" aria-label="Quantity unit">
                        <button
                          type="button"
                          role="radio"
                          aria-checked={form.unit === 'quintals'}
                          className={`unit-toggle-btn${form.unit === 'quintals' ? ' selected' : ''}`}
                          onClick={() => handleUnitSwitch('quintals')}
                        >
                          Quintals (100 kg)
                        </button>
                        <button
                          type="button"
                          role="radio"
                          aria-checked={form.unit === 'kg'}
                          className={`unit-toggle-btn${form.unit === 'kg' ? ' selected' : ''}`}
                          onClick={() => handleUnitSwitch('kg')}
                        >
                          Kilograms (kg)
                        </button>
                      </div>
                    </div>

                    <div className="form-group">
                      <label htmlFor="quantity" className="form-label">
                        Enter total {form.unit === 'kg' ? 'kilograms' : 'quintals'} <span className="req">*</span>
                      </label>
                      <input
                        id="quantity"
                        type="number"
                        min="1"
                        step="any"
                        className={`form-control${errors.quantity ? ' error' : ''}`}
                        style={{ fontSize: 'var(--text-xl)', minHeight: 58, fontWeight: 600 }}
                        placeholder={form.unit === 'kg' ? 'Example: 500' : 'Example: 35'}
                        value={form.quantity}
                        onChange={(e) => updateField('quantity', e.target.value)}
                      />
                      {errors.quantity ? (
                        <span className="form-error">
                          <AlertCircle size={15} /> {errors.quantity}
                        </span>
                      ) : (
                        <div className="field-help-box mt-2">
                          <strong>Easy guide:</strong> 1 quintal = 100 kg (about 2 standard grain sacks).
                          {Number(form.quantity) > 0 && (
                            <> Your total is <strong>{toQuintals(form.quantity, form.unit).toFixed(1)} quintals</strong>.</>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* STEP 3: ENTER OR SELECT LOCATION */}
                {step === 3 && (
                  <div>
                    <h1 className="wizard-step-title flex items-center gap-2">
                      <MapPin size={28} className="text-emerald" /> Where are you selling from?
                    </h1>
                    <p className="wizard-step-desc">
                      Type your village, town, or district—or tap a nearby city below. We use this to estimate travel distance and vehicle cost.
                    </p>

                    <div className="form-group mb-5">
                      <label htmlFor="location" className="form-label">
                        Your village, town, or district <span className="req">*</span>
                      </label>
                      <div className="input-with-addon">
                        <input
                          id="location"
                          type="text"
                          list="location-suggestions"
                          className={`form-control${errors.location ? ' error' : ''}`}
                          style={{ fontSize: 'var(--text-lg)', minHeight: 56 }}
                          placeholder="Example: Nashik, Maharashtra"
                          value={form.location}
                          onChange={(e) => updateField('location', e.target.value)}
                        />
                        <VoiceInputStub
                          fieldLabel="location"
                          onTranscript={(transcript) => updateField('location', transcript)}
                        />
                      </div>
                      <datalist id="location-suggestions">
                        {SAMPLE_LOCATIONS.map((loc) => (
                          <option key={loc} value={loc} />
                        ))}
                      </datalist>
                      {errors.location && (
                        <span className="form-error">
                          <AlertCircle size={15} /> {errors.location}
                        </span>
                      )}
                    </div>

                    <div>
                      <div className="text-sm font-semibold text-charcoal mb-2">Or tap a sample location:</div>
                      <div className="quick-chips">
                        {SAMPLE_LOCATIONS.map((loc) => {
                          const selected = form.location.trim().toLowerCase() === loc.toLowerCase();
                          return (
                            <button
                              key={loc}
                              type="button"
                              className={`quick-chip${selected ? ' selected' : ''}`}
                              onClick={() => updateField('location', loc)}
                            >
                              {loc}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 4: SELLING PREFERENCES & STORAGE */}
                {step === 4 && (
                  <div>
                    <h1 className="wizard-step-title flex items-center gap-2">
                      <Calendar size={28} className="text-emerald" /> A few quick selling details
                    </h1>
                    <p className="wizard-step-desc">
                      These help us check whether it is safer to sell today or wait a few days.
                    </p>

                    <div className="flex-col gap-6">
                      {/* Quality */}
                      <div className="form-group">
                        <span className="form-label">Crop quality <span className="req">*</span></span>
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
                        <span className="form-hint">Better quality crops usually get a higher market price.</span>
                      </div>

                      {/* Storage */}
                      <div className="form-group">
                        <span className="form-label">Do you have storage? <span className="req">*</span></span>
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
                        {selectedCrop.shelfLifeDays?.[form.storageAvailability] != null && (
                          <span className="form-hint">
                            With your storage, {selectedCrop.name} stays safe for roughly {selectedCrop.shelfLifeDays[form.storageAvailability]} days.
                          </span>
                        )}
                      </div>

                      {/* Harvest Date + Max Wait Days */}
                      <div className="form-grid">
                        <div className="form-group">
                          <label htmlFor="harvestDate" className="form-label">
                            Harvest date <span className="req">*</span>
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
                              <AlertCircle size={15} /> {errors.harvestDate}
                            </span>
                          ) : (
                            <span className="form-hint">The day your crop was harvested.</span>
                          )}
                        </div>

                        <div className="form-group">
                          <label htmlFor="maxWaitDays" className="form-label">
                            How many days can you wait? <span className="req">*</span>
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
                              <AlertCircle size={15} /> {errors.maxWaitDays}
                            </span>
                          ) : (
                            <span className="form-hint">Put 0 if you want to sell today.</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 5: REVIEW & COMPARE MARKETS */}
                {step === 5 && (
                  <div>
                    <h1 className="wizard-step-title flex items-center gap-2">
                      <Scale size={28} className="text-emerald" /> Ready to compare markets
                    </h1>
                    <p className="wizard-step-desc">
                      Check your details below. Tap &ldquo;Edit&rdquo; on any line to change it, or tap <strong>Compare Markets</strong> to see your best option.
                    </p>

                    <div className="review-grid">
                      <div className="review-item">
                        <div>
                          <div className="text-xs text-light font-semibold">Crop</div>
                          <div className="font-bold text-forest" style={{ fontSize: 'var(--text-lg)' }}>
                            {selectedCrop.name}
                          </div>
                        </div>
                        <button type="button" className="btn btn-subtle btn-sm" onClick={() => jumpToStep(1)}>
                          <Edit3 size={15} /> Edit
                        </button>
                      </div>

                      <div className="review-item">
                        <div>
                          <div className="text-xs text-light font-semibold">Quantity</div>
                          <div className="font-bold text-forest" style={{ fontSize: 'var(--text-lg)' }}>
                            {formatQuantity(form.quantity, form.unit)}
                          </div>
                        </div>
                        <button type="button" className="btn btn-subtle btn-sm" onClick={() => jumpToStep(2)}>
                          <Edit3 size={15} /> Edit
                        </button>
                      </div>

                      <div className="review-item">
                        <div>
                          <div className="text-xs text-light font-semibold">Location</div>
                          <div className="font-bold text-forest" style={{ fontSize: 'var(--text-lg)' }}>
                            {form.location}
                          </div>
                        </div>
                        <button type="button" className="btn btn-subtle btn-sm" onClick={() => jumpToStep(3)}>
                          <Edit3 size={15} /> Edit
                        </button>
                      </div>

                      <div className="review-item">
                        <div>
                          <div className="text-xs text-light font-semibold">Selling Details</div>
                          <div className="font-semibold text-charcoal">
                            {selectedGrade?.label} • {selectedStorage?.label}
                          </div>
                          <div className="text-sm text-muted">
                            Harvested: {formatDateReadable(form.harvestDate)} • Can wait up to {form.maxWaitDays} days
                          </div>
                        </div>
                        <button type="button" className="btn btn-subtle btn-sm" onClick={() => jumpToStep(4)}>
                          <Edit3 size={15} /> Edit
                        </button>
                      </div>
                    </div>

                    {previewResult && (
                      <div
                        className="mt-6"
                        style={{
                          backgroundColor: 'var(--color-sage-soft)',
                          border: '1.5px solid var(--color-emerald)',
                          borderRadius: 'var(--radius-lg)',
                          padding: 'var(--space-5)',
                        }}
                      >
                        <div className="text-xs font-semibold text-forest">Quick preview (sample data)</div>
                        <div className="flex items-center justify-between gap-3 flex-wrap mt-1">
                          <div>
                            <div className="font-bold text-charcoal" style={{ fontSize: 'var(--text-lg)' }}>
                              Top market so far: {previewResult.name}
                            </div>
                            <div className="text-sm text-muted">
                              After travel, loading, and market charges
                            </div>
                          </div>
                          <div className="font-bold text-forest tabular-nums" style={{ fontSize: 'var(--text-2xl)' }}>
                            {formatCurrency(previewResult.netProceeds)}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Navigation Buttons */}
                <div className="wizard-actions">
                  {step === 1 ? (
                    <button type="button" className="btn btn-ghost" onClick={handleReset}>
                      <RotateCcw size={17} /> Reset Sample
                    </button>
                  ) : (
                    <button type="button" className="btn btn-outline btn-lg" onClick={goBack}>
                      <ArrowLeft size={18} /> Back
                    </button>
                  )}

                  {step < 5 ? (
                    <button type="button" className="btn btn-primary btn-lg" onClick={goNext}>
                      Next Step <ArrowRight size={18} />
                    </button>
                  ) : (
                    <button type="button" className="btn btn-primary btn-lg" onClick={handleCompare}>
                      Compare Markets <ArrowRight size={18} />
                    </button>
                  )}
                </div>
              </div>
            )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
