import type { WinProbabilitySnap } from '../../../src/types/sim';
import type { WinProbabilityGame } from './snapshots';

interface Prediction {
  baseline: number;
  full: number;
}

export interface PredictedSnap extends Prediction {
  state: WinProbabilitySnap;
}

export interface PredictedGame {
  rootSeed: number;
  gameId: number;
  teamAId: number;
  teamBId: number;
  winnerA: number;
  snaps: PredictedSnap[];
  final: Extract<WinProbabilityGame['states'][number], { phase: 'final' }>;
}

interface EvaluationRow extends Prediction {
  winnerA: number;
}

const summarize = (rows: EvaluationRow[], key: keyof Prediction) => {
  if (rows.length === 0) return null;
  const bins = Array.from({ length: 10 }, () => ({ snaps: 0, predicted: 0, won: 0 }));
  let brier = 0;
  let logLoss = 0;
  for (const row of rows) {
    const p = row[key];
    const observedProbability = row.winnerA ? p : 1 - p;
    brier += (p - row.winnerA) ** 2;
    logLoss -= Math.log(Math.max(observedProbability, 1e-12));
    const bin = bins[Math.min(9, Math.floor(p * 10))];
    bin.snaps++;
    bin.predicted += p;
    bin.won += row.winnerA;
  }
  return {
    brier: brier / rows.length,
    logLoss: logLoss / rows.length,
    calibration: bins.flatMap(({ snaps, predicted, won }, index) => snaps === 0 ? [] : [{
      lowerBound: index / 10,
      snaps,
      meanPrediction: predicted / snaps,
      actualWinRate: won / snaps,
    }]),
  };
};

export const evaluateSlice = (games: PredictedGame[], select: (snap: WinProbabilitySnap) => boolean) => {
  const rows: EvaluationRow[] = [];
  let gameCount = 0;
  for (const game of games) {
    const start = rows.length;
    for (const { state, baseline, full } of game.snaps) {
      if (select(state)) rows.push({ baseline, full, winnerA: game.winnerA });
    }
    if (rows.length > start) gameCount++;
  }
  return { games: gameCount, snaps: rows.length, baseline: summarize(rows, 'baseline'), full: summarize(rows, 'full') };
};

export const isLateClose = (state: WinProbabilitySnap) => state.clock.period === 'regulation'
  && state.clock.quarter === 4 && state.clock.secondsLeft <= 300 && Math.abs(state.scoreA - state.scoreB) <= 8;

const describe = ({ state, full }: PredictedSnap) => {
  const time = state.clock.period === 'overtime'
    ? `OT ${state.clock.round}`
    : `Q${state.clock.quarter} ${Math.floor(state.clock.secondsLeft / 60)}:${String(state.clock.secondsLeft % 60).padStart(2, '0')}`;
  const situation = state.phase === 'try'
    ? `Team ${state.possession} try`
    : `Team ${state.possession}, down ${state.down}, ${state.yardsToGo} to go, ${100 - state.fieldPosition} yards from goal`;
  return `${time} · ${state.scoreA}–${state.scoreB} · ${situation} · ${Math.round(full * 100)}% Team A`;
};

