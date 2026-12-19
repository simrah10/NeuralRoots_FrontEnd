/**
 * Pure calculation engine for "Sell Smart, Not Fast".
 * Separated cleanly from React UI components so a Python Flask backend
 * and live market-data APIs can replace these calculations later.
 */

import { getCropById, getGradeById } from '../data/cropsData.js';
import { MARKETS } from '../data/marketsData.js';

/** Convert entered quantity into quintals (1 quintal = 100 kg). */
export function toQuintals(quantity, unit) {
  const num = Number(quantity) || 0;
  return unit === 'kg' ? num / 100 : num;
}

/** Format quantity back to kg or quintals. */
export function fromQuintals(quintals, unit) {
  return unit === 'kg' ? quintals * 100 : quintals;
}

/**
 * Calculate estimated net proceeds for a single market given farmer inputs.
 * Note: For immediate comparison ("Sell Now"), waitDays is 0, while
 * optional wait-day storage and spoilage can also be simulated.
 */
export function calculateMarketBreakdown(market, cropInput, options = {}) {
  const crop = getCropById(cropInput.cropId);
  const grade = getGradeById(cropInput.qualityGrade);
  const quantityQuintals = Math.max(0.1, toQuintals(cropInput.quantity, cropInput.unit));
  const waitDays = Math.max(0, Number(options.waitDays ?? 0));
  const storageType = cropInput.storageAvailability || 'basic';

  // Sample selling price per quintal adjusted by market factor and crop grade
  const marketFactor = market.priceFactorByCrop?.[crop.id] ?? 1.0;
  const basePricePerQuintal = crop.referencePricePerQuintal * marketFactor * grade.priceMultiplier;
  const pricePerQuintal = Math.round(options.overridePricePerQuintal ?? basePricePerQuintal);

  // Gross revenue before deductions
  const grossRevenue = Math.round(pricePerQuintal * quantityQuintals);

  // Expenses (guard missing distances/transport so unmapped/demo mandis never produce NaN)
  const rawDist = market.distanceKm;
  const safeDistKm =
    typeof rawDist === 'number' && Number.isFinite(rawDist) && rawDist > 0 ? rawDist : 0;
  const transportBaseFee = Number(market.transportBaseFee) || 0;
  const transportPerKm = Number(market.transportPerKmPerQuintal) || 0;
  const loadingPerQuintal = Number(market.loadingPerQuintal) || 0;
  const marketFeeRate = Number(market.marketFeeRate) || 0;

  const transportCost = Math.round(
    options.overrideTransportCost ??
      (transportBaseFee + safeDistKm * transportPerKm * quantityQuintals)
  );
  const loadingCost = Math.round(loadingPerQuintal * quantityQuintals);
  const marketFees = Math.round(grossRevenue * marketFeeRate);

  const storagePerDay = crop.storageCostPerQuintalPerDay[storageType] ?? 0;
  const storageCost = Math.round(
    options.overrideStorageCost ?? storagePerDay * quantityQuintals * waitDays
  );

  // Transit spoilage (even for immediate sale, distant perishable loads have slight risk)
  const transitSpoilageRate =
    crop.category === 'Vegetable'
      ? Math.min(0.04, safeDistKm * 0.00022)
      : Math.min(0.01, safeDistKm * 0.00004);
  const storageSpoilageRate = (crop.dailySpoilageRate[storageType] ?? 0.002) * waitDays;
  const combinedSpoilagePct =
    options.overrideSpoilagePct !== undefined
      ? Math.max(0, Math.min(50, Number(options.overrideSpoilagePct)))
      : (transitSpoilageRate + storageSpoilageRate) * 100;

  const spoilageLoss = Math.round(grossRevenue * (combinedSpoilagePct / 100));

  const totalExpenses = transportCost + loadingCost + marketFees + storageCost + spoilageLoss;
  const netProceeds = Math.round(grossRevenue - totalExpenses);
  const netPerQuintal = Math.round(netProceeds / quantityQuintals);

  return {
    ...market,
    pricePerQuintal,
    pricePerKg: Number((pricePerQuintal / 100).toFixed(2)),
    quantityQuintals,
    grossRevenue,
    transportCost,
    loadingCost,
    marketFees,
    storageCost,
    spoilagePct: Number(combinedSpoilagePct.toFixed(1)),
    spoilageLoss,
    totalExpenses,
    netProceeds,
    netPerQuintal,
    waitDays,
    expenseRatioPct: grossRevenue > 0 ? Number(((totalExpenses / grossRevenue) * 100).toFixed(1)) : 0,
  };
}

