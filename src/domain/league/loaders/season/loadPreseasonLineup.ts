import { loadLeaguePlayersSnapshot } from '../../../../db/leagueRepo';
import { POSITION_ORDER, ROSTER } from '../../../rosterConfig';
import { orderPositionPlayers } from '../../utils/lineupOrder';
import { buildLeagueNavigationEnvelope } from '../navigationEnvelope';

export const loadPreseasonLineup = async () => {
  const { league, players } = await loadLeaguePlayersSnapshot();
  const envelope = buildLeagueNavigationEnvelope(league);
  const roster = players.filter(player => player.teamId === envelope.team.id);
  return {
    ...envelope,
    positions: league.info.stage === 'set_starters' ? POSITION_ORDER.map(position => ({
      position,
      starterCount: ROSTER[position].starters,
      players: orderPositionPlayers(roster.filter(player => player.pos === position), league.lineupOrder[position])
        .map(({ id, first, last, year, rating, redshirtSeason }) => ({
          id, name: `${first} ${last}`, year, rating, redshirtSeason,
        })),
    })) : [],
  };
};
