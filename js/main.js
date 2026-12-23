// Connects the rules, the scene, storage and the page.

import { msUntilNextPuzzle, puzzleNumber, stagesForPuzzle } from './puzzle.js';
import { CROSS, LOAD, SKIP, currentObject, play, position, replay, score, strain } from './game.js';
import { dayTotal, readLink, shareText } from './challenge.js';
import { isMuted, loadAllAttempts, loadAttempt, saveAttempt, setMuted } from './storage.js';
import { personalStats } from './stats.js';
import { createBridge } from './bridge.js';
import { createSound } from './sound.js';
import { sprite } from './pixels.js';

const $ = (id) => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const buzz = (pattern) => navigator.vibrate?.(pattern); // phones that support it
const newId = () => Math.floor(Math.random() * 65536);
const outcome = (game) => ({ score: score(game), collapsed: game.status === 'collapsed' });
const verdict = ({ score, collapsed }) => (collapsed ? 'Broke' : score ? 'Crossed' : 'Too light');

function notify(text) {
  $('notice').textContent = text;
  $('notice').hidden = !text;
}

async function start() {
  const today = puzzleNumber();
  const link = readLink(location.search, today);
  const { number } = link;
  $('number').textContent = `#${number}`;

  const response = await fetch('objects.json');
  if (!response.ok) throw new Error(`objects.json: ${response.status}`);
  const allObjects = await response.json();
  const stages = stagesForPuzzle(number, allObjects);
  const most = stages.reduce((sum, s) => sum + s.limit, 0);

  const attempt = loadAttempt(number) ?? { moves: stages.map(() => ''), id: newId(), daily: number === today };
  const games = stages.map((stage, i) => replay(stage, attempt.moves[i]));
  const dayOver = () => games.every((g) => g.status !== 'playing');
  let at = dayOver() ? stages.length - 1 : games.findIndex((g) => g.status === 'playing'); // the stage being played
  const moves = () => games.map((g) => g.moves);
  const challenger = link.challenger?.id === attempt.id ? null : link.challenger; // ignore your own link
  if (link.problem) notify(link.problem);
  else if (challenger && !dayOver()) notify("▶ Beat your friend's hidden score!");

  const sound = createSound(isMuted());
  setUpSoundButton(sound);
  await document.fonts?.load('16px "Last Straw"').catch(() => {}); // avoid a flash of the wrong lettering
  const bridge = createBridge($('scene'), sound);

  let busy = false;

  // Show stage `at`, from the start or wherever a saved game left off.
  async function openStage() {
    const stage = stages[at];
    const game = games[at];
    const fresh = game.moves === '';
    busy = true;
    $('results').hidden = true;
    $('range').textContent = `${stage.minimum} to ${stage.limit} lb`;
    $('place').textContent = stage.theme.name;
    showMarks();
    bridge.stage(stage.theme, game.loaded.map((i) => stage.objects[i].emoji), strain(game), game.status, fresh);
    if (dayOver()) return showDay({ focus: false });

    $('call').hidden = true;
    $('meter').style.setProperty('--mark', stage.minimum / stage.limit);
    for (const id of ['skip', 'load']) $(id).disabled = false;
    $('play').classList.remove('done');
    $('play').hidden = false;
    nameObject();
    scrollTo(0, 0);
    if (fresh) {
      $('play').classList.add('title'); // the title card uses the panel first
      $('intro').replaceChildren(element('small', `Stage ${at + 1} of ${stages.length}`), element('b', stage.theme.name), element('span', `Load ${stage.minimum} to ${stage.limit} lb`));
      $('intro').hidden = false;
      sound.stage(at);
      await wait(calm ? 1200 : 1900);
      $('intro').hidden = true;
    }
    $('play').classList.remove('title');
    showObject();
    busy = false;
  }

  async function act(move) {
    let game = games[at];
    if (busy || game.status !== 'playing') return;
    // Another tab may have played on. One attempt means one shared game.
    const saved = loadAttempt(number)?.moves ?? stages.map(() => '');
    if (saved.join() !== moves().join()) return location.reload();
    busy = true;
    sound.wake();
    const object = currentObject(game);
    game = games[at] = play(game, move);
    saveAttempt(number, { ...attempt, moves: moves() }); // saved before the animation, so a refresh can't undo it
    const over = game.status !== 'playing';
    // Every turn looks the same until the weight is in, so nothing gives the ending away.
    $('play').classList.add('busy');

    const { weight } = object;
    if (move === LOAD) {
      await bridge.load(object.emoji, strain(game));
      await weigh(game, weight);
    } else {
      bridge.lift();
      if (move === SKIP) {
        sound.skip();
        call(`${weight} lb`, game.total + weight > game.limit ? 'Good call! Too heavy.' : 'It would have fit!', game.total + weight > game.limit ? 'good' : '');
        await wait(850);
      } else await wait(300);
    }
    if (over) await finish(game);
    else {
      nameObject();
      showObject();
      // A short pause stops a double tap from acting on the next object too.
      setTimeout(() => { busy = false; $('play').classList.remove('busy'); }, 250);
    }
  }

  // The big moment: the meter climbs by the object's weight, and the closer it gets
  // to the limit, the slower it goes.
  async function weigh(game, weight) {
    const { limit, minimum, total } = game;
    const before = total - weight;
    const slowFrom = Math.min(total, Math.max(before, limit * 0.88));
    const show = (value) => {
      showMeter(game, value);
      call(`+${value - before} lb`, '');
      sound.tick(value / limit);
    };
    if (!calm) {
      const quick = Math.min(14, slowFrom - before);
      for (let i = 1; i <= quick; i++) {
        show(Math.round(before + (slowFrom - before) * (1 - (1 - i / quick) ** 2)));
        await wait(36);
      }
      const top = Math.min(total, limit);
      const slow = Math.min(15, top - slowFrom);
      for (let i = 1; i <= slow; i++) {
        show(Math.round(slowFrom + ((top - slowFrom) * i) / slow));
        if (i % 4 === 1) { sound.heartbeat(); bridge.tremble(); buzz(10); }
        await wait(60 + 90 * (i / slow));
      }
      if (total > limit) await wait(450); // balanced on the edge...
    }
    showMeter(game, total);
    const left = limit - total;
    if (left < 0) return call(`+${weight} lb`, `${-left} lb too much!`, 'bad');
    bridge.thump(Math.min(1, weight / limit));
    buzz(15 + Math.round((60 * weight) / limit));
    if (!left) call(`+${weight} lb`, 'PERFECT!', 'good');
    else if (total < minimum) call(`+${weight} lb`, `${minimum - total} lb to go`);
    else {
      if (before < minimum) sound.zone();
      call(`+${weight} lb`, before < minimum ? 'Cross now, or risk more?' : `Phew! ${left} lb left`, 'good');
    }
    await wait(before < minimum && total >= minimum ? 1100 : 750);
  }

  async function finish(game) {
    for (const id of ['skip', 'load', 'cross']) $(id).disabled = true;
    $('play').classList.add('done');
    const shout = (text) => { $('shout').textContent = text; $('shout').hidden = !text; };
    if (game.status === 'collapsed') {
      shout('Uh oh…');
      setTimeout(() => { shout('CRACK!'); buzz([60, 40, 200]); }, 650);
      await bridge.collapse();
    } else {
      shout('Crossing…');
      await bridge.cross();
      if (game.status === 'light') {
        shout('Too light!');
        sound.fail();
        buzz([80, 60, 160]);
        bridge.reject();
      } else {
        shout('Made it!');
        sound.win();
        bridge.celebrate(game.total / game.limit);
      }
      await wait(1300);
    }
    shout('');
    showMarks();
    if (dayOver()) showDay({ focus: true }); else showStage();
  }

  // Big words over the scene for a moment.
  let callTimer = 0;
  function call(big, small, mood = '') {
    const el = $('call');
    el.className = `call ${mood}`;
    el.replaceChildren(element('b', big), element('span', small));
    el.hidden = false;
    clearTimeout(callTimer);
    callTimer = setTimeout(() => { el.hidden = true; }, 1300);
  }

  function showMeter(game, total) {
    const { limit, minimum } = game;
    $('count').textContent = total;
    $('fill').style.width = `${Math.min(100, (total / limit) * 100)}%`;
    $('meter').className = `meter ${total > limit ? 'over' : total >= minimum ? 'good' : ''}`;
    $('room').textContent = total > limit ? `${total - limit} lb over` : `${limit - total} lb of room`;
    // Crossing too light can only lose, so the button waits until it can win.
    $('cross').disabled = total < minimum;
    $('cross').textContent = total < minimum ? `${minimum - total} lb more to cross` : 'Cross ▶';
  }

  function nameObject() {
    const game = games[at];
    $('name').textContent = currentObject(game).name;
    $('progress').textContent = `${position(game) + 1}/${game.objects.length}`;
    showMeter(game, game.total);
  }
  const showObject = () => bridge.offer(currentObject(games[at]).emoji);

  // The three little boxes in the corner: crossed, lost, or still to play.
  function showMarks() {
    $('marks').replaceChildren(...games.map((g, i) => {
      const done = g.status !== 'playing';
      const box = element('i', done ? (score(g) ? '✓' : '✗') : i + 1, done ? (score(g) ? 'won' : 'lost') : i === at ? 'now' : '');
      return box;
    }));
  }

  function openResults(focus) {
    $('play').hidden = true;
    $('results').hidden = false;
    if (!focus) return;
    $('results').classList.remove('rise');
    void $('results').offsetWidth; // so the slide-in plays every time
    $('results').classList.add('rise');
    scrollTo(0, 0);
    $('headline').focus({ preventScroll: true });
  }

  // Between stages.
  function showStage() {
    const game = games[at];
    $('headline').textContent = headline(game);
    $('score').textContent = score(game);
    $('outof').textContent = `/ ${game.limit} lb`;
    $('detail').textContent = detail(game);
    $('days').hidden = $('versus').hidden = $('share').hidden = $('stats').hidden = $('next').hidden = true;
    $('go').hidden = false;
    $('go').textContent = `Stage ${at + 2}: ${stages[at + 1].theme.name} ▶`;
    $('lists').replaceChildren(element('h3', 'What everything weighed'), ...weights(game));
    openResults(true);
  }

  // After the last stage.
  function showDay({ focus }) {
    const result = { stages: games.map(outcome), id: attempt.id };
    const total = dayTotal(result);
    const crossed = result.stages.filter((s) => s.score).length;
    if (!link.problem) notify('');
    $('headline').textContent = ['No bridges crossed!', '1 of 3 bridges crossed', '2 of 3 bridges crossed!', 'All 3 bridges crossed!'][crossed];
    $('score').textContent = total;
    $('outof').textContent = `/ ${most} lb`;
    $('detail').textContent = `${stages[at].theme.name}: ${detail(games[at])}`;
    $('days').replaceChildren(...games.map((g, i) => {
      const li = element('li', undefined, score(g) ? 'won' : 'lost');
      const name = element('span', stages[i].theme.name);
      name.append(element('small', verdict(outcome(g))));
      li.append(element('i', score(g) ? '✓' : '✗'), name, element('b', `${g.total}/${g.limit}`));
      return li;
    }));
    $('days').hidden = $('share').hidden = $('next').hidden = false;
    $('go').hidden = true;
    if (challenger) showVersus(result, challenger, most);
    $('share').onclick = () => share(shareText(number, result, most, location.href));
    showStats(personalStats(loadAllAttempts(), allObjects, today));
    showNext(number);
    $('lists').replaceChildren(...games.flatMap((g, i) => [element('h3', `${i + 1}. ${stages[i].theme.name}`), ...weights(g)]));
    openResults(focus);
  }

  $('load').onclick = () => act(LOAD);
  $('skip').onclick = () => act(SKIP);
  $('cross').onclick = () => act(CROSS);
  $('go').onclick = () => { sound.wake(); at++; openStage(); };
  openStage();

  // A tab left open overnight picks up the new puzzle, unless a game is under way.
  document.addEventListener('visibilitychange', () => {
    const idle = dayOver() || moves().join('') === '';
    if (!document.hidden && number === today && puzzleNumber() !== today && idle) location.href = location.pathname;
  });
}

