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
import { resolveDistanceAndTransport } from '../utils/distanceTransport.js';
import {
  DEMO_PRICE_TOOLTIP,
  generateDeterministicDemoPrice,
} from '../services/marketPriceService.js';

export const DEMO_PRICE_DISCLAIMER = DEMO_PRICE_TOOLTIP;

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
  return generateDeterministicDemoPrice({
    crop: cropRef.id || cropRef.name,
    state: entry.state,
    district: entry.district,
    market: entry.market,
    referencePrice: cropRef.referencePricePerQuintal,
    typicalRange: cropRef.typicalRange,
  }).pricePerQuintal;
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
  const demoRecord = generateDeterministicDemoPrice({
    crop: cropInput?.cropId || cropObj?.id || 'wheat',
    variety: cropInput?.variety || '',
    state: entry.state,
    district: entry.district,
    market: entry.market,
    referencePrice: cropObj?.referencePricePerQuintal ?? null,
    typicalRange: cropObj?.typicalRange ?? null,
  });
  if (!demoRecord) return null;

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
    distanceKm: null,
    transportPerKmPerQuintal: 0,
    transportBaseFee: 0,
    loadingPerQuintal,
    marketFeeRate,
    paymentSpeed: null,
    demandLevel: null,
    highlights: [],
  };

  const { distanceKm, transportCost } = resolveDistanceAndTransport({
    market: {
      ...syntheticMarket,
      latitude: entry.latitude,
      longitude: entry.longitude,
    },
    farmerLocation: cropInput?.location || '',
  });

  const breakdown = calculateMarketBreakdown(
    { ...syntheticMarket, distanceKm },
    cropInput,
    {
      waitDays,
      overridePricePerQuintal: demoRecord.pricePerQuintal,
      overrideTransportCost: transportCost,
    }
  );

  return {
    ...breakdown,
    distanceKm,
    transportCost,
    commodity: demoRecord.crop,
    commodityNormalized: demoRecord.crop,
    variety: demoRecord.variety,
    minPrice: demoRecord.minPrice,
    maxPrice: demoRecord.maxPrice,
    modalPrice: demoRecord.modalPrice,
    availableQuantityQuintals: demoRecord.availableQuantityQuintals,
    arrivalDate: demoRecord.arrivalDate,
    priceDate: demoRecord.priceDate,
    priceDateDisplay: demoRecord.priceDateDisplay,
    latitude: entry.latitude,
    longitude: entry.longitude,
    coordinateSource: entry.coordinateSource,
    coordinateSourceUrl: entry.coordinateSourceUrl,
    coordinateProvenance: entry.coordinateProvenance,
    priceType: 'demo',
    dataSourceClassification: 'DEMO',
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

    const hadBackendTransport =
      typeof enriched.transportCost === 'number' &&
      Number.isFinite(enriched.transportCost) &&
      enriched.transportCost >= 0;

    const { distanceKm, transportCost } = resolveDistanceAndTransport({
      market: enriched,
      farmerLocation: cropInput?.location || '',
    });

    const numOrZero = (val) => {
      const n = Number(val);
      return Number.isFinite(n) && n >= 0 ? n : 0;
    };

    let totalExpenses = numOrZero(enriched.totalExpenses);
    let netProceeds = Number.isFinite(Number(enriched.netProceeds))
      ? Math.round(Number(enriched.netProceeds))
      : 0;
    let netPerQuintal = Number.isFinite(Number(enriched.netPerQuintal))
      ? Math.round(Number(enriched.netPerQuintal))
      : 0;
    let expenseRatioPct = Number.isFinite(Number(enriched.expenseRatioPct))
      ? Number(enriched.expenseRatioPct)
      : 0;

    // Incorporate resolved transportCost ONCE when backend omitted it (never double-count!)
    if (!hadBackendTransport && transportCost > 0) {
      const hasComponentBreakdown =
        enriched.loadingCost !== undefined ||
        enriched.marketFees !== undefined ||
        enriched.storageCost !== undefined ||
        enriched.spoilageLoss !== undefined;
      const nonTransportExpenses = hasComponentBreakdown
        ? Math.round(
            numOrZero(enriched.loadingCost) +
              numOrZero(enriched.unloadingCost) +
              numOrZero(enriched.marketFees) +
              numOrZero(enriched.storageCost) +
              numOrZero(enriched.spoilageLoss) +
              numOrZero(enriched.otherCosts)
          )
        : Math.round(totalExpenses);

      const safeTransport = Math.round(numOrZero(transportCost));
      totalExpenses = nonTransportExpenses + safeTransport;

      const qtyQuintals =
        typeof enriched.quantityQuintals === 'number' &&
        Number.isFinite(enriched.quantityQuintals) &&
        enriched.quantityQuintals > 0
          ? enriched.quantityQuintals
          : null;
      const grossRevenue =
        typeof enriched.grossRevenue === 'number' && Number.isFinite(enriched.grossRevenue)
          ? Math.round(enriched.grossRevenue)
          : qtyQuintals !== null
          ? Math.round(Number(enriched.pricePerQuintal) * qtyQuintals)
          : Math.round(netProceeds + nonTransportExpenses);

      netProceeds = Math.round(grossRevenue - totalExpenses);
      netPerQuintal =
        qtyQuintals !== null ? Math.round(netProceeds / qtyQuintals) : netProceeds;
      expenseRatioPct =
        grossRevenue > 0 ? Number(((totalExpenses / grossRevenue) * 100).toFixed(1)) : 0;
    }

    actualRows.push({
      ...enriched,
      distanceKm,
      transportCost,
      totalExpenses,
      netProceeds,
      netPerQuintal,
      expenseRatioPct,
      priceType: 'actual',
      dataSourceClassification: 'REAL',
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
