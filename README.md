# Sell Smart, Not Fast

AI-Powered Agricultural Market Comparison & Selling Recommendation Platform (Frontend Prototype).

## Tech Stack
- React 18 + Vite
- React Router DOM v6
- Recharts (interactive price trend & revenue breakdown charts)
- Lucide React (clean interface icons)
- Modular CSS with custom design tokens

## Key Pages & User Journey
1. **Landing Page (`/`)**: Hero, How It Works, Market Insights sample chart, Key Benefits, About section, and CTA.
2. **Farmer Dashboard (`/dashboard`)**: Welcome card, Quick Comparison button, Market Price Overview, Price Trend Chart, Recent Comparisons, and Practical Farming Tips.
3. **Crop & Farmer Details Form (`/crop-details`)**: Validated form with location, crop, quantity (kg/quintals), grade, harvest date, max wait days, storage availability, and voice-input placeholder.
4. **Market Comparison (`/compare`)**: Compare 5 sample markets side-by-side with sorting (net proceeds, price, distance), market-type filtering, holding-days preview, card/table toggle, and expense tooltips.
5. **Selling Recommendation (`/recommendation`)**: Best & runner-up markets, net proceeds, Sell Now vs Wait comparison, trend chart, revenue breakdown chart, risks of waiting, plain-language reasons, and future Google Gemini AI Advisor preview card.
6. **What-If Simulator (`/simulator`)**: Interactive sliders & numeric inputs for price, quantity, transport, storage, and spoilage with instant net proceeds recalculation and baseline comparison.

## Running Locally
```bash
npm install
npm run dev
```

## Production Build
```bash
npm run build
npm run preview
```

## Architecture Note (Future Backend Integration)
- Sample data lives under `src/data/` (`cropsData.js`, `marketsData.js`, `tipsAndHistory.js`, `aiPlaceholderData.js`).
- Pure financial calculations live in `src/utils/calculations.js`.
- Replace these data sources with Python Flask API endpoints and live mandi feeds / Google Gemini API calls when ready.

> **Disclaimer:** All prices, trends, fees, and advisor text in this prototype are clearly labelled sample/demonstration data, not live market prices or guaranteed returns.
