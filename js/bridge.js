// Draws and animates the scene on a tiny canvas (about 160 pixels wide) that is
// scaled up without smoothing. It knows nothing about weights: the game tells it
// how strained to look, how hard to shake, when to cross and when to break.
// Durations use timers rather than animation frames, so the game never gets
// stuck if the browser pauses drawing.

import { C, art, canvasOf, sprite } from './pixels.js';

// The world is measured in scene pixels. y counts down from its top edge, and the
// world sits at the bottom of the canvas; taller screens just get more sky.
const WORLD_W = 160;
const WORLD_H = 112;
const LEFT = 25;     // bridge ends
const RIGHT = 135;
const DECK = 66;     // height of the walkway
const POST = 24;     // height of the towers
const WATER = 97;
const PLANKS = 22;
const PLANK_W = (RIGHT - LEFT) / PLANKS;
const CART = 80;     // where the cart waits
const CAMEL = 150;
const ROLL = 100;    // how far cart, camel and camera travel when crossing
const PER_ROW = 5;
const ITEM = 17;     // sprite size on the cart
const GAP = 13;
const FALL = 420;    // ms from hook to cart, the same for every object

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]; // classic dither pattern
const dither = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
const speck = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); };

// Scenery that stands on the near cliff. Letters: a main, b shade, c light, d accent.
const PROPS = {
  cactus: [{ a: '#5a9a4a', b: '#2f6b45' }, ['...ab....', '...aab...', 'a..aab...', 'ab.aab.a.', 'ab.aab.ab', 'abbaab.ab', '.aaaab.ab', '...aabaab', '...aaaaab', '...aab...', '...aab...', '...aab...', '...aab...', '...aab...']],
  pine: [{ a: '#3a7a5a', b: '#235242', c: '#ffffff', d: '#54362a' }, ['.....c.....', '....cca....', '....aab....', '...ccaab...', '..caaabb...', '....aab....', '...ccaab...', '..ccaaabb..', '.caaaaabbb.', '...ccaab...', '..ccaaabb..', '.ccaaaabbb.', 'caaaaaabbbb', '.....d.....', '.....d.....']],
  fern: [{ a: '#5ab84a', b: '#2f7a3a', c: '#a0e070', d: '#e0508c' }, ['...c....c..', '..ca...ca..', '.ca.d.ca...', 'ca.ddd.a.cc', 'a...d.aacab', '.cc.b.a.a..', 'caaab.b....', 'a..abab.cc.', '....bb.caaa', '....b.ba..b', '....bbb....', '....b......']],
  crystal: [{ a: '#e0521e', b: '#8a2418', c: '#ffc04a' }, ['....c....', '....ca...', '...caa...', '...caab..', 'c..caab..', 'ca.caab.c', 'caacaabca', 'cabcaabab', 'cabcaabab', '.bbbaabb.']],
  lamp: [{ a: '#7a8298', b: '#3e465a', c: '#fff6a8', d: '#ff5a8a' }, ['.aaaaa...', '.a...b...', 'ccc..b...', 'ccc..b...', '.....b...', '...ddddd.', '...dcdcd.', '...ddddd.', '.....b...', '.....b...', '.....b...', '.....b...', '.....b...', '.....b...', '.....b...', '....abb..']],
  flag: [{ a: '#e4e6ea', b: '#8a8e9c', c: '#e8742c', d: '#fff6e0' }, ['b.........', 'bccccccc..', 'bcdddccc..', 'bccdcccc..', 'bccccccc..', 'b.........', 'b.........', 'b.........', 'b.........', 'b.........', 'b.........', 'b..aab....', 'b.aaaabb..']],
  grave: [{ a: '#9aa09a', b: '#646c6a', c: '#c4cac0', d: '#3e5034' }, ['..caaa....', '.caaaab...', 'caabbaab..', 'cabaabab..', 'caabbaab..', 'caaaaaab.a', 'cabbbbab.a', 'caaaaaabaa', 'cabbbaab.a', 'caaaaaab.a', 'dcaaaabdda']],
  palm: [{ a: '#4ab050', b: '#2a7a44', c: '#90dc68', d: '#a06a3a' }, ['..cca..cca...', '.caaaacaaab..', 'ca..aabab.ab.', 'a.caabdaab.b.', '.ca.bddbab...', '.a..d.d.ab...', '......dd.b...', '......d......', '.....dd......', '.....d.......', '.....dd......', '.....dd......', '....dd.......', '....dd.......', '....ddd......']],
  hay: [{ a: '#e4b83c', b: '#b07c24', c: '#fce08a', d: '#e8742c' }, ['...cccccc....', '..caabaaab...', '.caaaaabaab..', 'caabaaaaaaab.', 'caaaabbaaaab.', 'cabaabbaabab.', 'caaaaaaaaaab.', '.baaabaaaab..', '..bbbbbbbb.dd']],
};
const SIGNS = {
  wait: ['.www.', 'w...w', '...w.', '..w..', '.....', '..w..'],
  pass: ['......w', '.....ww', 'w...ww.', 'ww.ww..', '.www...', '..w....'],
  fail: ['ww..ww', '.wwww.', '..ww..', '..ww..', '.wwww.', 'ww..ww'],
};
for (const k in SIGNS) SIGNS[k] = art(SIGNS[k], { w: C.white });
const SIGN = 226;    // the weigh station's sign, just past the far cliff
const WHEELS = [
  ['..kkkkk..', '.kbbgbbk.', 'kb..g..bk', 'kb..g..bk', 'kgggkgggk', 'kb..g..bk', 'kb..g..bk', '.kbbgbbk.', '..kkkkk..'],
  ['..kkkkk..', '.kgb.bgk.', 'kbg...gbk', 'k..g.g..k', 'k...k...k', 'k..g.g..k', 'kbg...gbk', '.kgb.bgk.', '..kkkkk..'],
].map((rows) => art(rows, { k: C.ink, b: C.amber, g: C.gold }));

