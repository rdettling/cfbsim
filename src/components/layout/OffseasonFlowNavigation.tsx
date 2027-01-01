import { getOffseasonStageAccess } from '../../constants/stages';
import type { OffseasonStage } from '../../types/domain';
import type { OffseasonCalendarModel } from './leagueCalendar';
import { PhaseProgressNavigation } from './PhaseProgressNavigation';

export const OffseasonFlowNavigation = ({
  calendar,
  advancing,
  disabled,
  onSelectStage,
  onEnterPreseason,
}: {
  calendar: OffseasonCalendarModel;
  advancing: boolean;
  disabled: boolean;
  onSelectStage: (stage: OffseasonStage) => void;
  onEnterPreseason: () => void;
}) => {
  const reviewingSetup = calendar.currentStage === 'realignment';

  return (
    <PhaseProgressNavigation
      title={`${calendar.year} Offseason`}
      stagesLabel="Offseason stages"
      steps={calendar.steps.map(step => {
        const access = getOffseasonStageAccess(calendar.currentStage, step.id);
        return {
          ...step,
          actionLabel: access === 'review' ? `Review ${step.label}`
            : access === 'future' ? `Sim to ${step.label}` : undefined,
          onSelect: advancing || access === 'unavailable' || (access === 'future' && disabled)
            ? undefined
            : () => onSelectStage(step.id),
        };
      })}
      action={{
        label: reviewingSetup ? 'Continue to Progression' : `Begin ${calendar.year + 1} Preseason`,
        disabled: advancing || disabled,
        onClick: reviewingSetup ? () => onSelectStage('progression') : onEnterPreseason,
      }}
    />
  );
};
