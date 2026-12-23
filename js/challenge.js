// Share text and challenge links. Pure functions, no DOM.
// Scores in a link are scrambled so they aren't readable at a glance. With no
// server they can't be truly secret or cheat-proof.
//
// A day's result is { stages: [{ score, collapsed } x3], id }. A score of 0
// without a collapse means the load was too light.

import { STAGES, seededRandom } from './puzzle.js';

const VERSION = 3;
const MOST = 3000; // no bridge holds more than this

function scramble(bytes, number) {
  const random = seededRandom(`link:${number}`);
  return bytes.map((b) => b ^ Math.floor(random() * 256));
}
const checksum = (bytes) => bytes.reduce((sum, b) => (sum * 31 + b) & 255, 7);

export const dayTotal = (result) => result.stages.reduce((sum, s) => sum + s.score, 0);

// `id` is a random byte pair that lets a player's own link be recognised.
export function encodeResult(number, { stages, id }) {
  const scores = stages.map((s) => (s.collapsed ? 1 : s.score)); // nobody can win with 1 lb, so 1 means it broke
  const bytes = [VERSION, ...[...scores, id].flatMap((n) => [n >> 8, n & 255])];
  return btoa(String.fromCharCode(...scramble([...bytes, checksum(bytes)], number)))
    .replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

// Returns null for anything damaged or made for another puzzle.
export function decodeResult(number, code) {
  try {
    const raw = atob(code.replaceAll('-', '+').replaceAll('_', '/'));
    const bytes = scramble([...raw].map((c) => c.charCodeAt(0)), number);
    const sum = bytes.pop();
    if (bytes.length !== 3 + STAGES.length * 2 || bytes[0] !== VERSION || sum !== checksum(bytes)) return null;
    const numbers = [];
    for (let i = 1; i < bytes.length; i += 2) numbers.push(bytes[i] * 256 + bytes[i + 1]);
    const id = numbers.pop();
    if (numbers.some((n) => n > MOST)) return null;
    return { stages: numbers.map((n) => ({ score: n === 1 ? 0 : n, collapsed: n === 1 })), id };
  } catch {
    return null;
  }
}

// Reads ?p=<puzzle>&c=<code>. Bad or future puzzles fall back to today's.
export function readLink(search, today) {
  const params = new URLSearchParams(search);
  const p = params.get('p');
  if (p === null) return { number: today, challenger: null, problem: null };
  const number = /^\d{1,6}$/.test(p) ? Number(p) : 0;
  if (number < 1 || number > today) {
    return { number: today, challenger: null, problem: "That link didn't work, so here are today's bridges." };
  }
  const code = params.get('c');
  const challenger = code ? decodeResult(number, code) : null;
  const problem = code && !challenger ? "Your friend's score got lost, but these are their bridges." : null;
  return { number, challenger, problem };
}

// `most` is what the day's three bridges can hold between them.
export function shareText(number, result, most, baseUrl) {
  const url = new URL(baseUrl);
  url.search = new URLSearchParams({ p: number, c: encodeResult(number, result) });
  url.hash = '';
  const icons = result.stages.map((s) => (s.collapsed ? '💥' : s.score ? '🌉' : '🪶')).join('');
  return `Last Straw #${number}: ${dayTotal(result)}/${most} lb ${icons}\n${url}`;
}
