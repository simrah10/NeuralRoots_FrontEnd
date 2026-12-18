import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Sprout,
  Scale,
  Award,
  Sparkles,
  TrendingUp,
  Truck,
  ShieldCheck,
  Leaf,
} from 'lucide-react';
import heroImage from '../assets/hero-farmer.jpg';
import marketImage from '../assets/market-scene.jpg';
import PriceTrendChart from '../components/PriceTrendChart';
import { CROPS } from '../data/cropsData';
import { DEFAULT_CROP_FORM } from '../data/tipsAndHistory';
import { compareAllMarkets } from '../utils/calculations';
import { formatCurrency } from '../utils/formatters';

const MAIN_ACTIONS = [
  {
    to: '/crop-details',
    icon: Sprout,
    title: 'Sell My Crop',
    description: 'Enter your crop, weight, and town step by step.',
    primary: true,
  },
  {
    to: '/compare',
    icon: Scale,
    title: 'Compare Markets',
    description: 'See prices, travel costs, and money you take home.',
  },
  {
    to: '/recommendation',
    icon: Award,
    title: 'My Recommendation',
    description: 'Find the best market and whether to sell now or wait.',
  },
  {
    to: '/assistant',
    icon: Sparkles,
    title: 'AI Assistant',
    description: 'Ask simple questions about selling your crop.',
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    num: '1',
    icon: Sprout,
    title: 'Pick Your Crop',
    description: 'Choose your crop, enter how much you have, and tell us your town.',
  },
  {
    num: '2',
    icon: Scale,
    title: 'Compare Nearby Markets',
    description: 'See sample prices alongside travel, loading, storage, and market costs.',
  },
  {
    num: '3',
    icon: Award,
    title: 'Get Your Best Option',
    description: 'Clearly see which market leaves the most money in your hand.',
  },
  {
    num: '4',
    icon: Sparkles,
    title: 'Ask Questions Easily',
    description: 'Get plain-English tips on selling today or waiting a few days.',
  },
];

const KEY_BENEFITS = [
  {
    icon: TrendingUp,
    title: 'Focus on Net Earnings',
    description:
      'Higher headline prices can be misleading. We compare estimated money left in your pocket after every cost.',
  },
  {
    icon: Truck,
    title: 'Transparent Expense Breakdown',
    description:
      'Clearly view transport, loading, market fees, storage, and spoilage with plain-language explanations.',
  },
  {
    icon: ShieldCheck,
    title: 'Honest Risk Awareness',
    description:
      'Future price trends are always labelled as estimates, paired with clear warnings about spoilage and volatility.',
  },
  {
    icon: Sparkles,
    title: 'Built for Independent Use',
    description:
      'Clean layout, large readable forms, mobile-first navigation, and ready for future voice & regional languages.',
  },
];

