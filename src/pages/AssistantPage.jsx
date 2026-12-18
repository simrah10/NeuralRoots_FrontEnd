import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Sprout, Scale, Award, Send, Info, Mic } from 'lucide-react';
import { useApp } from '../context/AppContext';
import GeminiAdvisorCard from '../components/GeminiAdvisorCard';
import SampleDataBanner from '../components/SampleDataBanner';
import ActiveCropBar from '../components/ActiveCropBar';

const QUICK_PROMPTS = [
  'Should I sell today or wait a few days?',
  'Why is the closest market not always best?',
  'How can I lower my transport cost?',
  'What happens if my crop loses freshness?',
];

export default function AssistantPage() {
  const { activeCrop, bestMarket, runnerUpMarket, sellDecision } = useApp();
  const [question, setQuestion] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState(null);

  function handleAsk(e) {
    e.preventDefault();
    const cleaned = question.trim();
    if (!cleaned) return;
    setSubmittedNotice(
      `Your question ("${cleaned}") is ready to be answered once Google Gemini is connected to the backend. For now, please view the sample questions and answers below.`
    );
    setQuestion('');
  }

  return (
    <div>
      <SampleDataBanner compact />
      <div className="page-wrapper">
        <div className="container">
          <div className="page-header">
            <div>
              <h1>AI Assistant</h1>
              <p>
                Ask simple questions about your crop, market choice, or selling time. Prepared for future <strong>Google Gemini</strong> support.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <Link to="/recommendation" className="btn btn-outline">
                <Award size={17} /> My Recommendation
              </Link>
              <Link to="/crop-details" className="btn btn-primary">
                <Sprout size={17} /> Sell My Crop
              </Link>
            </div>
          </div>

          <ActiveCropBar />

          {/* Simple Question Box (Ready for Future Gemini Connection) */}
          <section className="card mb-6">
            <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
              <h2 className="card-title">Ask a Question</h2>
              <span className="badge badge-gold">
                <Info size={13} /> Demo Preview — Gemini Not Connected Yet
              </span>
            </div>
            <p className="text-sm mb-4">
              Type a question in plain English or tap one of the common questions below. Live answers will turn on when Google Gemini is connected.
            </p>

            <form onSubmit={handleAsk} className="flex gap-2 flex-wrap">
              <label htmlFor="ai-question-input" className="sr-only">
                Type your farming or selling question
              </label>
              <input
                id="ai-question-input"
                type="text"
                className="form-control"
                style={{ flex: '1 1 240px', minHeight: 52 }}
                placeholder={`Ask about selling ${activeCrop.name}...`}
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
              />
              <button type="submit" className="btn btn-primary btn-lg" disabled={!question.trim()}>
                <Send size={17} /> Send
              </button>
              <button
                type="button"
                className="btn btn-subtle btn-lg"
                title="Voice questions planned for future release"
                aria-label="Voice question planned for future release"
                onClick={() =>
                  setSubmittedNotice(
                    'Voice questions in English and regional languages will be added in a future update.'
                  )
                }
              >
                <Mic size={18} />
              </button>
            </form>

            <div className="quick-chips mt-4">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  className="quick-chip"
                  onClick={() => setQuestion(prompt)}
                >
                  {prompt}
                </button>
              ))}
            </div>

            {submittedNotice && (
              <div className="field-help-box mt-4" role="status">
                {submittedNotice}
              </div>
            )}
          </section>

          {/* Reuse existing GeminiAdvisorCard */}
          <GeminiAdvisorCard
            crop={activeCrop}
            bestMarket={bestMarket}
            runnerUpMarket={runnerUpMarket}
            decision={sellDecision}
            quantityQuintals={bestMarket?.quantityQuintals || 1}
          />

          {/* Clear Next Actions */}
          <div className="grid grid-2 mt-6 gap-4">
            <Link to="/compare" className="card card-interactive flex items-center gap-4">
              <span className="farmer-action-icon">
                <Scale size={24} />
              </span>
              <div>
                <h3 style={{ fontSize: 'var(--text-lg)' }}>Compare Markets</h3>
                <p className="text-sm">Check prices, travel costs, and money you take home.</p>
              </div>
            </Link>

            <Link to="/recommendation" className="card card-interactive flex items-center gap-4">
              <span className="farmer-action-icon">
                <Award size={24} />
              </span>
              <div>
                <h3 style={{ fontSize: 'var(--text-lg)' }}>My Recommendation</h3>
                <p className="text-sm">See the best place and time to sell your crop.</p>
              </div>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
