// The rules for one stage. Pure functions, no DOM.
// A whole game is just its stage plus a move string such as "LLSLX", so it can
// be saved, resumed, or (later) replayed by a server for a leaderboard or duel.

import { seededRandom } from './puzzle.js';

export const LOAD = 'L';
export const SKIP = 'S';
export const CROSS = 'X';

export function newGame({ objects, limit, minimum }) {
  return { objects, limit, minimum, moves: '', loaded: [], total: 0, status: 'playing' };
}

const arrive = (game) => ({ ...game, status: game.total >= game.minimum ? 'crossed' : 'light' });

export const canCross = (game) => game.status === 'playing' && game.total >= game.minimum;

// status: 'playing' | 'crossed' (won) | 'light' (crossed with too little) | 'collapsed'
export function play(game, move) {
  if (game.status !== 'playing' || ![LOAD, SKIP, CROSS].includes(move)) return game;
  const next = { ...game, moves: game.moves + move };
  if (move === CROSS) return arrive(next);
  if (move === LOAD) {
    next.loaded = [...game.loaded, position(game)];
    next.total = game.total + currentObject(game).weight;
    if (next.total > game.limit) return { ...next, status: 'collapsed' };
    if (next.total === game.limit) return arrive(next); // perfect: nothing more can fit
  }
  return next.moves.length === game.objects.length ? arrive(next) : next; // out of objects
}

export const replay = (stage, moves) => [...moves].reduce(play, newGame(stage));
export const position = (game) => game.moves.length;
export const currentObject = (game) => game.objects[position(game)];
export const score = (game) => (['collapsed', 'light'].includes(game.status) ? 0 : game.total);

// How strained the bridge looks and sounds, 0 to 1. It rises with every load.
export function strain(game) {
  const random = seededRandom(game.objects.map((o) => o.name).join());
  let total = 0;
  let level = 0;
  for (const i of game.loaded) {
    total += game.objects[i].weight;
    const wobble = (random() - 0.5) * 0.12;
    level = Math.max(level + 0.03, 1 - Math.exp(-total / (game.limit * 0.7)) + wobble);
  }
  return Math.min(1, level);
}
