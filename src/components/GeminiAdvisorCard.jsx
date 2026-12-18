import { useState, useEffect } from 'react';
import { Sparkles, ChevronDown, ChevronUp, Info, Loader2 } from 'lucide-react';
import { getGeminiDemoContent } from '../data/aiPlaceholderData';
import { useApp } from '../context/AppContext';
import { api } from '../services/api';

/**
 * Google Gemini AI Advisor card.
 * Uses live Flask + Gemini API when configured, and falls back to clearly labelled
 * demonstration content when Gemini or backend is unavailable.
 */
export default function GeminiAdvisorCard({ crop, bestMarket, runnerUpMarket, decision, quantityQuintals }) {
  const { cropInput, language, backendOnline, geminiConfigured } = useApp();
  const [openQuestionId, setOpenQuestionId] = useState('q1');
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [loadingAi, setLoadingAi] = useState(false);

  useEffect(() => {
    if (!backendOnline || !geminiConfigured || !cropInput?.cropId) {
      setAiAnalysis(null);
      return;
    }

    let cancelled = false;
    setLoadingAi(true);
    api
      .analyzeMarketsWithAI({ cropInput, language })
      .then((res) => {
        if (!cancelled && res?.analysis) {
          setAiAnalysis(res.analysis);
        }
      })
      .catch(() => {
        if (!cancelled) setAiAnalysis(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingAi(false);
      });

    return () => {
      cancelled = true;
    };
  }, [backendOnline, geminiConfigured, cropInput, language]);

  if (!crop || !bestMarket || !decision) return null;

  const demoContent = getGeminiDemoContent({
    crop,
    bestMarket,
    runnerUpMarket,
    decision,
    quantityQuintals,
  });

  const isLiveAi = Boolean(aiAnalysis);
  const summaryText = aiAnalysis?.summary || demoContent.summary;
  const reasonText = aiAnalysis?.recommendationReason || demoContent.recommendationReason;
  const trendText = aiAnalysis?.expenseInsight || demoContent.trendNote;
  const riskText = aiAnalysis?.sellingConsiderations || demoContent.waitingRisk;

  return (
    <section className="gemini-card" aria-label="Google Gemini AI Advisor">
      <div className="gemini-header">
        <div className="flex items-center gap-3">
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 10,
              backgroundColor: 'var(--color-forest)',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {loadingAi ? <Loader2 size={20} className="spin" /> : <Sparkles size={20} />}
          </div>
          <div>
            <h3 style={{ fontSize: 'var(--text-lg)' }}>Farmer-Friendly AI Advisor</h3>
            <p className="text-xs text-muted">
              {isLiveAi ? (
                <>Live analysis powered by <strong>Google Gemini</strong> via Flask backend</>
              ) : (
                <>Prepared for <strong>Google Gemini API</strong> integration via Python Flask backend</>
              )}
            </p>
          </div>
        </div>
        <span className={`badge ${isLiveAi ? 'badge-emerald' : 'badge-gold'}`}>
          <Info size={12} />{' '}
          {loadingAi
            ? 'Analyzing with Gemini...'
            : isLiveAi
            ? 'Live Google Gemini Analysis'
            : 'Demo Content — Gemini Not Connected'}
        </span>
      </div>

      <div className="gemini-body">
        <div className="grid grid-2 gap-4 mb-6">
          <div className="card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--color-ivory)' }}>
            <div className="text-xs font-bold text-forest mb-1" style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Plain-Language Summary
            </div>
            <p className="text-sm">{summaryText}</p>
          </div>

          <div className="card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--color-ivory)' }}>
            <div className="text-xs font-bold text-forest mb-1" style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Why Highest Price Isn&rsquo;t Always Best
            </div>
            <p className="text-sm">{reasonText}</p>
          </div>

          <div className="card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--color-ivory)' }}>
            <div className="text-xs font-bold text-forest mb-1" style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              {isLiveAi ? 'Transport & Storage Expenses' : 'Sample Price Trend Note'}
            </div>
            <p className="text-sm">{trendText}</p>
          </div>

          <div className="card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--color-ivory)' }}>
            <div className="text-xs font-bold text-gold mb-1" style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Selling Considerations &amp; Risks
            </div>
            <p className="text-sm">{riskText}</p>
          </div>
        </div>

        <div>
          <h4 className="mb-3" style={{ fontSize: 'var(--text-sm)', color: 'var(--color-forest)' }}>
            Common Questions Farmers Ask
          </h4>
          <div className="flex-col gap-2">
            {demoContent.sampleQuestions.map((item) => {
              const isOpen = openQuestionId === item.id;
              return (
                <div key={item.id}>
                  <button
                    type="button"
                    className={`gemini-qa-btn${isOpen ? ' active' : ''}`}
                    aria-expanded={isOpen}
                    onClick={() => setOpenQuestionId(isOpen ? null : item.id)}
                  >
                    <span>{item.question}</span>
                    {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                  {isOpen && (
                    <div
                      className="text-sm text-muted"
                      style={{
                        padding: '0.75rem 1rem',
                        backgroundColor: '#FFFFFF',
                        border: '1px solid var(--color-border)',
                        borderTop: 'none',
                        borderRadius: '0 0 10px 10px',
                      }}
                    >
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
