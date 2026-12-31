import type { ReactNode } from 'react';
import type { SuperlativeGame } from '../../domain/league/loaders/superlatives';

export const formatProbability = (probability: number) => {
  const percentage = Math.round(probability * 1000) / 10;
  return `${percentage.toFixed(Number.isInteger(percentage) ? 0 : 1)}%`;
};

export const formatFinalScore = (game: SuperlativeGame) =>
  `${game.winner.score}–${game.loser.score}`;

export const formatOvertime = (overtime: number) => {
  if (overtime <= 0) return null;
  return overtime === 1 ? 'OT' : `${overtime}OT`;
};

export interface SuperlativesViewProps {
  label: string;
  metricLabel: string;
  rows: Array<{ game: SuperlativeGame; metric: ReactNode }>;
  onTeamClick: (name: string) => void;
}
