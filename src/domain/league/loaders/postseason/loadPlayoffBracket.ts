import { loadOddsContext } from '../../../odds';
import { buildBracket } from './buildBracket';
import { loadPostseasonContext } from './context';

export const loadPlayoffBracket = async () => {
  const context = await loadPostseasonContext();
  const oddsContext = await loadOddsContext();
  const gamesById = new Map(context.games.map(game => [game.id, game]));
  return {
    ...context.navigation,
    format: context.format,
    playoff: context.league.seasonSettings.playoff,
    isProjection: context.isProjection,
    hasTeams: context.playoffTeams.length > 0,
    bracket: buildBracket({
      format: context.format,
      seeds: context.playoffTeams.map(team => team.id),
      teamsById: new Map(context.league.teams.map(team => [team.id, team])),
      getGame: slot => {
        const id = context.league.playoff[slot];
        return context.isProjection || id === undefined ? undefined : gamesById.get(id);
      },
      oddsContext,
    }),
  };
};
