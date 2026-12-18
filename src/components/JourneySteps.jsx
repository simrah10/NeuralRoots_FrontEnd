import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';

const STEPS = [
  { num: 1, label: 'Sell My Crop', to: '/crop-details' },
  { num: 2, label: 'Compare Markets', to: '/compare' },
  { num: 3, label: 'My Recommendation', to: '/recommendation' },
  { num: 4, label: 'AI Assistant', to: '/assistant' },
];

export default function JourneySteps({ activeStep = 1 }) {
  return (
    <div className="journey-steps" role="navigation" aria-label="Selling steps">
      {STEPS.map((step, index) => {
        const isCompleted = step.num < activeStep;
        const isActive = step.num === activeStep;
        return (
          <div key={step.num} className="flex items-center gap-2">
            <Link
              to={step.to}
              className={`journey-step${isActive ? ' active' : isCompleted ? ' completed' : ''}`}
              aria-current={isActive ? 'step' : undefined}
            >
              <span className="journey-step-num">
                {isCompleted ? <Check size={12} strokeWidth={3} /> : step.num}
              </span>
              {step.label}
            </Link>
            {index < STEPS.length - 1 && <span className="journey-divider" aria-hidden="true" />}
          </div>
        );
      })}
    </div>
  );
}
