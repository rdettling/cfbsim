import { getGamesByTeam } from '../../../../db/simRepo';
import { buildUserScheduleFromGames } from '../../../schedule/projection';
import { loadLeagueOptional } from '../../leagueStore';
import type { HomeData } from '../../../../types/league';

export const loadHomeData = async (): Promise<HomeData> => {
  const league = await loadLeagueOptional();
  if (!league) return { info: null, program: null };

  const team = league.teams.find(candidate => candidate.name === league.info.team);
  if (!team) {
    throw new Error(`The saved program ${league.info.team} is unavailable.`);
  }

  const { currentWeek, currentYear, lastWeek, stage } = league.info;
  const schedule = stage === 'season'
    ? buildUserScheduleFromGames(
      team,
      league.teams,
      (await getGamesByTeam(team.id)).filter(game => game.year === currentYear),
      lastWeek || 14,
    )
    : null;
  const last = schedule?.[currentWeek - 2];
  const current = schedule?.[currentWeek - 1];

  return {
    info: league.info,
    games: schedule ? {
      last: last?.opponent ? last : null,
      current: current?.opponent ? current : null,
    } : null,
    program: {
      name: team.name,
      record: team.record,
      ranking: team.ranking,
      conference: team.confName,
      rating: team.rating,
      colorPrimary: team.colorPrimary,
    },
  };
};
