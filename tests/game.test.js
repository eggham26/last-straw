import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TIERS, msUntilNextPuzzle, puzzleNumber, stagesForPuzzle } from '../js/puzzle.js';
import { THEMES } from '../js/themes.js';
import { canCross, newGame, play, replay, score, strain } from '../js/game.js';
import { personalStats } from '../js/stats.js';
import { dayTotal, decodeResult, encodeResult, readLink, shareText } from '../js/challenge.js';

const all = JSON.parse(readFileSync(new URL('../objects.json', import.meta.url)));
const things = (...weights) => ({ limit: 500, minimum: 400, objects: weights.map((weight, i) => ({ name: `t${i}`, emoji: '📦', weight })) });

test('object list is valid', () => {
  assert.ok(all.length >= 80);
  assert.equal(new Set(all.map((o) => o.name)).size, all.length);
  for (const o of all) {
    assert.ok(o.name && o.emoji && Number.isInteger(o.weight), o.name);
    assert.ok(TIERS.some((t) => o.weight >= t.min && o.weight <= t.max), `${o.name} fits no tier`);
  }
});

test('ten years of puzzles: three fair, different, winnable stages a day', () => {
  let before = null;
  for (let n = 1; n <= 3650; n++) {
    const day = stagesForPuzzle(n, all);
    assert.equal(day.length, 3);
    const names = day.flatMap((s) => s.objects.map((o) => o.name));
    assert.equal(names.length, 30);
    assert.equal(new Set(names).size, 30, `day ${n} repeats an object`);
    const themes = day.map((s) => s.theme.id);
    assert.equal(new Set(themes).size, 3);
    day.forEach((s, i) => {
      const sum = s.objects.reduce((t, o) => t + o.weight, 0);
      assert.ok(sum > s.limit * 1.35, `day ${n} stage ${i + 1} is too light to break`);
      assert.ok(s.limit % 10 === 0 && s.minimum % 10 === 0 && s.minimum >= 50 && s.limit - s.minimum >= 10, `day ${n}: ${s.minimum}-${s.limit}`);
      const reachable = new Set([0]);
      for (const o of s.objects) for (const t of [...reachable]) if (t + o.weight <= s.limit) reachable.add(t + o.weight);
      assert.ok(s.limit - Math.max(...reachable) <= 4, `day ${n} stage ${i + 1} can't get close`);
      if (before) {
        assert.notEqual(s.limit, before[i].limit);
        assert.ok(!before.some((b) => b.theme.id === s.theme.id), `day ${n} repeats yesterday's theme`);
      }
    });
    before = day;
  }
});

// The three ways a bridge could cheat a player who judged everything right.
test('ten years of puzzles never punish a sensible skip', () => {
  const canWin = (weights, s) => {
    let sums = new Set([0]);
    for (const w of weights) sums = new Set([...sums, ...[...sums].map((t) => t + w).filter((t) => t <= s.limit)]);
    return [...sums].some((t) => t >= s.minimum);
  };
  for (let n = 1; n <= 3650; n++) {
    stagesForPuzzle(n, all).forEach((s, i) => {
      const at = `day ${n} stage ${i + 1}`;
      const weights = s.objects.map((o) => o.weight);
      weights.forEach((w, skip) => {
        assert.ok(w < s.minimum || w > s.limit, `${at}: ${s.objects[skip].name} wins alone`);
        assert.ok(canWin(weights.filter((_, j) => j !== skip), s), `${at}: skipping ${s.objects[skip].name} loses`);
      });
      let g = newGame(s);
      while (g.status === 'playing') g = play(g, g.total + s.objects[g.moves.length].weight <= s.limit ? 'L' : 'S');
      assert.equal(g.status, 'crossed', `${at}: loading all that fits is too light`);
    });
  }
});

