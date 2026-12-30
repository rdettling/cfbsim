import type { SeasonMemory, SeasonPlayoffArchive } from '../../types/memory';
import { PLAYOFF_ROUNDS } from './postseason';

export type ArchivedPostseasonGameType =
  | 'conference_championship'
  | 'bowl'
  | 'playoff_first_round'
  | 'playoff_second_round'
  | 'playoff_quarterfinal'
  | 'playoff_semifinal'
  | 'national_championship';

export const getArchivedPlayoffGameIds = (
  playoff: SeasonPlayoffArchive,
): number[] => Object.values(playoff.games).filter(id => id !== undefined);

export const getArchivedPostseasonGameType = (
  memory: SeasonMemory | undefined,
  gameId: number,
): ArchivedPostseasonGameType | null => {
  if (!memory) return null;
  const { playoff, conferenceChampions, bowls } = memory.postseason;
  const round = PLAYOFF_ROUNDS[playoff.configuration.teams].find(round =>
    round.matchups.some(({ slot }) => playoff.games[slot] === gameId),
  );
  if (round) return round.gameType;
  if (conferenceChampions.some(entry => entry.championshipGameId === gameId)) {
    return 'conference_championship';
  }
  if (bowls.some(entry => entry.gameId === gameId)) return 'bowl';
  return null;
};

export const getRetainedArchiveGameIds = (memory: SeasonMemory) =>
  new Set([
    ...getArchivedPlayoffGameIds(memory.postseason.playoff),
    ...memory.postseason.conferenceChampions.flatMap(entry =>
      entry.championshipGameId === null ? [] : [entry.championshipGameId],
    ),
  ]);
