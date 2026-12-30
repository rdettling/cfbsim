import type { PlayRecord } from '../../types/db';
import type { Team } from '../../types/domain';
import type { StartersCache } from '../../types/sim';
import {
  PARTICIPANT_ROLES,
  hasCoherentFumbleParticipants,
  participantRuleForPlay,
  requiredParticipantRoles,
} from './participantRules';
import { validatePlayCall } from './concepts';

export const validatePlayParticipants = (
  play: PlayRecord,
  starters: StartersCache,
  offense: Team,
  defense: Team,
) => {
  const errors: string[] = [];
  errors.push(...validatePlayCall(play.call, play.down, play.playType));
  const required = requiredParticipantRoles(play);
  for (const role of PARTICIPANT_ROLES) {
    const playerId = play.participants[role];
    if (required.has(role) && playerId === null) {
      errors.push(`missing ${role}`);
      continue;
    }
    if (!required.has(role) && playerId !== null) {
      errors.push(`unexpected ${role}`);
      continue;
    }
    if (playerId === null) continue;
    const player = starters.byId.get(playerId);
    if (!player) {
      errors.push(`dangling ${role}`);
      continue;
    }
    if (!player.starter) errors.push(`non-starter ${role}`);
    const rule = participantRuleForPlay(play, role);
    const expectedTeamId = rule.side === 'offense' ? offense.id : defense.id;
    if (player.teamId !== expectedTeamId) errors.push(`wrong-team ${role}`);
    if (!rule.positions.includes(player.pos)) {
      errors.push(`ineligible-position ${role}`);
    }
  }
  if (!hasCoherentFumbleParticipants(play)) errors.push('incoherent fumble participants');
  return errors;
};