function headline(game) {
  if (game.status === 'collapsed') return 'Splash! It broke.';
  if (game.status === 'light') return 'Too light!';
  if (game.total === game.limit) return 'Perfect load!';
  if (game.total >= game.limit * 0.95) return 'So close to the edge!';
  if (game.total >= game.minimum + 10) return 'Nicely judged!';
  return 'Just heavy enough!';
}

function detail(game) {
  if (game.status === 'collapsed') return `${game.total} lb. That's ${game.total - game.limit} over.`;
  if (game.status === 'light') return `${game.total} lb. You needed ${game.minimum}.`;
  return game.total === game.limit ? 'Not a single pound to spare.' : `${game.limit - game.total} lb to spare.`;
}

function element(tag, text, className) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
}

function showVersus(you, friend, most) {
  const gap = dayTotal(you) - dayTotal(friend);
  const title = gap > 0 ? `You beat your friend by ${gap} lb!` : gap < 0 ? `Your friend wins by ${-gap} lb.`
    : dayTotal(you) ? "It's a tie!" : 'You both lost every bridge.';
  const row = (label, r) => {
    const div = element('div');
    const bar = element('i');
    bar.style.width = `${Math.min(100, (dayTotal(r) / most) * 100)}%`;
    div.append(element('span', label), bar, element('span', `${dayTotal(r)} lb`), element('small', r.stages.map(verdict).join(' · ')));
    return div;
  };
  $('versus').replaceChildren(element('b', title), row('You', you), row('Friend', friend));
  $('versus').hidden = false;
}

