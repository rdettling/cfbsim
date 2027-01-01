import { getGameDetailsByYear, getGamesByYear } from '../../../db/simRepo';
import type { GameRecord } from '../../../types/db';
import type { Team } from '../../../types/domain';
import type { PlayClock } from '../../../types/sim';
import { buildWinProbabilityTimeline } from '../../sim/winProbabilityTimeline';
import { getLargestWinnerDeficit } from '../gameDetails';
import { measureWinProbabilitySwings } from '../utils/winProbabilitySwings';
import { loadLeagueOrThrow } from '../leagueStore';
import { buildLeagueNavigationEnvelope } from './navigationEnvelope';

const SUPERLATIVES_GAME_FRACTION = 0.05;

export interface SuperlativeTeam {
  id: number;
  name: string;
  abbreviation: string;
  rank: number;
  score: number;
}

export interface SuperlativeGame {
  gameId: number;
  week: number;
  label: string;
  overtime: number;
  winnerWinProbability: number;
  winner: SuperlativeTeam;
  loser: SuperlativeTeam;
}

const projectTeam = (
  team: Team,
  rank: number,
  score: number,
): SuperlativeTeam => ({
  id: team.id,
  name: team.name,
  abbreviation: team.abbreviation,
  rank,
  score,
});

const projectGame = (
  game: GameRecord & { scoreA: number; scoreB: number; winnerId: number },
  teamsById: Map<number, Team>,
): SuperlativeGame => {
  const winnerIsTeamA = game.winnerId === game.teamAId;
  const winnerWinProbability = winnerIsTeamA ? game.winProbA : game.winProbB;

  const winnerId = winnerIsTeamA ? game.teamAId : game.teamBId;
  const loserId = winnerIsTeamA ? game.teamBId : game.teamAId;
  const winner = teamsById.get(winnerId);
  const loser = teamsById.get(loserId);
  if (!winner || !loser) {
    throw new Error(`Game ${game.id} references a team missing from the current league.`);
  }

  return {
    gameId: game.id,
    week: game.weekPlayed,
    label: game.baseLabel,
    overtime: game.overtime,
    winnerWinProbability,
    winner: projectTeam(
      winner,
      winnerIsTeamA ? game.rankATOG : game.rankBTOG,
      winnerIsTeamA ? game.scoreA : game.scoreB,
    ),
    loser: projectTeam(
      loser,
      winnerIsTeamA ? game.rankBTOG : game.rankATOG,
      winnerIsTeamA ? game.scoreB : game.scoreA,
    ),
  };
};

type CrazyGame = SuperlativeGame & {
  chaos: ReturnType<typeof measureWinProbabilitySwings>;
  winnerTimeline: number[];
};
type ComebackGame = SuperlativeGame & { comeback: NonNullable<ReturnType<typeof getLargestWinnerDeficit>> };

const compareComebackClocks = (left: PlayClock, right: PlayClock) => {
  if (left.period === 'overtime') return right.period === 'overtime' ? right.round - left.round : -1;
  if (right.period === 'overtime') return 1;
  return right.quarter - left.quarter || left.secondsLeft - right.secondsLeft;
};

export const loadSuperlatives = async () => {
  const league = await loadLeagueOrThrow();
  const year = league.info.currentYear;
  const playRankingsAvailable = league.info.stage === 'season' || league.info.stage === 'summary';
  const [games, details] = await Promise.all([
    getGamesByYear(year),
    playRankingsAvailable ? getGameDetailsByYear(year) : [],
  ]);
  const teamsById = new Map(league.teams.map(team => [team.id, team]));
  const detailsByGameId = new Map(details.map(detail => [detail.gameId, detail]));
  const upsets: SuperlativeGame[] = [];
  const crazyGames: CrazyGame[] = [];
  const comebacks: ComebackGame[] = [];
  let completedGameCount = 0;

  for (const game of games) {
    if (game.winnerId === null || game.scoreA === null || game.scoreB === null) continue;
    completedGameCount++;
    const row = projectGame({ ...game, scoreA: game.scoreA, scoreB: game.scoreB, winnerId: game.winnerId }, teamsById);
    if (row.winnerWinProbability < 0.5) upsets.push(row);
    if (!playRankingsAvailable) continue;

    const detail = detailsByGameId.get(game.id);
    if (!detail) throw new Error(`Completed current-season game ${game.id} has no detail record.`);
    const points = buildWinProbabilityTimeline(
      { teamAId: game.teamAId, scoreA: game.scoreA, scoreB: game.scoreB },
      detail.drives,
      game.winProbA,
      null,
      true,
    );
    const winnerIsTeamA = game.winnerId === game.teamAId;
    const chaos = measureWinProbabilitySwings(points, winnerIsTeamA);
    if (chaos.score > 0) {
      crazyGames.push({
        ...row,
        chaos,
        winnerTimeline: points.map(point => winnerIsTeamA ? point.probabilityA : 1 - point.probabilityA),
      });
    }
    const comeback = getLargestWinnerDeficit(detail, winnerIsTeamA);
    if (comeback) comebacks.push({ ...row, comeback });
  }

  upsets.sort((left, right) =>
    left.winnerWinProbability - right.winnerWinProbability ||
    right.week - left.week ||
    right.gameId - left.gameId);
  crazyGames.sort((left, right) =>
    right.chaos.score - left.chaos.score || right.week - left.week || right.gameId - left.gameId);
  comebacks.sort((left, right) =>
    right.comeback.deficit - left.comeback.deficit ||
    compareComebackClocks(left.comeback.clock, right.comeback.clock) ||
    right.week - left.week || right.gameId - left.gameId);

  const limit = Math.floor(completedGameCount * SUPERLATIVES_GAME_FRACTION);
  return {
    ...buildLeagueNavigationEnvelope(league),
    upsets: upsets.slice(0, limit),
    crazyGames: crazyGames.slice(0, limit),
    comebacks: comebacks.slice(0, limit),
    playRankingsAvailable,
  };
};
