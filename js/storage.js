// Saved attempts and settings. Falls back to memory if the browser won't let us
// read or write localStorage, so the game still plays.

const KEY = 'last-straw:v4';
let memory = {};
let blocked = false;

function read() {
  if (blocked) return memory;
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    return data && typeof data === 'object' ? data : {};
  } catch (error) {
    if (error instanceof SyntaxError) return {}; // damaged save: start fresh
    blocked = true;
    return memory;
  }
}

function write(data) {
  memory = data;
  if (blocked) return;
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { blocked = true; }
}

const valid = (a) => Array.isArray(a?.moves) && a.moves.length === 3 && a.moves.every((m) => typeof m === 'string' && /^[LSX]{0,10}$/.test(m));

// An attempt is { moves: [three move strings], id, daily }. `daily` means it was started on its own day.
export function loadAttempt(number) {
  const saved = read().attempts?.[number];
  return valid(saved) ? saved : null;
}

export function loadAllAttempts() {
  return Object.fromEntries(Object.entries(read().attempts ?? {}).filter(([, a]) => valid(a)));
}

export function saveAttempt(number, attempt) {
  const data = read();
  write({ ...data, attempts: { ...data.attempts, [number]: attempt } });
}

export const isMuted = () => read().muted === true;
export const setMuted = (muted) => write({ ...read(), muted });