// A list of one stage's objects with their weights, and the total underneath.
function weights(game) {
  const list = element('ol');
  list.append(...game.objects.map((o, i) => {
    const loaded = game.loaded.includes(i);
    const straw = game.status === 'collapsed' && i === game.loaded.at(-1);
    const seen = i < game.moves.length && game.moves[i] !== CROSS;
    const li = element('li', undefined, straw ? 'straw' : loaded ? 'loaded' : '');
    const name = element('span', o.name);
    name.append(element('small', straw ? 'The last straw' : loaded ? 'Loaded' : seen ? 'Skipped' : 'Not reached'));
    const picture = sprite(o.emoji, 18).cloneNode(); // each row needs its own copy
    picture.getContext('2d').drawImage(sprite(o.emoji, 18), 0, 0);
    picture.ariaHidden = 'true';
    li.append(picture, name, element('b', `${o.weight} lb`));
    return li;
  }));
  const total = element('p', undefined, 'total');
  total.append(element('span', 'Total loaded'), element('b', `${game.total} lb`));
  return [list, total];
}

function showStats({ played, crossed, streak, best }) {
  $('stats').hidden = played === 0;
  $('stats').replaceChildren(...[['Days', played], ['Crossed', `${crossed}%`], ['Streak', streak], ['Best', `${best}/3`]].map(([label, value]) => {
    const div = element('div');
    div.append(element('dt', label), element('dd', value));
    return div;
  }));
}

