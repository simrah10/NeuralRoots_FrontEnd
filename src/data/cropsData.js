/**
 * Sample crop metadata for "Sell Smart, Not Fast".
 * NOTE: All prices, trends, and spoilage rates are realistic demonstration values,
 * NOT live market prices. Designed to be replaced by a Flask backend API.
 */

export const CROPS = [
  {
    id: 'wheat',
    name: 'Wheat',
    category: 'Grain',
    defaultUnit: 'quintals',
    referencePricePerQuintal: 2425,
    typicalRange: [2280, 2620],
    shelfLifeDays: {
      proper: 90,
      basic: 40,
      none: 12,
    },
    dailySpoilageRate: {
      proper: 0.0005, // 0.05% per day
      basic: 0.0018,
      none: 0.006,
    },
    storageCostPerQuintalPerDay: {
      proper: 1.8,
      basic: 0.8,
      none: 0,
    },
    trendDirection: 'rising',
    trend7DayPct: 2.6,
    waitGainPerDayPct: 0.35, // estimated modest gain if held
    peakWaitDay: 14,
    priceHistory: [
      { day: 'Day -14', price: 2340, type: 'sample' },
      { day: 'Day -10', price: 2365, type: 'sample' },
      { day: 'Day -7', price: 2380, type: 'sample' },
      { day: 'Day -3', price: 2405, type: 'sample' },
      { day: 'Today', price: 2425, type: 'sample' },
      { day: '+3 Days', price: 2450, type: 'estimate' },
      { day: '+7 Days', price: 2485, type: 'estimate' },
      { day: '+14 Days', price: 2530, type: 'estimate' },
    ],
    tip: 'Clean, dry wheat with under 12% moisture usually attracts Grade A buyers and lower deductions.',
  },
  {
    id: 'rice',
    name: 'Rice (Paddy)',
    category: 'Grain',
    defaultUnit: 'quintals',
    referencePricePerQuintal: 2320,
    typicalRange: [2150, 2550],
    shelfLifeDays: {
      proper: 100,
      basic: 45,
      none: 14,
    },
    dailySpoilageRate: {
      proper: 0.0006,
      basic: 0.002,
      none: 0.0055,
    },
    storageCostPerQuintalPerDay: {
      proper: 2.0,
      basic: 0.9,
      none: 0,
    },
    trendDirection: 'steady',
    trend7DayPct: 1.1,
    waitGainPerDayPct: 0.14,
    peakWaitDay: 12,
    priceHistory: [
      { day: 'Day -14', price: 2290, type: 'sample' },
      { day: 'Day -10', price: 2295, type: 'sample' },
      { day: 'Day -7', price: 2305, type: 'sample' },
      { day: 'Day -3', price: 2315, type: 'sample' },
      { day: 'Today', price: 2320, type: 'sample' },
      { day: '+3 Days', price: 2330, type: 'estimate' },
      { day: '+7 Days', price: 2345, type: 'estimate' },
      { day: '+14 Days', price: 2365, type: 'estimate' },
    ],
    tip: 'When paddy prices are steady, selling sooner often avoids unnecessary storage fees.',
  },
  {
    id: 'tomato',
    name: 'Tomato',
    category: 'Vegetable',
    defaultUnit: 'kg',
    referencePricePerQuintal: 2100, // ₹21/kg
    typicalRange: [1500, 2800],
    shelfLifeDays: {
      proper: 12,
      basic: 5,
      none: 2,
    },
    dailySpoilageRate: {
      proper: 0.018,
      basic: 0.045,
      none: 0.095,
    },
    storageCostPerQuintalPerDay: {
      proper: 12.0,
      basic: 3.5,
      none: 0,
    },
    trendDirection: 'volatile',
    trend7DayPct: -3.2,
    waitGainPerDayPct: -0.25,
    peakWaitDay: 2,
    priceHistory: [
      { day: 'Day -14', price: 2280, type: 'sample' },
      { day: 'Day -10', price: 2360, type: 'sample' },
      { day: 'Day -7', price: 2190, type: 'sample' },
      { day: 'Day -3', price: 2140, type: 'sample' },
      { day: 'Today', price: 2100, type: 'sample' },
      { day: '+3 Days', price: 2050, type: 'estimate' },
      { day: '+7 Days', price: 2020, type: 'estimate' },
      { day: '+14 Days', price: 1980, type: 'estimate' },
    ],
    tip: 'Tomatoes spoil rapidly. Selling quickly at the best nearby market protects your net profit.',
  },
  {
    id: 'onion',
    name: 'Onion',
    category: 'Vegetable',
    defaultUnit: 'quintals',
    referencePricePerQuintal: 2680,
    typicalRange: [2300, 3200],
    shelfLifeDays: {
      proper: 60,
      basic: 25,
      none: 8,
    },
    dailySpoilageRate: {
      proper: 0.0025,
      basic: 0.007,
      none: 0.022,
    },
    storageCostPerQuintalPerDay: {
      proper: 3.2,
      basic: 1.4,
      none: 0,
    },
    trendDirection: 'rising',
    trend7DayPct: 5.4,
    waitGainPerDayPct: 0.58,
    peakWaitDay: 10,
    priceHistory: [
      { day: 'Day -14', price: 2440, type: 'sample' },
      { day: 'Day -10', price: 2500, type: 'sample' },
      { day: 'Day -7', price: 2545, type: 'sample' },
      { day: 'Day -3', price: 2620, type: 'sample' },
      { day: 'Today', price: 2680, type: 'sample' },
      { day: '+3 Days', price: 2740, type: 'estimate' },
      { day: '+7 Days', price: 2810, type: 'estimate' },
      { day: '+14 Days', price: 2875, type: 'estimate' },
    ],
    tip: 'Well-cured, ventilated onions hold weight better and can capture rising seasonal prices.',
  },
  {
    id: 'potato',
    name: 'Potato',
    category: 'Vegetable',
    defaultUnit: 'quintals',
    referencePricePerQuintal: 1740,
    typicalRange: [1520, 1980],
    shelfLifeDays: {
      proper: 75,
      basic: 28,
      none: 10,
    },
    dailySpoilageRate: {
      proper: 0.0014,
      basic: 0.004,
      none: 0.015,
    },
    storageCostPerQuintalPerDay: {
      proper: 3.0,
      basic: 1.2,
      none: 0,
    },
    trendDirection: 'rising',
    trend7DayPct: 3.1,
    waitGainPerDayPct: 0.32,
    peakWaitDay: 10,
    priceHistory: [
      { day: 'Day -14', price: 1660, type: 'sample' },
      { day: 'Day -10', price: 1680, type: 'sample' },
      { day: 'Day -7', price: 1695, type: 'sample' },
      { day: 'Day -3', price: 1720, type: 'sample' },
      { day: 'Today', price: 1740, type: 'sample' },
      { day: '+3 Days', price: 1765, type: 'estimate' },
      { day: '+7 Days', price: 1790, type: 'estimate' },
      { day: '+14 Days', price: 1820, type: 'estimate' },
    ],
    tip: 'Sort out bruised tubers before cold storage so rot does not spread across good sacks.',
  },
  {
    id: 'soybean',
    name: 'Soybean',
    category: 'Oilseed',
    defaultUnit: 'quintals',
    referencePricePerQuintal: 4580,
    typicalRange: [4320, 4880],
    shelfLifeDays: {
      proper: 90,
      basic: 35,
      none: 14,
    },
    dailySpoilageRate: {
      proper: 0.0007,
      basic: 0.0022,
      none: 0.007,
    },
    storageCostPerQuintalPerDay: {
      proper: 2.2,
      basic: 1.0,
      none: 0,
    },
    trendDirection: 'rising',
    trend7DayPct: 3.8,
    waitGainPerDayPct: 0.42,
    peakWaitDay: 14,
    priceHistory: [
      { day: 'Day -14', price: 4380, type: 'sample' },
      { day: 'Day -10', price: 4410, type: 'sample' },
      { day: 'Day -7', price: 4445, type: 'sample' },
      { day: 'Day -3', price: 4520, type: 'sample' },
      { day: 'Today', price: 4580, type: 'sample' },
      { day: '+3 Days', price: 4635, type: 'estimate' },
      { day: '+7 Days', price: 4705, type: 'estimate' },
      { day: '+14 Days', price: 4780, type: 'estimate' },
    ],
    tip: 'Higher oil-content Grade A soybean often receives strong demand from processor mandis.',
  },
];

