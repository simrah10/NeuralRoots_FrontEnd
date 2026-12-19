import { createContext, useContext, useState, useMemo, useEffect } from 'react';
import { DEFAULT_CROP_FORM, INITIAL_RECENT_COMPARISONS } from '../data/tipsAndHistory';
import { CROPS, getCropById } from '../data/cropsData';
import { evaluateSellDecision } from '../utils/calculations';
import { buildCompareMarketsWithDemoFallback } from '../data/mockMandiPrices';
import { api } from '../services/api';
import { useI18n } from './I18nContext';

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
  const { language, setLanguage } = useI18n();
  const persisted = useMemo(() => loadPersistedState(), []);

  const [cropInput, setCropInput] = useState(persisted?.cropInput || DEFAULT_CROP_FORM);
  const [recentComparisons, setRecentComparisons] = useState(
    persisted?.recentComparisons || INITIAL_RECENT_COMPARISONS
  );
  const [hasSubmittedForm, setHasSubmittedForm] = useState(true); // pre-loaded sample so users can explore freely
  const [crops, setCrops] = useState(CROPS);
  const [backendOnline, setBackendOnline] = useState(false);
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [confirmedComparison, setConfirmedComparison] = useState(null);
  const [liveApiMarkets, setLiveApiMarkets] = useState([]);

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

  const activeConfirmed = useMemo(() => {
    if (!confirmedComparison) return null;
    const snap = confirmedComparison.cropInput;
    if (!snap) return null;
    if (snap.cropId !== cropInput.cropId) return null;
    if (snap.location !== cropInput.location) return null;
    if (Number(snap.quantity) !== Number(cropInput.quantity)) return null;
    if (snap.unit !== cropInput.unit) return null;
    if (snap.qualityGrade !== cropInput.qualityGrade) return null;
    if (snap.harvestDate !== cropInput.harvestDate) return null;
    if (Number(snap.maxWaitDays) !== Number(cropInput.maxWaitDays)) return null;
    if (snap.storageAvailability !== cropInput.storageAvailability) return null;
    return confirmedComparison;
  }, [confirmedComparison, cropInput]);

  // Fetch actual backend markets for the active cropInput so Recommendation & Compare share one source of truth
  useEffect(() => {
    if (confirmedComparison?.markets?.length > 0) {
      setLiveApiMarkets(confirmedComparison.markets);
      return;
    }
    if (!backendOnline) {
      setLiveApiMarkets([]);
      return;
    }
    let cancelled = false;
    api
      .compareMarkets({ cropInput, waitDays: 0, sortBy: 'netProceeds', marketType: 'All' })
      .then((res) => {
        if (!cancelled) {
          setLiveApiMarkets(Array.isArray(res?.markets) ? res.markets : []);
        }
      })
      .catch(() => {
        if (!cancelled) setLiveApiMarkets([]);
      });
    return () => {
      cancelled = true;
    };
  }, [backendOnline, confirmedComparison, cropInput]);

  const activeCrop = useMemo(
    () =>
      activeConfirmed?.crop ||
      crops.find((c) => c.id === cropInput.cropId) ||
      getCropById(cropInput.cropId),
    [activeConfirmed, crops, cropInput.cropId]
  );

  // Unified market dataset across Compare Markets & Recommendation (23 mapped mandis, actual-first + deterministic demo)
  const comparedDataset = useMemo(
    () =>
      buildCompareMarketsWithDemoFallback({
        actualMarkets: activeConfirmed?.markets || liveApiMarkets,
        cropInput,
        crop: activeCrop,
        waitDays: 0,
      }),
    [activeConfirmed?.markets, liveApiMarkets, cropInput, activeCrop]
  );

  const marketResults = comparedDataset.markets;
  const bestMarket = marketResults[0] || null;
  const runnerUpMarket = marketResults[1] || null;

  const sellDecision = useMemo(() => {
    if (!bestMarket) return null;
    if (
      activeConfirmed?.decision &&
      activeConfirmed?.bestMarket?.id &&
      activeConfirmed.bestMarket.id === bestMarket.id
    ) {
      return activeConfirmed.decision;
    }
    return evaluateSellDecision(bestMarket, cropInput);
  }, [activeConfirmed, bestMarket, cropInput]);

  function submitCropComparison(newInput) {
    setConfirmedComparison(null);
    setCropInput(newInput);
    setHasSubmittedForm(true);

    const crop = crops.find((c) => c.id === newInput.cropId) || getCropById(newInput.cropId);
    const { markets: ranked } = buildCompareMarketsWithDemoFallback({
      actualMarkets: [],
      cropInput: newInput,
      crop,
      waitDays: 0,
    });
    const top = ranked[0] || null;
    const decision = top ? evaluateSellDecision(top, newInput) : null;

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

  function applyConfirmedSessionComparison(result, nextInput) {
    const cleanInput = {
      ...nextInput,
      location: (nextInput.location || '').trim(),
      quantity: Number(nextInput.quantity),
      maxWaitDays: Number(nextInput.maxWaitDays),
    };
    setCropInput(cleanInput);
    setHasSubmittedForm(true);
    setBackendOnline(true);

    if (result?.crop?.id) {
      setCrops((prev) =>
        prev.some((c) => c.id === result.crop.id) ? prev : [...prev, result.crop]
      );
    }

    setConfirmedComparison({
      cropInput: cleanInput,
      comparisonId: result?.comparisonId || null,
      submissionId: result?.submissionId || null,
      crop: result?.crop || null,
      markets: Array.isArray(result?.markets) ? result.markets : [],
      bestMarket: result?.bestMarket || null,
      runnerUpMarket: result?.runnerUpMarket || null,
      decision: result?.decision || null,
      summary: result?.summary || null,
      dataSourceInfo: result?.dataSourceInfo || null,
    });

    const cropName =
      result?.crop?.name ||
      crops.find((c) => c.id === cleanInput.cropId)?.name ||
      getCropById(cleanInput.cropId).name;
    const top = result?.bestMarket || null;
    const decision = result?.decision || null;

    const entry = {
      id: result?.comparisonId || `cmp-${Date.now()}`,
      dateLabel: 'Just now (AI Assistant)',
      cropId: cleanInput.cropId,
      cropName,
      location: cleanInput.location,
      quantity: cleanInput.quantity,
      unit: cleanInput.unit,
      qualityGrade: cleanInput.qualityGrade,
      harvestDate: cleanInput.harvestDate,
      maxWaitDays: cleanInput.maxWaitDays,
      storageAvailability: cleanInput.storageAvailability,
      bestMarketName: top?.name || 'No Matching Data',
      estimatedNetProceeds: top?.netProceeds || 0,
      recommendation:
        decision?.action === 'wait'
          ? `Wait ${decision.recommendedDays} days (Est.)`
          : top
          ? 'Sell Now'
          : 'No Matching Data',
    };
    setRecentComparisons((prev) => [entry, ...prev].slice(0, 6));
  }

  function loadComparisonFromHistory(entry) {
    setConfirmedComparison(null);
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
    setConfirmedComparison(null);
    setCropInput(DEFAULT_CROP_FORM);
    setRecentComparisons(INITIAL_RECENT_COMPARISONS);
  }

  const value = {
    cropInput,
    setCropInput,
    crops,
    activeCrop,
    marketResults,
    actualMarketCount: comparedDataset.actualMarkets.length,
    demoMarketCount: comparedDataset.demoMarkets.length,
    bestMarket,
    runnerUpMarket,
    sellDecision,
    confirmedComparison: activeConfirmed,
    recentComparisons,
    language,
    setLanguage,
    hasSubmittedForm,
    backendOnline,
    geminiConfigured,
    submitCropComparison,
    applyConfirmedSessionComparison,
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
