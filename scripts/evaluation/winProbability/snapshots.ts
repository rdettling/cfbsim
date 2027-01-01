import { SECONDS_PER_QUARTER } from '../../../src/domain/sim/clock';
import { winProbabilitySnapForPlay } from '../../../src/domain/sim/winProbability';
import type { GameDetailRecord, GameRecord } from '../../../src/types/db';

export const buildWinProbabilityGame = (game: GameRecord, detail: GameDetailRecord) => {
  const { id, year, teamAId, teamBId, winProbA, scoreA, scoreB, winnerId, overtime } = game;
  if (detail.gameId !== id || detail.year !== year
    || scoreA === null || scoreB === null || scoreA === scoreB
    || winnerId !== (scoreA > scoreB ? teamAId : teamBId)
    || !Number.isFinite(winProbA) || winProbA < 0 || winProbA > 1) {
    throw new Error(`Game ${id} has invalid completed game data.`);
  }

  const states = detail.drives.flatMap(drive => {
    if (drive.offenseId !== teamAId && drive.offenseId !== teamBId) {
      throw new Error(`Game ${id} has an invalid possession in drive ${drive.driveNum}.`);
    }
    return drive.plays.map(play => winProbabilitySnapForPlay(teamAId, drive, play));
  });
  const opening = states[0];
  const finalDrive = detail.drives.at(-1);
  if (!opening || opening.clock.period !== 'regulation' || opening.clock.quarter !== 1
    || opening.clock.secondsLeft !== SECONDS_PER_QUARTER || opening.scoreA !== 0 || opening.scoreB !== 0
    || finalDrive?.scoreAAfter !== scoreA || finalDrive.scoreBAfter !== scoreB) {
    throw new Error(`Game ${id} has inconsistent opening or final states.`);
  }

  return {
    gameId: id,
    year,
    teamAId,
    teamBId,
    pregameWinProbabilityA: winProbA,
    eventualWinner: winnerId === teamAId ? 'A' as const : 'B' as const,
    states: [...states, { phase: 'final' as const, scoreA, scoreB, overtime }],
  };
};

export type WinProbabilityGame = ReturnType<typeof buildWinProbabilityGame>;
