import type { GameRecord } from '../../../../types/db';
import type { PlayoffTeamCount, Team } from '../../../../types/domain';
import type { PlayoffGameSlot } from '../../../../types/league';
import type { PlayoffBracket } from '../../../../types/postseason';
import { buildOddsFields, favoriteSpread, type OddsContext } from '../../../odds';
import { PLAYOFF_ROUNDS, resolvePlayoffParticipant } from '../../postseason';

const ROUND_LABELS = {
  playoff_first_round: 'First Round',
  playoff_second_round: 'Second Round',
  playoff_quarterfinal: 'Quarterfinals',
  playoff_semifinal: 'Semifinals',
  national_championship: 'Championship',
} satisfies Record<(typeof PLAYOFF_ROUNDS)[PlayoffTeamCount][number]['gameType'], string>;

interface BracketInput {
  format: PlayoffTeamCount;
  seeds: readonly number[];
  teamsById: ReadonlyMap<number, Team>;
  getGame: (slot: PlayoffGameSlot) => GameRecord | undefined;
  oddsContext?: OddsContext;
}

export const buildBracket = ({
  format,
  seeds,
  teamsById,
  getGame,
  oddsContext,
}: BracketInput): PlayoffBracket => {
  const winners = new Map<PlayoffGameSlot, number>();
  const seedByTeamId = new Map(seeds.map((id, index) => [id, index + 1]));
  return {
    rounds: PLAYOFF_ROUNDS[format].map(round => ({
      id: round.gameType,
      label: ROUND_LABELS[round.gameType],
      matchups: round.matchups.map(({ slot, participants }) => {
        const game = getGame(slot);
        const teamIds = game
          ? [game.teamAId, game.teamBId]
          : participants.map(participant => resolvePlayoffParticipant(participant, seeds, winners));
        const [teamA, teamB] = teamIds.map(id => id === undefined ? undefined : teamsById.get(id));
        const winnerId = game?.winnerId;
        if (winnerId != null) winners.set(slot, winnerId);
        const odds = oddsContext
          ? game ?? (teamA && teamB
            ? buildOddsFields(teamA, teamB, round.neutralSite ? null : teamA, round.neutralSite, oddsContext)
            : null)
          : null;

        return {
          id: slot,
          game_id: game?.id,
          team1: teamA?.name ?? 'TBD',
          team2: teamB?.name ?? 'TBD',
          seed1: teamA ? seedByTeamId.get(teamA.id) ?? null : null,
          seed2: teamB ? seedByTeamId.get(teamB.id) ?? null : null,
          spread1: odds ? favoriteSpread(odds.spreadA) : null,
          spread2: odds ? favoriteSpread(odds.spreadB) : null,
          score1: winnerId != null ? game?.scoreA ?? null : null,
          score2: winnerId != null ? game?.scoreB ?? null : null,
          winner: winnerId == null ? null : teamsById.get(winnerId)?.name ?? null,
        };
      }),
    })),
  };
};
