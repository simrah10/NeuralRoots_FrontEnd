import { createContext, useContext, useState, useMemo, useEffect } from 'react';
import { DEFAULT_CROP_FORM, INITIAL_RECENT_COMPARISONS } from '../data/tipsAndHistory';
import { getCropById } from '../data/cropsData';
import { compareAllMarkets, evaluateSellDecision } from '../utils/calculations';

const STORAGE_KEY = 'ssnf_state_v1';

const AppContext = createContext(null);

function loadPersistedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function AppProvider({ children }) {
  const persisted = useMemo(() => loadPersistedState(), []);

  const [cropInput, setCropInput] = useState(persisted?.cropInput || DEFAULT_CROP_FORM);
  const [recentComparisons, setRecentComparisons] = useState(
    persisted?.recentComparisons || INITIAL_RECENT_COMPARISONS
  );
  const [language, setLanguage] = useState(persisted?.language || 'en');
  const [hasSubmittedForm, setHasSubmittedForm] = useState(true); // pre-loaded sample so users can explore freely

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ cropInput, recentComparisons, language })
      );
    } catch {
      // ignore storage quota errors gracefully
    }
  }, [cropInput, recentComparisons, language]);

  const activeCrop = useMemo(() => getCropById(cropInput.cropId), [cropInput.cropId]);

  const marketResults = useMemo(() => compareAllMarkets(cropInput, 0), [cropInput]);

  const bestMarket = marketResults[0] || null;
  const runnerUpMarket = marketResults[1] || null;

  const sellDecision = useMemo(() => {
    if (!bestMarket) return null;
    return evaluateSellDecision(bestMarket, cropInput);
  }, [bestMarket, cropInput]);

  function submitCropComparison(newInput) {
    setCropInput(newInput);
    setHasSubmittedForm(true);

    const ranked = compareAllMarkets(newInput, 0);
    const top = ranked[0];
    const decision = top ? evaluateSellDecision(top, newInput) : null;
    const crop = getCropById(newInput.cropId);

    const entry = {
      id: `cmp-${Date.now()}`,
      dateLabel: 'Just now',
      cropId: newInput.cropId,
      cropName: crop.name,
      location: newInput.location.trim(),
      quantity: Number(newInput.quantity),
      unit: newInput.unit,
      qualityGrade: newInput.qualityGrade,
      harvestDate: newInput.harvestDate,
      maxWaitDays: Number(newInput.maxWaitDays),
      storageAvailability: newInput.storageAvailability,
      bestMarketName: top?.name || 'Local Market',
      estimatedNetProceeds: top?.netProceeds || 0,
      recommendation:
        decision?.action === 'wait'
          ? `Wait ${decision.recommendedDays} days (Est.)`
          : 'Sell Now',
    };

    setRecentComparisons((prev) => [entry, ...prev].slice(0, 6));
  }

  function loadComparisonFromHistory(entry) {
    setCropInput({
      location: entry.location,
      cropId: entry.cropId,
      quantity: entry.quantity,
      unit: entry.unit,
      qualityGrade: entry.qualityGrade,
      harvestDate: entry.harvestDate || DEFAULT_CROP_FORM.harvestDate,
      maxWaitDays: entry.maxWaitDays ?? 7,
      storageAvailability: entry.storageAvailability || 'basic',
    });
    setHasSubmittedForm(true);
  }

  function resetToSampleData() {
    setCropInput(DEFAULT_CROP_FORM);
    setRecentComparisons(INITIAL_RECENT_COMPARISONS);
  }

  const value = {
    cropInput,
    setCropInput,
    activeCrop,
    marketResults,
    bestMarket,
    runnerUpMarket,
    sellDecision,
    recentComparisons,
    language,
    setLanguage,
    hasSubmittedForm,
    submitCropComparison,
    loadComparisonFromHistory,
    resetToSampleData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