export default function LandingPage() {
  const [selectedCropId, setSelectedCropId] = useState('wheat');
  const previewCrop = CROPS.find((c) => c.id === selectedCropId) || CROPS[0];
  const sampleBest = compareAllMarkets(DEFAULT_CROP_FORM, 0)[0];

  return (
    <div>
      {/* Hero Section */}
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <div className="hero-eyebrow">
              <Leaf size={14} /> NeuralRoots — Your Simple Selling Guide
            </div>
            <h1 className="hero-title">
              Sell Smarter. <span>Earn Better.</span>
            </h1>
            <p className="hero-subtitle">
              Find out <strong>where</strong> and <strong>when</strong> to sell your harvest.
              We subtract travel, loading, storage, and market costs so you see the real money you take home.
            </p>
            <div className="hero-actions">
              <Link to="/crop-details" className="btn btn-primary btn-lg">
                <Sprout size={20} />
                Start Selling
                <ArrowRight size={19} />
              </Link>
              <button
                type="button"
                className="btn btn-outline btn-lg"
                onClick={() =>
                  document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' })
                }
              >
                How It Works
              </button>
            </div>
            <div className="hero-trust-row">
              <span className="hero-trust-item">
                <CheckCircle2 size={16} className="text-emerald" /> Simple net-proceeds math
              </span>
              <span className="hero-trust-item">
                <CheckCircle2 size={16} className="text-emerald" /> Sell Now vs Wait guide
              </span>
              <span className="hero-trust-item">
                <CheckCircle2 size={16} className="text-emerald" /> Mobile-friendly for farmers
              </span>
            </div>
          </div>

          <div className="hero-media">
            <div className="hero-image-frame">
              <img
                src={heroImage}
                alt="Farmer inspecting freshly harvested golden wheat in a sunlit green field"
              />
            </div>
            <div className="hero-floating-card">
              <div className="hero-floating-label">
                Sample Result ({DEFAULT_CROP_FORM.cropId.charAt(0).toUpperCase() + DEFAULT_CROP_FORM.cropId.slice(1)} • {DEFAULT_CROP_FORM.quantity} qtl)
              </div>
              <div className="hero-floating-value tabular-nums">
                {formatCurrency(sampleBest.netProceeds)} Net Est.
              </div>
              <div className="hero-floating-sub">
                <TrendingUp size={13} /> Best: {sampleBest.name}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Access Menu — All Main Farmer Actions Directly From Home */}
      <section className="section-sm" style={{ backgroundColor: 'var(--color-white)', borderBottom: '1px solid var(--color-border)' }}>
        <div className="container">
          <div className="mb-4">
            <h2 style={{ fontSize: 'var(--text-2xl)' }}>What would you like to do today?</h2>
            <p className="text-sm mt-1">Tap any large button below to begin.</p>
          </div>
          <div className="farmer-home-grid">
            {MAIN_ACTIONS.map((action) => {
              const Icon = action.icon;
              return (
                <Link
                  key={action.to}
                  to={action.to}
                  className={`farmer-action-card${action.primary ? ' primary' : ''}`}
                >
                  <span className="farmer-action-icon">
                    <Icon size={24} strokeWidth={2.2} />
                  </span>
                  <div>
                    <h3 style={{ fontSize: 'var(--text-lg)' }}>{action.title}</h3>
                    <p className="text-sm mt-1">{action.description}</p>
                  </div>
                </Link>
              );
            })}
          </div>
          <div className="flex items-center gap-4 flex-wrap mt-4 text-sm text-muted">
            <span>More options:</span>
            <Link to="/dashboard" className="font-semibold text-forest" style={{ textDecoration: 'underline' }}>
              Farmer Dashboard (Saved Checks &amp; Tips)
            </Link>
            <Link to="/simulator" className="font-semibold text-forest" style={{ textDecoration: 'underline' }}>
              Try Different Prices (Calculator)
            </Link>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="section">
        <div className="container">
          <div className="section-header">
            <div className="section-kicker">How It Works</div>
            <h2>Four Simple Steps to a Better Sale</h2>
            <p>
              Designed so every farmer can compare market options independently in under two minutes—no complicated jargon or spreadsheets needed.
            </p>
          </div>

          <div className="grid grid-4">
            {HOW_IT_WORKS_STEPS.map((step) => {
              const Icon = step.icon;
              return (
                <div key={step.num} className="step-card">
                  <div className="flex items-center justify-between">
                    <span className="step-number">{step.num}</span>
                    <Icon size={22} className="text-emerald" />
                  </div>
                  <h3 style={{ fontSize: 'var(--text-lg)' }}>{step.title}</h3>
                  <p className="text-sm">{step.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Market Insights Preview */}
      <section id="market-insights" className="section insights-band">
        <div className="container">
          <div className="section-header">
            <div className="section-kicker">Market Insights (Sample Data)</div>
            <h2>Understand Price Trends Before You Move Your Crop</h2>
            <p>
              Select a crop below to explore a sample 14-day history and estimated outlook. Always verify live mandi prices before selling.
            </p>
          </div>

          <div className="card" style={{ padding: 'var(--space-6)' }}>
            <div className="flex items-center justify-between gap-4 flex-wrap mb-6">
              <div className="filter-pills">
                {CROPS.slice(0, 5).map((crop) => (
                  <button
                    key={crop.id}
                    type="button"
                    className={`filter-pill${crop.id === previewCrop.id ? ' active' : ''}`}
                    onClick={() => setSelectedCropId(crop.id)}
                  >
                    {crop.name}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-3 flex-wrap">
                <span className="badge badge-gold">Sample Estimate</span>
                <span className="font-bold text-forest tabular-nums">
                  {formatCurrency(previewCrop.referencePricePerQuintal)} / quintal today (sample)
                </span>
              </div>
            </div>

            <PriceTrendChart data={previewCrop.priceHistory} cropName={previewCrop.name} height={280} />

            <div className="flex items-center justify-between gap-4 flex-wrap mt-6 pt-4" style={{ borderTop: '1px solid var(--color-border)' }}>
              <p className="text-sm text-muted" style={{ maxWidth: 660 }}>
                <strong className="text-forest">Quick Tip:</strong> {previewCrop.tip}
              </p>
              <Link to="/dashboard" className="btn btn-subtle btn-sm">
                Open Farmer Dashboard
                <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Key Benefits */}
      <section className="section">
        <div className="container">
          <div className="section-header">
            <div className="section-kicker">Key Benefits</div>
            <h2>Why Farmers Choose Sell Smart, Not Fast</h2>
            <p>
              Every number is broken down clearly so you never get surprised by hidden deductions at the market gate.
            </p>
          </div>

          <div className="grid grid-4">
            {KEY_BENEFITS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="card card-interactive">
                  <div className="benefit-icon">
                    <Icon size={22} />
                  </div>
                  <h3 style={{ fontSize: 'var(--text-lg)' }} className="mb-2">
                    {item.title}
                  </h3>
                  <p className="text-sm">{item.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* About Section */}
      <section id="about" className="section about-band">
        <div className="container hero-grid">
          <div className="about-image">
            <img
              src={marketImage}
              alt="Organized agricultural wholesale market with fresh grains and vegetables"
            />
          </div>
          <div>
            <div className="section-kicker">About the Project</div>
            <h2 className="mb-4">Built to Bridge the Information Gap at Harvest Time</h2>
            <p className="mb-4">
              Many farmers sell immediately at the nearest mandi because comparing transport rates, loading wages, commission fees, storage costs, and spoilage risk across several markets takes time and guesswork.
            </p>
            <p className="mb-6">
              <strong>Sell Smart, Not Fast</strong> brings those numbers together in one calm, trustworthy screen. This prototype uses clearly labelled sample data with modular calculation logic—ready to connect to a Python Flask backend, live market APIs, and Google Gemini explanations.
            </p>
            <div className="flex items-center gap-3 flex-wrap">
              <Link to="/compare" className="btn btn-primary">
                See Sample Market Comparison
                <ArrowRight size={16} />
              </Link>
              <Link to="/simulator" className="btn btn-outline">
                Try What-If Simulator
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="section">
        <div className="container">
          <div className="cta-band">
            <h2>Ready to Check Your Best Market Option?</h2>
            <p>
              Enter your crop quantity, grade, and location to compare estimated net proceeds and decide whether selling now or waiting works best.
            </p>
            <div className="flex items-center justify-center gap-3 flex-wrap">
              <Link to="/crop-details" className="btn btn-lg" style={{ backgroundColor: 'var(--color-gold)', color: 'var(--color-charcoal)' }}>
                Start Selling
                <ArrowRight size={18} />
              </Link>
              <Link to="/dashboard" className="btn btn-lg" style={{ backgroundColor: 'rgba(255,255,255,0.14)', color: '#FFFFFF', borderColor: 'rgba(255,255,255,0.35)' }}>
                View Dashboard
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
