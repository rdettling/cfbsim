import { describe, expect, it } from 'vitest';
import { buildTestPlayer } from '../../../src/test/fixtures';
import { applyProgression } from '../../../src/domain/roster';
import { canRedshirt, startSeniorQuarterback } from './redshirts';

describe('redshirt evaluation', () => {
  it('retains eligible backups at the same class and rating once, including seniors', () => {
    const players = [
      buildTestPlayer({ id: 1, year: 'sr', rating: 82, starter: false }),
      buildTestPlayer({ id: 2, year: 'fr', rating: 60, rating_so: 70, starter: false }),
      buildTestPlayer({ id: 3, year: 'sr', starter: true }),
    ];
    applyProgression(players, 2025);
    expect(players).toMatchObject([
      { id: 1, year: 'sr', rating: 82, redshirtSeason: 2025 },
      { id: 2, year: 'fr', rating: 60, redshirtSeason: 2025 },
    ]);
    applyProgression(players, 2026);
    expect(players).toMatchObject([{ id: 2, year: 'so', rating: 70 }]);
  });

  it('limits the alternative policy to freshmen and honors a manual starter choice', () => {
    const freshman = buildTestPlayer({ id: 1, teamId: 1, year: 'fr', pos: 'qb', rating: 80, starter: true });
    const senior = buildTestPlayer({ id: 2, teamId: 1, year: 'sr', pos: 'qb', rating: 77, starter: false });
    const junior = buildTestPlayer({ id: 3, teamId: 1, year: 'jr', pos: 'qb', rating: 74, starter: false });
    const players = [freshman, senior, junior];

    expect(startSeniorQuarterback(players, 1, 'freshmen')).toEqual({ starterId: 2, deferredId: 1, ratingCost: 3 });
    applyProgression(players, 2025, player => canRedshirt(player, 'freshmen'));
    expect(players).toMatchObject([
      { id: 1, year: 'fr', starter: false, redshirtSeason: 2025 },
      { id: 3, year: 'sr', redshirtSeason: null },
    ]);
  });
});