test('every theme appears, and is complete', () => {
  const seen = new Set();
  for (let n = 1; n <= 6; n++) for (const s of stagesForPuzzle(n, all)) seen.add(s.theme.id);
  assert.equal(seen.size, THEMES.length);
  for (const t of THEMES) {
    assert.ok(t.name && t.puller && t.prop && t.sky.length === 7 && t.wood.length === 6 && t.rock.length === 3 && t.liquid.length === 3, t.id);
  }
});

test('same day gives the same puzzle; different days differ', () => {
  assert.deepEqual(stagesForPuzzle(12, all), stagesForPuzzle(12, all));
  assert.notDeepEqual(stagesForPuzzle(12, all), stagesForPuzzle(13, all));
});

test('day changes at New York midnight, including DST', () => {
  assert.equal(puzzleNumber(Date.parse('2026-12-21T05:00:00Z')), 1);
  assert.equal(puzzleNumber(Date.parse('2026-12-22T04:59:59Z')), 1);
  assert.equal(puzzleNumber(Date.parse('2026-12-22T05:00:00Z')), 2);
  const summer = puzzleNumber(Date.parse('2027-07-01T03:59:59Z'));
  assert.equal(puzzleNumber(Date.parse('2027-07-01T04:00:00Z')), summer + 1);
  const hours = (iso) => Math.round(msUntilNextPuzzle(Date.parse(iso)) / 3_600_000);
  assert.equal(hours('2027-03-14T05:00:00Z'), 23); // spring forward
  assert.equal(hours('2027-11-07T04:00:00Z'), 25); // fall back
});

test('winning, exactly 500, and collapsing at 501', () => {
  assert.equal(score(replay(things(200, 287, 90), 'LLX')), 487);
  const exact = replay(things(300, 200, 1), 'LL');
  assert.equal(exact.status, 'crossed'); // nothing more can fit, so it crosses by itself
  assert.equal(score(exact), 500);
  const over = replay(things(300, 200 + 1), 'LL');
  assert.equal(over.status, 'collapsed');
  assert.equal(over.total, 501);
  assert.equal(score(over), 0);
});

test('skipping adds nothing; the game ends when objects run out', () => {
  const g = replay(things(100, 400, 350), 'LSL');
  assert.equal(g.status, 'crossed');
  assert.equal(score(g), 450);
  assert.equal(replay(things(100, 400, 50), 'LSL').status, 'light');
  assert.equal(score(replay(things(1, 2), 'SS')), 0);
  assert.equal(replay(things(300, 300), 'LL').status, 'collapsed');
});

test('crossing with less than the minimum loses', () => {
  const light = replay(things(400 - 1, 1, 50), 'LX');
  assert.equal(light.status, 'light');
  assert.equal(light.total, 400 - 1);
  assert.equal(score(light), 0);
  const enough = replay(things(400 - 1, 1, 50), 'LLX');
  assert.equal(enough.status, 'crossed');
  assert.equal(score(enough), 400);
  assert.equal(replay(things(1, 2), 'SX').status, 'light');
});

test('crossing unlocks at the minimum', () => {
  assert.equal(canCross(replay(things(399, 1, 50), 'L')), false);
  assert.equal(canCross(replay(things(399, 1, 50), 'LL')), true);
});

test('no moves count after the end', () => {
  const done = replay(things(10, 20, 30), 'LX');
  assert.equal(play(done, 'L'), done);
});

test('strain rises on every load, never on a skip, and stays within 0-1', () => {
  for (let n = 1; n < 200; n++) {
    let g = newGame(stagesForPuzzle(n, all)[n % 3]);
    while (g.status === 'playing') {
      const next = play(g, g.moves.length % 3 ? 'L' : 'S');
      if (next.loaded.length > g.loaded.length) assert.ok(strain(next) > strain(g));
      else assert.equal(strain(next), strain(g));
      assert.ok(strain(next) <= 1);
      g = next;
    }
  }
});