function drawSky(w, h, theme) {
  const canvas = canvasOf(w, h);
  const c = canvas.getContext('2d');
  const bands = theme.sky;
  const horizon = h - WORLD_H + 74;
  for (let y = 0; y < h; y++) {
    const t = clamp((y / horizon) ** 1.15, 0, 0.999) * (bands.length - 1);
    const band = Math.floor(t);
    for (let x = 0; x < w; x++) {
      // Flat bands, with dithering only where two of them meet.
      const mix = clamp((t - band - 0.55) / 0.45, 0, 1);
      c.fillStyle = bands[band + (mix > dither(x, y) ? 1 : 0)];
      c.fillRect(x, y, 1, 1);
    }
  }
  if (theme.stars) for (let i = 0; i < 34; i++) {
    const x = Math.floor(speck(i, 1) * w), y = Math.floor(speck(i, 2) * horizon * 0.55);
    c.fillStyle = theme.stars;
    c.globalAlpha = i % 4 ? 0.55 : 1;
    c.fillRect(x, y, 1, 1);
    c.globalAlpha = 1;
  }
  if (theme.orb) {
    const { r, up, colour, shade, glow } = theme.orb;
    const sx = Math.floor(w / 2) - 40, sy = Math.max(r + 3, horizon - up);
    for (let y = -r - 9; y <= r + 9; y++) for (let x = -r - 9; x <= r + 9; x++) {
      const d = Math.hypot(x + 0.5, y + 0.5);
      // The planet gets blotchy land; suns and moons get a dithered lower edge.
      const marked = theme.id === 'moon' ? speck(Math.floor((x + 40) / 4), Math.floor((y + 41) / 3)) > 0.62 : y > r * 0.35 && dither(x + 32, y + 32) < 0.5;
      if (d < r) c.fillStyle = marked ? shade : colour;
      else if (d < r + 8 && dither(x + 32, y + 32) < (r + 8 - d) / 16) c.fillStyle = glow;
      else continue;
      c.fillRect(sx + x, sy + y, 1, 1);
    }
  }
  return canvas;
}

function drawCloud(width, seed, [light, dark]) {
  const height = Math.round(width * 0.34);
  const canvas = canvasOf(width, height);
  const c = canvas.getContext('2d');
  for (let x = 0; x < width; x += 2) {
    const u = x / width;
    const hump = Math.max(0, 1 - ((u - 0.4) / 0.24) ** 2) + 0.62 * Math.max(0, 1 - ((u - 0.7) / 0.22) ** 2) + 0.3 * (1 - (2 * u - 1) ** 2);
    const top = clamp(Math.round(height - 2 - hump * height * 0.72 - speck(x, seed) * 2), 0, height - 2);
    c.fillStyle = light;
    c.fillRect(x, top, 2, height - top - 1);
    c.fillStyle = dark;
    const shade = Math.max(top + 2, Math.round(height * 0.72 - speck(x + 5, seed) * 2));
    if (shade < height) c.fillRect(x, shade, 2, height - shade - (x < 4 || x > width - 6 ? 1 : 0));
  }
  return canvas;
}

