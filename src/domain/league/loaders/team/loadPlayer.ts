import { loadLeaguePlayersSnapshot } from '../../../../db/leagueRepo';
import { getPlayerOrigin } from '../../../../db/playerOriginRepo';
import { getAllSeasonMemories } from '../../../../db/seasonMemoryRepo';
import {
  getAllHistoricalPlayers,
  getGamesByTeam,
  getPlayerGameLogs,
  getPlayerSeasons,
} from '../../../../db/simRepo';
import type { PlayerRecord } from '../../../../types/db';
import type { PlayerCareerSeason, PlayerGameLog } from '../../../../types/player';
import { getAwardName } from '../../awardDefinitions';
import { createPlayerSeasonStats } from '../../gameDetails';
import { aggregatePlayerLogs } from '../../utils/stats/playerAggregates';
import { buildScheduleGameForTeam } from '../../utils/scheduleView';
import {
  getPlayerStatCategory,
  getPositionGameLog,
  getPositionStats,
} from './playerStats';

export const loadPlayer = async (playerId: string) => {
  const { league, players } = await loadLeaguePlayersSnapshot();
  const numericPlayerId = Number(playerId);
  const [historicalPlayers, finalizedSeasons, memories, origin] =
    await Promise.all([
      getAllHistoricalPlayers(),
      getPlayerSeasons(numericPlayerId),
      getAllSeasonMemories(),
      getPlayerOrigin(numericPlayerId),
    ]);

  const currentPlayer = players.find(entry => entry.id === numericPlayerId);
  const historicalPlayer = historicalPlayers.find(entry => entry.id === numericPlayerId);
  if (!currentPlayer && !historicalPlayer) throw new Error('Player not found.');
  if (!origin) throw new Error('Player origin not found.');

  const latestSeason = finalizedSeasons.slice().sort((a, b) => b.year - a.year)[0];
  const teamId = currentPlayer?.teamId ?? latestSeason?.teamId;
  const team = league.teams.find(entry => entry.id === teamId);
  if (!team) throw new Error('Team not found for player.');

  const player: PlayerRecord = currentPlayer ?? {
    id: historicalPlayer!.id,
    teamId: team.id,
    first: historicalPlayer!.first,
    last: historicalPlayer!.last,
    year: latestSeason?.classYear ?? 'sr',
    pos: historicalPlayer!.pos,
    rating: latestSeason?.rating ?? 0,
    redshirtSeason: null,
    rating_fr: latestSeason?.rating ?? 0,
    rating_so: latestSeason?.rating ?? 0,
    rating_jr: latestSeason?.rating ?? 0,
    rating_sr: latestSeason?.rating ?? 0,
    stars: historicalPlayer!.stars,
    starter: false,
  };

  const teamsById = new Map(league.teams.map(entry => [entry.id, entry]));
  const originalTeam = teamsById.get(origin.originalTeamId);
  if (!originalTeam) throw new Error('Original team not found for player.');

  const currentYear = league.info.currentYear;
  const seasonsByYear = new Map(finalizedSeasons.map(season => [season.year, season]));
  const teamIdsByYear = new Map(finalizedSeasons.map(season => [season.year, season.teamId]));
  if (currentPlayer && !teamIdsByYear.has(currentYear)) {
    teamIdsByYear.set(currentYear, currentPlayer.teamId);
  }
  const scheduleTeams = new Set(teamIdsByYear.values());
  const schedules = await Promise.all([...scheduleTeams].map(getGamesByTeam));
  const gamesById = new Map(
    schedules.flat().filter(game => {
      const gameTeamId = teamIdsByYear.get(game.year);
      return game.winnerId !== null && (game.teamAId === gameTeamId || game.teamBId === gameTeamId);
    }).map(game => [game.id, game]),
  );
  const playerLogs = await getPlayerGameLogs(player.id, [...gamesById.keys()]);
  const career_stats: Record<number, PlayerCareerSeason> = {};
  const game_logs: Record<number, PlayerGameLog[]> = {};

  if (currentPlayer && !seasonsByYear.has(currentYear)) {
    const currentLogs = playerLogs.filter(log => gamesById.get(log.gameId)?.year === currentYear);
    const totals = aggregatePlayerLogs(currentLogs).get(player.id);
    if (totals) {
      seasonsByYear.set(currentYear, {
        ...createPlayerSeasonStats(currentPlayer, currentYear),
        ...totals,
        games: currentLogs.length,
      });
    }
  }

  for (const [year, season] of seasonsByYear) {
    career_stats[year] = getPositionStats(
      season,
      player.redshirtSeason !== null && player.redshirtSeason <= year,
    );
    game_logs[year] = [];
  }
  for (const log of playerLogs) {
    const game = gamesById.get(log.gameId)!;
    const season = seasonsByYear.get(game.year)!;
    const seasonTeam = teamsById.get(season.teamId)!;
    const scheduleGame = buildScheduleGameForTeam(seasonTeam, game, teamsById);
    if (scheduleGame) {
      game_logs[game.year].push(getPositionGameLog(season.position, log, scheduleGame));
    }
  }
  for (const logs of Object.values(game_logs)) {
    logs.sort((left, right) => left.game.weekPlayed - right.game.weekPlayed);
  }

  const awards = memories.flatMap(memory =>
    memory.awards
      .filter(entry => entry.playerId === player.id)
      .map(entry => ({
        slug: entry.categorySlug,
        name: getAwardName(entry.categorySlug),
      })),
  );
  return {
    info: league.info,
    playoffTeams: league.seasonSettings.playoff.teams,
    player: { ...player, team: team.name },
    team,
    conferences: league.conferences,
    career_stats,
    game_logs,
    stat_category: getPlayerStatCategory(player.pos),
    awards,
    origin: { ...origin, originalTeam: originalTeam.name },
  };
};
