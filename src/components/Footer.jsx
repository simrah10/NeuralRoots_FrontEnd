import { Link } from 'react-router-dom';
import { Sprout, Mail, Phone, MapPin } from 'lucide-react';

export default function Footer() {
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
                Sell Smart, Not Fast
              </span>
            </div>
            <p style={{ color: 'rgba(255,255,255,0.78)', fontSize: 'var(--text-sm)', maxWidth: 320 }}>
              Helping farmers compare agricultural markets, understand every selling cost, and choose the right time to earn better net returns.
            </p>
          </div>

          <div>
            <h4>Platform</h4>
            <Link to="/">Home</Link>
            <Link to="/dashboard">Farmer Dashboard</Link>
            <Link to="/crop-details">Enter Crop Details</Link>
            <Link to="/compare">Market Comparison</Link>
          </div>

          <div>
            <h4>Tools</h4>
            <Link to="/recommendation">Selling Recommendation</Link>
            <Link to="/simulator">What-If Simulator</Link>
            <Link to="/" state={{ scrollTo: 'how-it-works' }}>How It Works</Link>
            <Link to="/" state={{ scrollTo: 'about' }}>About the Project</Link>
          </div>

          <div>
            <h4>Contact & Support</h4>
            <p className="flex items-center gap-2 text-sm" style={{ color: 'rgba(255,255,255,0.8)', padding: '0.25rem 0' }}>
              <Mail size={15} /> support@sellsmartnotfast.demo
            </p>
            <p className="flex items-center gap-2 text-sm" style={{ color: 'rgba(255,255,255,0.8)', padding: '0.25rem 0' }}>
              <Phone size={15} /> +91 1800-000-2026 (Demo)
            </p>
            <p className="flex items-center gap-2 text-sm" style={{ color: 'rgba(255,255,255,0.8)', padding: '0.25rem 0' }}>
              <MapPin size={15} /> Built for Hackathon Demonstration
            </p>
          </div>
        </div>

        <div className="footer-bottom">
          <span>© 2026 Sell Smart, Not Fast. Frontend Prototype — Sample data used for demonstration only.</span>
          <span>Ready for future Flask API, live mandi data &amp; Google Gemini integration.</span>
        </div>
      </div>
    </footer>
  );
}
