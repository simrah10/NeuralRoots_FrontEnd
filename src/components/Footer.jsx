import { Link } from 'react-router-dom';
import { Sprout, Mail, Phone, MapPin } from 'lucide-react';
import { useI18n } from '../context/I18nContext';

export default function Footer() {
  const { t } = useI18n();

  return (
    <footer className="footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <div className="flex items-center gap-3 mb-3">
              <span
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  background: 'rgba(255,255,255,0.14)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#FFFFFF',
                }}
              >
                <Sprout size={20} />
              </span>
              <span style={{ fontFamily: 'var(--font-heading)', fontWeight: 700, fontSize: '1.05rem', color: '#FFFFFF' }}>
                {t('footer.brandLine')}
              </span>
            </div>
            <p style={{ color: 'rgba(255,255,255,0.78)', fontSize: 'var(--text-sm)', maxWidth: 320 }}>
              {t('footer.description')}
            </p>
          </div>

          <div>
            <h4>{t('footer.mainSections')}</h4>
            <Link to="/">{t('nav.home')}</Link>
            <Link to="/crop-details">{t('nav.sell')}</Link>
            <Link to="/compare">{t('nav.compare')}</Link>
            <Link to="/mandi-map">{t('nav.map')}</Link>
            <Link to="/recommendation">{t('nav.recommendation')}</Link>
            <Link to="/assistant">{t('nav.assistant')}</Link>
          </div>

          <div>
            <h4>{t('footer.moreTools')}</h4>
            <Link to="/dashboard">{t('footer.dashboard')}</Link>
            <Link to="/simulator">{t('footer.simulator')}</Link>
            <Link to="/" state={{ scrollTo: 'how-it-works' }}>{t('footer.howItWorks')}</Link>
            <Link to="/" state={{ scrollTo: 'about' }}>{t('footer.about')}</Link>
          </div>

          <div>
            <h4>{t('footer.contact')}</h4>
            <p className="flex items-center gap-2 text-sm" style={{ color: 'rgba(255,255,255,0.8)', padding: '0.25rem 0' }}>
              <Mail size={15} /> support@sellsmartnotfast.demo
            </p>
            <p className="flex items-center gap-2 text-sm" style={{ color: 'rgba(255,255,255,0.8)', padding: '0.25rem 0' }}>
              <Phone size={15} /> {t('footer.phoneDemo')}
            </p>
            <p className="flex items-center gap-2 text-sm" style={{ color: 'rgba(255,255,255,0.8)', padding: '0.25rem 0' }}>
              <MapPin size={15} /> {t('footer.demoLine')}
            </p>
          </div>
        </div>

        <div className="footer-bottom">
          <span>{t('footer.copyright')}</span>
          <span>{t('footer.preparedNote')}</span>
        </div>
      </div>
    </footer>
  );
}
