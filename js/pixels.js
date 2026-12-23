// Pixel-art helpers: the colour palette, sprites made from emoji, and tiny digits.

// Everything in the scene is drawn from this one small palette.
export const C = {
  ink: '#0b1020', navy: '#16213e', night: '#1d3557', dusk: '#2f5d7c', teal: '#4f8a94', sage: '#8fb39a', sand: '#e8c98c', glow: '#f4a65e',
  white: '#fff6e0', cloud: '#c9d8d0', gold: '#ffc83d', amber: '#e08a2c', red: '#d8433b', rust: '#a63f34', brick: '#7a2f33', dark: '#4a2230',
  wood: '#b06a35', bark: '#6f3f28', green: '#5a9a4a', leaf: '#2f6b45', water: '#1f5f8f', deep: '#143f6b', foam: '#8fd3e0',
};

const SPRITE_COLOURS = [
  '#0b1020', '#2b2b3a', '#4a4a5c', '#74788a', '#a3a8b5', '#d0d4d8', '#fff6e0', '#ffffff',
  '#3a2018', '#5e3420', '#8a5230', '#b06a35', '#cf9050', '#e8bd80', '#f6dcb0', '#7a6a58',
  '#5a1a24', '#96242c', '#d8433b', '#f4746a', '#f7a8a0', '#e0608c', '#f4a8c4', '#7a3f7a',
  '#a04a14', '#e07a22', '#f4a83a', '#ffd23f', '#fff08a', '#8a6a10', '#c4982a', '#a89a78',
  '#1c4a30', '#2f7a3e', '#5aa84a', '#9ccc5a', '#d0e89a', '#4a5a2a', '#7a8a4a', '#3a8a7a',
  '#143f6b', '#1f6fb0', '#4aa0dc', '#8fd3f0', '#2a2a70', '#5a5ac0', '#9a90e0', '#b8c8dc',
].map((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));

function nearest(r, g, b) {
  let best = SPRITE_COLOURS[0], least = Infinity;
  for (const c of SPRITE_COLOURS) {
    const m = (r + c[0]) / 2;
    const dr = r - c[0], dg = g - c[1], db = b - c[2];
    const d = (2 + m / 256) * dr * dr + 4 * dg * dg + (2 + (255 - m) / 256) * db * db; // closer to how eyes see
    if (d < least) { least = d; best = c; }
  }
  return best;
}

export function canvasOf(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

const cache = new Map();

// Shrinks an emoji to `size` pixels, snaps it to the palette and gives it an outline.
export function sprite(emoji, size, outline = '#0b1020') {
  const key = `${emoji}${size}${outline}`;
  if (cache.has(key)) return cache.get(key);
  const BIG = 160;
  const source = canvasOf(BIG, BIG);
  const s = source.getContext('2d', { willReadFrequently: true });
  s.font = '112px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  s.textAlign = 'center';
  s.textBaseline = 'middle';
  s.fillText(emoji, BIG / 2, BIG / 2);
  const from = s.getImageData(0, 0, BIG, BIG).data;

  // Trim the empty space, so every object sits exactly on whatever is below it.
  let x0 = BIG, y0 = BIG, x1 = 0, y1 = 0;
  for (let y = 0; y < BIG; y++) for (let x = 0; x < BIG; x++) {
    if (from[(y * BIG + x) * 4 + 3] > 60) { x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
  }
  const out = canvasOf(size, size);
  if (x1 > x0) {
    const inner = size - 2; // room for the outline
    const cell = Math.max(x1 - x0, y1 - y0) / inner;
    const w = Math.max(1, Math.round((x1 - x0) / cell)), h = Math.max(1, Math.round((y1 - y0) / cell));
    const left = Math.floor((size - w) / 2), top = size - 1 - h;
    const c = out.getContext('2d');
    const image = c.createImageData(size, size);
    const edge = [1, 3, 5].map((i) => parseInt(outline.slice(i, i + 2), 16));
    const solid = new Uint8Array(size * size);
    for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let y = Math.floor(y0 + py * cell); y < Math.min(y1, y0 + (py + 1) * cell); y++) {
        for (let x = Math.floor(x0 + px * cell); x < Math.min(x1, x0 + (px + 1) * cell); x++) {
          const i = (y * BIG + x) * 4, alpha = from[i + 3];
          r += from[i] * alpha; g += from[i + 1] * alpha; b += from[i + 2] * alpha; a += alpha; n++;
        }
      }
      if (!n || a / n < 100) continue;
      const mid = (r + g + b) / (3 * a);
      const punch = (v) => Math.min(255, Math.max(0, (mid + (v / a - mid) * 1.2 - 128) * 1.12 + 128)); // small art needs stronger colour
      const at = (top + py) * size + left + px;
      solid[at] = 1;
      image.data.set([...nearest(punch(r), punch(g), punch(b)), 255], at * 4);
    }
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const at = y * size + x;
      if (solid[at]) continue;
      if ((x && solid[at - 1]) || (x < size - 1 && solid[at + 1]) || (y && solid[at - size]) || (y < size - 1 && solid[at + size])) image.data.set([...edge, 255], at * 4);
    }
    c.putImageData(image, 0, 0);
  }
  cache.set(key, out);
  return out;
}

// Art drawn by hand, one letter per pixel.
export function art(rows, colours) {
  const out = canvasOf(Math.max(...rows.map((r) => r.length)), rows.length);
  const c = out.getContext('2d');
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (!colours[ch]) return;
    c.fillStyle = colours[ch];
    c.fillRect(x, y, 1, 1);
  }));
  return out;
}
