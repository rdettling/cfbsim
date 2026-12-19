import { describe, expect, it } from 'vitest';
import type { LeagueStage } from '../types/domain';
import {
  getStageDefinition,
  getStageRoute,
  STAGES,
} from './stages';

const EXPECTED_STAGES: LeagueStage[] = [
  'set_starters',
  'non_conference',
  'season',
  'summary',
  'realignment',
  'progression',
  'recruiting',
  'recruiting_summary',
  'roster_cuts',
];

describe('stage catalog', () => {
  it('defines every league stage exactly once', () => {
    expect(Object.values(STAGES).map(stage => stage.id)).toEqual(EXPECTED_STAGES);
    expect(new Set(Object.values(STAGES).map(stage => stage.id)).size).toBe(
      EXPECTED_STAGES.length,
    );
  });

  it('resolves every route and next stage from the same catalog', () => {
    EXPECTED_STAGES.forEach(stage => {
      const definition = getStageDefinition(stage);

      expect(definition.id).toBe(stage);
      expect(getStageRoute(stage)).toBe(definition.path);
      expect(getStageDefinition(definition.next).id).toBe(definition.next);
    });
  });

  it('preserves the authoritative annual lifecycle', () => {
    expect(
      EXPECTED_STAGES.map(stage => [
        stage,
        getStageDefinition(stage).next,
      ]),
    ).toEqual([
      ['set_starters', 'non_conference'],
      ['non_conference', 'season'],
      ['season', 'summary'],
      ['summary', 'realignment'],
      ['realignment', 'progression'],
      ['progression', 'recruiting'],
      ['recruiting', 'recruiting_summary'],
      ['recruiting_summary', 'roster_cuts'],
      ['roster_cuts', 'set_starters'],
    ]);
  });
});