// Skylines: each returns the height of the land at x.
const plateaus = (x, tops) => tops.reduce((y, [from, to, high]) => {
  const inside = Math.min(x % 210 - from * 210, to * 210 - x % 210);
  return inside < 0 ? y : Math.max(y, Math.min(high, Math.floor(inside * 1.6) * 2 + 8));
}, 9 + Math.floor(speck(Math.floor(x / 9), 7) * 3));
const cones = (x, every, high, slope, seed) => {
  let y = 8;
  for (let k = Math.floor(x / every) - 1; k <= Math.floor(x / every) + 1; k++) {
    const peak = high * (0.6 + 0.4 * speck(k, seed));
    y = Math.max(y, peak - Math.abs(x - (k + 0.5 + (speck(k, seed + 1) - 0.5) * 0.5) * every) * slope);
  }
  return Math.round(y);
};
const domes = (x, every, high, seed) => {
  let y = 8;
  for (let k = Math.floor(x / every) - 1; k <= Math.floor(x / every) + 1; k++) {
    const u = (x - (k + 0.5) * every) / (every * 0.72);
    if (Math.abs(u) < 1) y = Math.max(y, high * (0.62 + 0.38 * speck(k, seed)) * Math.sqrt(1 - u * u));
  }
  return Math.round(y);
};
const blocks = (x, every, high, seed) => {
  const k = Math.floor(x / every);
  const tall = Math.round(high * (0.4 + 0.6 * speck(k, seed)));
  return x % every === every - 1 ? 9 : x % every === every >> 1 && speck(k, seed + 5) > 0.6 ? tall + 5 : tall;
};
const snags = (x, every, high, seed) => {
  const k = Math.floor(x / every), at = Math.floor((0.25 + speck(k, seed) * 0.5) * every), away = Math.abs(x % every - at);
  const tall = Math.round(high * (0.55 + 0.45 * speck(k, seed + 1)));
  return away < 2 ? tall : 9 + Math.max(0, 4 - away);
};
const SHAPES = {
  mesa: (x) => plateaus(x, [[0.02, 0.2, 40], [0.36, 0.44, 48], [0.45, 0.5, 34], [0.7, 0.95, 36]]),
  mesaLow: (x) => plateaus(x, [[0.13, 0.33, 25], [0.54, 0.62, 34], [0.66, 0.74, 24], [0.9, 0.99, 21]]),
  peaks: (x) => cones(x, 46, 52, 1.15, 3),
  pines: (x) => 10 + Math.max(0, Math.round(16 * (0.6 + 0.4 * speck(Math.floor(x / 9), 5)) - Math.abs(x % 9 - 4) * 4 + (x % 2))),
  canopy: (x) => domes(x, 26, 46, 11),
  canopyLow: (x) => domes(x, 15, 28, 12),
  volcano: (x) => Math.max(8 + Math.round(3 * speck(Math.floor(x / 6), 2)), Math.min(46, Math.round(66 - Math.abs(x - 124) * 0.95)), Math.min(27, Math.round(38 - Math.abs(x - 36) * 0.9)), Math.min(30, Math.round(40 - Math.abs(x - 214) * 0.9))),
  spikes: (x) => cones(x, 17, 30, 3.2, 8),
  towers: (x) => blocks(x, 15, 54, 21),
  towersLow: (x) => blocks(x, 21, 32, 22),
  craters: (x) => 16 + Math.round(6 * Math.sin(x / 23) + 4 * Math.sin(x / 9)),
  cratersLow: (x) => 13 + Math.round(4 * Math.sin(x / 15 + 2) + 2 * Math.sin(x / 5)),
  deadwood: (x) => snags(x, 19, 46, 31),
  deadwoodLow: (x) => snags(x, 29, 32, 33),
  islands: (x) => domes(x, 74, 24, 41) - 2,
  sea: () => 12,
  hills: (x) => 24 + Math.round(8 * Math.sin(x / 34) + 5 * Math.sin(x / 13 + 1)),
  fields: (x) => 15 + Math.round(4 * Math.sin(x / 27 + 2)),
};

const LAND_H = 72;
function drawLand(w, [shape, body, edge, shade]) {
  const canvas = canvasOf(w, LAND_H);
  const c = canvas.getContext('2d');
  const dot = (x, y, colour, ww = 1, hh = 1) => { c.fillStyle = colour; c.fillRect(x, LAND_H - y, ww, hh); };
  const at = SHAPES[shape];
  for (let x = 0; x < w; x++) {
    const y = at(x);
    dot(x, y, body, 1, y);
    dot(x, y, edge);
    if (shape.startsWith('towers')) {
      // Windows, some of them lit.
      const every = shape === 'towers' ? 15 : 21, inside = x % every;
      if (inside > 1 && inside < every - 3 && inside % 3 && at(x - inside % 3 + 1) > 9) {
        for (let yy = 12; yy < Math.min(y, at(x - inside + 2)) - 3; yy += 4) if (speck(Math.floor(x / 3), yy) > 0.62) dot(x, yy + 1, shade, 1, 2);
      }
    } else if (shape === 'peaks') {
      const snow = 27 + Math.floor(speck(Math.floor(x / 2), 4) * 6);
      if (y > snow) dot(x, y, edge, 1, y - snow);
      if (at(x + 1) < y) dot(x, Math.min(y, snow), shade, 1, Math.min(y, snow));
    } else if (shape === 'volcano') {
      if (y === 46) dot(x, y + 1, edge, 1, 3);
      const run = Math.abs(x - 124 - Math.round(3 * Math.sin(y / 3)));
      if (run < 14 && y > 40 && (x % 7 === 1 || x % 9 === 4)) dot(x, y, edge, 1, 8 + Math.floor(speck(x, 6) * 22));
      for (let yy = 8; yy < y - 4; yy++) if (speck(Math.floor(x / 3), yy) > 0.9) dot(x, yy, shade);
    } else if (shape === 'sea') {
      for (let yy = 2; yy < 12; yy += 3) if (speck(Math.floor(x / 7), yy) > 0.6) dot(x, yy, shade);
    } else if (shape === 'fields' || shape === 'hills') {
      for (let yy = 3; yy < y - 2; yy++) if ((yy + Math.floor(x / 6)) % 5 === 0) dot(x, yy, shade);
    } else if (shape.startsWith('deadwood')) {
      // Bare branches.
      if (y > 20 && at(x - 1) < 20) for (const [up, long] of [[6, 5], [13, 4], [19, 3]]) if (y - up > 14) for (let i = 1; i <= long; i++) { dot(x - i, y - up + i, body); dot(x + 1 + i, y - up - 3 + i, body); }
    } else if (shape.startsWith('craters')) {
      if (speck(Math.floor(x / 11), 9) > 0.45 && x % 11 > 2 && x % 11 < 9) { dot(x, y - 4, shade); dot(x, y - 5, x % 11 > 3 && x % 11 < 8 ? shade : body); }
    } else {
      for (let yy = 2; yy < y - 3; yy++) if ((yy % 7 === 0 && speck(Math.floor(x / 5), yy) > 0.35) || (speck(Math.floor(x / 2), 3) > 0.86 && yy % 5)) dot(x, yy, shade);
    }
  }
  return canvas;
}

