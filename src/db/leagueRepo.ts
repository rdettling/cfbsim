import type { LeagueState } from '../types/league';
import { getDb } from './db';
import { isHistoricalPlayer } from './historyRepo';
import {
  assertCurrentLeagueState,
  assertCurrentPlayerRecords,
  assertCurrentRosterState,
} from './leagueStateValidation';

const LEAGUE_KEY = 'current';

export const loadLeague = async (): Promise<LeagueState | null> => {
  const db = await getDb();
  const record = await db.get('league', LEAGUE_KEY);
  if (!record) return null;
  assertCurrentLeagueState(record.value);
  return record.value;
};

export const saveLeague = async (league: LeagueState): Promise<void> => {
  assertCurrentLeagueState(league);
  const db = await getDb();
  await db.put('league', { key: LEAGUE_KEY, value: league });
};

export const requireCurrentRoster = async (league: LeagueState) => {
  const db = await getDb();
  const players = await db.getAll('players');
  assertCurrentRosterState(league, players);
  return players;
};

export const loadLeaguePlayersSnapshot = async () => {
  const db = await getDb();
  const tx = db.transaction(['league', 'players'], 'readonly');
  const [record, players] = await Promise.all([
    tx.objectStore('league').get(LEAGUE_KEY),
    tx.objectStore('players').getAll(),
  ]);
  await tx.done;
  if (!record) {
    throw new Error('No league found. Start a new game from the Home page.');
  }
  assertCurrentLeagueState(record.value);
  assertCurrentRosterState(record.value, players);
  return { league: record.value, players };
};

export const getPlayerIdentitiesByIds = async (
  league: LeagueState,
  playerIds: number[],
) => {
  const ids = [...new Set(playerIds)];
  if (!ids.length) return [];
  const db = await getDb();
  const tx = db.transaction(['players', 'historicalPlayers'], 'readonly');
  const identities = await Promise.all(ids.map(id => Promise.all([
    tx.objectStore('players').get(id),
    tx.objectStore('historicalPlayers').get(id),
  ])));
  await tx.done;
  return identities.map(([current, historical]) => {
    if (current && historical === undefined) {
      assertCurrentPlayerRecords(league, [current]);
      return current;
    }
    if (current === undefined && isHistoricalPlayer(historical)) return historical;
    throw new Error('Finalized awards reference a missing, duplicate, or invalid player identity.');
  });
};
