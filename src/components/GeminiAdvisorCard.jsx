import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Info, Loader2, RefreshCw, AlertCircle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useI18n } from '../context/I18nContext';
import { api } from '../services/api';
import { formatCurrency } from '../utils/formatters';
import ListenButton from './ListenButton';

/**
 * Google Gemini AI Advisor card.
 * Calls live Flask + Gemini API when configured.
 * When Gemini is not configured, shows an honest "API Ready — Key Required" status
 * and verified calculated market facts (never fabricates fake AI responses).
 */
export default function GeminiAdvisorCard({ crop, bestMarket, runnerUpMarket, decision, quantityQuintals }) {
  const { cropInput, language, backendOnline, geminiConfigured, retryBackendSync } = useApp();
  const { t } = useI18n();
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiError, setAiError] = useState(null);

  useEffect(() => {
    if (!backendOnline || !geminiConfigured || !cropInput?.cropId) {
      setAiAnalysis(null);
      setAiError(null);
      return;
    }

    let cancelled = false;
    setLoadingAi(true);
    setAiError(null);
    api
      .analyzeMarketsWithAI({ cropInput, language })
      .then((res) => {
        if (!cancelled && res?.analysis) {
          setAiAnalysis(res.analysis);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setAiAnalysis(null);
          setAiError(err?.message || 'Unable to reach Gemini AI service.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingAi(false);
      });

    return () => {
      cancelled = true;
    };
  }, [backendOnline, geminiConfigured, cropInput, language]);

  if (!crop || !bestMarket || !decision) return null;

  const isLiveAi = Boolean(aiAnalysis);
  const diffNet = Math.round(
    (Number(bestMarket.netProceeds) || 0) - (Number(runnerUpMarket?.netProceeds) || 0)
  );
  const bestIsActual =
    bestMarket.isActualPrice === true &&
    bestMarket.isDemoFallback !== true &&
    String(bestMarket.priceType || '').toLowerCase() !== 'demo';

  const speakSummary = isLiveAi
    ? `${aiAnalysis.summary || ''} ${aiAnalysis.recommendationReason || ''}`.trim()
    : `${t('integration.geminiNotConfiguredTitle')}. ${t('integration.geminiNotConfiguredDesc')}`;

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
              {isLiveAi ? t('advisor.liveSub') : t('integration.geminiNotConfiguredTitle')}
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
              : t('integration.geminiNotConfiguredBadge')}
          </span>
        </div>
      </div>

      <div className="gemini-body">
        {isLiveAi ? (
          <div className="grid grid-2 gap-4">
            <div className="card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--color-ivory)' }}>
              <div className="text-xs font-bold text-forest mb-1" style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                {t('advisor.summaryTitle')}
              </div>
              <p className="text-sm">{aiAnalysis.summary}</p>
            </div>

            <div className="card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--color-ivory)' }}>
              <div className="text-xs font-bold text-forest mb-1" style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                {t('advisor.reasonTitle')}
              </div>
              <p className="text-sm">{aiAnalysis.recommendationReason}</p>
            </div>

            <div className="card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--color-ivory)' }}>
              <div className="text-xs font-bold text-forest mb-1" style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                {t('advisor.expenseTitleLive')}
              </div>
              <p className="text-sm">{aiAnalysis.expenseInsight}</p>
            </div>

            <div className="card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--color-ivory)' }}>
              <div className="text-xs font-bold text-gold mb-1" style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                {t('advisor.riskTitle')}
              </div>
              <p className="text-sm">{aiAnalysis.sellingConsiderations}</p>
            </div>
          </div>
        ) : (
          <div className="flex-col gap-4">
            <div className="field-help-box" role="status">
              <div className="flex items-start gap-2">
                <AlertCircle size={18} style={{ color: 'var(--color-gold-dark)', flexShrink: 0, marginTop: 2 }} />
                <div>
                  <div className="font-semibold text-sm text-charcoal">
                    {aiError ? t('cropAssistant.errors.unavailableTitle') : t('integration.geminiNotConfiguredTitle')}
                  </div>
                  <p className="text-xs text-muted mt-1">
                    {aiError || t('integration.geminiNotConfiguredDesc')}
                  </p>
                </div>
              </div>
            </div>

            <div className="card" style={{ padding: 'var(--space-4)', backgroundColor: 'var(--color-ivory)' }}>
              <div className="text-xs font-bold text-forest mb-2" style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                {t('integration.geminiFactsTitle')}
              </div>
              <div className="summary-row">
                <span className="text-muted text-sm">{t('cropDetails.reviewCrop')}</span>
                <span className="font-semibold text-sm">
                  {crop.name} ({Number(quantityQuintals || 0).toFixed(1)} {t('common.qtl')})
                </span>
              </div>
              <div className="summary-row">
                <span className="text-muted text-sm">{t('recommendation.bestBadge')}</span>
                <span className="font-semibold text-sm text-forest">
                  {bestMarket.name} ({bestIsActual ? t('recommendation.actualPrice') : t('recommendation.demoPrice')})
                </span>
              </div>
              <div className="summary-row">
                <span className="text-muted text-sm">{t('recommendation.moneyTakeHome')}</span>
                <span className="font-bold text-sm text-forest tabular-nums">
                  {formatCurrency(bestMarket.netProceeds)}
                  {runnerUpMarket ? ` (+${formatCurrency(Math.max(0, diffNet))} vs ${runnerUpMarket.name})` : ''}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button type="button" className="btn btn-sm btn-outline" onClick={retryBackendSync}>
                <RefreshCw size={14} /> {t('integration.geminiCheckStatus')}
              </button>
              <Link to="/crop-details" className="btn btn-sm btn-subtle">
                {t('integration.geminiOpenManual')}
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
