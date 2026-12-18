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
                NeuralRoots — Sell Smart, Not Fast
              </span>
            </div>
            <p style={{ color: 'rgba(255,255,255,0.78)', fontSize: 'var(--text-sm)', maxWidth: 320 }}>
              A simple digital assistant helping farmers compare markets, check selling costs, and choose the best option for their harvest.
            </p>
          </div>

          <div>
            <h4>Main Sections</h4>
            <Link to="/">Home</Link>
            <Link to="/crop-details">Sell My Crop</Link>
            <Link to="/compare">Compare Markets</Link>
            <Link to="/recommendation">My Recommendation</Link>
            <Link to="/assistant">AI Assistant</Link>
          </div>

          <div>
            <h4>More Tools</h4>
            <Link to="/dashboard">Farmer Dashboard</Link>
            <Link to="/simulator">Try Different Prices</Link>
            <Link to="/" state={{ scrollTo: 'how-it-works' }}>How It Works</Link>
            <Link to="/" state={{ scrollTo: 'about' }}>About This Project</Link>
          </div>

          <div>
            <h4>Contact &amp; Support</h4>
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
          <span>© 2026 NeuralRoots — Sell Smart, Not Fast. Sample data used for demonstration only.</span>
          <span>Prepared for future Flask API, live mandi prices &amp; Google Gemini integration.</span>
        </div>
      </div>
    </footer>
  );
}
