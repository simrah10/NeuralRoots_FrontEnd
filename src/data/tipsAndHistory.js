/**
 * Consistent sample dashboard content: recent comparisons, farming tips, and language stubs.
 */

export const INITIAL_RECENT_COMPARISONS = [
  {
    id: 'cmp-wheat-1',
    dateLabel: 'Sample • 2 days ago',
    cropId: 'wheat',
    cropName: 'Wheat',
    location: 'Nashik, Maharashtra',
    quantity: 35,
    unit: 'quintals',
    qualityGrade: 'A',
    harvestDate: '2026-12-16',
    maxWaitDays: 10,
    storageAvailability: 'proper',
    bestMarketName: 'Valley Agro Hub',
    estimatedNetProceeds: 89821,
    recommendation: 'Wait 10 days (Est.)',
  },
  {
    id: 'cmp-onion-2',
    dateLabel: 'Sample • 5 days ago',
    cropId: 'onion',
    cropName: 'Onion',
    location: 'Nashik, Maharashtra',
    quantity: 30,
    unit: 'quintals',
    qualityGrade: 'A',
    harvestDate: '2026-12-12',
    maxWaitDays: 10,
    storageAvailability: 'proper',
    bestMarketName: 'Valley Agro Hub',
    estimatedNetProceeds: 85804,
    recommendation: 'Wait 10 days (Est.)',
  },
  {
    id: 'cmp-tomato-3',
    dateLabel: 'Sample • 1 week ago',
    cropId: 'tomato',
    cropName: 'Tomato',
    location: 'Pune, Maharashtra',
    quantity: 1200,
    unit: 'kg',
    qualityGrade: 'A',
    harvestDate: '2026-12-10',
    maxWaitDays: 4,
    storageAvailability: 'basic',
    bestMarketName: 'Greenfield Regional APMC',
    estimatedNetProceeds: 26127,
    recommendation: 'Sell Now',
  },
];

export const FARMING_TIPS = [
  {
    id: 'tip-1',
    title: 'Compare net profit, not just market rate',
    description:
      'A distant mandi may show a higher price per quintal, but fuel, loading charges, and spoilage can reduce the money you actually take home.',
  },
  {
    id: 'tip-2',
    title: 'Grade your crop before leaving the farm',
    description:
      'Separating clean, uniform Grade A produce from mixed lots prevents buyers from pricing your entire harvest at the lower grade.',
  },
  {
    id: 'tip-3',
    title: 'Watch spoilage before waiting for higher prices',
    description:
      'For perishables like tomatoes, even a 3–5% spoilage loss can wipe out a small expected price rise. Grains store much more safely.',
  },
  {
    id: 'tip-4',
    title: 'Share transport when selling smaller loads',
    description:
      'Pooling a tempo or mini-truck with neighboring farmers cuts the fixed transport cost per quintal and opens up better regional markets.',
  },
];

export const FUTURE_LANGUAGES = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'hi', label: 'Hindi (Planned)', native: 'हिन्दी (Planned)' },
  { code: 'mr', label: 'Marathi (Planned)', native: 'मराठी (Planned)' },
  { code: 'pa', label: 'Punjabi (Planned)', native: 'ਪੰਜਾਬੀ (Planned)' },
  { code: 'ta', label: 'Tamil (Planned)', native: 'தமிழ் (Planned)' },
];

export const DEFAULT_CROP_FORM = {
  location: 'Nashik, Maharashtra',
  cropId: 'wheat',
  quantity: 35,
  unit: 'quintals',
  qualityGrade: 'A',
  harvestDate: '2026-12-16',
  maxWaitDays: 10,
  storageAvailability: 'proper',
};
