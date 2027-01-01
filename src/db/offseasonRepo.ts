import type { HistoryData } from '../types/baseData';
import {
  OffseasonConfigurationConflictError,
  OffseasonStageMismatchError,
  type LeagueState,
} from '../types/league';
import type { NextSeasonConfiguration } from '../types/domain';
import type { PlayerOrigin, PlayerRecord } from '../types/db';
import { validateHistoryData } from '../domain/baseDataValidation';
import { abortTransaction, getDb } from './db';
import {
  assertCurrentLeagueState,
  assertCurrentRosterState,
} from './leagueStateValidation';
import { isPlayerOrigin } from './playerOriginRepo';

const LEAGUE_KEY = 'current';

const requireOffseasonSource = (
  league: unknown,
  expectedStage: 'summary' | 'realignment',
  expectedYear: number,
) => {
  if (league === undefined) {
    throw new Error('No league found. Start a new game from the Home page.');
  }
  assertCurrentLeagueState(league);
  if (league.info.stage !== expectedStage) {
    throw new OffseasonStageMismatchError(expectedStage, league.info.stage);
  }
  if (league.info.currentYear !== expectedYear) {
    throw new Error(`Season ${expectedYear} is no longer current. Refresh and try again.`);
  }
  return league;
};

const assertProgramEntryRecords = (
  league: LeagueState,
  players: PlayerRecord[],
  origins: PlayerOrigin[],
) => {
  const playersById = new Map(players.map(player => [player.id, player]));
  const originIds = new Set<number>();
  const invalid =
    players.length !== origins.length ||
    playersById.size !== players.length ||
    origins.some(origin => {
      if (
        !isPlayerOrigin(origin) ||
        origin.kind !== 'program_entry' ||
        originIds.has(origin.playerId)
      ) {
        return true;
      }
      originIds.add(origin.playerId);
      const player = playersById.get(origin.playerId);
      return (
        !player ||
        origin.acquisitionYear !== league.info.currentYear ||
        origin.originalTeamId !== player.teamId ||
        origin.classAtEntry !== player.year
      );
    });
  if (invalid) {
    throw new Error('Program-entry player origins do not match their players.');
  }
};

export const commitSummaryAdvancement = async ({
  expectedYear,
  league,
  history,
  retainedGameIds,
}: {
  expectedYear: number;
  league: LeagueState;
  history: HistoryData;
  retainedGameIds: ReadonlySet<number>;
}) => {
  if (league.info.stage !== 'realignment' || league.info.currentYear !== expectedYear) {
    throw new Error('Summary advancement must enter realignment for the same season.');
  }
  validateHistoryData(history, 'saved history');

  const db = await getDb();
  const tx = db.transaction(['baseData', 'gameDetails', 'league'], 'readwrite');
  try {
    const persisted = await tx.objectStore('league').get(LEAGUE_KEY);
    requireOffseasonSource(persisted?.value, 'summary', expectedYear);
    await tx.objectStore('baseData').put({ key: 'history', value: history });

    const detailStore = tx.objectStore('gameDetails');
    let cursor = await detailStore.index('year').openCursor(expectedYear);
    while (cursor) {
      if (!retainedGameIds.has(cursor.value.gameId)) {
        await cursor.update({ ...cursor.value, drives: [] });
      }
      cursor = await cursor.continue();
    }

    assertCurrentLeagueState(league);
    await tx.objectStore('league').put({ key: LEAGUE_KEY, value: league });
    await tx.done;
  } catch (error) {
    await abortTransaction(tx);
    throw error;
  }
};

export const commitRealignment = async ({
  expectedYear,
  expectedNextSeason,
  league,
  players,
  playerOrigins,
}: {
  expectedYear: number;
  expectedNextSeason: NextSeasonConfiguration;
  league: LeagueState;
  players: PlayerRecord[];
  playerOrigins: PlayerOrigin[];
}) => {
  if (league.info.stage !== 'progression' || league.info.currentYear !== expectedYear + 1) {
    throw new Error('Realignment must enter roster progression for the next season.');
  }
  assertProgramEntryRecords(league, players, playerOrigins);

  const db = await getDb();
  const tx = db.transaction(['league', 'players', 'playerOrigins'], 'readwrite');
  try {
    const persisted = await tx.objectStore('league').get(LEAGUE_KEY);
    const persistedLeague = requireOffseasonSource(persisted?.value, 'realignment', expectedYear);

    if (
      JSON.stringify(persistedLeague.nextSeason) !==
        JSON.stringify(expectedNextSeason)
    ) {
      throw new OffseasonConfigurationConflictError();
    }

    const playerStore = tx.objectStore('players');
    const persistedPlayers = await playerStore.getAll();
    assertCurrentRosterState(persistedLeague, persistedPlayers);
    assertCurrentRosterState(league, [...persistedPlayers, ...players]);
    for (const player of players) await playerStore.add(player);
    const originStore = tx.objectStore('playerOrigins');
    for (const origin of playerOrigins) await originStore.add(origin);

    assertCurrentLeagueState(league);
    await tx.objectStore('league').put({ key: LEAGUE_KEY, value: league });
    await tx.done;
  } catch (error) {
    await abortTransaction(tx);
    throw error;
  }
};
