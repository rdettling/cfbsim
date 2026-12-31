import type { PlayoffTeamCount } from '../../types/domain';
import type { PlayoffGameSlot } from '../../types/league';
import type { GameType } from '../../types/news';
import { REGULAR_SEASON_WEEKS } from '../schedule/constants';

export const CONFERENCE_CHAMPIONSHIP_WEEK = REGULAR_SEASON_WEEKS + 1;
export const BOWL_WEEK = CONFERENCE_CHAMPIONSHIP_WEEK + 1;

type Participant = { seed: number } | { winner: PlayoffGameSlot };

interface PlayoffMatchup {
  slot: PlayoffGameSlot;
  participants: readonly [Participant, Participant];
}

export interface PlayoffRound {
  gameType: Extract<GameType, `playoff_${string}` | 'national_championship'>;
  label: string;
  neutralSite: boolean;
  matchups: readonly PlayoffMatchup[];
}

const seed = (seed: number): Participant => ({ seed });
const winner = (winner: PlayoffGameSlot): Participant => ({ winner });

const matchup = (slot: PlayoffGameSlot, home: Participant, away: Participant): PlayoffMatchup =>
  ({ slot, participants: [home, away] });

const championship = (home: Participant, away: Participant): PlayoffRound => ({
  gameType: 'national_championship',
  label: 'National Championship',
  neutralSite: true,
  matchups: [matchup('natty', home, away)],
});

const semifinals = (left: PlayoffMatchup, right: PlayoffMatchup): PlayoffRound => ({
  gameType: 'playoff_semifinal',
  label: 'Playoff semifinal',
  neutralSite: true,
  matchups: [left, right],
});

const finalFromSemifinals = championship(winner('left_semi'), winner('right_semi'));

// Bracket order follows the published CFP paths from each seed to the final.
const secondRoundSeeds = [1, 8, 4, 5, 2, 7, 3, 6];
const firstRoundSlot = (byeSeed: number): PlayoffGameSlot => `first_${byeSeed}`;
const secondRoundSlot = (byeSeed: number): PlayoffGameSlot => `second_${byeSeed}`;

export const PLAYOFF_ROUNDS: Record<PlayoffTeamCount, readonly PlayoffRound[]> = {
  2: [championship(seed(1), seed(2))],
  4: [
    semifinals(
      matchup('left_semi', seed(1), seed(4)),
      matchup('right_semi', seed(2), seed(3)),
    ),
    finalFromSemifinals,
  ],
  12: [
    {
      gameType: 'playoff_first_round',
      label: 'Playoff round 1',
      neutralSite: false,
      matchups: [
        matchup('left_r1_1', seed(8), seed(9)),
        matchup('left_r1_2', seed(5), seed(12)),
        matchup('right_r1_1', seed(7), seed(10)),
        matchup('right_r1_2', seed(6), seed(11)),
      ],
    },
    {
      gameType: 'playoff_quarterfinal',
      label: 'Playoff quarterfinal',
      neutralSite: true,
      matchups: [
        matchup('left_quarter_1', seed(1), winner('left_r1_1')),
        matchup('left_quarter_2', seed(4), winner('left_r1_2')),
        matchup('right_quarter_1', seed(2), winner('right_r1_1')),
        matchup('right_quarter_2', seed(3), winner('right_r1_2')),
      ],
    },
    semifinals(
      matchup('left_semi', winner('left_quarter_1'), winner('left_quarter_2')),
      matchup('right_semi', winner('right_quarter_1'), winner('right_quarter_2')),
    ),
    finalFromSemifinals,
  ],
  24: [
    {
      gameType: 'playoff_first_round',
      label: 'Playoff round 1',
      neutralSite: false,
      matchups: secondRoundSeeds.map(byeSeed =>
        matchup(firstRoundSlot(byeSeed), seed(17 - byeSeed), seed(16 + byeSeed)),
      ),
    },
    {
      gameType: 'playoff_second_round',
      label: 'Playoff round 2',
      neutralSite: false,
      matchups: secondRoundSeeds.map(byeSeed =>
        matchup(secondRoundSlot(byeSeed), seed(byeSeed), winner(firstRoundSlot(byeSeed))),
      ),
    },
    {
      gameType: 'playoff_quarterfinal',
      label: 'Playoff quarterfinal',
      neutralSite: true,
      matchups: [
        matchup('left_quarter_1', winner(secondRoundSlot(1)), winner(secondRoundSlot(8))),
        matchup('left_quarter_2', winner(secondRoundSlot(4)), winner(secondRoundSlot(5))),
        matchup('right_quarter_1', winner(secondRoundSlot(2)), winner(secondRoundSlot(7))),
        matchup('right_quarter_2', winner(secondRoundSlot(3)), winner(secondRoundSlot(6))),
      ],
    },
    semifinals(
      matchup('left_semi', winner('left_quarter_1'), winner('left_quarter_2')),
      matchup('right_semi', winner('right_quarter_1'), winner('right_quarter_2')),
    ),
    finalFromSemifinals,
  ],
};

export const resolvePlayoffParticipant = (
  participant: Participant,
  seeds: readonly number[],
  winners: ReadonlyMap<PlayoffGameSlot, number>,
) => 'seed' in participant ? seeds[participant.seed - 1] : winners.get(participant.winner);

export const getPlayoffSelectionWeek = (format: PlayoffTeamCount) =>
  format === 24 ? REGULAR_SEASON_WEEKS : CONFERENCE_CHAMPIONSHIP_WEEK;

export const getLastWeekByPlayoffTeams = (playoffTeams: PlayoffTeamCount) =>
  getPlayoffSelectionWeek(playoffTeams) + PLAYOFF_ROUNDS[playoffTeams].length;

export const getPlayoffGameSlots = (format: PlayoffTeamCount) =>
  PLAYOFF_ROUNDS[format].flatMap(round => round.matchups.map(({ slot }) => slot));

export const isPlayoffTeamCount = (value: unknown): value is PlayoffTeamCount =>
  typeof value === 'number' && Object.prototype.hasOwnProperty.call(PLAYOFF_ROUNDS, value);
