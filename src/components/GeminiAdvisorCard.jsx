import { useState, useEffect } from 'react';
import { Sparkles, ChevronDown, ChevronUp, Info, Loader2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../context/I18nContext';
import { api } from '../services/api';
import { formatCurrency } from '../utils/formatters';
import ListenButton from './ListenButton';

/**
 * Google Gemini AI Advisor card.
 * Uses live Flask + Gemini API when configured, and falls back to clearly labelled
 * localized demonstration content when Gemini or backend is unavailable.
 */
export default function GeminiAdvisorCard({ crop, bestMarket, runnerUpMarket, decision, quantityQuintals }) {
  const { cropInput, language, backendOnline, geminiConfigured } = useApp();
  const { t } = useI18n();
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

  const diffNet = Math.round(bestMarket.netProceeds - (runnerUpMarket?.netProceeds ?? 0));
  const isWait = decision.action === 'wait';
  const isLiveAi = Boolean(aiAnalysis);

  const summaryText =
    aiAnalysis?.summary ||
    t('advisor.demoSummary', {
      qty: Number(quantityQuintals || 0).toFixed(1),
      crop: crop.name,
      best: bestMarket.name,
      diff: formatCurrency(diffNet),
      runnerUp: runnerUpMarket?.name || t('advisor.nextOption'),
    });
  const reasonText =
    aiAnalysis?.recommendationReason ||
    (isWait
      ? t('advisor.demoReasonWait', { trend: crop.trendDirection, days: decision.recommendedDays })
      : t('advisor.demoReasonNow', { crop: crop.name, best: bestMarket.name }));
  const trendText =
    aiAnalysis?.expenseInsight ||
    t('advisor.demoTrend', {
      pct: `${crop.trend7DayPct >= 0 ? '+' : ''}${crop.trend7DayPct}`,
    });
  const riskText =
    aiAnalysis?.sellingConsiderations ||
    (crop.category === 'Vegetable' ? t('advisor.demoRiskVeg') : t('advisor.demoRiskGrain'));

  const sampleQuestions = [
    { id: 'q1', question: t('advisor.q1'), answer: t('advisor.a1') },
    { id: 'q2', question: t('advisor.q2'), answer: t('advisor.a2') },
    { id: 'q3', question: t('advisor.q3'), answer: t('advisor.a3') },
  ];

  const speakSummary = `${summaryText} ${reasonText}`;

  return (
    <section className="gemini-card" aria-label={t('advisor.aria')}>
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
              flexShrink: 0,
            }}
          >
            {loadingAi ? <Loader2 size={20} className="spin-icon" /> : <Sparkles size={20} />}
          </div>
          <div>
            <h3 style={{ fontSize: 'var(--text-lg)' }}>{t('advisor.title')}</h3>
            <p className="text-xs text-muted">
              {isLiveAi ? t('advisor.liveSub') : t('advisor.demoSub')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <ListenButton id="advisor-summary" text={speakSummary} />
          <span className={`badge ${isLiveAi ? 'badge-emerald' : 'badge-gold'}`}>
            <Info size={12} />{' '}
            {loadingAi
              ? t('advisor.loadingBadge')
              : isLiveAi
              ? t('advisor.liveBadge')
              : t('advisor.demoBadge')}
          </span>
        </div>
      </div>

      <div className="gemini-body">
        <div className="grid grid-2 gap-4 mb-6">
          <div className="card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--color-ivory)' }}>
            <div className="text-xs font-bold text-forest mb-1" style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              {t('advisor.summaryTitle')}
            </div>
            <p className="text-sm">{summaryText}</p>
          </div>

          <div className="card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--color-ivory)' }}>
            <div className="text-xs font-bold text-forest mb-1" style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              {t('advisor.reasonTitle')}
            </div>
            <p className="text-sm">{reasonText}</p>
          </div>

          <div className="card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--color-ivory)' }}>
            <div className="text-xs font-bold text-forest mb-1" style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              {isLiveAi ? t('advisor.expenseTitleLive') : t('advisor.expenseTitleDemo')}
            </div>
            <p className="text-sm">{trendText}</p>
          </div>

          <div className="card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--color-ivory)' }}>
            <div className="text-xs font-bold text-gold mb-1" style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              {t('advisor.riskTitle')}
            </div>
            <p className="text-sm">{riskText}</p>
          </div>
        </div>

        <div>
          <h4 className="mb-3" style={{ fontSize: 'var(--text-sm)', color: 'var(--color-forest)' }}>
            {t('advisor.faqTitle')}
          </h4>
          <div className="flex-col gap-2">
            {sampleQuestions.map((item) => {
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