export const QUALITY_GRADES = [
  {
    id: 'A',
    label: 'Grade A (Premium)',
    description: 'Clean, uniform size, low moisture, minimal defects',
    priceMultiplier: 1.06,
  },
  {
    id: 'B',
    label: 'Grade B (Standard)',
    description: 'Good marketable quality, minor size variation',
    priceMultiplier: 1.0,
  },
  {
    id: 'C',
    label: 'Grade C (Fair / Mixed)',
    description: 'Mixed sizes or higher moisture; best sold promptly',
    priceMultiplier: 0.91,
  },
];

export const STORAGE_OPTIONS = [
  {
    id: 'proper',
    label: 'Proper Storage / Cold Room',
    description: 'Protected, dry, ventilated, or cold-stored facility',
  },
  {
    id: 'basic',
    label: 'Basic Home Storage',
    description: 'Covered room or shed with limited climate control',
  },
  {
    id: 'none',
    label: 'No Storage Available',
    description: 'Open or temporary holding; best to sell soon',
  },
];

export const SAMPLE_LOCATIONS = [
  'Nashik, Maharashtra',
  'Pune, Maharashtra',
  'Indore, Madhya Pradesh',
  'Ludhiana, Punjab',
  'Nagpur, Maharashtra',
  'Guntur, Andhra Pradesh',
  'Coimbatore, Tamil Nadu',
];

export function getCropById(cropId) {
  return CROPS.find((c) => c.id === cropId) || CROPS[0];
}

export function getGradeById(gradeId) {
  return QUALITY_GRADES.find((g) => g.id === gradeId) || QUALITY_GRADES[1];
}
