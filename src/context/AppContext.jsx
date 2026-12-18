import { createContext, useContext, useState, useMemo, useEffect } from 'react';
import { DEFAULT_CROP_FORM, INITIAL_RECENT_COMPARISONS } from '../data/tipsAndHistory';
import { CROPS, getCropById } from '../data/cropsData';
import { compareAllMarkets, evaluateSellDecision } from '../utils/calculations';
import { api } from '../services/api';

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
  const [crops, setCrops] = useState(CROPS);
  const [backendOnline, setBackendOnline] = useState(false);
  const [geminiConfigured, setGeminiConfigured] = useState(false);

  useEffect(() => {
    let active = true;
    async function syncBackend() {
      try {
        const health = await api.health();
        if (!active) return;
        const dbConnected = health?.database?.connected !== false;
        setBackendOnline(dbConnected);
        setGeminiConfigured(Boolean(health?.geminiConfigured));
        if (!dbConnected) return;

        const [cropsRes, historyRes] = await Promise.allSettled([
          api.getCrops(),
          api.getHistory(6),
        ]);
        if (!active) return;

        if (cropsRes.status === 'fulfilled' && Array.isArray(cropsRes.value?.crops) && cropsRes.value.crops.length > 0) {
          setCrops(cropsRes.value.crops);
        }
        if (historyRes.status === 'fulfilled' && Array.isArray(historyRes.value?.history) && historyRes.value.history.length > 0) {
          setRecentComparisons(historyRes.value.history);
        }
      } catch {
        if (!active) return;
        setBackendOnline(false);
        setGeminiConfigured(false);
      }
    }
    syncBackend();
    return () => {
      active = false;
    };
  }, []);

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

  const activeCrop = useMemo(
    () => crops.find((c) => c.id === cropInput.cropId) || getCropById(cropInput.cropId),
    [crops, cropInput.cropId]
  );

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

    // Persist to Flask SQLite backend asynchronously when available
    api
      .submitCropDetails(newInput, language)
      .then((res) => {
        setBackendOnline(true);
        if (res?.comparisonId) {
          setRecentComparisons((prev) =>
            prev.map((item, idx) =>
              idx === 0 ? { ...item, id: res.comparisonId } : item
            )
          );
        }
      })
      .catch(() => {
        // Keep local fallback seamlessly if backend is offline
      });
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
    crops,
    activeCrop,
    marketResults,
    bestMarket,
    runnerUpMarket,
    sellDecision,
    recentComparisons,
    language,
    setLanguage,
    hasSubmittedForm,
    backendOnline,
    geminiConfigured,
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
