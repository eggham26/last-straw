// Chiptune sounds made on the spot, so there are no audio files to load.
// Like old consoles: square waves that jump between notes, and crunchy noise.

export function createSound(muted) {
  let ctx = null;
  let noise = null;
  let out = null;

  function ready() {
    if (muted) return false;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return false;
    if (!ctx) {
      ctx = new Audio();
      build(ctx);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    return true;
  }

  function build(context) {
    out = context.createBiquadFilter(); // takes the harsh edge off square waves
    out.type = 'lowpass';
    out.frequency.value = 6500;
    out.connect(context.destination);
    noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = noise.getChannelData(0);
    // Holding each random value for a few samples gives the 8-bit crunch.
    for (let i = 0, v = 0; i < data.length; i++) { if (i % 6 === 0) v = Math.random() < 0.5 ? -1 : 1; data[i] = v; }
  }

  function envelope(volume, start, length) {
    const gain = ctx.createGain();
    // The volume falls in steps too.
    for (let i = 0; i < 8; i++) gain.gain.setValueAtTime(volume * (1 - i / 8), start + (length * i) / 8);
    gain.gain.setValueAtTime(0, start + length);
    gain.connect(out);
    return gain;
  }

  // Plays a quick run of notes on one voice.
  function notes(list, each, volume, delay = 0, type = 'square') {
    const start = ctx.currentTime + 0.005 + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    list.forEach((f, i) => osc.frequency.setValueAtTime(f, start + i * each));
    const length = list.length * each;
    osc.connect(envelope(volume, start, length));
    osc.start(start);
    osc.stop(start + length);
  }

  function crunch(rate, volume, delay, length) {
    const start = ctx.currentTime + 0.005 + delay;
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    source.playbackRate.value = rate;
    source.connect(envelope(volume, start, length));
    source.start(start);
    source.stop(start + length);
  }

  const play = (fn) => (...args) => { if (ready()) fn(...args); };

  return {
    wake: play(() => {}), // call inside a tap, so phones allow sound
    setMuted(value) { muted = value; },
    // Before the first tap browsers won't play anything, so don't queue it up.
    blip() { if (!muted && ctx?.state === 'running') notes([330, 440], 0.045, 0.05); },
    skip: play(() => notes([440, 370, 294, 220], 0.04, 0.06)),
    thud: play(() => { notes([165, 110, 82, 55], 0.035, 0.3, 0, 'triangle'); crunch(0.35, 0.09, 0, 0.09); }),
    creak: play((strain) => {
      for (let i = 0; i < 3; i++) {
        const pitch = 82 + Math.random() * 30;
        notes([pitch, pitch * 1.12, pitch * 1.26, pitch * 1.12], 0.03, 0.06 + strain * 0.09, 0.1 + i * 0.15);
      }
    }),
    roll: play(() => { for (let i = 0; i < 9; i++) notes(i % 2 ? [131, 98] : [165, 123], 0.05, 0.07, i * 0.23); }),
    // The meter climbing: the fuller it is, the higher the note.
    tick: play((full) => notes([220 * 2 ** (full * 2)], 0.03, 0.07)),
    heartbeat: play(() => { notes([70, 55], 0.05, 0.34, 0, 'triangle'); notes([62, 48], 0.05, 0.26, 0.16, 'triangle'); }),
    zone: play(() => notes([659, 784, 988, 1319], 0.06, 0.08)),
    win: play(() => {
      [523, 659, 784, 1047, 784, 1047].forEach((f, i) => notes([f], i === 5 ? 0.45 : 0.1, 0.09, i * 0.1));
      [131, 165, 196, 262].forEach((f, i) => notes([f], 0.14, 0.2, i * 0.15, 'triangle'));
    }),
    stage(n) { if (!muted && ctx?.state === 'running') [262, 330, 392, 523].forEach((f, i) => notes([f * 2 ** (n / 6)], 0.09, 0.07, i * 0.1)); },
    fail: play(() => { notes([196, 185, 175, 165], 0.13, 0.11); notes([98, 92, 87, 82, 78, 73], 0.13, 0.24, 0, 'triangle'); }),
    crash: play(() => {
      crunch(0.9, 0.22, 0, 0.4);
      notes([440, 392, 349, 311, 277, 247, 220, 196, 165, 131, 98, 65], 0.055, 0.11);
      crunch(0.3, 0.2, 0.6, 1);
    }),
  };
}
