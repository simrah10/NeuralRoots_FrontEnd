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
import { useI18n } from '../context/I18nContext';
import { CROPS, QUALITY_GRADES, STORAGE_OPTIONS, SAMPLE_LOCATIONS, getCropById } from '../data/cropsData';
import { DEFAULT_CROP_FORM } from '../data/tipsAndHistory';
import { validateCropForm } from '../utils/validation';
import { toQuintals } from '../utils/calculations';
import { buildCompareMarketsWithDemoFallback } from '../data/mockMandiPrices';
import { resolveMarketPrice } from '../services/marketPriceService';
import { formatCurrency, formatQuantity, formatDateReadable } from '../utils/formatters';
import MarketPriceDisplay from '../components/MarketPriceDisplay';

const SUGGESTED_LOCATIONS = [
  'Prakasam, Andhra Pradesh',
  'Bhadradri Kothagudem, Telangana',
  'Kakinada, Andhra Pradesh',
  'Ananthapuramu, Andhra Pradesh',
  'Hoshiarpur, Punjab',
  ...SAMPLE_LOCATIONS,
];
import SampleDataBanner from '../components/SampleDataBanner';
import VoiceInputStub from '../components/VoiceInputStub';
import CropSessionAssistant from '../components/CropSessionAssistant';
import ListenButton from '../components/ListenButton';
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

const STEP_TITLE_KEYS = [
  'cropDetails.step1Short',
  'cropDetails.step2Short',
  'cropDetails.step3Short',
  'cropDetails.step4Short',
  'cropDetails.step5Short',
];

