import { useState } from 'react';
import { Sparkles, ChevronDown, ChevronUp, Info } from 'lucide-react';
import { getGeminiDemoContent } from '../data/aiPlaceholderData';

/**
 * Dedicated placeholder section for future Google Gemini API integration.
 * Uses clearly labelled demonstration content—never claims a live API connection.
 */
export default function GeminiAdvisorCard({ crop, bestMarket, runnerUpMarket, decision, quantityQuintals }) {
  const [openQuestionId, setOpenQuestionId] = useState('q1');

  if (!crop || !bestMarket || !decision) return null;

  const content = getGeminiDemoContent({
    crop,
    bestMarket,
    runnerUpMarket,
    decision,
    quantityQuintals,
  });

  return (
    <section className="gemini-card" aria-label="Future Google Gemini AI Advisor Preview">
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
            <Sparkles size={20} />
          </div>
          <div>
            <h3 style={{ fontSize: 'var(--text-lg)' }}>Farmer-Friendly AI Advisor</h3>
            <p className="text-xs text-muted">
              Prepared for future <strong>Google Gemini API</strong> integration via Python Flask backend
            </p>
          </div>
        </div>
        <span className="badge badge-gold">
          <Info size={12} /> Demo Content — Gemini Not Connected
        </span>
      </div>

      <div className="gemini-body">
        <div className="grid grid-2 gap-4 mb-6">
          <div className="card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--color-ivory)' }}>
            <div className="text-xs font-bold text-forest mb-1" style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Plain-Language Summary
            </div>
            <p className="text-sm">{content.summary}</p>
          </div>

          <div className="card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--color-ivory)' }}>
            <div className="text-xs font-bold text-forest mb-1" style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Why This Timing Fits
            </div>
            <p className="text-sm">{content.recommendationReason}</p>
          </div>

          <div className="card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--color-ivory)' }}>
            <div className="text-xs font-bold text-forest mb-1" style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Sample Price Trend Note
            </div>
            <p className="text-sm">{content.trendNote}</p>
          </div>

          <div className="card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--color-ivory)' }}>
            <div className="text-xs font-bold text-gold mb-1" style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Waiting Risks to Watch
            </div>
            <p className="text-sm">{content.waitingRisk}</p>
          </div>
        </div>

        <div>
          <h4 className="mb-3" style={{ fontSize: 'var(--text-sm)', color: 'var(--color-forest)' }}>
            Sample Questions Farmers Can Ask (Preview)
          </h4>
          <div className="flex-col gap-2">
            {content.sampleQuestions.map((item) => {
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