/**
 * Compare all available markets for the farmer's crop and rank by net proceeds.
 */
export function compareAllMarkets(cropInput, waitDays = 0) {
  const results = MARKETS.map((market) => calculateMarketBreakdown(market, cropInput, { waitDays }));
  const ranked = [...results].sort((a, b) => b.netProceeds - a.netProceeds);
  return ranked.map((item, idx) => ({
    ...item,
    netRank: idx + 1,
  }));
}

/**
 * Evaluate "Sell Now vs Wait" for the top-ranked market using realistic sample dynamics.
 * Predictions are always labelled as estimates, never guaranteed prices.
 */
export function evaluateSellDecision(bestMarket, cropInput) {
  const crop = getCropById(cropInput.cropId);
  const maxWait = Math.max(0, Number(cropInput.maxWaitDays) || 0);
  const storageType = cropInput.storageAvailability || 'basic';
  const safeShelfDays = crop.shelfLifeDays[storageType] ?? 10;

  // Candidate wait horizon bounded by farmer patience, shelf life, and sample peak day
  const candidateWaitDays = Math.min(maxWait, Math.max(0, Math.min(crop.peakWaitDay, Math.floor(safeShelfDays * 0.7))));

  // Preserve exact selected market price (actual AGMARKNET or deterministic demo) and known transport cost
  const knownPrice =
    typeof bestMarket?.pricePerQuintal === 'number' &&
    Number.isFinite(bestMarket.pricePerQuintal) &&
    bestMarket.pricePerQuintal > 0
      ? bestMarket.pricePerQuintal
      : undefined;
  const hasKnownTransport =
    typeof bestMarket?.transportCost === 'number' && Number.isFinite(bestMarket.transportCost);
  const knownTransport = hasKnownTransport ? bestMarket.transportCost : 0;

  const sellNowRaw = calculateMarketBreakdown(bestMarket, cropInput, {
    waitDays: 0,
    ...(knownPrice !== undefined ? { overridePricePerQuintal: knownPrice } : {}),
    overrideTransportCost: knownTransport,
  });
  const sellNow = {
    ...sellNowRaw,
    distanceKm: bestMarket?.distanceKm ?? null,
    transportCost: hasKnownTransport ? sellNowRaw.transportCost : null,
  };

  if (candidateWaitDays < 2) {
    return {
      action: 'sell_now',
      headline: 'Sell Now Recommended',
      recommendedDays: 0,
      sellNow,
      waitOption: null,
      estimatedDifference: 0,
      reason:
        maxWait < 2
          ? 'You prefer selling within 1 day, so selling immediately at the top-ranked market locks in the best available net proceeds.'
          : `${crop.name} has limited safe holding time with your current storage setup. Selling now avoids spoilage deductions.`,
      risks: buildRisks(crop, storageType, 0, safeShelfDays),
    };
  }

  // Estimate future sample price (gentle curve, capped safely)
  const dailyPct = crop.waitGainPerDayPct;
  const estGainMultiplier = 1 + (dailyPct * candidateWaitDays) / 100;
  const estFuturePrice = Math.round(sellNow.pricePerQuintal * estGainMultiplier);

  const waitOptionRaw = calculateMarketBreakdown(bestMarket, cropInput, {
    waitDays: candidateWaitDays,
    overridePricePerQuintal: estFuturePrice,
    overrideTransportCost: knownTransport,
  });
  const waitOption = {
    ...waitOptionRaw,
    distanceKm: bestMarket?.distanceKm ?? null,
    transportCost: hasKnownTransport ? waitOptionRaw.transportCost : null,
  };

  const diff = waitOption.netProceeds - sellNow.netProceeds;
  const meaningfulThreshold = Math.max(500, sellNow.grossRevenue * 0.012); // must beat ~1.2% gain to justify risk

  const shouldWait = diff >= meaningfulThreshold && crop.trendDirection !== 'volatile';

  return {
    action: shouldWait ? 'wait' : 'sell_now',
    headline: shouldWait
      ? `Consider Waiting ~${candidateWaitDays} Days (Estimate)`
      : 'Sell Now Recommended',
    recommendedDays: shouldWait ? candidateWaitDays : 0,
    sellNow,
    waitOption,
    estimatedDifference: diff,
    estFuturePrice,
    reason: shouldWait
      ? `Sample trend data for ${crop.name} leans gently upward. Even after deducting estimated storage and spoilage costs for ${candidateWaitDays} days, holding could add about ₹${Math.round(diff).toLocaleString('en-IN')}—though future prices are never guaranteed.`
      : diff > 0
      ? `The estimated extra gain from waiting ${candidateWaitDays} days (about ₹${Math.round(diff).toLocaleString('en-IN')}) is small compared to storage, spoilage, and price-drop risk. Selling now is safer.`
      : `Storage costs, spoilage loss, and sample price movement are estimated to reduce your net proceeds by about ₹${Math.abs(Math.round(diff)).toLocaleString('en-IN')} if you wait ${candidateWaitDays} days.`,
    risks: buildRisks(crop, storageType, candidateWaitDays, safeShelfDays),
  };
}