test('challenge links round-trip and reject bad input', () => {
  const won = (n) => ({ score: n, collapsed: false });
  const broke = { score: 0, collapsed: true };
  for (const [r, line] of [
    [{ stages: [won(230), won(390), won(640)], id: 65535 }, 'Last Straw #12: 1260/1300 lb 🌉🌉🌉'],
    [{ stages: [won(221), broke, won(0)], id: 0 }, 'Last Straw #12: 221/1300 lb 🌉💥🪶'],
  ]) {
    const [first, link] = shareText(12, r, 1300, 'https://example.com/game/?old=1#x').split('\n');
    assert.equal(first, line);
    assert.ok(!link.includes(String(dayTotal(r))));
    const url = new URL(link);
    assert.equal(url.pathname, '/game/');
    assert.deepEqual(readLink(url.search, 30), { number: 12, challenger: r, problem: null });
  }
  const code = encodeResult(12, { stages: [won(200), won(0), broke], id: 5 });
  assert.equal(decodeResult(13, code), null);
  for (const bad of ['', '!!!', 'AAAA', code.slice(1), `${code}A`, 'fwCjGyiUvw']) assert.equal(decodeResult(12, bad), null);
  for (const p of ['0', '31', '-1', 'abc', '1.5', '']) {
    const r = readLink(`?p=${p}&c=${code}`, 30);
    assert.equal(r.number, 30);
    assert.ok(r.problem);
  }
  assert.equal(readLink('?p=12&c=junk', 30).number, 12);
});

test('stats count finished days only, and streaks need a crossing every day', () => {
  // Moves that load a winning total.
  const win = (stage) => {
    let ways = new Map([[0, '']]);
    for (const o of stage.objects) ways = new Map([...[...ways].map(([t, m]) => [t + o.weight, `${m}L`]).filter(([t]) => t <= stage.limit), ...[...ways].map(([t, m]) => [t, `${m}S`])]);
    return ways.get(Math.max(...ways.keys()));
  };
  const day = (n, wins, daily = true) => ({ moves: stagesForPuzzle(n, all).map((s, i) => (i < wins ? win(s) : 'X')), id: 1, daily });
  const s = (attempts, today) => personalStats(attempts, all, today);
  assert.deepEqual(s({}, 5), { played: 0, crossed: 0, streak: 0, best: 0 });
  assert.deepEqual(s({ 7: day(7, 0), 8: day(8, 3), 9: day(9, 1) }, 9), { played: 3, crossed: 44, streak: 2, best: 3 });
  const unfinished = { moves: ['X', 'LL', ''], id: 1, daily: true };
  assert.equal(s({ 7: day(7, 1), 8: day(8, 2), 9: unfinished }, 9).streak, 2);
  assert.equal(s({ 7: day(7, 1), 8: day(8, 2), 9: day(9, 0) }, 9).streak, 0);
  assert.equal(s({ 6: day(6, 1), 8: day(8, 1) }, 8).streak, 1); // missed a day
  assert.equal(s({ 7: day(7, 1, false), 8: day(8, 1) }, 8).streak, 1); // old link
});

test('storage survives browsers that refuse to save, and damaged saves', async () => {
  const run = async (fake, tag) => {
    globalThis.localStorage = fake;
    const store = await import(`../js/storage.js?${tag}`);
    store.saveAttempt(1, { moves: ['LS', '', ''], id: 1, daily: true });
    assert.equal(store.loadAttempt(1).moves[0], 'LS', tag);
    store.setMuted(true);
    assert.equal(store.isMuted(), true, tag);
    assert.equal(store.loadAttempt(1).moves[0], 'LS', tag);
  };
  const boom = () => { throw new Error('blocked'); };
  await run({ getItem: () => null, setItem: boom }, 'write-blocked');
  await run({ getItem: boom, setItem: boom }, 'all-blocked');
  let value = '{broken';
  await run({ getItem: () => value, setItem: (_, v) => { value = v; } }, 'damaged');
  value = JSON.stringify({ attempts: { 1: { moves: ['LQZ', '', ''] }, 2: { moves: 'LS' } } });
  assert.equal((await import('../js/storage.js?damaged')).loadAttempt(1), null);
  delete globalThis.localStorage;
});
