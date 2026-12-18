import { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Sprout, Menu, X, Globe, ArrowRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { FUTURE_LANGUAGES } from '../data/tipsAndHistory';

const NAV_ITEMS = [
  { label: 'Home', to: '/' },
  { label: 'Dashboard', to: '/dashboard' },
  { label: 'Crop Details', to: '/crop-details' },
  { label: 'Compare Markets', to: '/compare' },
  { label: 'Recommendation', to: '/recommendation' },
  { label: 'What-If Simulator', to: '/simulator' },
];

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { language, setLanguage } = useApp();
  const location = useLocation();

  const handleLanguageChange = (e) => {
    setLanguage(e.target.value);
  };

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link
          to="/"
          className="brand-link"
          onClick={() => setMobileOpen(false)}
          aria-label="Sell Smart, Not Fast Home"
        >
          <span className="brand-mark">
            <Sprout size={22} strokeWidth={2.2} />
          </span>
          <span>
            Sell Smart, Not Fast
            <span className="brand-tagline">Agricultural Market Advisor</span>
          </span>
        </Link>

        <nav className="nav-links" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="nav-actions">
          <div className="lang-select" title="Regional language support planned for future release">
            <Globe size={14} className="text-forest" />
            <label htmlFor="lang-switcher" className="sr-only">
              Language preference
            </label>
            <select
              id="lang-switcher"
              value={language}
              onChange={handleLanguageChange}
              aria-label="Select display language"
            >
              {FUTURE_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.code === 'en' ? 'EN' : lang.label}
                </option>
              ))}
            </select>
          </div>

          {location.pathname === '/' ? (
            <Link to="/crop-details" className="btn btn-primary btn-sm nav-desktop-cta">
              Start Selling Smart
              <ArrowRight size={15} />
            </Link>
          ) : (
            <Link to="/crop-details" className="btn btn-subtle btn-sm nav-desktop-cta">
              New Comparison
            </Link>
          )}

          <button
            type="button"
            className="mobile-menu-btn"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav className="mobile-drawer" aria-label="Mobile Navigation">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
              onClick={() => setMobileOpen(false)}
            >
              {item.label}
            </NavLink>
          ))}
          <div className="divider" style={{ margin: '0.4rem 0' }} />
          <Link
            to="/crop-details"
            className="btn btn-primary"
            onClick={() => setMobileOpen(false)}
          >
            Start Selling Smart
            <ArrowRight size={16} />
          </Link>
        </nav>
      )}
    </header>
  );
}
