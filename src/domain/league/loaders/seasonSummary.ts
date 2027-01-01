import { getOffseasonYear, isOffseasonStage } from '../../../constants/stages';
import {
  getHistoryData,
  getPrestigeConfig,
  getRivalriesData,
} from '../../../db/baseData';
import { getPlayerIdentitiesByIds } from '../../../db/leagueRepo';
import { getGamesByYear } from '../../../db/simRepo';
import { getAllSeasonMemories } from '../../../db/seasonMemoryRepo';
import { SeasonMemoryDataIntegrityError } from '../../../types/memory';
import { calculatePrestigeChanges } from '../prestige';
import {
  buildSeasonMilestones,
  buildTeamAccomplishments,
  selectSignatureGames,
} from '../memoryProjection';
import { buildLeagueNavigationEnvelope } from './navigationEnvelope';
import { projectSeasonAwardWinners } from '../utils/awardDisplay';
import { loadLeagueOrThrow } from '../leagueStore';

export const loadSeasonSummary = async () => {
  const league = await loadLeagueOrThrow();
  const envelope = buildLeagueNavigationEnvelope(league);
  const { stage, currentYear } = league.info;

  if (!isOffseasonStage(stage)) {
    return {
      ...envelope,
      year: null,
      championship: null,
      awards: [],
      teams: [],
      legacy: null,
    };
  }
  const year = getOffseasonYear(stage, currentYear);

  const [
    games,
    historyData,
    prestigeConfig,
    priorMemories,
    rivalries,
  ] = await Promise.all([
    getGamesByYear(year),
    getHistoryData(),
    getPrestigeConfig(),
    getAllSeasonMemories(),
    getRivalriesData(),
  ]);
  const memory = priorMemories.find(
    entry => entry.year === year,
  );
  if (!memory) {
    throw new SeasonMemoryDataIntegrityError(
      `Season ${year} is missing its finalized memory.`,
    );
  }
  const players = await getPlayerIdentitiesByIds(
    league,
    memory.awards.map(award => award.playerId),
  );

  const liveTeamsById = new Map(league.teams.map(team => [team.id, team]));
  const seasonsByTeam = new Map<number, { wins: number; losses: number }>();
  for (const game of games) {
    if (game.winnerId === null) continue;
    for (const teamId of [game.teamAId, game.teamBId]) {
      const record = seasonsByTeam.get(teamId) ?? { wins: 0, losses: 0 };
      if (game.winnerId === teamId) record.wins += 1;
      else record.losses += 1;
      seasonsByTeam.set(teamId, record);
    }
  }
  const teams = memory.teamSnapshots.map(snapshot => {
    const team = liveTeamsById.get(snapshot.teamId);
    if (!team) throw new SeasonMemoryDataIntegrityError(`Season ${year} references missing team ${snapshot.teamId}.`);
    const record = seasonsByTeam.get(team.id);
    return {
      ...team,
      conference: snapshot.conference,
      confName: snapshot.conference,
      ranking: snapshot.ranking,
      prestige: snapshot.prestige,
      rating: snapshot.rating,
      record: snapshot.record,
      totalWins: record?.wins ?? 0,
      totalLosses: record?.losses ?? 0,
    };
  });
  const gamesById = new Map(games.map(game => [game.id, game]));
  const teamsById = new Map(teams.map(team => [team.id, team]));
  const natty = gamesById.get(memory.postseason.playoff.games.natty);
  const teamA = natty && teamsById.get(natty.teamAId);
  const teamB = natty && teamsById.get(natty.teamBId);
  if (!natty || !teamA || !teamB || natty.winnerId === null || natty.scoreA === null || natty.scoreB === null) {
    throw new SeasonMemoryDataIntegrityError(`Season ${year} is missing its completed national championship.`);
  }
  const teamAWon = natty.winnerId === teamA.id;
  const championship = {
    gameId: natty.id,
    champion: teamAWon ? teamA : teamB,
    runnerUp: teamAWon ? teamB : teamA,
    championScore: teamAWon ? natty.scoreA : natty.scoreB,
    runnerUpScore: teamAWon ? natty.scoreB : natty.scoreA,
  };
  const prestigeChanges = calculatePrestigeChanges(
    { ...league, info: { ...league.info, currentYear: year }, teams },
    historyData,
    prestigeConfig,
  );

  const teamsWithAvgRanks = teams.map(team => {
    const evaluation = prestigeChanges[team.name];
    return {
      ...team,
      next_prestige: evaluation?.targetPrestige ?? team.prestige,
      prestige_change: evaluation?.change ?? 0,
      avg_rank_before: evaluation?.before.averageRank ?? null,
      avg_rank_after: evaluation?.after.averageRank ?? null,
      prestige_score_before: evaluation?.before.score ?? null,
      prestige_score_after: evaluation?.after.score ?? null,
      prestige_seasons_before: evaluation?.before.seasons ?? 0,
      prestige_seasons_after: evaluation?.after.seasons ?? 0,
    };
  });
  const userTeam = teamsById.get(envelope.team.id);
  if (!userTeam) throw new SeasonMemoryDataIntegrityError(`Season ${year} is missing the user's final team snapshot.`);
  const playersById = new Map(players.map(player => [player.id, player]));
  const previousRows = (historyData.teams[userTeam.name] ?? []).filter(
    ([rowYear]) => rowYear >= league.info.startYear && rowYear < year,
  );
  const legacy = {
    accomplishments: buildTeamAccomplishments(
      userTeam.id,
      memory,
      gamesById,
    ),
    signatureGames: selectSignatureGames({
      teamId: userTeam.id,
      memory,
      games,
      teams,
      rivalries,
    }),
    milestones: buildSeasonMilestones({
      teamId: userTeam.id,
      current: memory,
      previous: priorMemories.filter(entry => entry.year < memory.year),
      games,
      currentWins: userTeam.totalWins,
      currentRank: userTeam.ranking,
      previousRows,
    }),
  };

  return {
    ...envelope,
    year,
    championship,
    awards: projectSeasonAwardWinners(memory, playersById, teamsById),
    teams: teamsWithAvgRanks,
    legacy,
  };
};
