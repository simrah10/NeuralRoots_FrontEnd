/**
 * Centralized Frontend Market Price & Deterministic Demo Fallback Service.
 *
 * Strict priority:
 * 1. Actual AGMARKNET / API / MongoDB mandi price.
 * 2. Crop reference / historical price anchor.
 * 3. Deterministic crop-aware (or generic) DEMO fallback in INR per quintal.
 *
 * Guarantees:
 * - Never replaces a valid real price with a demo price.
 * - Never returns negative, zero, NaN, or invalid prices.
 * - Deterministic for the same (crop, variety, state, district, market) tuple.
 */

import { CROPS } from '../data/cropsData.js';
import { normalizeMandiKey } from '../data/mandiLocationsData.js';

export const PRICE_UNIT = 'INR/quintal';
export const DEMO_PRICE_TOOLTIP =
  'Illustrative demo estimate, not a verified live mandi price.';

export const CROP_PRICE_BASELINES = {
  wheat: { name: 'Wheat', ref: 2350, range: [2150, 2650] },
  rice: { name: 'Rice (Paddy)', ref: 2750, range: [2200, 3400] },
  paddy: { name: 'Rice (Paddy)', ref: 2750, range: [2200, 3400] },
  tomato: { name: 'Tomato', ref: 1800, range: [1200, 2800] },
  onion: { name: 'Onion', ref: 2100, range: [1400, 3200] },
  potato: { name: 'Potato', ref: 1550, range: [1100, 2200] },
  soybean: { name: 'Soybean', ref: 4650, range: [4200, 5200] },
  cotton: { name: 'Cotton', ref: 7800, range: [6800, 9600] },
  groundnut: { name: 'Groundnut', ref: 6500, range: [5800, 7600] },
  maize: { name: 'Maize', ref: 2250, range: [1950, 2550] },
  chilli: { name: 'Chilli', ref: 14200, range: [11500, 17500] },
  'red-chilli': { name: 'Red Chilli', ref: 14200, range: [11500, 17500] },
  gram: { name: 'Bengal Gram (Chana)', ref: 5900, range: [5200, 6800] },
  chana: { name: 'Bengal Gram (Chana)', ref: 5900, range: [5200, 6800] },
  tur: { name: 'Tur (Arhar)', ref: 8400, range: [7200, 9800] },
  arhar: { name: 'Tur (Arhar)', ref: 8400, range: [7200, 9800] },
  'red-gram': { name: 'Red Gram', ref: 8400, range: [7200, 9800] },
  moong: { name: 'Moong (Green Gram)', ref: 7900, range: [7000, 8900] },
  urad: { name: 'Urad (Black Gram)', ref: 7600, range: [6800, 8600] },
  sugarcane: { name: 'Sugarcane', ref: 340, range: [310, 390] },
  turmeric: { name: 'Turmeric', ref: 11800, range: [9500, 14500] },
  banana: { name: 'Banana', ref: 1750, range: [1200, 2400] },
  mango: { name: 'Mango', ref: 4500, range: [3200, 6500] },
  mustard: { name: 'Mustard', ref: 5650, range: [5100, 6400] },
  jowar: { name: 'Jowar (Sorghum)', ref: 3150, range: [2750, 3650] },
  bajra: { name: 'Bajra (Pearl Millet)', ref: 2550, range: [2250, 2950] },
};

const GENERIC_BASELINE = { name: 'Commodity', ref: 2450, range: [2100, 2900] };

const HUB_TIER_FACTOR = {
  'bowenpally market yard': 1.03,
  guntur: 1.035,
  'market yard kurnool': 1.025,
  ongole: 1.02,
  kakinada: 1.02,
  chittoor: 1.015,
  hindupur: 1.015,
  'bhadrachalam apmc': 1.01,
  'darsi apmc': 1.01,
  srikalahasti: 1.01,
  koratla: 1.005,
};