export const buildExampleCharts = (games: PredictedGame[], overtimeGames: PredictedGame[]) => {
  const explosiveIndex = (game: PredictedGame) => game.snaps.findIndex(({ state }, index) => {
    const next = game.snaps[index + 1]?.state;
    return state.clock.period === 'regulation' && state.clock.quarter === 1 && !!next
      && next.phase === 'scrimmage' && state.possession === next.possession
      && next.fieldPosition - state.fieldPosition >= 40 && next.fieldPosition >= 90
      && next.scoreA === state.scoreA && next.scoreB === state.scoreB;
  });
  const explosive = games.find(game => explosiveIndex(game) >= 0);
  const examples = [
    { label: 'Early explosive play', game: explosive, highlight: explosive ? explosiveIndex(explosive) : undefined },
    { label: 'Close in the final five minutes', game: games.find(game => !game.final.overtime && game.snaps.some(({ state }) => isLateClose(state))) },
    { label: 'Overtime through the shootout', game: overtimeGames.find(game => game.final.overtime >= 3), overtimeOnly: true },
  ];
  const charts = examples.flatMap(({ label, game, highlight, overtimeOnly }) => {
    if (!game) return [];
    const { final, winnerA } = game;
    const snaps = overtimeOnly ? game.snaps.filter(snap => snap.state.clock.period === 'overtime') : game.snaps;
    const points = [...snaps, { baseline: winnerA, full: winnerA }];
    const x = (index: number) => 48 + 682 * index / (points.length - 1);
    const y = (probability: number) => 224 - 200 * probability;
    const line = (key: keyof Prediction) => points.map((point, index) =>
      `${x(index).toFixed(2)},${y(point[key]).toFixed(2)}`).join(' ');
    const ticks = [1, 0.5, 0].map(p =>
      `<text x="43" y="${y(p) + 4}" text-anchor="end">${p * 100}%</text><path d="M48 ${y(p)}H730" stroke="#cbd5e1"/>`).join('');
    const highlightText = highlight === undefined ? '' : `<p><strong>Explosive gain</strong> · ${describe(snaps[highlight])} → ${describe(snaps[highlight + 1])}</p>`;
    const highlightMarker = highlight === undefined ? '' :
      `<circle cx="${x(highlight + 1)}" cy="${y(snaps[highlight + 1].full)}" r="5" fill="#087e8b" stroke="white" stroke-width="2"/>`;
    const roundLabels = overtimeOnly ? snaps.map(({ state }, index) => {
      const previous = snaps[index - 1]?.state.clock;
      if (state.clock.period !== 'overtime' || (previous?.period === 'overtime' && previous.round === state.clock.round)) return '';
      return `<path d="M${x(index)} 24V224" stroke="#cbd5e1" stroke-dasharray="3 3"/><text x="${x(index)}" y="17">OT ${state.clock.round}</text>`;
    }).join('') : '';
    const swings = snaps.slice(1).map((after, index) => ({
      before: snaps[index], after, change: Math.abs(after.full - snaps[index].full),
    })).sort((a, b) => b.change - a.change).slice(0, 3);
    return [`<section>
      <h2>${label}</h2>
      <p>Game ${game.gameId} · Team A ${game.teamAId} vs. Team B ${game.teamBId} · Final ${final.scoreA}–${final.scoreB}</p>
      <svg viewBox="0 0 748 260" role="img" aria-label="Team A win probability by snap">
        ${ticks}
        ${roundLabels}
        <polyline points="${line('baseline')}" fill="none" stroke="#64748b" stroke-width="2" stroke-dasharray="4 4"/>
        <polyline points="${line('full')}" fill="none" stroke="#087e8b" stroke-width="2.5"/>
        ${highlightMarker}
        <text x="48" y="247">${overtimeOnly ? 'Overtime starts' : 'Opening snap'}</text><text x="730" y="247" text-anchor="end">Final</text>
      </svg>
      ${highlightText}
      <h3>Largest estimated swings</h3>
      <ul>${swings.map(({ before, after, change }) =>
        `<li>${Math.round(change * 100)} points · ${describe(before)} → ${describe(after)}</li>`).join('')}</ul>
    </section>`];
  });
  return `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Win probability examples</title>
<style>
body{font:16px system-ui,sans-serif;max-width:52rem;margin:2rem auto;padding:0 1rem;color:#13243a}
section{border-top:1px solid #cbd5e1;margin-top:2rem} svg{width:100%;font-size:12px}
li{margin-block:.5em} .full{color:#087e8b} .baseline{color:#475569}
</style>
<h1>Win probability examples</h1>
<p><strong class="full">Solid line</strong> full game-state model · <strong class="baseline">Dashed line</strong> baseline</p>
<p>Each chart shows Team A’s estimated chance of winning in snap order. The final point shows the actual result.</p>
${charts.join('\n')}
</html>`;
};
