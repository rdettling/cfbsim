import { describe, expect, it } from 'vitest';
import { buildTestPlayer } from '../../../src/test/fixtures';
import { applyProgression } from '../../../src/domain/roster';
import { assignEvaluationRedshirts, startSeniorQuarterback } from './redshirts';

describe('redshirt evaluation', () => {
  it('retains eligible backups at the same class and rating once, including seniors', () => {
    const players = [
      buildTestPlayer({ id: 1, year: 'sr', rating: 82, starter: false }),
      buildTestPlayer({ id: 2, year: 'fr', rating: 60, rating_so: 70, starter: false }),
      buildTestPlayer({ id: 3, year: 'sr', starter: true }),
    ];
    assignEvaluationRedshirts(players, 2025, 'all');
    expect(players.map(player => player.redshirtSeason)).toEqual([2025, 2025, null]);
    applyProgression(players, 2025);
    expect(players).toMatchObject([{ id: 1, year: 'sr', rating: 82 }, { id: 2, year: 'fr', rating: 60 }]);
    assignEvaluationRedshirts(players, 2026, 'all');
    applyProgression(players, 2026);
    expect(players).toMatchObject([{ id: 2, year: 'so', rating: 70 }]);
  });

  it('limits the alternative policy to freshmen and honors a manual starter choice', () => {
    const freshman = buildTestPlayer({ id: 1, teamId: 1, year: 'fr', pos: 'qb', rating: 80, starter: true });
    const senior = buildTestPlayer({ id: 2, teamId: 1, year: 'sr', pos: 'qb', rating: 77, starter: false });
    const junior = buildTestPlayer({ id: 3, teamId: 1, year: 'jr', pos: 'qb', rating: 74, starter: false });
    const players = [freshman, senior, junior];

    expect(startSeniorQuarterback(players, 1, 'freshmen')).toEqual({ starterId: 2, deferredId: 1, ratingCost: 3 });
    assignEvaluationRedshirts(players, 2025, 'freshmen');
    expect(players.map(player => player.redshirtSeason)).toEqual([2025, null, null]);
    applyProgression(players, 2025);
    expect(players).toMatchObject([{ id: 1, year: 'fr', starter: false }, { id: 3, year: 'sr' }]);
  });
});
