import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Sprout, Home, Scale, Award, Sparkles, Menu, X } from 'lucide-react';

const NAV_ITEMS = [
  { label: 'Home', shortLabel: 'Home', to: '/', icon: Home },
  { label: 'Sell My Crop', shortLabel: 'Sell', to: '/crop-details', icon: Sprout },
  { label: 'Compare Markets', shortLabel: 'Compare', to: '/compare', icon: Scale },
  { label: 'My Recommendation', shortLabel: 'Best Plan', to: '/recommendation', icon: Award },
  { label: 'AI Assistant', shortLabel: 'AI Help', to: '/assistant', icon: Sparkles },
];

export default function Navbar() {
  const [tabletMenuOpen, setTabletMenuOpen] = useState(false);

  return (
    <>
      <header className="navbar">
        <div className="container navbar-inner">
          <Link
            to="/"
            className="brand-link"
            onClick={() => setTabletMenuOpen(false)}
            aria-label="NeuralRoots — Sell Smart, Not Fast Home"
          >
            <span className="brand-mark">
              <Sprout size={22} strokeWidth={2.2} />
            </span>
            <span>
              NeuralRoots
              <span className="brand-tagline">Sell Smart, Not Fast</span>
            </span>
          </Link>

          <nav className="nav-links" aria-label="Main Navigation">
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
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          {/* Tablet menu button (hidden on mobile where bottom nav bar is always visible) */}
          <button
            type="button"
            className="mobile-menu-btn"
            aria-label={tabletMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={tabletMenuOpen}
            onClick={() => setTabletMenuOpen((prev) => !prev)}
          >
            {tabletMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        {tabletMenuOpen && (
          <nav className="mobile-drawer" aria-label="Tablet Navigation">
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
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        )}
      </header>

      {/* Fixed Smartphone Bottom Navigation Bar — always 1 tap away */}
      <nav className="mobile-bottom-nav" aria-label="Mobile Navigation">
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
              <span>{item.shortLabel}</span>
            </NavLink>
          );
        })}
      </nav>
    </>
  );
}