const CLIFF_FROM = -70;
function drawCliffs({ ground, rock: [a, b, dark], rim }) {
  const canvas = canvasOf(420, WORLD_H - DECK);
  const c = canvas.getContext('2d');
  const strata = [[4, a], [13, b], [17, a], [27, b], [31, dark], [35, b], [99, dark]];
  for (let y = 0; y < canvas.height; y++) {
    const nick = y < 4 ? 0 : [1, 1, 2, 3, 2, 0, 0, 1, 3, 4, 3, 1][Math.floor(y / 3) % 12];
    for (let px = 0; px < canvas.width; px++) {
      const x = px + CLIFF_FROM;
      const inset = Math.max(LEFT - nick - x, x - RIGHT - nick + 1); // distance in from the edge
      if (inset <= 0) continue;
      const n = speck(x, y);
      const wavy = y + Math.round(Math.sin(x / 9) * 1.2);
      let colour = strata.find(([bottom]) => wavy < bottom)[1];
      if (y < 4) colour = y === 0 ? ground[0] : y === 3 || n > 0.8 ? ground[2] : ground[1];
      else if (y === 4) colour = dark;
      else if (inset === 1) colour = y < 28 ? rim : a;
      else if (n > 0.95) colour = dark;
      else if (n < 0.05 && y < 30) colour = rim;
      else if (speck(Math.floor(x / 3), Math.floor(y / 6)) > 0.9 && x % 3 === 0) colour = dark;
      c.fillStyle = colour;
      c.fillRect(px, y, 1, 1);
    }
  }
  return canvas;
}

