/**
 * Deterministic demonstration (mock) prices for the 23 coordinate-backed mandis
 * in `src/data/mandiLocationsData.js`.
 *
 * IMPORTANT:
 * - Used ONLY as a fallback in Compare Markets when no actual AGMARKNET CSV/API
 *   price record is available for a mapped mandi.
 * - Actual AGMARKNET prices ALWAYS take strict priority and are NEVER replaced.
 * - Every price is deterministic (derived from a stable hash + mandi tier) — never random.
 * - These values are simulated for prototype demonstration and are NOT live market rates.
 */

import { CROPS, getCropById } from './cropsData.js';
import {
  PUBLISHED_MANDI_COORDINATES,
  findPublishedCoordinates,
  attachPublishedCoordinates,
  normalizeMandiKey,
} from './mandiLocationsData.js';
import { calculateMarketBreakdown } from '../utils/calculations.js';

export const DEMO_PRICE_DISCLAIMER =
  'Demo prices are simulated for prototype demonstration and are not live market rates.';

/** Optional extra crop baselines for backend-supplied crop IDs outside static CROPS. */
const EXTRA_CROP_BASELINES = {
  cotton: {
    id: 'cotton',
    name: 'Cotton',
    referencePricePerQuintal: 8900,
    typicalRange: [8200, 9600],
  },
  groundnut: {
    id: 'groundnut',
    name: 'Groundnut',
    referencePricePerQuintal: 6800,
    typicalRange: [6200, 7600],
  },
  maize: {
    id: 'maize',
    name: 'Maize',
    referencePricePerQuintal: 2250,
    typicalRange: [2050, 2480],
  },
  chilli: {
    id: 'chilli',
    name: 'Chilli',
    referencePricePerQuintal: 14500,
    typicalRange: [12800, 16800],
  },
};

/** Small deterministic hub adjustment reflecting typical wholesale yard volume tiers. */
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

