// Efeitos sonoros sintetizados na hora (nenhum arquivo de áudio).
let ctx, on = localStorage.getItem('som') !== '0';
const ac = () => {
  ctx ||= new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
};
function tone(freq, at, dur, { type = 'triangle', vol = .16, to } = {}) {
  const c = ac(), t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur);
}
function noise(at, dur, vol, freq) {
  const c = ac(), t = c.currentTime + at, n = Math.ceil(c.sampleRate * dur);
  const buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = buf; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
  s.connect(f).connect(g).connect(c.destination); s.start(t);
}
const SOUNDS = {
  flip: () => noise(0, .07, .3, 1400),
  turn: () => { tone(660, 0, .18); tone(880, .12, .3); },
  answer: () => tone(520, 0, .1, { vol: .08 }),
  ask: () => { tone(420, 0, .1, { vol: .1 }); tone(630, .08, .16, { vol: .1 }); },
  drum: () => { for (let i = 0; i < 52; i++) noise(i * .05, .08, .1 + i * .007, 500 + i * 12); },
  win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => { tone(f, i * .13, .35); tone(f / 2, i * .13, .3, { type: 'square', vol: .04 }); }),
  inflate: () => tone(120, 0, .9, { type: 'sawtooth', vol: .07, to: 700 }),
  pop: () => { noise(0, .35, .9, 2600); tone(200, 0, .3, { vol: .3, to: 40 }); [392, 370, 330, 262].forEach((f, i) => tone(f, .5 + i * .22, .3, { type: 'sawtooth', vol: .05 })); },
  join: () => { tone(440, 0, .12, { vol: .1 }); tone(587, .09, .2, { vol: .1 }); },
  leave: () => { tone(440, 0, .12, { vol: .08 }); tone(330, .09, .2, { vol: .08 }); },
  deal: () => { for (let i = 0; i < 12; i++) noise(.3 + i * .06, .05, .14, 1800); },
  bonk: () => tone(320, 0, .14, { vol: .2, to: 110 }),
};
export const play = (name) => { if (on) try { SOUNDS[name](); } catch { /* sem áudio */ } };
export const soundOn = () => on;
export const toggleSound = () => { on = !on; localStorage.setItem('som', on ? '1' : '0'); return on; };
