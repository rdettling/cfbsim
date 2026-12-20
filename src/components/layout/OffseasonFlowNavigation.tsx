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
      steps={calendar.steps.map(step => ({
        id: step.id,
        label: step.label,
        state: step.state,
        actionLabel: step.state === 'future' ? `Sim to ${step.label}` : undefined,
        onSelect: advancing || step.state === 'completed' || (step.state === 'future' && disabled)
          ? undefined
          : () => onSelectStage(step.id),
      }))}
      action={{
        label: reviewingSetup ? 'Continue to Progression' : `Begin ${calendar.year + 1} Preseason`,
        disabled: advancing || disabled,
        onClick: reviewingSetup ? () => onSelectStage('progression') : onEnterPreseason,
      }}
    />
  );
};
