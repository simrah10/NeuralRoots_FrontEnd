/**
 * Realistic sample agricultural markets (mandis) for demonstration.
 * NOTE: Distances, sample prices, and fees are demonstration data—not live mandi quotes.
 * Replace with a Flask API call (e.g. GET /api/markets?location=...&crop=...) in production.
 */

export const MARKETS = [
  {
    id: 'local-mandi',
    name: 'Local Block Mandi',
    location: 'Nearby Town Center',
    type: 'Local Mandi',
    distanceKm: 12,
    transportPerKmPerQuintal: 2.1,
    transportBaseFee: 280,
    loadingPerQuintal: 32,
    marketFeeRate: 0.015, // 1.5% mandi cess + commission estimate
    demandLevel: 'Moderate',
    paymentSpeed: 'Same day',
    priceFactorByCrop: {
      wheat: 0.96,
      rice: 0.97,
      tomato: 0.99,
      onion: 0.95,
      potato: 0.97,
      soybean: 0.96,
    },
    highlights: ['Shortest travel distance', 'Fast same-day payment'],
  },
  {
    id: 'greenfield-apmc',
    name: 'Greenfield Regional APMC',
    location: 'District Market Yard',
    type: 'Regional APMC',
    distanceKm: 34,
    transportPerKmPerQuintal: 1.85,
    transportBaseFee: 460,
    loadingPerQuintal: 38,
    marketFeeRate: 0.02, // 2%
    demandLevel: 'High',
    paymentSpeed: 'Within 24 hours',
    priceFactorByCrop: {
      wheat: 1.055,
      rice: 1.035,
      tomato: 1.07,
      onion: 1.065,
      potato: 1.045,
      soybean: 1.05,
    },
    highlights: ['Strong wholesale buyer competition', 'Digital weighing available'],
  },
  {
    id: 'valley-hub',
    name: 'Valley Agro Hub',
    location: 'Highway Corridor Yard',
    type: 'Wholesale Hub',
    distanceKm: 56,
    transportPerKmPerQuintal: 1.7,
    transportBaseFee: 640,
    loadingPerQuintal: 40,
    marketFeeRate: 0.018, // 1.8%
    demandLevel: 'High',
    paymentSpeed: '1–2 days',
    priceFactorByCrop: {
      wheat: 1.08,
      rice: 1.05,
      tomato: 1.09,
      onion: 1.095,
      potato: 1.08,
      soybean: 1.075,
    },
    highlights: ['Highest sample headline price', 'Direct retail chain buyers'],
  },
  {
    id: 'krishi-cooperative',
    name: 'Krishi Vikas Co-op Yard',
    location: 'East Taluka Junction',
    type: 'Cooperative',
    distanceKm: 22,
    transportPerKmPerQuintal: 1.95,
    transportBaseFee: 340,
    loadingPerQuintal: 26,
    marketFeeRate: 0.01, // 1.0% low co-op fee
    demandLevel: 'Good',
    paymentSpeed: 'Within 24 hours',
    priceFactorByCrop: {
      wheat: 1.015,
      rice: 1.01,
      tomato: 1.02,
      onion: 1.01,
      potato: 1.015,
      soybean: 1.02,
    },
    highlights: ['Lowest market fee (1%)', 'Reduced loading charges'],
  },
  {
    id: 'metro-terminal',
    name: 'Metro Terminal Market',
    location: 'City Outer Ring Road',
    type: 'Terminal Market',
    distanceKm: 88,
    transportPerKmPerQuintal: 1.55,
    transportBaseFee: 980,
    loadingPerQuintal: 46,
    marketFeeRate: 0.025, // 2.5%
    demandLevel: 'Very High',
    paymentSpeed: '2–3 days',
    priceFactorByCrop: {
      wheat: 1.095,
      rice: 1.06,
      tomato: 1.11,
      onion: 1.105,
      potato: 1.09,
      soybean: 1.085,
    },
    highlights: ['Large bulk buyer volume', 'Longer transport increases total cost'],
  },
];

export const MARKET_TYPES = ['All', 'Local Mandi', 'Cooperative', 'Regional APMC', 'Wholesale Hub', 'Terminal Market'];
