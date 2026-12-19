import { createContext, useContext, useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { DEFAULT_CROP_FORM } from '../data/tipsAndHistory';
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
    Array.isArray(persisted?.recentComparisons) ? persisted.recentComparisons : []
  );
  const [hasSubmittedForm, setHasSubmittedForm] = useState(true);
  const [crops, setCrops] = useState(CROPS);
  const [mandiCommodities, setMandiCommodities] = useState([]);
  const [mandiSummary, setMandiSummary] = useState(null);
  const [dashboardSummary, setDashboardSummary] = useState(null);
  const [backendOnline, setBackendOnline] = useState(false);
  const [backendLoading, setBackendLoading] = useState(true);
  const [backendError, setBackendError] = useState(null);
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [confirmedComparison, setConfirmedComparison] = useState(null);
  const [liveApiMarkets, setLiveApiMarkets] = useState([]);
  const [comparisonDataSourceInfo, setComparisonDataSourceInfo] = useState(null);
  const [comparisonLoading, setComparisonLoading] = useState(false);
  const [comparisonError, setComparisonError] = useState(null);
  const [isSubmittingComparison, setIsSubmittingComparison] = useState(false);
  const [syncTick, setSyncTick] = useState(0);
  const [compareTick, setCompareTick] = useState(0);
  const inFlightSubmitRef = useRef(false);

  const retryBackendSync = useCallback(() => {
    setSyncTick((n) => n + 1);
  }, []);

  const retryComparison = useCallback(() => {
    setCompareTick((n) => n + 1);
  }, []);

  useEffect(() => {
    let active = true;
    async function syncBackend() {
      setBackendLoading(true);
      setBackendError(null);
      try {
        const health = await api.health();
        if (!active) return;
        const dbConnected = health?.database?.connected !== false;
        setBackendOnline(dbConnected);
        setGeminiConfigured(Boolean(health?.geminiConfigured));
        if (!dbConnected) {
          setBackendError('Backend database is temporarily unavailable. Demo mode is active.');
          return;
        }

        const [cropsRes, historyRes, dashRes] = await Promise.allSettled([
          api.getCrops(),
          api.getHistory(6),
          api.getDashboardSummary(),
        ]);
        if (!active) return;

        if (cropsRes.status === 'fulfilled') {
          if (Array.isArray(cropsRes.value?.crops) && cropsRes.value.crops.length > 0) {
            setCrops(cropsRes.value.crops);
          }
          if (Array.isArray(cropsRes.value?.mandiCommodities)) {
            setMandiCommodities(cropsRes.value.mandiCommodities);
          }
        }
        if (historyRes.status === 'fulfilled' && Array.isArray(historyRes.value?.history)) {
          setRecentComparisons(historyRes.value.history);
        }
        if (dashRes.status === 'fulfilled' && dashRes.value) {
          setDashboardSummary(dashRes.value);
          if (dashRes.value.mandiSummary) {
            setMandiSummary(dashRes.value.mandiSummary);
          }
        }
      } catch (err) {
        if (!active) return;
        setBackendOnline(false);
        setGeminiConfigured(false);
        setBackendError(err?.message || 'Unable to reach backend server.');
      } finally {
        if (active) setBackendLoading(false);
      }
    }
    syncBackend();
    return () => {
      active = false;
    };
  }, [syncTick]);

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

  // Fetch unified backend markets for the active cropInput so Compare, Recommendation, Simulator & Landing share one source of truth
  useEffect(() => {
    if (activeConfirmed?.markets?.length > 0) {
      setLiveApiMarkets(activeConfirmed.markets);
      setComparisonDataSourceInfo(activeConfirmed.dataSourceInfo || null);
      setComparisonError(null);
      setComparisonLoading(false);
      return;
    }
    if (!backendOnline) {
      setLiveApiMarkets([]);
      setComparisonDataSourceInfo(null);
      setComparisonError(null);
      setComparisonLoading(false);
      return;
    }
    let cancelled = false;
    setComparisonLoading(true);
    setComparisonError(null);
    api
      .compareMarkets({
        cropInput,
        waitDays: 0,
        sortBy: 'netProceeds',
        marketType: 'All',
        demoSource: 'mapped_mandis',
      })
      .then((res) => {
        if (cancelled) return;
        const rows = Array.isArray(res?.actualMarkets)
          ? res.actualMarkets
          : Array.isArray(res?.markets)
          ? res.markets
          : [];
        setLiveApiMarkets(rows);
        setComparisonDataSourceInfo(res?.dataSourceInfo || null);
      })
      .catch((err) => {
        if (cancelled) return;
        setLiveApiMarkets([]);
        setComparisonDataSourceInfo(null);
        setComparisonError(err?.message || 'Unable to load market prices from backend.');
      })
      .finally(() => {
        if (!cancelled) setComparisonLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [backendOnline, activeConfirmed, cropInput, compareTick]);

  const activeCrop = useMemo(() => {
    if (activeConfirmed?.crop) return activeConfirmed.crop;
    const found = crops.find((c) => c.id === cropInput.cropId);
    if (found) return found;
    const mandiMatch = mandiCommodities.find((c) => c.cropId === cropInput.cropId);
    if (mandiMatch) {
      return {
        id: mandiMatch.cropId,
        name: mandiMatch.commodityNormalized || mandiMatch.commodity || cropInput.cropId,
        category: 'Mandi Crop',
        defaultUnit: 'quintals',
        referencePricePerQuintal: mandiMatch.avgModalPrice || mandiMatch.minPrice || null,
        typicalRange: [mandiMatch.minPrice || null, mandiMatch.maxPrice || null],
        shelfLifeDays: { proper: 60, basic: 25, none: 7 },
        dailySpoilageRate: { proper: 0.001, basic: 0.003, none: 0.01 },
        storageCostPerQuintalPerDay: { proper: 2.5, basic: 1.0, none: 0 },
        trendDirection: 'steady',
        trend7DayPct: null,
        waitGainPerDayPct: 0,
        peakWaitDay: 0,
        priceHistory: [],
        tip: 'Actual AGMARKNET commodity from imported CSV dataset.',
        isMandiDerivedProfile: true,
        trendBasis: 'insufficient_history',
      };
    }
    return getCropById(cropInput.cropId);
  }, [activeConfirmed, crops, mandiCommodities, cropInput.cropId]);

  // Unified market dataset across Compare Markets, Recommendation & Simulator (23 mapped mandis + actual AGMARKNET first)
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
    if (activeCrop?.isMandiDerivedProfile || activeCrop?.trendBasis === 'insufficient_history') {
      return {
        action: 'sell_now',
        headline: 'Sell Now (Insufficient Multi-Day Trend Data)',
        recommendedDays: 0,
        sellNow: bestMarket,
        waitOption: null,
        estimatedDifference: 0,
        reason:
          'Only a single arrival date is available in the imported AGMARKNET dataset, so no future price gain is projected.',
        risks: [],
      };
    }
    return evaluateSellDecision(bestMarket, cropInput);
  }, [activeConfirmed, bestMarket, activeCrop, cropInput]);

  async function submitCropComparison(newInput) {
    if (inFlightSubmitRef.current) return null;
    inFlightSubmitRef.current = true;
    setIsSubmittingComparison(true);
    setComparisonError(null);
    setConfirmedComparison(null);
    setCropInput(newInput);
    setHasSubmittedForm(true);

    const fallbackCrop = crops.find((c) => c.id === newInput.cropId) || getCropById(newInput.cropId);

    try {
      const res = await api.submitCropDetails(newInput, language, { demoSource: 'mapped_mandis' });
      setBackendOnline(true);
      setComparisonDataSourceInfo(res?.dataSourceInfo || null);

      const resolvedCrop = res?.crop || fallbackCrop;
      if (res?.crop?.id) {
        setCrops((prev) => (prev.some((c) => c.id === res.crop.id) ? prev : [...prev, res.crop]));
      }

      setConfirmedComparison({
        cropInput: newInput,
        comparisonId: res?.comparisonId || null,
        submissionId: res?.submissionId || null,
        crop: resolvedCrop,
        markets: Array.isArray(res?.actualMarkets) && res.actualMarkets.length > 0
          ? res.actualMarkets
          : Array.isArray(res?.markets)
          ? res.markets
          : [],
        bestMarket: res?.bestMarket || null,
        runnerUpMarket: res?.runnerUpMarket || null,
        decision: res?.decision || null,
        summary: res?.summary || null,
        dataSourceInfo: res?.dataSourceInfo || null,
      });

      const top = res?.bestMarket || null;
      const decision = res?.decision || null;
      const entry = {
        id: res?.comparisonId || `cmp-${Date.now()}`,
        dateLabel: 'Just now',
        cropId: newInput.cropId,
        cropName: resolvedCrop.name,
        location: (newInput.location || '').trim(),
        quantity: Number(newInput.quantity),
        unit: newInput.unit,
        qualityGrade: newInput.qualityGrade,
        harvestDate: newInput.harvestDate,
        maxWaitDays: Number(newInput.maxWaitDays),
        storageAvailability: newInput.storageAvailability,
        bestMarketName: top?.name || 'No Matching Data',
        estimatedNetProceeds: top?.netProceeds ?? 0,
        recommendation:
          decision?.action === 'wait'
            ? `Wait ${decision.recommendedDays} days (Est.)`
            : top
            ? 'Sell Now'
            : 'No Matching Data',
      };
      setRecentComparisons((prev) => [entry, ...prev].slice(0, 6));
      return { ok: true, data: res };
    } catch (err) {
      // Honest offline fallback using deterministic demo pricing on the 23 verified mapped mandis
      setComparisonError(err?.message || 'Unable to reach the server right now. Showing locally calculated market estimates.');
      const { markets: ranked } = buildCompareMarketsWithDemoFallback({
        actualMarkets: [],
        cropInput: newInput,
        crop: fallbackCrop,
        waitDays: 0,
      });
      const top = ranked[0] || null;
      const decision = top ? evaluateSellDecision(top, newInput) : null;
      const entry = {
        id: `cmp-local-${Date.now()}`,
        dateLabel: 'Offline demo • Just now',
        cropId: newInput.cropId,
        cropName: fallbackCrop.name,
        location: (newInput.location || '').trim(),
        quantity: Number(newInput.quantity),
        unit: newInput.unit,
        qualityGrade: newInput.qualityGrade,
        harvestDate: newInput.harvestDate,
        maxWaitDays: Number(newInput.maxWaitDays),
        storageAvailability: newInput.storageAvailability,
        bestMarketName: top?.name || 'No Matching Data',
        estimatedNetProceeds: top?.netProceeds ?? 0,
        recommendation:
          decision?.action === 'wait'
            ? `Wait ${decision.recommendedDays} days (Est.)`
            : top
            ? 'Sell Now'
            : 'No Matching Data',
      };
      setRecentComparisons((prev) => [entry, ...prev].slice(0, 6));
      return { ok: false, error: err };
    } finally {
      inFlightSubmitRef.current = false;
      setIsSubmittingComparison(false);
    }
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
    setComparisonError(null);
    setCropInput(DEFAULT_CROP_FORM);
    if (!backendOnline) {
      setRecentComparisons([]);
    }
  }

  const value = {
    cropInput,
    setCropInput,
    crops,
    mandiCommodities,
    mandiSummary,
    dashboardSummary,
    activeCrop,
    marketResults,
    actualMarketCount: comparedDataset.actualMarkets.length,
    demoMarketCount: comparedDataset.demoMarkets.length,
    bestMarket,
    runnerUpMarket,
    sellDecision,
    confirmedComparison: activeConfirmed,
    comparisonDataSourceInfo,
    comparisonLoading,
    comparisonError,
    isSubmittingComparison,
    recentComparisons,
    language,
    setLanguage,
    hasSubmittedForm,
    backendOnline,
    backendLoading,
    backendError,
    geminiConfigured,
    retryBackendSync,
    retryComparison,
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