export function createBridge(container, sound) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'A cart waiting on a rope bridge');
  container.append(canvas);
  const c = canvas.getContext('2d');

  let theme, cliffs, clouds, far, near, prop;
  let wipe = 0;            // 1 to 0: the blocks that uncover a new stage
  let W = 0, H = 0, ox = 0, oy = 0, sky;
  let hook = null;         // the object waiting on the crane: { emoji, y, goal, gone }
  let items = [];
  let bits = [];
  let sag = 2, sagSpeed = 0, sagGoal = 2;
  let roll = 0, rollStart = 0, rolling = false;
  let shake = 0, flash = 0, jump = 0, jumpSpeed = 0;
  let verdict = 'wait';    // what the weigh station's sign shows
  let broken = null;       // when set, the bridge has snapped: { t, bodies }
  let slowUntil = 0, busyUntil = 0;
  let last = performance.now();

  function resize() {
    const box = container.getBoundingClientRect();
    if (!box.width || !box.height) return;
    // Each scene pixel covers a whole number of screen pixels, so squares stay square.
    const dpr = devicePixelRatio || 1;
    const size = Math.max(1, Math.floor((box.width * dpr) / WORLD_W)) / dpr;
    const w = Math.ceil(box.width / size), h = Math.ceil(box.height / size);
    if (w === W && h === H) return;
    W = canvas.width = w;
    H = canvas.height = h;
    canvas.style.width = `${w * size}px`;
    canvas.style.height = `${h * size}px`;
    ox = Math.floor((W - WORLD_W) / 2);
    oy = H - WORLD_H;
    if (!theme) return;
    sky = drawSky(W, H, theme);
    draw(performance.now());
  }

  const curve = (x) => { const u = clamp((x - LEFT) / (RIGHT - LEFT), 0, 1); return 4 * u * (1 - u); };
  const deckY = (x) => Math.round(DECK + sag * curve(x));

  // Short screens get a smaller picture on the hook, so it clears the pile.
  const hookSize = () => (oy > 86 ? 50 : oy > 22 ? 38 : 26);
  const hookRest = () => Math.max(6, Math.round((oy + DECK - 34) * 0.52 - hookSize() / 2));

  function slot(i) {
    const row = Math.floor(i / PER_ROW);
    return { x: ((i % PER_ROW) - 2) * GAP + (row % 2 ? 2 : 0), y: -11 - row * 13 };
  }

  function addItem(emoji, from) {
    items.push({ emoji, ...slot(items.length), squash: 0, squashSpeed: 0, turn: 0, sx: 0, sy: 0, fall: from && { start: performance.now(), ...from } });
  }

  function burst(x, y, count, colours, power, spread = 0.6) {
    if (calm) return;
    for (let i = 0; i < count; i++) {
      bits.push({ x, y, vx: rand(-1, 1) * power * spread, vy: -rand(0.3, 1) * power, size: rand(0, 1) > 0.6 ? 2 : 1, colour: colours[i % colours.length] });
    }
  }

  function land(item) {
    item.fall = null;
    // The same bump for every object, light or heavy, so it gives nothing away.
    item.squashSpeed = 9;
    sagSpeed += 34;
    jumpSpeed = 28;
    burst(CART + item.x, deckY(CART) + item.y, 8, [C.white, theme.ground[0]], 34, 1);
  }

  function step(dt, now) {
    sagSpeed += ((sagGoal - sag) * 130 - sagSpeed * 9) * dt;
    sag += sagSpeed * dt;
    jumpSpeed -= 190 * dt;
    jump = Math.max(0, jump + jumpSpeed * dt);
    if (rolling) {
      const t = clamp((now - rollStart) / 2300, 0, 1);
      roll = ROLL * (t * t * (3 - 2 * t));
    }
    if (hook) hook.y += (hook.goal - hook.y) * Math.min(1, dt * (hook.gone ? 7 : 11)) + (hook.gone ? -160 * dt : 0);
    for (const it of items) {
      if (it.fall && now - it.fall.start >= FALL) land(it);
      it.squashSpeed += (-it.squash * 420 - it.squashSpeed * 16) * dt;
      it.squash += it.squashSpeed * dt;
    }
    if (broken) {
      broken.t += dt;
      for (const b of broken.bodies) {
        if (!b.wet) {
          b.vy += 380 * dt;
          b.x += b.vx * dt; b.y += b.vy * dt; b.turn += b.spin * dt;
          if (b.vy > 0 && b.y > WATER + 3) {
            b.wet = true;
            burst(b.x, WATER, b.plank ? 2 : 11, [theme.liquid[2], theme.liquid[1]], b.plank ? 60 : 115, 0.4);
          }
        } else {
          b.x = clamp(b.x + b.vx * dt * 0.3, LEFT + 9, RIGHT - 9);
          b.vx *= 1 - 1.5 * dt;
          b.vy += ((b.float - b.y) * 40 - b.vy * 4) * dt;
          b.y += b.vy * dt;
        }
      }
    }
    bits = bits.filter((p) => {
      p.vy += 290 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      return p.y < WORLD_H + 4;
    });
    shake = Math.max(0, shake - 6 * dt);
    flash = Math.max(0, flash - dt);
    wipe = Math.max(0, wipe - dt * 1.8);
  }

  // Objects only ever turn in quarter turns, like old hardware.
  function drawSprite(image, x, bottom, turn = 0, squash = 0, flip = false) {
    const w = image.width, h = image.height;
    const s = Math.round(clamp(squash, -0.3, 0.3) * h * 0.5);
    c.save();
    if (turn) {
      c.translate(Math.round(x), Math.round(bottom - h / 2));
      c.rotate(turn * Math.PI / 2);
      c.drawImage(image, -Math.floor(w / 2), -Math.floor(h / 2));
    } else {
      c.translate(Math.round(x), Math.round(bottom));
      if (flip) c.scale(-1, 1);
      c.drawImage(image, -Math.floor(w / 2) - s, -h + s, w + s * 2, h - s);
    }
    c.restore();
  }
  const rect = (x, y, w, h, colour) => { c.fillStyle = colour; c.fillRect(Math.round(x), Math.round(y), w, h); };

  function line(x0, y0, x1, y1, colour, width = 1) {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= steps; i++) rect(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps, width, width, colour);
  }

  function drawPlank(x, y, odd, turn = 0) {
    const [, shade, , , one, two] = theme.wood;
    if (turn % 2) { rect(x - 1, y - 2, 3, 5, odd ? one : two); return; }
    rect(x - 2, y, 5, 3, shade);
    rect(x - 2, y, 4, 2, odd ? one : two);
  }

  function drawCart(x, y) {
    const spin = WHEELS[Math.floor(roll / 3) % 2];
    rect(x - 35, y - 11, 71, 6, C.ink);
    rect(x - 34, y - 10, 69, 4, C.red);
    rect(x - 34, y - 10, 69, 1, '#f4746a');
    rect(x - 34, y - 7, 69, 1, C.rust);
    for (const side of [-35, 33]) { rect(x + side, y - 17, 3, 7, C.ink); rect(x + side + 1, y - 16, 1, 7, C.red); }
    for (const w of [-24, 24]) drawSprite(spin, x + w, y);
  }

  // Snow, embers and so on. Worked out from the clock, so there's nothing to keep track of.
  function drawWeather(now) {
    const t = calm ? 0 : now / 1000;
    const kind = theme.weather;
    const count = { snow: 46, embers: 26, fireflies: 16, rain: 44, leaves: 14, mist: 7 }[kind] ?? 0;
    for (let i = 0; i < count; i++) {
      const a = speck(i, 50), b = speck(i, 51), z = speck(i, 52);
      const loop = (v, size) => ((v % size) + size) % size;
      if (kind === 'snow') rect(loop(a * W + Math.sin(t + i) * 5 + t * 4, W), loop(b * H + t * (9 + z * 12), H), z > 0.7 ? 2 : 1, z > 0.7 ? 2 : 1, '#ffffff');
      else if (kind === 'embers') rect(loop(a * W + Math.sin(t * 1.5 + i) * 4, W), H - loop(b * H + t * (8 + z * 14), H), 1, 1, z > 0.5 ? '#ffc04a' : '#f0641a');
      else if (kind === 'rain') rect(loop(a * W - t * 14, W), loop(b * H + t * (120 + z * 50), H), 1, 4, '#6a92c0');
      else if (kind === 'fireflies') { if (Math.sin(t * 2 + i * 1.7) > 0) rect(a * W + Math.sin(t * 0.6 + i) * 8, H * 0.3 + b * H * 0.5 + Math.cos(t * 0.8 + i) * 5, 1, 1, '#f4ff9a'); }
      else if (kind === 'leaves') rect(loop(a * W + t * (7 + z * 6), W), loop(b * H + t * 9 + Math.sin(t * 2 + i) * 3, H), Math.sin(t * 4 + i) > 0 ? 2 : 1, Math.sin(t * 4 + i) > 0 ? 1 : 2, ['#d8433b', '#e8742c', '#f4c23a'][i % 3]);
      else if (kind === 'mist') { c.globalAlpha = 0.22; rect(loop(a * W + t * (3 + z * 4), W + 60) - 60, oy + 40 + b * 42, 40 + z * 24, 2 + Math.round(z * 2), '#c8d8b0'); c.globalAlpha = 1; }
    }
  }

  function draw(now) {
    if (!W || !theme) return;
    const [post, postShade, band, cable] = theme.wood;
    const [deep, body, foam] = theme.liquid;
    const beat = Math.floor(now / 420);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.imageSmoothingEnabled = false;
    c.drawImage(sky, 0, 0);
    for (const cloud of clouds) {
      const span = W + 60;
      const x = Math.floor((cloud.x + (calm ? 0 : (now / 1000) * cloud.speed)) % span) - 50;
      c.drawImage(cloud.image, x, Math.round(cloud.y * (oy + 50)) + 4);
    }
    const base = oy + 86;
    c.drawImage(far, -20 - Math.round(roll * 0.12), base - 12 - LAND_H);
    c.drawImage(near, -30 - Math.round(roll * 0.3), base - 6 - LAND_H);
    rect(0, base - 6, W, H, theme.base);
    drawWeather(now);

    const sx = calm ? 0 : Math.round(Math.sin(now / 17) * shake), sy = calm ? 0 : Math.round(Math.cos(now / 13) * shake);
    c.translate(ox - Math.round(roll) + sx, oy + sy);
    rect(LEFT - 6, WATER - 2, RIGHT - LEFT + 12, 30, deep);

    const mid = (LEFT + RIGHT) / 2;
    const top = DECK - POST + 3;
    const drop = POST - 9 + sag;
    if (broken) {
      const swing = 1 - Math.exp(-3 * broken.t) * Math.cos(7 * broken.t);
      const y = top + drop + (DECK + 22 - top - drop) * swing;
      const reach = (mid - LEFT - 8) * (1 - swing);
      line(LEFT - 2, top, LEFT + 6 + reach, y, cable, 2);
      line(RIGHT + 1, top, RIGHT - 7 - reach, y, cable, 2);
      for (const b of broken.bodies) {
        const turn = ((Math.floor(b.turn / 90) % 4) + 4) % 4;
        const bob = b.wet && !calm && (beat + Math.round(b.float)) % 2 ? 1 : 0;
        if (b.item) { b.item.sx = b.x; b.item.sy = b.y - 8; drawSprite(sprite(b.item.emoji, ITEM, theme.outline), b.x, b.y + 6 + bob, turn); }
        else if (b.plank) drawPlank(b.x, b.y + bob, b.odd, turn);
        else drawCart(Math.round(b.x), Math.round(b.y));
      }
    } else {
      for (let x = LEFT - 2; x < RIGHT + 2; x++) {
        const y = Math.round(top + drop * curve(x));
        rect(x, y, 1, 2, cable);
        if (x > LEFT && x < RIGHT && (x - LEFT) % 10 === 5) rect(x, y, 1, deckY(x) - y, cable);
      }
      for (let i = 0; i < PLANKS; i++) {
        const x = LEFT + (i + 0.5) * PLANK_W;
        drawPlank(Math.round(x), deckY(x), i % 2);
      }
      const cx = CART + roll;
      const cy = Math.max(deckY(cx - 24), deckY(cx + 24));
      drawCart(Math.round(cx), cy);
      const nose = CAMEL + roll - 9;
      for (let x = Math.round(cx + 36); x < nose; x++) {
        const u = (x - cx - 36) / (nose - cx - 36);
        rect(x, cy - 8 + (DECK - 11 - cy + 8) * u + (rollStart ? 1 : 4) * 4 * u * (1 - u), 1, 1, C.sand);
      }
      for (const it of items) {
        const x = cx + it.x, y = cy + it.y + 1;
        it.sx = x;
        it.sy = y - ITEM;
        if (it.fall) {
          const p = clamp((now - it.fall.start) / FALL, 0, 1);
          const size = Math.round((it.fall.size + (ITEM - it.fall.size) * p) / 6) * 6 || ITEM;
          drawSprite(sprite(it.emoji, p > 0.8 ? ITEM : size, theme.outline), it.fall.x + (x - it.fall.x) * p, it.fall.y + (y - it.fall.y) * p * p);
        } else drawSprite(sprite(it.emoji, ITEM, theme.outline), x, y, 0, it.squash);
      }
    }

    // Water in front of whatever is floating, moving in two frames.
    const tide = calm ? 0 : beat % 2;
    for (let x = LEFT - 5; x < RIGHT + 5; x++) {
      const up = (Math.floor(x / 6) + tide) % 2;
      rect(x, WATER + 1 - up, 1, 1, foam);
      rect(x, WATER + 2 - up, 1, 20, body);
    }
    for (let i = 0; i < 9; i++) rect(LEFT + 4 + ((i * 37 + tide * 3) % (RIGHT - LEFT - 14)), WATER + 5 + ((i * 5) % 11), 4 + (i % 3) * 2, 1, i % 3 ? deep : foam);

    c.drawImage(cliffs, CLIFF_FROM, DECK);
    c.drawImage(prop, 12 - Math.floor(prop.width / 2), DECK - prop.height + 1);
    for (const x of [LEFT - 5, RIGHT + 1]) {
      rect(x - 1, DECK - POST - 1, 6, POST + 3, C.ink);
      rect(x, DECK - POST, 4, POST + 2, post);
      rect(x + 3, DECK - POST, 1, POST + 2, postShade);
      rect(x, DECK - POST + 3, 4, 2, band);
      rect(x, DECK - 3, 4, 2, band);
    }
    rect(SIGN - 1, DECK - 32, 4, 33, C.ink);
    rect(SIGN, DECK - 32, 2, 32, post);
    rect(SIGN - 7, DECK - 45, 16, 14, C.ink);
    rect(SIGN - 6, DECK - 44, 14, 12, { wait: C.dusk, pass: C.green, fail: C.red }[verdict]);
    c.drawImage(SIGNS[verdict], SIGN + 1 - Math.ceil(SIGNS[verdict].width / 2), DECK - 41);
    // Whoever is pulling faces left, then turns round to pull.
    const trot = rolling && roll < ROLL ? Math.floor(roll / 4) % 2 * 2 : 0;
    drawSprite(sprite(theme.puller, 26, theme.outline), CAMEL + roll, DECK + 1 - trot - Math.round(jump), 0, 0, Boolean(rollStart));
    for (const p of bits) rect(p.x, p.y, p.size, p.size, p.colour);

    if (hook && hook.y > -80) {
      const x = CART + (calm ? 0 : Math.round(Math.sin(now / 700) * 1.4)), y = Math.round(hook.y) - oy;
      rect(x - 1, -oy - 2, 2, y + oy - 3, C.bark);
      rect(x - 3, y - 6, 6, 4, C.ink);
      rect(x - 2, y - 5, 4, 2, C.gold);
      line(x, y - 2, x, y + 2, C.ink);
      rect(x - 2, y + 2, 4, 1, C.ink);
      if (hook.emoji) {
        // Sprites stand at the bottom of their square, so raise each one to meet the hook.
        const image = sprite(hook.emoji, hookSize(), theme.outline);
        drawSprite(image, x, y + hookSize() - gapAbove(image) + 1);
      }
    }
    if (wipe > 0) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      const size = 16;
      for (let y = 0; y < H; y += size) for (let x = 0; x < W; x += size) {
        const s = Math.round(size * clamp(wipe * 2 - (x + y) / (W + H), 0, 1));
        if (s) rect(x + (size - s) / 2, y + (size - s) / 2, s, s, C.ink);
      }
    }
    if (flash > 0) { c.setTransform(1, 0, 0, 1, 0, 0); rect(0, 0, W, H, C.white); }
  }

  const gaps = new WeakMap();
  function gapAbove(image) {
    if (!gaps.has(image)) {
      const { data } = image.getContext('2d').getImageData(0, 0, image.width, image.height);
      const x = Math.floor(image.width / 2); // where the hook meets it
      let y = 0;
      while (y < image.height * 0.7 && !data[(y * image.width + x) * 4 + 3]) y++;
      gaps.set(image, y);
    }
    return gaps.get(image);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    // When nothing much is happening, 12 frames a second looks right and saves battery.
    if (now > busyUntil && now - last < 80) return;
    // Small fixed steps, so slow phones see the same motion with fewer frames.
    let left = clamp((now - last) / 1000, 0, 0.5);
    while (left > 0.0001) {
      const dt = Math.min(left, 1 / 90);
      const at = now - left * 1000;
      step(dt * (at < slowUntil ? 0.28 : 1), at + dt * 1000);
      left -= dt;
    }
    last = now;
    draw(now);
  }
  const animate = (ms) => { busyUntil = Math.max(busyUntil, performance.now() + ms); };

  function snap() {
    const cy = deckY(CART);
    const body = (x, y, float, more) => ({ x, y, float, vx: rand(-34, 34), vy: rand(-140, -65), spin: rand(-420, 420), turn: 0, wet: false, ...more });
    broken = {
      t: 0,
      bodies: [
        ...Array.from({ length: PLANKS }, (_, i) => {
          const x = LEFT + (i + 0.5) * PLANK_W;
          return body(x, deckY(x), WATER + rand(1, 5), { plank: true, odd: i % 2, vy: rand(-55, 8) });
        }),
        body(CART, cy, WATER + 13, { vx: 0, vy: 0, spin: 0 }),
        ...items.map((item) => body(CART + item.x * 1.2, cy + item.y, WATER + rand(0, 4), { item })),
      ],
    };
  }

  const sagFor = (strain) => 2 + strain * 7;
  resize();
  new ResizeObserver(resize).observe(container);
  requestAnimationFrame(frame);

  return {
    // Set up a stage. A saved game is shown as it was, without replaying its animations.
    stage(next, emojis, strain, status, fresh) {
      theme = next;
      items = []; bits = []; hook = null; broken = null; verdict = 'wait';
      roll = rollStart = shake = flash = jump = jumpSpeed = sagSpeed = slowUntil = 0;
      rolling = false;
      wipe = fresh && !calm ? 1 : 0;
      sky = W && drawSky(W, H, theme);
      cliffs = drawCliffs(theme);
      far = drawLand(380, theme.far);
      near = drawLand(420, theme.near);
      prop = art(PROPS[theme.prop][1], PROPS[theme.prop][0]);
      clouds = !theme.cloud ? [] : [[46, 1, 0.1, 1.6, 20], [30, 2, 0.34, 1, 120], [22, 3, 0.03, 0.7, 170], [38, 4, 0.5, 1.3, 215]]
        .map(([w, seed, y, speed, x]) => ({ image: drawCloud(w, seed, theme.cloud), y, speed, x }));
      emojis.forEach((e) => addItem(e));
      sag = sagGoal = sagFor(strain);
      if (status === 'crossed' || status === 'light') { verdict = status === 'crossed' ? 'pass' : 'fail'; sag = sagGoal = 2; roll = ROLL; rollStart = 1; }
      if (status === 'collapsed') {
        snap();
        broken.t = 9;
        for (const b of broken.bodies) { b.wet = true; b.x = clamp(b.x + b.vx, LEFT + 9, RIGHT - 9); b.y = b.float; b.vx = b.vy = 0; b.turn = b.spin; }
      }
      animate(900);
      draw(performance.now());
    },

    // Lower the next object in on the hook.
    offer(emoji) {
      hook = { emoji, y: calm ? hookRest() : -70, get goal() { return hookRest(); } };
      animate(700);
      sound.blip();
    },

    // Haul the hook away, with or without its object.
    lift() {
      if (hook) hook = { emoji: hook.emoji, y: calm ? -90 : hook.y, goal: -90, gone: true };
      animate(500);
    },

    async load(emoji, strain) {
      const size = hookSize();
      addItem(emoji, { x: CART, y: hookRest() - oy + size - gapAbove(sprite(emoji, size, theme.outline)) + 1, size });
      hook = { emoji: null, y: calm ? -90 : hookRest(), goal: -90, gone: true };
      animate(2200);
      await wait(FALL + 20);
      sound.thud();
      sound.creak(strain);
      sagGoal = sagFor(strain);
      await wait(260);
    },

    async cross() {
      rollStart = performance.now();
      rolling = true;
      sagGoal = 2;
      animate(3200);
      sound.roll();
      await wait(2400);
    },

    async collapse() {
      sagGoal = 18;
      shake = calm ? 0 : 1.5;
      animate(8000);
      sound.creak(1);
      await wait(650);
      sound.crash();
      shake = calm ? 0 : 4;
      flash = calm ? 0 : 0.02;
      jumpSpeed = 75;
      if (!calm) slowUntil = performance.now() + 550;
      snap();
      await wait(2300);
    },

    // The bridge feels the weight as it's revealed. 1 is as heavy as the bridge can take.
    thump(amount) {
      if (!calm) shake = Math.max(shake, amount * 6);
      sagSpeed += amount * 90;
      jumpSpeed = amount * 90;
      burst(CART, deckY(CART), Math.round(amount * 24), [C.white, theme.ground[0]], 30 + amount * 60, 1.4);
      animate(1500);
    },

    // A nervous wobble while the meter creeps up to the limit.
    tremble() {
      if (!calm) shake = Math.max(shake, 1.2);
      animate(600);
    },

    // The weigh station turns the load away.
    reject() {
      verdict = 'fail';
      shake = calm ? 0 : 2;
      animate(1500);
    },

    celebrate(amount) {
      verdict = 'pass';
      const colours = [C.gold, C.red, C.white, C.foam, C.green];
      for (const x of [CART + ROLL - 38, CART + ROLL + 38]) burst(x, 46, Math.round(18 + amount * 50), colours, 115 + amount * 70);
      jumpSpeed = 65;
      animate(3000);
    },
  };
}
