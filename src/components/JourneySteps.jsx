import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { useI18n } from '../context/I18nContext';

const STEPS = [
  { num: 1, labelKey: 'journey.step1', to: '/crop-details' },
  { num: 2, labelKey: 'journey.step2', to: '/compare' },
  { num: 3, labelKey: 'journey.step3', to: '/recommendation' },
  { num: 4, labelKey: 'journey.step4', to: '/assistant' },
];

export default function JourneySteps({ activeStep = 1 }) {
  const { t } = useI18n();

  return (
    <div className="journey-steps" role="navigation" aria-label={t('journey.aria')}>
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
              {t(step.labelKey)}
            </Link>
            {index < STEPS.length - 1 && <span className="journey-divider" aria-hidden="true" />}
          </div>
        );
      })}
    </div>
  );
}
