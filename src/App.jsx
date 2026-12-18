import { HashRouter, Routes, Route, Link } from 'react-router-dom';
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
import { EmptyState } from './components/EmptyState';

function NotFoundPage() {
  return (
    <div className="page-wrapper">
      <div className="container">
        <EmptyState
          title="Page not found"
          description="The page you are looking for does not exist. Head back home or open the Farmer Dashboard."
          actionLabel="Go to Home"
          actionTo="/"
        />
        <div className="text-center mt-4">
          <Link to="/dashboard" className="btn btn-outline btn-sm">
            Open Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <HashRouter>
        <ScrollToTop />
        <div className="app-shell">
          <Navbar />
          <main className="main-content">
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/crop-details" element={<CropDetailsPage />} />
              <Route path="/compare" element={<MarketComparisonPage />} />
              <Route path="/recommendation" element={<RecommendationPage />} />
              <Route path="/assistant" element={<AssistantPage />} />
              <Route path="/simulator" element={<SimulatorPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </main>
          <Footer />
        </div>
      </HashRouter>
    </AppProvider>
  );
}