function stableHash(input) {
  let hash = 2166136261;
  const str = String(input || '');
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function safePositive(val) {
  const num = Number(val);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function normalizeSlug(val) {
  return String(val || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function resolveBaseline(crop, referencePrice, typicalRange) {
  const slug = normalizeSlug(crop);
  const staticCrop = CROPS.find(
    (c) => c.id === slug || normalizeSlug(c.name) === slug
  );

  const safeRef = safePositive(referencePrice);
  if (safeRef !== null) {
    const minP =
      Array.isArray(typicalRange) && safePositive(typicalRange[0]) !== null
        ? Number(typicalRange[0])
        : Math.round(safeRef * 0.9);
    const maxP =
      Array.isArray(typicalRange) && safePositive(typicalRange[1]) !== null
        ? Number(typicalRange[1])
        : Math.round(safeRef * 1.12);
    return { ref: safeRef, range: [minP, Math.max(minP + 10, maxP)], isGeneric: false };
  }

  if (staticCrop && safePositive(staticCrop.referencePricePerQuintal)) {
    return {
      ref: staticCrop.referencePricePerQuintal,
      range: staticCrop.typicalRange || [
        Math.round(staticCrop.referencePricePerQuintal * 0.9),
        Math.round(staticCrop.referencePricePerQuintal * 1.12),
      ],
      isGeneric: false,
    };
  }

  if (CROP_PRICE_BASELINES[slug]) {
    return { ...CROP_PRICE_BASELINES[slug], isGeneric: false };
  }

  for (const [key, val] of Object.entries(CROP_PRICE_BASELINES)) {
    if (slug && (slug.includes(key) || key.includes(slug))) {
      return { ...val, isGeneric: false };
    }
  }

  return { ...GENERIC_BASELINE, isGeneric: true };
}

export function generateDeterministicDemoPrice({
  crop = 'wheat',
  variety = '',
  state = '',
  district = '',
  market = '',
  referencePrice = null,
  typicalRange = null,
  historyPrices = null,
} = {}) {
  const resolved = resolveBaseline(crop, referencePrice, typicalRange);
  let { ref } = resolved;
  let [minP, maxP] = resolved.range;

  const validHist = Array.isArray(historyPrices)
    ? historyPrices.map(safePositive).filter((n) => n !== null)
    : [];
  if (validHist.length > 0) {
    const avg = validHist.reduce((a, b) => a + b, 0) / validHist.length;
    ref = avg;
    minP = Math.min(minP, Math.round(avg * 0.9));
    maxP = Math.max(maxP, Math.round(avg * 1.12));
  }

  const cropKey = normalizeMandiKey(crop || 'generic');
  const varietyKey = normalizeMandiKey(variety || '');
  const stateKey = normalizeMandiKey(state || '');
  const districtKey = normalizeMandiKey(district || '');
  const marketKey = normalizeMandiKey(market || '');

  const hash = stableHash(
    `${stateKey}||${districtKey}||${marketKey}||${cropKey}||${varietyKey}`
  );
  const spread = 0.955 + (hash % 91) / 1000;
  const tier = HUB_TIER_FACTOR[marketKey] ?? 1.0;
  const varietyFactor = varietyKey
    ? 0.98 + (stableHash(`var||${varietyKey}`) % 41) / 1000
    : 1.0;

  const rounded = Math.round((ref * spread * tier * varietyFactor) / 10) * 10;
  const clamped = Math.min(maxP, Math.max(minP, rounded));
  const pricePerQuintal = Math.max(100, clamped);

  return {
    crop: String(crop || 'Commodity'),
    cropId: normalizeSlug(crop || 'commodity') || 'commodity',
    variety: variety || null,
    state: state || null,
    district: district || null,
    market: market || null,
    pricePerQuintal,
    minPrice: null,
    maxPrice: null,
    modalPrice: null,
    priceUnit: PRICE_UNIT,
    priceType: 'DEMO',
    isActualPrice: false,
    isDemoFallback: true,
    isDemoPrice: true,
    isGenericEstimate: resolved.isGeneric,
    priceSource: resolved.isGeneric ? 'demo_generic_estimate' : 'demo_crop_estimate',
    source: resolved.isGeneric
      ? 'Generic Demo Estimate (Illustrative)'
      : 'Deterministic Demo Fallback',
    priceDate: null,
    priceDateDisplay: null,
    generatedAt: new Date().toISOString(),
    disclaimer: DEMO_PRICE_TOOLTIP,
  };
}

export function isActualPriceRecord(record) {
  if (!record || typeof record !== 'object') return false;
  if (record.isDirectoryOnly === true) return false;
  if (record.isDemoFallback === true || record.isDemoPrice === true) return false;
  if (String(record.priceType || '').toUpperCase() === 'DEMO') return false;
  return record.isActualPrice === true && safePositive(record.pricePerQuintal ?? record.modalPrice) !== null;
}

export function resolveMarketPrice({
  crop,
  variety,
  state,
  district,
  market,
  realPrice,
  isActual = false,
  priceDate = null,
  priceDateDisplay = null,
  priceSource = null,
  referencePrice = null,
  typicalRange = null,
  historyPrices = null,
} = {}) {
  const validReal = isActual ? safePositive(realPrice) : null;
  if (validReal !== null) {
    return {
      crop: crop || 'Commodity',
      cropId: normalizeSlug(crop || 'commodity'),
      variety: variety || null,
      state: state || null,
      district: district || null,
      market: market || null,
      pricePerQuintal: validReal,
      priceUnit: PRICE_UNIT,
      priceType: 'REAL',
      isActualPrice: true,
      isDemoFallback: false,
      isDemoPrice: false,
      isGenericEstimate: false,
      priceSource: priceSource || 'agmarknet_mandi',
      source: 'AGMARKNET Mandi Dataset',
      priceDate,
      priceDateDisplay,
      generatedAt: new Date().toISOString(),
      disclaimer: null,
    };
  }

  return generateDeterministicDemoPrice({
    crop,
    variety,
    state,
    district,
    market,
    referencePrice,
    typicalRange,
    historyPrices,
  });
}

export function enrichMarketWithPriceFallback(
  marketObj,
  { crop = 'wheat', variety = null } = {}
) {
  if (!marketObj || typeof marketObj !== 'object') return marketObj;
  if (isActualPriceRecord(marketObj)) {
    return {
      ...marketObj,
      priceType: 'REAL',
      isActualPrice: true,
      isDemoFallback: false,
      isDemoPrice: false,
    };
  }

  // If backend already attached a valid demo price, preserve it with normalized flags
  const existingDemo = safePositive(marketObj.pricePerQuintal);
  if (
    existingDemo !== null &&
    (marketObj.isDemoFallback === true ||
      marketObj.isDemoPrice === true ||
      String(marketObj.priceType || '').toUpperCase() === 'DEMO')
  ) {
    return {
      ...marketObj,
      pricePerQuintal: existingDemo,
      priceType: 'DEMO',
      isActualPrice: false,
      isDemoFallback: true,
      isDemoPrice: true,
      disclaimer: marketObj.disclaimer || DEMO_PRICE_TOOLTIP,
    };
  }

  const demo = generateDeterministicDemoPrice({
    crop: marketObj.commodityNormalized || marketObj.commodity || crop,
    variety: marketObj.variety || variety,
    state: marketObj.state,
    district: marketObj.district,
    market: marketObj.market || marketObj.name,
  });

  return {
    ...marketObj,
    commodity: marketObj.commodity || demo.crop,
    commodityNormalized: marketObj.commodityNormalized || demo.crop,
    pricePerQuintal: demo.pricePerQuintal,
    priceUnit: PRICE_UNIT,
    priceType: 'DEMO',
    isActualPrice: false,
    isDemoFallback: true,
    isDemoPrice: true,
    isGenericEstimate: demo.isGenericEstimate,
    priceSource: demo.priceSource,
    source: demo.source,
    priceFreshnessLabel: demo.disclaimer,
    generatedAt: demo.generatedAt,
    disclaimer: demo.disclaimer,
  };
}