export default function CropDetailsPage() {
  const {
    cropInput,
    setCropInput,
    crops,
    mandiCommodities,
    language,
    setLanguage,
    isSubmittingComparison,
    submitCropComparison,
    applyConfirmedSessionComparison,
  } = useApp();
  const { t } = useI18n();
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
    const base = Array.isArray(crops) && crops.length > 0 ? [...crops] : [...CROPS];
    const seen = new Set(base.map((c) => c.id));
    (Array.isArray(mandiCommodities) ? mandiCommodities : []).forEach((mc) => {
      if (!mc?.cropId || seen.has(mc.cropId)) return;
      seen.add(mc.cropId);
      base.push({
        id: mc.cropId,
        name: mc.commodityNormalized || mc.commodity || mc.cropId,
        category: 'AGMARKNET Mandi Crop',
        referencePricePerQuintal: mc.avgModalPrice ?? null,
        shelfLifeDays: null,
        tip: 'Compare actual AGMARKNET mandi prices and net proceeds for this crop.',
        isMandiDerivedProfile: true,
      });
    });
    if (form.cropId && !seen.has(form.cropId)) {
      base.unshift({
        id: form.cropId,
        name: form.cropName || form.cropId,
        category: 'Mandi Crop',
        referencePricePerQuintal: null,
        shelfLifeDays: null,
        tip: 'Compare net earnings across nearby mandis for your crop.',
      });
    }
    return base;
  }, [crops, mandiCommodities, form.cropId, form.cropName]);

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
    return buildCompareMarketsWithDemoFallback({
      actualMarkets: [],
      cropInput: form,
      crop: selectedCrop,
      waitDays: 0,
    }).markets[0] || null;
  }, [form, selectedCrop]);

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

  function handlePopulateFormFromAssistant(aiDraft, serverFormFields = {}) {
    const mergedSource = { ...serverFormFields, ...aiDraft };
    setForm((prev) => {
      const next = { ...prev };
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
        const val = mergedSource[k];
        if (val !== '' && val !== null && val !== undefined) {
          next[k] = val;
        }
      });
      const loc = [next.market, next.district, next.state].filter(Boolean).join(', ');
      if (loc) next.location = loc;
      setCropInput(next);
      return next;
    });
    setErrors({});
    setManualSwitchNotice(t('cropAssistant.formPopulatedNotice'));
    setEntryMode('manual');
    setStep(5);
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
    const allErrors = validateCropForm(form, t);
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

  async function handleCompare() {
    if (isSubmitting || isSubmittingComparison) return;
    const allErrors = validateCropForm(form, t);
    if (Object.keys(allErrors).length > 0) {
      setErrors(allErrors);
      if (allErrors.cropId) setStep(1);
      else if (allErrors.quantity) setStep(2);
      else if (allErrors.location) setStep(3);
      else setStep(4);
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await submitCropComparison({
        ...form,
        quantity: Number(form.quantity),
        maxWaitDays: Number(form.maxWaitDays),
      });
      if (result && result.ok === false) {
        setManualSwitchNotice(t('integration.offlineSavedNotice'));
      }
      navigate('/compare');
    } finally {
      setIsSubmitting(false);
    }
  }

  const progressPct = Math.round((step / 6) * 100);
  const cropTip = t(`cropTips.${selectedCrop.id}`) !== `cropTips.${selectedCrop.id}`
    ? t(`cropTips.${selectedCrop.id}`)
    : selectedCrop.tip;

  const stepSpeechMap = {
    1: `${t('cropDetails.step1Title')} ${t('cropDetails.step1Desc')}`,
    2: `${t('cropDetails.step2Title', { crop: selectedCrop.name })} ${t('cropDetails.step2Desc')}`,
    3: `${t('cropDetails.step3Title')} ${t('cropDetails.step3Desc')}`,
    4: `${t('cropDetails.step4Title')} ${t('cropDetails.step4Desc')}`,
    5: `${t('cropDetails.step5Title')} ${t('cropDetails.step5Desc')}`,
  };

  return (
    <div>
      <SampleDataBanner compact />
      <div className="page-wrapper">
        <div className="container">
          <div className="wizard-shell">
            {/* Entry Mode Switch: Manual Form vs Gemini AI Assistant */}
            <div className="mode-toggle-card" role="tablist" aria-label={t('cropDetails.modeAria')}>
              <button
                type="button"
                role="tab"
                aria-selected={entryMode === 'manual'}
                className={`mode-toggle-btn${entryMode === 'manual' ? ' active' : ''}`}
                onClick={() => handleSwitchToManual()}
              >
                <ClipboardList size={18} />
                <span>
                  <strong>{t('cropDetails.manualTitle')}</strong>
                  <small>{t('cropDetails.manualDesc')}</small>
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
                  <strong>{t('cropDetails.aiTitle')}</strong>
                  <small>{t('cropDetails.aiDesc')}</small>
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
                  {t('common.dismiss')}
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
                onPopulateForm={handlePopulateFormFromAssistant}
                onConfirmed={handleAssistantConfirmed}
              />
            ) : (
              <>
                {/* Simple Progress Indicator */}
                <div className="wizard-progress-card" role="region" aria-label={t('cropDetails.progressAria')}>
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="badge badge-forest">{t('cropDetails.stepBadge', { step })}</span>
                  <span className="font-semibold text-charcoal">
                    {t(STEP_TITLE_KEYS[step - 1])}
                  </span>
                </div>
                <span className="text-sm text-muted font-semibold">
                  {t('cropDetails.step6Hint')}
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
              <LoadingState message={t('cropDetails.findingBest', { crop: selectedCrop.name })} />
            ) : (
              <div className="wizard-card">
                <div className="flex justify-end mb-2" style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <ListenButton id={`wizard-step-${step}`} text={stepSpeechMap[step]} />
                </div>

                {/* STEP 1: SELECT CROP */}
                {step === 1 && (
                  <div>
                    <h1 className="wizard-step-title flex items-center gap-2">
                      <Sprout size={28} className="text-emerald" /> {t('cropDetails.step1Title')}
                    </h1>
                    <p className="wizard-step-desc">{t('cropDetails.step1Desc')}</p>

                    <div className="crop-pick-grid" role="radiogroup" aria-label={t('cropDetails.selectCropAria')}>
                      {availableCrops.map((crop) => {
                        const selected = form.cropId === crop.id;
                        const resolved = resolveMarketPrice({
                          crop: crop.id || crop.name,
                          state: form.state,
                          district: form.district,
                          market: form.market,
                          realPrice: crop.isActualPrice ? crop.referencePricePerQuintal : null,
                          isActual: crop.isActualPrice === true && crop.isDemoFallback !== true,
                          referencePrice: crop.referencePricePerQuintal,
                          typicalRange: crop.typicalRange,
                        });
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
                            <MarketPriceDisplay
                              pricePerQuintal={resolved.pricePerQuintal}
                              isActual={resolved.isActualPrice}
                              isDemo={resolved.isDemoFallback}
                              inline
                              size="sm"
                            />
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
                      <strong>{t('cropDetails.tipFor', { crop: selectedCrop.name })}</strong> {cropTip}
                      <div className="text-xs text-muted mt-1">{t('priceFallback.sellRefNote')}</div>
                    </div>
                  </div>
                )}

                {/* STEP 2: ENTER QUANTITY */}
                {step === 2 && (
                  <div>
                    <h1 className="wizard-step-title flex items-center gap-2">
                      <Package size={28} className="text-emerald" /> {t('cropDetails.step2Title', { crop: selectedCrop.name })}
                    </h1>
                    <p className="wizard-step-desc">{t('cropDetails.step2Desc')}</p>

                    <div className="form-group mb-5">
                      <span className="form-label">{t('cropDetails.chooseUnit')}</span>
                      <div className="unit-toggle" role="radiogroup" aria-label={t('cropDetails.unitAria')}>
                        <button
                          type="button"
                          role="radio"
                          aria-checked={form.unit === 'quintals'}
                          className={`unit-toggle-btn${form.unit === 'quintals' ? ' selected' : ''}`}
                          onClick={() => handleUnitSwitch('quintals')}
                        >
                          {t('cropDetails.quintalsBtn')}
                        </button>
                        <button
                          type="button"
                          role="radio"
                          aria-checked={form.unit === 'kg'}
                          className={`unit-toggle-btn${form.unit === 'kg' ? ' selected' : ''}`}
                          onClick={() => handleUnitSwitch('kg')}
                        >
                          {t('cropDetails.kgBtn')}
                        </button>
                      </div>
                    </div>

                    <div className="form-group">
                      <label htmlFor="quantity" className="form-label">
                        {t('cropDetails.enterTotal', {
                          unit: form.unit === 'kg' ? t('common.kilograms') : t('common.quintals'),
                        })}{' '}
                        <span className="req">*</span>
                      </label>
                      <input
                        id="quantity"
                        type="number"
                        min="1"
                        step="any"
                        className={`form-control${errors.quantity ? ' error' : ''}`}
                        style={{ fontSize: 'var(--text-xl)', minHeight: 58, fontWeight: 600 }}
                        placeholder={form.unit === 'kg' ? t('cropDetails.exampleKg') : t('cropDetails.exampleQtl')}
                        value={form.quantity}
                        onChange={(e) => updateField('quantity', e.target.value)}
                      />
                      {errors.quantity ? (
                        <span className="form-error">
                          <AlertCircle size={15} /> {errors.quantity}
                        </span>
                      ) : (
                        <div className="field-help-box mt-2">
                          <strong>{t('cropDetails.easyGuide')}</strong> {t('cropDetails.easyGuideText')}
                          {Number(form.quantity) > 0 && (
                            <> {t('cropDetails.yourTotal', { qty: toQuintals(form.quantity, form.unit).toFixed(1) })}</>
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
                      <MapPin size={28} className="text-emerald" /> {t('cropDetails.step3Title')}
                    </h1>
                    <p className="wizard-step-desc">{t('cropDetails.step3Desc')}</p>

                    <div className="form-group mb-5">
                      <label htmlFor="location" className="form-label">
                        {t('cropDetails.locationLabel')} <span className="req">*</span>
                      </label>
                      <div className="input-with-addon">
                        <input
                          id="location"
                          type="text"
                          list="location-suggestions"
                          className={`form-control${errors.location ? ' error' : ''}`}
                          style={{ fontSize: 'var(--text-lg)', minHeight: 56 }}
                          placeholder={t('cropDetails.locationPlaceholder')}
                          value={form.location}
                          onChange={(e) => updateField('location', e.target.value)}
                        />
                        <VoiceInputStub
                          fieldLabel={t('cropDetails.reviewLocation')}
                          onTranscript={(transcript) => updateField('location', transcript)}
                        />
                      </div>
                      <datalist id="location-suggestions">
                        {SUGGESTED_LOCATIONS.map((loc) => (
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
                      <div className="text-sm font-semibold text-charcoal mb-2">{t('cropDetails.orTapSample')}</div>
                      <div className="quick-chips">
                        {SUGGESTED_LOCATIONS.slice(0, 10).map((loc) => {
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
                      <Calendar size={28} className="text-emerald" /> {t('cropDetails.step4Title')}
                    </h1>
                    <p className="wizard-step-desc">{t('cropDetails.step4Desc')}</p>

                    <div className="flex-col gap-6">
                      {/* Quality */}
                      <div className="form-group">
                        <span className="form-label">{t('cropDetails.qualityLabel')} <span className="req">*</span></span>
                        <div className="radio-cards" role="radiogroup" aria-label={t('cropDetails.qualityAria')}>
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
                                <div className="radio-card-title">{t(`grades.${grade.id}.label`)}</div>
                                <div className="radio-card-desc">{t(`grades.${grade.id}.description`)}</div>
                              </button>
                            );
                          })}
                        </div>
                        <span className="form-hint">{t('cropDetails.qualityHint')}</span>
                      </div>

                      {/* Storage */}
                      <div className="form-group">
                        <span className="form-label">{t('cropDetails.storageLabel')} <span className="req">*</span></span>
                        <div className="radio-cards" role="radiogroup" aria-label={t('cropDetails.storageAria')}>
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
                                <div className="radio-card-title">{t(`storage.${opt.id}.label`)}</div>
                                <div className="radio-card-desc">{t(`storage.${opt.id}.description`)}</div>
                              </button>
                            );
                          })}
                        </div>
                        {selectedCrop.shelfLifeDays?.[form.storageAvailability] != null && (
                          <span className="form-hint">
                            {t('cropDetails.storageSafeHint', {
                              crop: selectedCrop.name,
                              days: selectedCrop.shelfLifeDays[form.storageAvailability],
                            })}
                          </span>
                        )}
                      </div>

                      {/* Harvest Date + Max Wait Days */}
                      <div className="form-grid">
                        <div className="form-group">
                          <label htmlFor="harvestDate" className="form-label">
                            {t('cropDetails.harvestDateLabel')} <span className="req">*</span>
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
                            <span className="form-hint">{t('cropDetails.harvestDateHint')}</span>
                          )}
                        </div>

                        <div className="form-group">
                          <label htmlFor="maxWaitDays" className="form-label">
                            {t('cropDetails.maxWaitLabel')} <span className="req">*</span>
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
                            <span className="form-hint">{t('cropDetails.maxWaitHint')}</span>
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
                      <Scale size={28} className="text-emerald" /> {t('cropDetails.step5Title')}
                    </h1>
                    <p className="wizard-step-desc">{t('cropDetails.step5Desc')}</p>

                    <div className="review-grid">
                      <div className="review-item">
                        <div>
                          <div className="text-xs text-light font-semibold">{t('cropDetails.reviewCrop')}</div>
                          <div className="font-bold text-forest" style={{ fontSize: 'var(--text-lg)' }}>
                            {selectedCrop.name}
                          </div>
                        </div>
                        <button type="button" className="btn btn-subtle btn-sm" onClick={() => jumpToStep(1)}>
                          <Edit3 size={15} /> {t('common.edit')}
                        </button>
                      </div>

                      <div className="review-item">
                        <div>
                          <div className="text-xs text-light font-semibold">{t('cropDetails.reviewQty')}</div>
                          <div className="font-bold text-forest" style={{ fontSize: 'var(--text-lg)' }}>
                            {formatQuantity(form.quantity, form.unit, t)}
                          </div>
                        </div>
                        <button type="button" className="btn btn-subtle btn-sm" onClick={() => jumpToStep(2)}>
                          <Edit3 size={15} /> {t('common.edit')}
                        </button>
                      </div>

                      <div className="review-item">
                        <div>
                          <div className="text-xs text-light font-semibold">{t('cropDetails.reviewLocation')}</div>
                          <div className="font-bold text-forest" style={{ fontSize: 'var(--text-lg)' }}>
                            {form.location}
                          </div>
                        </div>
                        <button type="button" className="btn btn-subtle btn-sm" onClick={() => jumpToStep(3)}>
                          <Edit3 size={15} /> {t('common.edit')}
                        </button>
                      </div>

                      <div className="review-item">
                        <div>
                          <div className="text-xs text-light font-semibold">{t('cropDetails.reviewSelling')}</div>
                          <div className="font-semibold text-charcoal">
                            {selectedGrade ? t(`grades.${selectedGrade.id}.label`) : ''} •{' '}
                            {selectedStorage ? t(`storage.${selectedStorage.id}.label`) : ''}
                          </div>
                          <div className="text-sm text-muted">
                            {t('cropDetails.reviewHarvestWait', {
                              date: formatDateReadable(form.harvestDate),
                              days: form.maxWaitDays,
                            })}
                          </div>
                        </div>
                        <button type="button" className="btn btn-subtle btn-sm" onClick={() => jumpToStep(4)}>
                          <Edit3 size={15} /> {t('common.edit')}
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
                        <div className="text-xs font-semibold text-forest">{t('cropDetails.previewTitle')}</div>
                        <div className="flex items-center justify-between gap-3 flex-wrap mt-1">
                          <div>
                            <div className="font-bold text-charcoal" style={{ fontSize: 'var(--text-lg)' }}>
                              {t('cropDetails.previewTop', { market: previewResult.name })}
                            </div>
                            <div className="text-sm text-muted">{t('cropDetails.previewSub')}</div>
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
                      <RotateCcw size={17} /> {t('cropDetails.resetSample')}
                    </button>
                  ) : (
                    <button type="button" className="btn btn-outline btn-lg" onClick={goBack}>
                      <ArrowLeft size={18} /> {t('common.back')}
                    </button>
                  )}

                  {step < 5 ? (
                    <button type="button" className="btn btn-primary btn-lg" onClick={goNext}>
                      {t('common.nextStep')} <ArrowRight size={18} />
                    </button>
                  ) : (
                    <button type="button" className="btn btn-primary btn-lg" onClick={handleCompare}>
                      {t('cropDetails.compareMarkets')} <ArrowRight size={18} />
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