function showNext(number) {
  if (number !== puzzleNumber()) {
    const a = element('a', "Play today's bridges");
    a.href = location.pathname;
    $('next').replaceChildren(a);
    return;
  }
  const minutes = Math.ceil(msUntilNextPuzzle() / 60_000);
  $('next').textContent = `New bridges in ${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  setTimeout(() => showNext(number), 30_000);
}

async function share(text) {
  const button = $('share');
  let copied = false;
  try {
    await navigator.clipboard.writeText(text);
    copied = true;
  } catch {
    // The clipboard API is blocked on plain http (such as testing over Wi-Fi).
    $('sharetext').value = text;
    $('sharetext').hidden = false;
    $('sharetext').select();
    copied = document.execCommand('copy');
    if (copied) $('sharetext').hidden = true;
  }
  button.textContent = copied ? 'Copied! Paste it to a friend' : 'Copy the text below';
  setTimeout(() => { button.textContent = 'Copy result and challenge link'; }, 2500);
}

function setUpSoundButton(sound) {
  const show = () => {
    $('sound').textContent = isMuted() ? '♪ OFF' : '♪ ON';
    $('sound').setAttribute('aria-pressed', String(!isMuted()));
  };
  $('sound').onclick = () => { setMuted(!isMuted()); sound.setMuted(isMuted()); show(); };
  show();
}

start().catch((error) => {
  console.error(error);
  notify("The bridges didn't load. Check your connection and refresh.");
});