function buildRisks(crop, storageType, waitDays, safeShelfDays) {
  const risks = [];

  if (crop.category === 'Vegetable') {
    risks.push({
      level: 'high',
      title: 'High Spoilage Sensitivity',
      detail: `${crop.name} loses weight and freshness quickly. Buyers may discount bruised or soft crates.`,
    });
  } else {
    risks.push({
      level: 'moderate',
      title: 'Moisture & Pest Management',
      detail: `Check stored ${crop.name.toLowerCase()} sacks regularly to prevent dampness or insect damage.`,
    });
  }

  if (storageType === 'none') {
    risks.push({
      level: 'high',
      title: 'No Dedicated Storage',
      detail: 'Without covered, ventilated storage, rain or heat exposure can quickly cut saleable quantity.',
    });
  } else if (storageType === 'basic' && waitDays > safeShelfDays * 0.5) {
    risks.push({
      level: 'moderate',
      title: 'Approaching Basic Storage Limit',
      detail: `Basic home storage may not preserve peak Grade A quality beyond ~${Math.round(safeShelfDays * 0.6)} days.`,
    });
  }

  risks.push({
    level: crop.trendDirection === 'volatile' ? 'high' : 'moderate',
    title: 'Price Uncertainty',
    detail:
      crop.trendDirection === 'volatile'
        ? 'Recent sample prices moved sharply. Sudden arrivals from nearby districts can lower rates quickly.'
        : 'All projected future prices are estimates only—higher regional supply or policy shifts can change rates.',
  });

  return risks;
}

/**
 * Compute interactive What-If scenario values directly from slider controls.
 */
export function calculateSimulation({
  pricePerQuintal,
  quantityQuintals,
  transportCost,
  storageCost,
  spoilagePct,
  loadingPerQuintal = 36,
  marketFeeRate = 0.02,
}) {
  const qty = Math.max(0.1, Number(quantityQuintals) || 0);
  const price = Math.max(100, Number(pricePerQuintal) || 0);
  const grossRevenue = Math.round(price * qty);
  const loadingCost = Math.round(loadingPerQuintal * qty);
  const marketFees = Math.round(grossRevenue * marketFeeRate);
  const safeTransport = Math.max(0, Math.round(Number(transportCost) || 0));
  const safeStorage = Math.max(0, Math.round(Number(storageCost) || 0));
  const safeSpoilagePct = Math.max(0, Math.min(50, Number(spoilagePct) || 0));
  const spoilageLoss = Math.round(grossRevenue * (safeSpoilagePct / 100));

  const totalExpenses = safeTransport + loadingCost + marketFees + safeStorage + spoilageLoss;
  const netProceeds = Math.round(grossRevenue - totalExpenses);
  const netPerQuintal = Math.round(netProceeds / qty);

  return {
    grossRevenue,
    transportCost: safeTransport,
    loadingCost,
    marketFees,
    storageCost: safeStorage,
    spoilagePct: safeSpoilagePct,
    spoilageLoss,
    totalExpenses,
    netProceeds,
    netPerQuintal,
    profitMarginPct: grossRevenue > 0 ? Number(((netProceeds / grossRevenue) * 100).toFixed(1)) : 0,
  };
}

/** Simple explanations for financial & mandi terms (used in tooltips). */
export const TERM_EXPLANATIONS = {
  netProceeds: 'Estimated money left in your hand after subtracting transport, loading, mandi fees, storage, and spoilage losses.',
  grossRevenue: 'Total sale value before any expenses: selling price multiplied by your crop quantity.',
  transportCost: 'Estimated vehicle hire and fuel expense from your location to the market yard.',
  loadingCost: 'Wages paid for loading sacks at the farm and unloading/weighing them at the market.',
  marketFees: 'Estimated APMC/mandi cess, weighing, and commission charges as a percentage of sale value.',
  storageCost: 'Cost of keeping your produce in a room, warehouse, or cold store while waiting to sell.',
  spoilageLoss: 'Estimated value lost due to drying, bruising, moisture, or decay during transit and waiting.',
  priceEstimate: 'All future prices are sample estimates—never guaranteed live rates.',
};
