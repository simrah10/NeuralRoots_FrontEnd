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
import { formatCurrency } from '../utils/formatters';
import {
  generateDeterministicPriceHistory,
  resolveMarketPrice,
} from '../services/marketPriceService';
import { useApp } from '../context/AppContext';
import { useI18n } from '../context/I18nContext';

const MAIN_ACTIONS = [
  { to: '/crop-details', icon: Sprout, titleKey: 'nav.sell', descKey: 'landing.actionSellDesc', primary: true },
  { to: '/compare', icon: Scale, titleKey: 'nav.compare', descKey: 'landing.actionCompareDesc' },
  { to: '/recommendation', icon: Award, titleKey: 'nav.recommendation', descKey: 'landing.actionRecDesc' },
  { to: '/assistant', icon: Sparkles, titleKey: 'nav.assistant', descKey: 'landing.actionAiDesc' },
];

const HOW_IT_WORKS_STEPS = [
  { num: '1', icon: Sprout, titleKey: 'landing.step1Title', descKey: 'landing.step1Desc' },
  { num: '2', icon: Scale, titleKey: 'landing.step2Title', descKey: 'landing.step2Desc' },
  { num: '3', icon: Award, titleKey: 'landing.step3Title', descKey: 'landing.step3Desc' },
  { num: '4', icon: Sparkles, titleKey: 'landing.step4Title', descKey: 'landing.step4Desc' },
];

const KEY_BENEFITS = [
  { icon: TrendingUp, titleKey: 'landing.benefit1Title', descKey: 'landing.benefit1Desc' },
  { icon: Truck, titleKey: 'landing.benefit2Title', descKey: 'landing.benefit2Desc' },
  { icon: ShieldCheck, titleKey: 'landing.benefit3Title', descKey: 'landing.benefit3Desc' },
  { icon: Sparkles, titleKey: 'landing.benefit4Title', descKey: 'landing.benefit4Desc' },
];

