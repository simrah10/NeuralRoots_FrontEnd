import { HashRouter, Routes, Route, Link } from 'react-router-dom';
import { I18nProvider, useI18n } from './context/I18nContext';
import { SpeechProvider } from './context/SpeechContext';
import { AppProvider } from './context/AppContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ScrollToTop from './components/ScrollToTop';
import LandingPage from './pages/LandingPage';
import DashboardPage from './pages/DashboardPage';
import CropDetailsPage from './pages/CropDetailsPage';
import MarketComparisonPage from './pages/MarketComparisonPage';
import RecommendationPage from './pages/RecommendationPage';
import SimulatorPage from './pages/SimulatorPage';
import AssistantPage from './pages/AssistantPage';
import MandiMapPage from './pages/MandiMapPage';
import { EmptyState } from './components/EmptyState';

function NotFoundPage() {
  const { t } = useI18n();
  return (
    <div className="page-wrapper">
      <div className="container">
        <EmptyState
          title={t('notFound.title')}
          description={t('notFound.description')}
          actionLabel={t('notFound.action')}
          actionTo="/"
        />
        <div className="text-center mt-4">
          <Link to="/dashboard" className="btn btn-outline btn-sm">
            {t('notFound.openDashboard')}
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <AppProvider>
        <HashRouter>
          <SpeechProvider>
            <ScrollToTop />
            <div className="app-shell">
              <Navbar />
              <main className="main-content">
                <Routes>
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/crop-details" element={<CropDetailsPage />} />
                  <Route path="/compare" element={<MarketComparisonPage />} />
                  <Route path="/mandi-map" element={<MandiMapPage />} />
                  <Route path="/recommendation" element={<RecommendationPage />} />
                  <Route path="/assistant" element={<AssistantPage />} />
                  <Route path="/simulator" element={<SimulatorPage />} />
                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </main>
              <Footer />
            </div>
          </SpeechProvider>
        </HashRouter>
      </AppProvider>
    </I18nProvider>
  );
}
