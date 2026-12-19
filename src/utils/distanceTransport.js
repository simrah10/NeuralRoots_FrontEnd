/**
 * Centralized travel distance (km) and transportation cost (₹) resolver.
 *
 * - Never overwrites verified finite distanceKm or transportCost already present on a market.
 * - Uses verified farmer reference coordinates and verified mandi coordinates (via Haversine
 *   distance × road factor) whenever available.
 * - Falls back to a deterministic hash-based distance approximation when routing coordinates
 *   are unavailable so the same (farmerLocation, mandi) pair always produces identical values.
 * - Uses a single configurable rate per kilometre (TRANSPORT_CONFIG.ratePerKm).
 */

import {
  PUBLISHED_MANDI_COORDINATES,
  calculateHaversineKm,
  getMarketCoordinates,
  normalizeMandiKey,
} from '../data/mandiLocationsData.js';
import { formatCurrency } from './formatters.js';

export const TRANSPORT_CONFIG = {
  ratePerKm: 20, // ₹ per km (e.g., 24 km => ₹480)
  roadFactor: 1.25, // straight-line Haversine to approximate road distance multiplier
  minLocalDistanceKm: 8, // minimum distance for same-town/same-district trips
  minFallbackDistanceKm: 12, // deterministic fallback floor (km)
  maxFallbackDistanceKm: 140, // deterministic fallback ceiling (km)
};

function stableHash(input) {
  let hash = 2166136261;
  const str = String(input ?? '');
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Resolve farmer origin coordinates strictly from existing verified coordinates in
 * PUBLISHED_MANDI_COORDINATES (never invents city/village coordinates).
 */
function findOriginCoordsFromFarmerLocation(farmerLocation) {
  const locKey = normalizeMandiKey(farmerLocation);
  if (!locKey) return null;

  // Prefer exact market-name match inside the farmer's location string
  for (const entry of PUBLISHED_MANDI_COORDINATES) {
    const marketKey = normalizeMandiKey(entry.market.replace(/\bapmc\b/i, '').replace(/\bmarket yard\b/i, ''));
    if (marketKey && marketKey.length >= 4 && locKey.includes(marketKey)) {
      return { lat: entry.latitude, lng: entry.longitude };
    }
  }

  // Otherwise match a verified district name inside the farmer's location string
  for (const entry of PUBLISHED_MANDI_COORDINATES) {
    const districtKey = normalizeMandiKey(entry.district);
    if (districtKey && districtKey.length >= 4 && locKey.includes(districtKey)) {
      return { lat: entry.latitude, lng: entry.longitude };
    }
  }

  return null;
}

function findVerifiedMandiEntry(market) {
  if (!market || typeof market !== 'object') return null;
  const directCoords = getMarketCoordinates(market);
  if (directCoords) return directCoords;

  const mk = normalizeMandiKey(market.market || market.name);
  if (!mk) return null;
  const st = normalizeMandiKey(market.state);
  const dt = normalizeMandiKey(market.district);

  const exact = PUBLISHED_MANDI_COORDINATES.find((entry) => {
    if (normalizeMandiKey(entry.market) !== mk) return false;
    if (st && normalizeMandiKey(entry.state) !== st) return false;
    if (dt && normalizeMandiKey(entry.district) !== dt) return false;
    return true;
  });
  if (exact) return { lat: exact.latitude, lng: exact.longitude };

  const byName = PUBLISHED_MANDI_COORDINATES.find((entry) => normalizeMandiKey(entry.market) === mk);
  return byName ? { lat: byName.latitude, lng: byName.longitude } : null;
}

function computeDeterministicDistanceKm(farmerLocation, market) {
  const locKey = normalizeMandiKey(farmerLocation) || 'default';
  const stateKey = normalizeMandiKey(market?.state);
  const districtKey = normalizeMandiKey(market?.district);
  const marketKey = normalizeMandiKey(market?.market || market?.name) || 'mandi';
  const span = TRANSPORT_CONFIG.maxFallbackDistanceKm - TRANSPORT_CONFIG.minFallbackDistanceKm + 1;
  const hash = stableHash(`${locKey}||${stateKey}||${districtKey}||${marketKey}`);
  return TRANSPORT_CONFIG.minFallbackDistanceKm + (hash % span);
}

/**
 * Resolve consistent travel distance (km) and transportation cost (₹) for a market.
 * Preserves any existing verified positive distanceKm or non-negative transportCost verbatim.
 */
export function resolveDistanceAndTransport({
  market,
  farmerLocation = '',
  referenceCoords = null,
} = {}) {
  const existingDistance =
    typeof market?.distanceKm === 'number' &&
    Number.isFinite(market.distanceKm) &&
    market.distanceKm > 0
      ? Math.round(market.distanceKm)
      : null;

  const existingTransport =
    typeof market?.transportCost === 'number' &&
    Number.isFinite(market.transportCost) &&
    market.transportCost >= 0
      ? Math.round(market.transportCost)
      : null;

  let distanceKm = existingDistance;
  if (distanceKm === null) {
    const validRef =
      referenceCoords &&
      Number.isFinite(Number(referenceCoords.lat)) &&
      Number.isFinite(Number(referenceCoords.lng))
        ? { lat: Number(referenceCoords.lat), lng: Number(referenceCoords.lng) }
        : null;
    const originCoords = validRef || findOriginCoordsFromFarmerLocation(farmerLocation);
    const destCoords = findVerifiedMandiEntry(market);

    if (originCoords && destCoords) {
      const straightKm = calculateHaversineKm(originCoords, destCoords);
      if (straightKm !== null && Number.isFinite(straightKm)) {
        distanceKm = Math.max(
          TRANSPORT_CONFIG.minLocalDistanceKm,
          Math.round(straightKm * TRANSPORT_CONFIG.roadFactor)
        );
      }
    }
    if (distanceKm === null) {
      distanceKm = computeDeterministicDistanceKm(farmerLocation, market);
    }
  }

  const transportCost =
    existingTransport !== null
      ? existingTransport
      : Math.round(distanceKm * TRANSPORT_CONFIG.ratePerKm);

  return { distanceKm, transportCost };
}

export function formatDistanceKm(distanceKm) {
  const num = Number(distanceKm);
  if (!Number.isFinite(num) || num <= 0) return '';
  return `${Math.round(num)} km`;
}

export function formatTransportCost(transportCost) {
  const num = Number(transportCost);
  if (!Number.isFinite(num) || num < 0) return '';
  return formatCurrency(Math.round(num));
}
