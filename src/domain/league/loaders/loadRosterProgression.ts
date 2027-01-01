import { loadLeaguePlayersSnapshot } from '../../../db/leagueRepo';
import { getOffseasonStageAccess } from '../../../constants/stages';
import type { RosterProgressionSummary } from '../../../types/roster';
import { buildRosterProgressionReport } from '../../roster';
import { POSITION_ORDER } from '../../rosterConfig';
import { buildLeagueNavigationEnvelope } from './navigationEnvelope';

const EMPTY_SUMMARY: RosterProgressionSummary = {
  returningPlayers: 0,
  departingSeniors: 0,
  averageRatingChange: 0,
  maximumRatingChange: 0,
};

const sortPlayers = <
  T extends { currentRating: number; first: string; last: string },
>(
  left: T,
  right: T,
) =>
  right.currentRating - left.currentRating ||
  `${left.last},${left.first}`.localeCompare(
    `${right.last},${right.first}`,
  );

export const loadRosterProgression = async () => {
  const { league, players } = await loadLeaguePlayersSnapshot();
  const envelope = buildLeagueNavigationEnvelope(league);
  const access = getOffseasonStageAccess(league.info.stage, 'progression');
  if (access !== 'current' && access !== 'review') {
    return {
      ...envelope,
      access,
      returning: [],
      departing: [],
      positions: [] as string[],
      summary: { ...EMPTY_SUMMARY },
    };
  }

  const report = access === 'review'
    ? league.rosterProgression!
    : buildRosterProgressionReport(players, envelope.team.id, league.info.currentYear);
  const returning = [...report.returning].sort(sortPlayers);
  const departing = [...report.departing].sort(sortPlayers);

  const positionSet = new Set(
    [...returning, ...departing].map(player => player.position),
  );
  const positions = [
    ...POSITION_ORDER.filter(position => positionSet.has(position)),
    ...Array.from(positionSet)
      .filter(position => !POSITION_ORDER.includes(position))
      .sort((left, right) => left.localeCompare(right)),
  ];
  const totalRatingChange = returning.reduce(
    (sum, player) => sum + player.ratingChange,
    0,
  );

  return {
    ...envelope,
    access,
    returning,
    departing,
    positions,
    summary: {
      returningPlayers: returning.length,
      departingSeniors: departing.length,
      averageRatingChange: returning.length
        ? Math.round(totalRatingChange / returning.length)
        : 0,
      maximumRatingChange: returning.length
        ? Math.max(...returning.map(player => player.ratingChange))
        : 0,
    } satisfies RosterProgressionSummary,
  };
};
