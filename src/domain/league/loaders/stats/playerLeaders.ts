import { loadLeaguePlayersSnapshot } from '../../../../db/leagueRepo';
import {
  getGameLogsByYear,
  getAllGames,
  getAllHistoricalPlayers,
  getPlayerSeasonsByYear,
} from '../../../../db/simRepo';
import { getAllSeasonMemories } from '../../../../db/seasonMemoryRepo';
import type { PlayerLeadersPageResult } from '../../../../types/stats';
import { EMPTY_PLAYER_STAT_TOTALS } from '../../../utils/playerStatTotals';
import {
  buildDefenseStats,
  buildKickingStats,
  buildPassingStats,
  buildPlayerSeasonTotals,
  buildPuntingStats,
  buildReceivingStats,
  buildRushingStats,
  currentSeasonGameIds,
} from '../../utils/stats/playerAggregates';
import { resolveStatisticsSeason } from './seasonContext';

const MIN_YARDS = 100;

export const loadPlayerLeaders = async (
  year?: number,
): Promise<PlayerLeadersPageResult> => {
  const { league, players } = await loadLeaguePlayersSnapshot();
  const memories = await getAllSeasonMemories();
  const season = resolveStatisticsSeason(league.info.currentYear, memories, year);
  const [gameLogs, games, archivedSeasonRows, historicalPlayers] = season.memory
    ? await Promise.all([
        Promise.resolve([]),
        Promise.resolve([]),
        getPlayerSeasonsByYear(season.selectedYear),
        getAllHistoricalPlayers(),
      ])
    : await Promise.all([
        getGameLogsByYear(league.info.currentYear),
        getAllGames(),
        Promise.resolve([]),
        Promise.resolve([]),
      ]);
  const archivedSeasons = archivedSeasonRows.filter(
    playerSeason => playerSeason.year === season.selectedYear,
  );
  const totals = season.memory
    ? new Map(archivedSeasons.map(playerSeason => [playerSeason.playerId, playerSeason]))
    : buildPlayerSeasonTotals(
        gameLogs,
        currentSeasonGameIds(games, league.info.currentYear),
      );
  const identities = new Map(
    [...players, ...historicalPlayers].map(player => [player.id, player]),
  );
  const candidates = season.memory
    ? archivedSeasons.map(playerSeason => ({
        id: playerSeason.playerId,
        teamId: playerSeason.teamId,
        pos: playerSeason.position,
        starter: playerSeason.starter,
      }))
    : players;
  const teamsById = new Map(league.teams.map(team => [team.id, team]));
  const snapshotsByTeamId = new Map(
    season.memory?.teamSnapshots.map(snapshot => [snapshot.teamId, snapshot]) ?? [],
  );
  const stats: PlayerLeadersPageResult['stats'] = {
    passing: {},
    rushing: {},
    receiving: {},
    defense: {},
    kicking: {},
    punting: {},
  };

  for (const player of candidates) {
    const team = teamsById.get(player.teamId);
    if (!player.starter || !team) continue;

    const identity = identities.get(player.id);
    if (!identity) throw new Error(`Season statistics reference missing player ${player.id}.`);
    const total = totals.get(player.id) ?? EMPTY_PLAYER_STAT_TOTALS;
    const gamesPlayed = season.memory
      ? snapshotsByTeamId.get(team.id)?.offense.games ?? 0
      : team.gamesPlayed;
    const entry = {
      id: player.id,
      first: identity.first,
      last: identity.last,
      pos: player.pos,
      team: team.name,
      gamesPlayed,
    };

    if (player.pos === 'qb') {
      stats.passing[player.id] = { ...entry, stats: buildPassingStats(total, gamesPlayed) };
    }
    if (['qb', 'rb'].includes(player.pos) && total.rush_yards >= MIN_YARDS) {
      stats.rushing[player.id] = { ...entry, stats: buildRushingStats(total, gamesPlayed) };
    }
    if (['rb', 'wr', 'te'].includes(player.pos) && total.receiving_yards >= MIN_YARDS) {
      stats.receiving[player.id] = { ...entry, stats: buildReceivingStats(total, gamesPlayed) };
    }
    if (total.tackles || total.sacks || total.interceptions
      || total.fumbles_forced || total.fumbles_recovered) {
      stats.defense[player.id] = { ...entry, stats: buildDefenseStats(total) };
    }
    if (total.field_goals_attempted || total.extra_points_attempted) {
      stats.kicking[player.id] = { ...entry, stats: buildKickingStats(total) };
    }
    if (total.punts) {
      stats.punting[player.id] = { ...entry, stats: buildPuntingStats(total) };
    }
  }

  return {
    info: league.info,
    playoffTeams: league.seasonSettings.playoff.teams,
    team: league.teams.find(entry => entry.name === league.info.team) ?? league.teams[0],
    conferences: league.conferences,
    years: season.years,
    selectedYear: season.selectedYear,
    stats,
  };
};