/** Stable FNV-1a 32-bit string hash returning an unsigned integer. */
function stableHash(input) {
  let hash = 2166136261;
  const str = String(input);
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function getCropReference(cropId, cropObj) {
  const staticCrop = CROPS.find((c) => c.id === cropId);
  if (staticCrop) {
    return {
      id: staticCrop.id,
      name: staticCrop.name,
      referencePricePerQuintal: staticCrop.referencePricePerQuintal,
      typicalRange: staticCrop.typicalRange,
    };
  }
  const extra = EXTRA_CROP_BASELINES[String(cropId || '').toLowerCase()];
  if (extra) return extra;
  const refPrice =
    typeof cropObj?.referencePricePerQuintal === 'number' && cropObj.referencePricePerQuintal > 0
      ? cropObj.referencePricePerQuintal
      : getCropById(cropId).referencePricePerQuintal;
  return {
    id: cropObj?.id || cropId || 'wheat',
    name: cropObj?.name || 'Wheat',
    referencePricePerQuintal: refPrice,
    typicalRange: [Math.round(refPrice * 0.9), Math.round(refPrice * 1.12)],
  };
}

function computeDemoPrice(entry, cropRef) {
  const marketKey = normalizeMandiKey(entry.market);
  const hash = stableHash(`${entry.state}||${entry.district}||${entry.market}||${cropRef.id}`);
  // Deterministic spread between -4.5% and +4.5%
  const spreadFactor = 0.955 + (hash % 91) / 1000;
  const tierFactor = HUB_TIER_FACTOR[marketKey] ?? 1.0;
  const raw = cropRef.referencePricePerQuintal * spreadFactor * tierFactor;
  const rounded = Math.round(raw / 10) * 10;
  const [minP, maxP] = cropRef.typicalRange;
  return Math.min(maxP, Math.max(minP, rounded));
}

function makeMandiKey(state, district, market) {
  return `${normalizeMandiKey(state)}||${normalizeMandiKey(district)}||${normalizeMandiKey(market)}`;
}

/**
 * Complete deterministic mock pricing dataset covering ALL 23 mapped mandis
 * across all 6 supported frontend crops (23 × 6 = 138 deterministic records).
 */
export const MOCK_MANDI_PRICES = CROPS.flatMap((crop) =>
  PUBLISHED_MANDI_COORDINATES.map((entry) => ({
    cropId: crop.id,
    cropName: crop.name,
    mandiName: entry.market,
    market: entry.market,
    district: entry.district,
    state: entry.state,
    pricePerQuintal: computeDemoPrice(entry, crop),
    priceType: 'demo',
    isDemoPrice: true,
    isActualPrice: false,
    isDemoFallback: true,
    latitude: entry.latitude,
    longitude: entry.longitude,
    coordinateSource: entry.coordinateSource,
    coordinateSourceUrl: entry.coordinateSourceUrl,
    coordinateProvenance: entry.coordinateProvenance,
  }))
);

const MOCK_PRICE_INDEX = new Map(
  MOCK_MANDI_PRICES.map((item) => [
    `${item.cropId}||${makeMandiKey(item.state, item.district, item.market)}`,
    item,
  ])
);

/**
 * Look up a deterministic demo price record for a specific coordinate-backed mandi and crop.
 * Returns null if the mandi is not in PUBLISHED_MANDI_COORDINATES.
 */
export function getMockMandiPrice(entry, cropId, cropObj = null) {
  if (!entry || typeof entry !== 'object') return null;
  const coordEntry = findPublishedCoordinates(entry);
  if (!coordEntry) return null;

  const indexed = MOCK_PRICE_INDEX.get(
    `${cropId}||${makeMandiKey(coordEntry.state, coordEntry.district, coordEntry.market)}`
  );
  if (indexed) return indexed;

  // For backend-supplied crop IDs outside static CROPS (e.g. cotton, groundnut)
  const cropRef = getCropReference(cropId, cropObj);
  return {
    cropId: cropRef.id,
    cropName: cropRef.name,
    mandiName: coordEntry.market,
    market: coordEntry.market,
    district: coordEntry.district,
    state: coordEntry.state,
    pricePerQuintal: computeDemoPrice(coordEntry, cropRef),
    priceType: 'demo',
    isDemoPrice: true,
    isActualPrice: false,
    isDemoFallback: true,
    latitude: coordEntry.latitude,
    longitude: coordEntry.longitude,
    coordinateSource: coordEntry.coordinateSource,
    coordinateSourceUrl: coordEntry.coordinateSourceUrl,
    coordinateProvenance: coordEntry.coordinateProvenance,
  };
}

function isVerifiedActualMarket(market) {
  if (!market || typeof market !== 'object') return false;
  if (market.isDirectoryOnly === true) return false;
  if (market.isActualPrice !== true) return false;
  if (market.isDemoFallback === true) return false;
  if (
    typeof market.pricePerQuintal !== 'number' ||
    !Number.isFinite(market.pricePerQuintal) ||
    market.pricePerQuintal <= 0
  ) {
    return false;
  }
  return Boolean(findPublishedCoordinates(market));
}

function buildDemoMarketRecord(entry, cropInput, cropObj, waitDays) {
  const demo = getMockMandiPrice(entry, cropInput?.cropId || cropObj?.id, cropObj);
  if (!demo) return null;

  const hash = stableHash(`meta||${entry.state}||${entry.district}||${entry.market}`);
  const marketFeeRate = 0.015 + (hash % 3) * 0.0025; // 1.5%, 1.75%, or 2.0%
  const loadingPerQuintal = 30 + (hash % 4) * 3; // ₹30, ₹33, ₹36, or ₹39

  const syntheticMarket = {
    id: `demo-${entry.state === 'Telangana' ? 'ts' : 'ap'}-${normalizeMandiKey(entry.market).replace(/\s+/g, '-')}`,
    name: entry.market,
    market: entry.market,
    district: entry.district,
    state: entry.state,
    location: `${entry.district}, ${entry.state}`,
    type: entry.market.toLowerCase().endsWith('apmc') ? 'Regional APMC' : null,
    distanceKm: null, // never invent distances
    transportPerKmPerQuintal: 0,
    transportBaseFee: 0,
    loadingPerQuintal,
    marketFeeRate,
    paymentSpeed: null,
    demandLevel: null,
    highlights: [],
  };

  const breakdown = calculateMarketBreakdown(syntheticMarket, cropInput, {
    waitDays,
    overridePricePerQuintal: demo.pricePerQuintal,
    overrideTransportCost: 0, // exclude unverified transport from arithmetic; exposed as null below
  });

  return {
    ...breakdown,
    distanceKm: null, // never invent/display fake km distance
    transportCost: null, // never invent/display fake transport cost
    commodity: demo.cropName,
    commodityNormalized: demo.cropName,
    latitude: entry.latitude,
    longitude: entry.longitude,
    coordinateSource: entry.coordinateSource,
    coordinateSourceUrl: entry.coordinateSourceUrl,
    coordinateProvenance: entry.coordinateProvenance,
    priceType: 'demo',
    isDemoPrice: true,
    isActualPrice: false,
    isDemoFallback: true,
    isDirectoryOnly: false,
  };
}

/**
 * Merge verified actual AGMARKNET markets with deterministic demo prices for all
 * remaining mapped mandis in PUBLISHED_MANDI_COORDINATES.
 *
 * Strict priority:
 * 1. Actual AGMARKNET CSV/API price (never overwritten by demo).
 * 2. Deterministic demo price only when no actual price exists for that mapped mandi.
 *
 * Actual markets are always ordered before demo markets.
 */
export function buildCompareMarketsWithDemoFallback({
  actualMarkets = [],
  cropInput,
  crop = null,
  waitDays = 0,
}) {
  const actualRows = [];
  const coveredKeys = new Set();

  for (const market of Array.isArray(actualMarkets) ? actualMarkets : []) {
    if (!isVerifiedActualMarket(market)) continue;
    const key = makeMandiKey(market.state, market.district, market.market || market.name);
    const enriched = attachPublishedCoordinates(market);
    actualRows.push({
      ...enriched,
      priceType: 'actual',
      isDemoPrice: false,
    });
    coveredKeys.add(key);
  }

  const demoRows = [];
  for (const entry of PUBLISHED_MANDI_COORDINATES) {
    const key = makeMandiKey(entry.state, entry.district, entry.market);
    if (coveredKeys.has(key)) continue; // actual price ALWAYS wins
    const record = buildDemoMarketRecord(entry, cropInput, crop, waitDays);
    if (record) demoRows.push(record);
  }

  const byNetDesc = (a, b) => {
    const na = typeof a.netProceeds === 'number' && Number.isFinite(a.netProceeds) ? a.netProceeds : -Infinity;
    const nb = typeof b.netProceeds === 'number' && Number.isFinite(b.netProceeds) ? b.netProceeds : -Infinity;
    return nb - na;
  };

  actualRows.sort(byNetDesc);
  demoRows.sort(byNetDesc);

  return {
    actualMarkets: actualRows,
    demoMarkets: demoRows,
    markets: [...actualRows, ...demoRows],
  };
}
