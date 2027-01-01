import type {
  LeagueStage,
  OffseasonStage,
  PreseasonStage,
} from '../types/domain';
import { ROUTES } from './routes';

interface StageDefinition {
  id: LeagueStage;
  flowLabel: string;
  label: string;
  path: string;
  next: LeagueStage;
}

export const STAGES = {
  set_starters: {
    id: 'set_starters',
    flowLabel: 'Set Starters',
    label: 'Set Starters',
    path: ROUTES.SET_STARTERS,
    next: 'non_conference',
  },
  non_conference: {
    id: 'non_conference',
    flowLabel: 'Non-Conference',
    label: 'Non-Conference Scheduling',
    path: ROUTES.NONCON,
    next: 'season',
  },
  season: {
    id: 'season',
    flowLabel: 'Season',
    label: 'Season',
    path: ROUTES.DASHBOARD,
    next: 'summary',
  },
  summary: {
    id: 'summary',
    flowLabel: 'Summary',
    label: 'Season Summary',
    path: ROUTES.SEASON_SUMMARY,
    next: 'realignment',
  },
  realignment: {
    id: 'realignment',
    flowLabel: 'Setup',
    label: 'Next Season Setup',
    path: ROUTES.REALIGNMENT,
    next: 'progression',
  },
  progression: {
    id: 'progression',
    flowLabel: 'Progression',
    label: 'Roster Progression',
    path: ROUTES.ROSTER_PROGRESSION,
    next: 'recruiting',
  },
  recruiting: {
    id: 'recruiting',
    flowLabel: 'Recruiting',
    label: 'Recruiting',
    path: ROUTES.RECRUITING,
    next: 'recruiting_summary',
  },
  recruiting_summary: {
    id: 'recruiting_summary',
    flowLabel: 'Signing Day',
    label: 'Signing Day',
    path: ROUTES.RECRUITING_SUMMARY,
    next: 'roster_cuts',
  },
  roster_cuts: {
    id: 'roster_cuts',
    flowLabel: 'Roster Cuts',
    label: 'Roster Cuts',
    path: ROUTES.ROSTER_CUTS,
    next: 'set_starters',
  },
} as const satisfies { [Stage in LeagueStage]: StageDefinition & { id: Stage } };

export const OFFSEASON_FLOW_STAGE_IDS = [
  'summary',
  'realignment',
  'progression',
  'recruiting',
  'recruiting_summary',
  'roster_cuts',
] as const satisfies readonly OffseasonStage[];

export const PRESEASON_STAGE_IDS = [
  'set_starters',
  'non_conference',
] as const satisfies readonly PreseasonStage[];

export type OffseasonFlowTarget = Exclude<OffseasonStage, 'summary'> | 'set_starters';

export const getStageDefinition = <Stage extends LeagueStage>(stage: Stage) =>
  STAGES[stage];

export const getStageRoute = (stage: LeagueStage) =>
  getStageDefinition(stage).path;

export const isLeagueStage = (stage: unknown): stage is LeagueStage =>
  typeof stage === 'string' && Object.prototype.hasOwnProperty.call(STAGES, stage);

export const isPreseasonStage = (stage: LeagueStage): stage is PreseasonStage =>
  PRESEASON_STAGE_IDS.some(step => step === stage);

export const isOffseasonStage = (stage: LeagueStage): stage is OffseasonStage =>
  OFFSEASON_FLOW_STAGE_IDS.some(step => step === stage);

export const getOffseasonStageAccess = (current: LeagueStage, target: OffseasonStage) => {
  if (!isOffseasonStage(current)) return 'unavailable';
  const currentIndex = OFFSEASON_FLOW_STAGE_IDS.indexOf(current);
  const targetIndex = OFFSEASON_FLOW_STAGE_IDS.indexOf(target);
  if (currentIndex === targetIndex) return 'current';
  if (currentIndex < targetIndex) return 'future';
  return target === 'recruiting' ? 'unavailable' : 'review';
};

export const getOffseasonYear = (stage: OffseasonStage, currentYear: number) =>
  stage === 'summary' || stage === 'realignment' ? currentYear : currentYear - 1;
