import type { PreseasonStage } from '../../types/domain';
import type { PreseasonCalendarModel } from './leagueCalendar';
import { PhaseProgressNavigation } from './PhaseProgressNavigation';

export const PreseasonNavigation = ({
  calendar,
  disabled,
  onSelectStep,
  onStartSeason,
}: {
  calendar: PreseasonCalendarModel;
  disabled: boolean;
  onSelectStep: (stage: PreseasonStage) => void;
  onStartSeason: () => void;
}) => (
  <PhaseProgressNavigation
    title={`${calendar.year} Preseason`}
    stagesLabel="Preseason stages"
    steps={calendar.steps.map(step => ({
      ...step,
      onSelect: disabled ? undefined : () => onSelectStep(step.id),
    }))}
    action={{
      label: 'Start Season',
      disabled,
      onClick: onStartSeason,
    }}
  />
);
