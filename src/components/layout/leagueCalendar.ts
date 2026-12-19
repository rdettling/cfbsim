import {
  getOffseasonYear,
  getStageDefinition,
  isPreseasonStage,
  OFFSEASON_FLOW_STAGE_IDS,
  PRESEASON_STAGE_IDS,
} from '../../constants/stages';
import { REGULAR_SEASON_WEEKS } from '../../domain/schedule/constants';
import type { OffseasonStage, PreseasonStage } from '../../types/domain';
import type { AppNavigationData } from './navigation';

export interface PhaseStep<Stage extends string> {
  id: Stage;
  label: string;
  state: 'completed' | 'current' | 'future';
}

export interface SeasonWeekStep {
  week: number;
  state: 'completed' | 'current' | 'future';
  phase: 'regular-season' | 'postseason';
}

export interface SeasonAdvanceDestination {
  targetWeek: number;
  label: string;
  kind: 'week' | 'end';
}

export interface SeasonCalendarModel {
  kind: 'season';
  year: number;
  currentWeek: number;
  lastWeek: number;
  complete: boolean;
  steps: SeasonWeekStep[];
  primaryAction:
    | { kind: 'advance'; label: string; targetWeek: number }
    | { kind: 'summary'; label: string };
  menuDestinations: SeasonAdvanceDestination[];
}

export interface OffseasonCalendarModel {
  kind: 'offseason';
  year: number;
  currentStage: OffseasonStage;
  steps: PhaseStep<OffseasonStage>[];
}

export interface PreseasonCalendarModel {
  kind: 'preseason';
  year: number;
  currentStage: PreseasonStage;
  steps: PhaseStep<PreseasonStage>[];
}

export type LeagueCalendarModel = SeasonCalendarModel | OffseasonCalendarModel | PreseasonCalendarModel;

export const getCalendarLabel = (calendar: LeagueCalendarModel) =>
  calendar.kind === 'season' ? 'Season' : calendar.kind === 'preseason' ? 'Preseason' : 'Offseason';

const buildPhaseSteps = <Stage extends string>(
  stages: readonly Stage[],
  currentStage: Stage,
  getLabel: (stage: Stage) => string,
): PhaseStep<Stage>[] => {
  const currentPosition = stages.indexOf(currentStage);
  return stages.map((stage, position) => ({
    id: stage,
    label: getLabel(stage),
    state:
      position < currentPosition
        ? 'completed'
        : position === currentPosition
          ? 'current'
          : 'future',
  }));
};

export const buildOffseasonFlowModel = (currentStage: OffseasonStage) =>
  buildPhaseSteps(OFFSEASON_FLOW_STAGE_IDS, currentStage, stage => getStageDefinition(stage).flowLabel);

export const buildSeasonCalendarModel = (
  year: number,
  currentWeek: number,
  lastWeek: number,
): SeasonCalendarModel => {
  const complete = currentWeek > lastWeek;
  const steps = Array.from({ length: lastWeek }, (_, index): SeasonWeekStep => {
    const week = index + 1;
    return {
      week,
      state: complete || week < currentWeek
        ? 'completed'
        : week === currentWeek
          ? 'current'
          : 'future',
      phase: week <= REGULAR_SEASON_WEEKS ? 'regular-season' : 'postseason',
    };
  });

  if (complete) {
    return {
      kind: 'season',
      year,
      currentWeek,
      lastWeek,
      complete,
      steps,
      primaryAction: { kind: 'summary', label: 'Season Summary' },
      menuDestinations: [],
    };
  }

  const finishing = currentWeek === lastWeek;
  return {
    kind: 'season',
    year,
    currentWeek,
    lastWeek,
    complete,
    steps,
    primaryAction: {
      kind: 'advance',
      label: finishing ? 'Finish Season' : `Advance to Week ${currentWeek + 1}`,
      targetWeek: finishing ? lastWeek + 1 : currentWeek + 1,
    },
    menuDestinations: [
      ...Array.from(
        { length: lastWeek - currentWeek },
        (_, index): SeasonAdvanceDestination => {
          const targetWeek = currentWeek + index + 1;
          return {
            targetWeek,
            label: `Sim to Week ${targetWeek}`,
            kind: 'week',
          };
        },
      ),
      {
        targetWeek: lastWeek + 1,
        label: 'End of Season',
        kind: 'end',
      },
    ],
  };
};

export const buildLeagueCalendarModel = (
  data: AppNavigationData,
): LeagueCalendarModel => {
  if (data.info.stage === 'season') {
    return buildSeasonCalendarModel(
      data.info.currentYear,
      data.info.currentWeek,
      data.info.lastWeek,
    );
  }

  const currentStage = data.info.stage;
  if (isPreseasonStage(currentStage)) {
    return {
      kind: 'preseason',
      year: data.info.currentYear,
      currentStage,
      steps: buildPhaseSteps(PRESEASON_STAGE_IDS, currentStage, stage => getStageDefinition(stage).label),
    };
  }
  return {
    kind: 'offseason',
    year: getOffseasonYear(currentStage, data.info.currentYear),
    currentStage,
    steps: buildOffseasonFlowModel(currentStage),
  };
};
