import { getDb } from '../../../db/db';
import { assertCurrentLeagueState, assertCurrentRosterState } from '../../../db/leagueStateValidation';
import { ROSTER } from '../../rosterConfig';
import { orderPositionPlayers } from '../utils/lineupOrder';

export const setPreseasonStarters = async ({
  year,
  position,
  playerIds,
  expectedPlayerIds,
}: {
  year: number;
  position: string;
  playerIds: number[];
  expectedPlayerIds: number[];
}) => {
  if (!Object.keys(ROSTER).includes(position)) {
    throw new Error('Choose a valid roster position.');
  }

  const db = await getDb();
  const tx = db.transaction(['league', 'players'], 'readwrite');
  const [record, players] = await Promise.all([
    tx.objectStore('league').get('current'),
    tx.objectStore('players').getAll(),
  ]);
  assertCurrentLeagueState(record?.value);
  const league = record.value;
  assertCurrentRosterState(league, players);
  if (league.info.stage !== 'set_starters' || league.info.currentYear !== year || league.simInitialized || league.scheduleBuilt) {
    throw new Error('The lineup can only be edited during Set Starters.');
  }

  const team = league.teams.find(candidate => candidate.name === league.info.team)!;
  const candidates = players.filter(player => player.teamId === team.id && player.pos === position);
  const currentOrder = orderPositionPlayers(candidates, league.lineupOrder[position]);
  if (currentOrder.length !== expectedPlayerIds.length || currentOrder.some((player, index) => player.id !== expectedPlayerIds[index])) {
    throw new Error('This lineup changed. Refresh the page and try again.');
  }
  const selected = new Set(playerIds);
  const starterCount = ROSTER[position].starters;
  if (playerIds.length < starterCount || selected.size !== playerIds.length ||
    selected.size !== candidates.length || candidates.some(player => !selected.has(player.id))) {
    throw new Error('Include every player at this position exactly once.');
  }

  const store = tx.objectStore('players');
  const starters = new Set(playerIds.slice(0, starterCount));
  league.lineupOrder[position] = [...playerIds];
  await Promise.all(candidates.filter(player => player.starter !== starters.has(player.id)).map(player =>
    store.put({ ...player, starter: starters.has(player.id) }),
  ));
  await tx.objectStore('league').put({ key: 'current', value: league });
  await tx.done;
};
