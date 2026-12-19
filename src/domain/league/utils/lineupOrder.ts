import type { PlayerRecord } from '../../../types/db';

export const orderPositionPlayers = (players: PlayerRecord[], savedOrder?: readonly number[]) => {
  if (!savedOrder) {
    return [...players].sort((left, right) =>
      Number(right.starter) - Number(left.starter) || right.rating - left.rating || left.id - right.id,
    );
  }
  const byId = new Map(players.map(player => [player.id, player]));
  return savedOrder.map(id => byId.get(id)!);
};
