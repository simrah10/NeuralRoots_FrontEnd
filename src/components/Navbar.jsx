import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Sprout, Home, Scale, MapPin, Award, Sparkles, Menu, X, Globe } from 'lucide-react';
import { useI18n } from '../context/I18nContext';

const NAV_ITEMS = [
  { labelKey: 'nav.home', shortKey: 'nav.homeShort', to: '/', icon: Home },
  { labelKey: 'nav.sell', shortKey: 'nav.sellShort', to: '/crop-details', icon: Sprout },
  { labelKey: 'nav.compare', shortKey: 'nav.compareShort', to: '/compare', icon: Scale },
  { labelKey: 'nav.map', shortKey: 'nav.mapShort', to: '/mandi-map', icon: MapPin },
  { labelKey: 'nav.recommendation', shortKey: 'nav.recommendationShort', to: '/recommendation', icon: Award },
  { labelKey: 'nav.assistant', shortKey: 'nav.assistantShort', to: '/assistant', icon: Sparkles },
];

export default function Navbar() {
  const [tabletMenuOpen, setTabletMenuOpen] = useState(false);
  const { language, setLanguage, languages, textSize, setTextSize, textSizes, t } = useI18n();

  return (
    <>
      <header className="navbar">
        <div className="container navbar-inner">
          <Link
            to="/"
            className="brand-link"
            onClick={() => setTabletMenuOpen(false)}
            aria-label={t('brand.homeAria')}
          >
            <span className="brand-mark">
              <Sprout size={22} strokeWidth={2.2} />
            </span>
            <span className="brand-text">
              {t('brand.name')}
              <span className="brand-tagline">{t('brand.tagline')}</span>
            </span>
          </Link>

          <nav className="nav-links" aria-label={t('nav.mainAria')}>
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                >
                  <Icon size={17} strokeWidth={2.1} aria-hidden="true" />
                  <span>{t(item.labelKey)}</span>
                </NavLink>
              );
            })}
          </nav>

          <div className="nav-actions">
            {/* Global Language Selector (English / हिन्दी / తెలుగు) */}
            <label className="lang-select" htmlFor="global-lang-select">
              <Globe size={14} className="text-forest" aria-hidden="true" />
              <span className="sr-only">{t('nav.languageLabel')}</span>
              <select
                id="global-lang-select"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                aria-label={t('nav.languageLabel')}
              >
                {languages.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.native}
                  </option>
                ))}
              </select>
            </label>

            {/* Text Size Accessibility Control (Normal / Large / Extra-Large) */}
            <div className="text-size-group" role="group" aria-label={t('a11y.textSizeLabel')}>
              {textSizes.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`text-size-btn${textSize === opt.id ? ' active' : ''}`}
                  onClick={() => setTextSize(opt.id)}
                  aria-pressed={textSize === opt.id}
                  aria-label={t(opt.labelKey)}
                  title={t(opt.labelKey)}
                >
                  {opt.shortLabel}
                </button>
              ))}
            </div>

            {/* Tablet menu button (hidden on mobile where bottom nav bar is always visible) */}
            <button
              type="button"
              className="mobile-menu-btn"
              aria-label={tabletMenuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
              aria-expanded={tabletMenuOpen}
              onClick={() => setTabletMenuOpen((prev) => !prev)}
            >
              {tabletMenuOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {tabletMenuOpen && (
          <nav className="mobile-drawer" aria-label={t('nav.tabletAria')}>
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
                  onClick={() => setTabletMenuOpen(false)}
                >
                  <Icon size={20} strokeWidth={2.1} aria-hidden="true" />
                  <span>{t(item.labelKey)}</span>
                </NavLink>
              );
            })}
          </nav>
        )}
      </header>

      {/* Fixed Smartphone Bottom Navigation Bar — always 1 tap away */}
      <nav className="mobile-bottom-nav" aria-label={t('nav.mobileAria')}>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) => `mobile-bottom-link${isActive ? ' active' : ''}`}
            >
              <Icon size={20} strokeWidth={2.1} aria-hidden="true" />
              <span>{t(item.shortKey)}</span>
            </NavLink>
          );
        })}
      </nav>
    </>
  );
}
