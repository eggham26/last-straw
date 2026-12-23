// Personal stats, worked out from saved attempts. Only finished days that were
// played on the day itself count, so old challenge links can't pad a streak.

import { STAGES, stagesForPuzzle } from './puzzle.js';
import { replay, score } from './game.js';

export function personalStats(attempts, allObjects, today) {
  const crossed = new Map(); // day -> bridges crossed
  for (const [key, attempt] of Object.entries(attempts)) {
    const number = Number(key);
    if (!attempt.daily) continue;
    const games = stagesForPuzzle(number, allObjects).map((stage, i) => replay(stage, attempt.moves[i]));
    if (games.every((g) => g.status !== 'playing')) crossed.set(number, games.filter((g) => score(g) > 0).length);
  }
  // Today may not be finished yet, and that shouldn't break the streak.
  let day = crossed.has(today) ? today : today - 1;
  let streak = 0;
  while (crossed.get(day--) > 0) streak++; // days in a row with at least one bridge crossed
  const all = [...crossed.values()];
  return {
    played: all.length,
    crossed: all.length ? Math.round((100 * all.reduce((a, b) => a + b)) / (all.length * STAGES.length)) : 0,
    streak,
    best: Math.max(0, ...all),
  };
}