export default function LandingPage() {
  const { t } = useI18n();
  const { crops, activeCrop, bestMarket, cropInput } = useApp();
  const availableCrops = Array.isArray(crops) && crops.length > 0 ? crops : CROPS;
  const [selectedCropId, setSelectedCropId] = useState(activeCrop?.id || 'wheat');
  const previewCrop = availableCrops.find((c) => c.id === selectedCropId) || availableCrops[0];
  const sampleBest = bestMarket;
  const cropTip = t(`cropTips.${previewCrop.id}`) !== `cropTips.${previewCrop.id}`
    ? t(`cropTips.${previewCrop.id}`)
    : previewCrop.tip;

  return (
    <div>
      {/* Hero Section */}
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <div className="hero-eyebrow">
              <Leaf size={14} /> {t('landing.eyebrow')}
            </div>
            <h1 className="hero-title">
              {t('landing.heroTitleStart')} <span>{t('landing.heroTitleHighlight')}</span>
            </h1>
            <p className="hero-subtitle">{t('landing.heroSubtitle')}</p>
            <div className="hero-actions">
              <Link to="/crop-details" className="btn btn-primary btn-lg">
                <Sprout size={20} />
                {t('landing.startSelling')}
                <ArrowRight size={19} />
              </Link>
              <button
                type="button"
                className="btn btn-outline btn-lg"
                onClick={() =>
                  document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' })
                }
              >
                {t('landing.howItWorks')}
              </button>
            </div>
            <div className="hero-trust-row">
              <span className="hero-trust-item">
                <CheckCircle2 size={16} className="text-emerald" /> {t('landing.trust1')}
              </span>
              <span className="hero-trust-item">
                <CheckCircle2 size={16} className="text-emerald" /> {t('landing.trust2')}
              </span>
              <span className="hero-trust-item">
                <CheckCircle2 size={16} className="text-emerald" /> {t('landing.trust3')}
              </span>
            </div>
          </div>

          <div className="hero-media">
            <div className="hero-image-frame">
              <img src={heroImage} alt={t('landing.heroImageAlt')} />
            </div>
            {sampleBest && (
              <div className="hero-floating-card">
                <div className="hero-floating-label">
                  {t('landing.sampleResult', {
                    crop: activeCrop?.name || availableCrops[0].name,
                    qty: cropInput?.quantity ?? '',
                  })}
                </div>
                <div className="hero-floating-value tabular-nums">
                  {t('landing.netEst', { amount: formatCurrency(sampleBest.netProceeds) })}
                </div>
                <div className="hero-floating-sub">
                  <TrendingUp size={13} /> {t('landing.bestLabel', { market: sampleBest.name })}
                  {sampleBest.isActualPrice ? ` • ${t('recommendation.actualPrice')}` : ` • ${t('recommendation.demoPrice')}`}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Quick Access Menu */}
      <section className="section-sm" style={{ backgroundColor: 'var(--color-white)', borderBottom: '1px solid var(--color-border)' }}>
        <div className="container">
          <div className="mb-4">
            <h2 style={{ fontSize: 'var(--text-2xl)' }}>{t('landing.actionsTitle')}</h2>
            <p className="text-sm mt-1">{t('landing.actionsSubtitle')}</p>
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
                    <h3 style={{ fontSize: 'var(--text-lg)' }}>{t(action.titleKey)}</h3>
                    <p className="text-sm mt-1">{t(action.descKey)}</p>
                  </div>
                </Link>
              );
            })}
          </div>
          <div className="flex items-center gap-4 flex-wrap mt-4 text-sm text-muted">
            <span>{t('landing.moreOptions')}</span>
            <Link to="/dashboard" className="font-semibold text-forest" style={{ textDecoration: 'underline' }}>
              {t('landing.dashboardLink')}
            </Link>
            <Link to="/simulator" className="font-semibold text-forest" style={{ textDecoration: 'underline' }}>
              {t('landing.simulatorLink')}
            </Link>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="section">
        <div className="container">
          <div className="section-header">
            <div className="section-kicker">{t('landing.howKicker')}</div>
            <h2>{t('landing.howTitle')}</h2>
            <p>{t('landing.howSubtitle')}</p>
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
                  <h3 style={{ fontSize: 'var(--text-lg)' }}>{t(step.titleKey)}</h3>
                  <p className="text-sm">{t(step.descKey)}</p>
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
            <div className="section-kicker">{t('landing.insightsKicker')}</div>
            <h2>{t('landing.insightsTitle')}</h2>
            <p>{t('landing.insightsSubtitle')}</p>
          </div>

          <div className="card" style={{ padding: 'var(--space-6)' }}>
            <div className="flex items-center justify-between gap-4 flex-wrap mb-6">
              <div className="filter-pills">
                {availableCrops.slice(0, 5).map((crop) => (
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
                <span className="badge badge-gold">{t('common.sampleEstimate')}</span>
                <span className="font-bold text-forest tabular-nums">
                  {t('landing.todaySampleRate', {
                    amount: formatCurrency(
                      resolveMarketPrice({
                        crop: previewCrop?.id || previewCrop?.name || 'wheat',
                        realPrice: previewCrop?.isActualPrice ? previewCrop.referencePricePerQuintal : null,
                        isActual: previewCrop?.isActualPrice === true && previewCrop?.isDemoFallback !== true,
                        referencePrice: previewCrop?.referencePricePerQuintal,
                        typicalRange: previewCrop?.typicalRange,
                      }).pricePerQuintal
                    ),
                  })}
                </span>
              </div>
            </div>

            <PriceTrendChart
              data={
                Array.isArray(previewCrop?.priceHistory) && previewCrop.priceHistory.length > 1
                  ? previewCrop.priceHistory
                  : generateDeterministicPriceHistory({
                      crop: previewCrop?.id || previewCrop?.name || 'wheat',
                      modalPrice: previewCrop?.referencePricePerQuintal,
                      minBound: previewCrop?.typicalRange?.[0],
                      maxBound: previewCrop?.typicalRange?.[1],
                    })
              }
              cropName={previewCrop.name}
              height={280}
            />

            <div className="flex items-center justify-between gap-4 flex-wrap mt-6 pt-4" style={{ borderTop: '1px solid var(--color-border)' }}>
              <p className="text-sm text-muted" style={{ maxWidth: 660 }}>
                <strong className="text-forest">{t('landing.quickTip')}</strong> {cropTip}
              </p>
              <Link to="/dashboard" className="btn btn-subtle btn-sm">
                {t('landing.openDashboard')}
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
            <div className="section-kicker">{t('landing.benefitsKicker')}</div>
            <h2>{t('landing.benefitsTitle')}</h2>
            <p>{t('landing.benefitsSubtitle')}</p>
          </div>

          <div className="grid grid-4">
            {KEY_BENEFITS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.titleKey} className="card card-interactive">
                  <div className="benefit-icon">
                    <Icon size={22} />
                  </div>
                  <h3 style={{ fontSize: 'var(--text-lg)' }} className="mb-2">
                    {t(item.titleKey)}
                  </h3>
                  <p className="text-sm">{t(item.descKey)}</p>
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
            <img src={marketImage} alt={t('landing.aboutImageAlt')} />
          </div>
          <div>
            <div className="section-kicker">{t('landing.aboutKicker')}</div>
            <h2 className="mb-4">{t('landing.aboutTitle')}</h2>
            <p className="mb-4">{t('landing.aboutP1')}</p>
            <p className="mb-6">{t('landing.aboutP2')}</p>
            <div className="flex items-center gap-3 flex-wrap">
              <Link to="/compare" className="btn btn-primary">
                {t('landing.seeSampleComparison')}
                <ArrowRight size={16} />
              </Link>
              <Link to="/simulator" className="btn btn-outline">
                {t('landing.trySimulator')}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="section">
        <div className="container">
          <div className="cta-band">
            <h2>{t('landing.ctaTitle')}</h2>
            <p>{t('landing.ctaSubtitle')}</p>
            <div className="flex items-center justify-center gap-3 flex-wrap">
              <Link to="/crop-details" className="btn btn-lg" style={{ backgroundColor: 'var(--color-gold)', color: 'var(--color-charcoal)' }}>
                {t('landing.startSelling')}
                <ArrowRight size={18} />
              </Link>
              <Link to="/dashboard" className="btn btn-lg" style={{ backgroundColor: 'rgba(255,255,255,0.14)', color: '#FFFFFF', borderColor: 'rgba(255,255,255,0.35)' }}>
                {t('landing.viewDashboard')}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
