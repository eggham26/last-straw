// Which puzzle is it, and what are its three stages? Pure functions, no DOM.
// A puzzle number always gives the same stages, as long as objects.json is unchanged.

import { THEMES } from './themes.js';

const TIME_ZONE = 'America/New_York';
const DAY_MS = 86_400_000;
const FIRST_DAY = Date.UTC(2026, 11, 21); // Puzzle #1 (year, month - 1, day)

// Object sizes, in pounds.
export const TIERS = [{ min: 1, max: 9 }, { min: 10, max: 59 }, { min: 60, max: 199 }, { min: 200, max: 499 }];

// Three bridges a day, each harder than the last.
// counts: how many objects of each size. hold: how much of everything on offer the
// bridge can hold. need: the least you must carry, as a share of the limit.
export const STAGES = [
  { counts: [3, 5, 2, 0], hold: [0.46, 0.62], need: 0.85 },
  { counts: [2, 5, 2, 1], hold: [0.46, 0.62], need: 0.9 },
  { counts: [1, 4, 3, 2], hold: [0.46, 0.62], need: 0.95 },
];

const nyFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: TIME_ZONE, year: 'numeric', month: 'numeric', day: 'numeric',
});

export function puzzleNumber(now = Date.now()) {
  const p = Object.fromEntries(nyFormat.formatToParts(now).map((x) => [x.type, Number(x.value)]));
  return Math.max(1, (Date.UTC(p.year, p.month - 1, p.day) - FIRST_DAY) / DAY_MS + 1);
}

// Milliseconds until New York's next midnight. Searching for the changeover
// keeps it right on daylight-saving days too.
export function msUntilNextPuzzle(now = Date.now()) {
  const today = puzzleNumber(now);
  let lo = 0;
  let hi = 26 * 3_600_000;
  while (hi - lo > 500) {
    const mid = (lo + hi) / 2;
    if (puzzleNumber(now + mid) > today) hi = mid; else lo = mid;
  }
  return hi;
}

export function seededRandom(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Each tier is a shuffled deck dealt out over several days, so objects don't
// repeat until their deck runs out, and never twice in a day.
function dealObjects(number, allObjects) {
  const hands = STAGES.map(() => []);
  TIERS.forEach(({ min, max }, tier) => {
    const count = STAGES.reduce((sum, s) => sum + s.counts[tier], 0);
    const pool = allObjects.filter((o) => o.weight >= min && o.weight <= max);
    const daysPerDeck = Math.floor(pool.length / count);
    if (daysPerDeck < 1) throw new Error(`objects.json needs ${count}+ objects of ${min}-${max} lb`);
    const deck = Math.floor((number - 1) / daysPerDeck);
    let at = ((number - 1) % daysPerDeck) * count;
    const cards = shuffle(pool, seededRandom(`deck:${tier}:${deck}`));
    STAGES.forEach((s, i) => { hands[i].push(...cards.slice(at, at + s.counts[tier])); at += s.counts[tier]; });
  });
  return hands.map((hand, i) => shuffle(hand, seededRandom(`order:${number}:${i}`)));
}

// Themes are dealt from a deck too: three new ones a day, none from the day before.
function dealThemes(number) {
  const days = Math.floor(THEMES.length / STAGES.length);
  let deck = [];
  for (let d = 0; d <= Math.floor((number - 1) / days); d++) {
    const before = deck.slice(-STAGES.length);
    for (let tries = 0; ; tries++) {
      deck = shuffle(THEMES, seededRandom(`themes:${d}:${tries}`)).slice(0, days * STAGES.length);
      if (!deck.slice(0, STAGES.length).some((t) => before.includes(t))) break;
    }
  }
  const start = ((number - 1) % days) * STAGES.length;
  return deck.slice(start, start + STAGES.length);
}

const tens = (n) => Math.round(n / 10) * 10;

// A round number near the middle of what's on offer, that some mix of the objects
// can get within 2 lb of (a little more on rare awkward days). Odd and even days use different tens, so a stage never
// has the same limit two days running.
function pickLimit(number, i, objects) {
  const reachable = new Set([0]);
  for (const o of objects) for (const t of [...reachable]) reachable.add(t + o.weight);
  const [low, high] = STAGES[i].hold;
  const all = objects.reduce((sum, o) => sum + o.weight, 0);
  const aim = all * (low + (high - low) * seededRandom(`limit:${number}:${i}`)());
  let best = null;
  for (let limit = (number % 2) * 10; limit <= all * 0.68; limit += 20) {
    if (limit < all * 0.42) continue;
    let gap = 0;
    while (!reachable.has(limit - gap)) gap++;
    const cost = Math.abs(limit - aim) + (gap > 2 ? 1000 * gap : 0);
    if (!best || cost < best.cost) best = { limit, cost };
  }
  return best.limit;
}

// The whole day: [{ theme, objects, limit, minimum }, ...]
export function stagesForPuzzle(number, allObjects) {
  const themes = dealThemes(number);
  return dealObjects(number, allObjects).map((objects, i) => {
    const limit = pickLimit(number, i, objects);
    return { theme: themes[i], objects, limit, minimum: tens(limit * STAGES[i].need) };
  });
}
