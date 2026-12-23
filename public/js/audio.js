// เสียงทั้งหมดสังเคราะห์ด้วย Web Audio ไม่มีไฟล์เสียง
let ac, master, amb, noise, ambOn = false;
const LOUD = { fx: .6, amb: .28 }; // ความดังรวมเมื่อเลื่อนสุด
const cfg = { fx: .8, amb: .35 };
try { Object.assign(cfg, JSON.parse(localStorage.getItem('cafe.sound') || '{}')); } catch {}

export function unlock() {
  if (!ac) {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ac = new A(); master = ac.createGain(); amb = ac.createGain();
    const lim = ac.createDynamicsCompressor(); master.connect(lim); amb.connect(lim); lim.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    master.gain.value = cfg.fx * LOUD.fx; amb.gain.value = cfg.amb * LOUD.amb;
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  if (!ambOn && cfg.amb > 0) ambience();
}
export const levels = () => ({ ...cfg });
export function setLevel(k, v) {
  cfg[k] = v; try { localStorage.setItem('cafe.sound', JSON.stringify(cfg)); } catch {}
  if (!ac) return; const t = ac.currentTime; if (k === 'fx') master.gain.setTargetAtTime(v * LOUD.fx, t, .02); else { amb.gain.setTargetAtTime(v * LOUD.amb, t, .1); if (v > 0 && !ambOn) ambience(); }
}
function hiss(t, { f = 1800, q = 1, d = .05, v = .4, type = 'bandpass', f2, out = master, a = .002 }) {
  const s = ac.createBufferSource(); s.buffer = noise; const b = ac.createBiquadFilter(); b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d);
  const g = ac.createGain(); g.gain.setValueAtTime(0, t); v *= 2.6; g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(b).connect(g).connect(out); s.start(t, Math.random() * 1.5); s.stop(t + d + .02);
}
function tone(t, f, { d = .3, v = .2, type = 'sine', f2, a = .004, out = master }) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0006, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .03);
}
const bell = (t, f, v = .16, d = .9) => { tone(t, f, { d, v }); tone(t, f * 2.76, { d: d * .4, v: v * .28 }); tone(t, f * 5.4, { d: d * .16, v: v * .12 }); };
const clack = (t, p = 1, v = 1) => { hiss(t, { f: 2600 * p, q: 1.6, d: .035, v: .55 * v }); hiss(t, { f: 900 * p, q: 3, d: .06, v: .5 * v }); tone(t, 330 * p, { d: .07, v: .22 * v, f2: 190 * p, type: 'triangle' }); };
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1567.98];
const R = (a, b) => a + Math.random() * (b - a);

const FX = {
  pick: t => { hiss(t, { f: 3400, q: 2, d: .03, v: .25 }); tone(t, 520, { d: .05, v: .16, type: 'triangle' }); },
  place: t => clack(t, R(.92, 1.12)),
  rack: t => clack(t, R(1.2, 1.4), .55),
  slide: t => hiss(t, { f: 1500, f2: 3200, q: .8, d: .13, v: .14, a: .03 }),
  shuffle: t => { for (let i = 0; i < 9; i++) clack(t + i * .045 + R(0, .02), R(1, 1.6), .32); },
  bag: t => { hiss(t, { f: 700, f2: 1700, q: .7, d: .26, v: .3, a: .07 }); for (let i = 0; i < 7; i++) clack(t + .04 + i * .035 + R(0, .02), R(1.2, 1.9), .2); },
  tap: t => { hiss(t, { f: 2200, q: 3, d: .02, v: .2 }); tone(t, 700, { d: .04, v: .12 }); },
  step: (t, n = 0) => bell(t, SCALE[Math.min(n, 8)], .12, .5),
  score: (t, n = 10) => { const k = Math.min(7, 2 + (n / 9 | 0)); for (let i = 0; i < k; i++) bell(t + i * .07, SCALE[i + (n > 40 ? 1 : 0)], .13); },
  bad: t => { tone(t, 196, { d: .16, v: .22, type: 'triangle', f2: 150 }); tone(t + .13, 147, { d: .28, v: .24, type: 'triangle', f2: 104 }); },
  turn: t => { bell(t, 783.99, .14); bell(t + .13, 1174.66, .13, 1.2); },
  tick: t => { hiss(t, { f: 4200, q: 6, d: .015, v: .4 }); tone(t, 1250, { d: .035, v: .16 }); },
  press: t => { hiss(t, { f: 1200, q: 2, d: .03, v: .5 }); tone(t, 150, { d: .07, v: .3, f2: 80 }); },
  swap: t => { FX.bag(t); FX.shuffle(t + .3); },
  challenge: t => { [220, 277.2, 330, 440].forEach((f, i) => tone(t + i * .09, f, { d: .35, v: .11, type: 'sawtooth' })); hiss(t, { f: 300, f2: 3000, q: 1, d: .5, v: .15, a: .3 }); },
  bingo: t => { [0, 2, 4, 5, 4, 5, 7, 8].forEach((n, i) => { bell(t + i * .1, SCALE[n], .16, .9); tone(t + i * .1, SCALE[n] / 2, { d: .2, v: .06, type: 'triangle' }); }); [261.6, 329.6, 392, 523.3].forEach(f => tone(t + .85, f, { d: 1.6, v: .09, type: 'triangle', a: .02 })); hiss(t + .85, { f: 6000, q: .5, d: 1.1, v: .1, a: .02 }); },
  win: t => { [[0, 392], [.14, 523.3], [.28, 659.3], [.42, 784], [.7, 659.3], [.84, 1046.5]].forEach(([d, f]) => { bell(t + d, f, .17, 1.1); tone(t + d, f / 2, { d: .3, v: .08, type: 'triangle' }); }); hiss(t + .84, { f: 5000, q: .4, d: 1.8, v: .09, a: .05 }); for (let i = 0; i < 22; i++) hiss(t + 1 + i * .06 + R(0, .05), { f: R(900, 2200), q: 1, d: .04, v: .1 }); },
  lose: t => [392, 349.2, 311.1, 261.6].forEach((f, i) => tone(t + i * .24, f, { d: .5, v: .13, type: 'triangle', a: .02 })),
  chat: t => { tone(t, 880, { d: .07, v: .1 }); tone(t + .07, 1174, { d: .1, v: .1 }); },
  vote: t => { tone(t, 587, { d: .14, v: .12, type: 'triangle' }); tone(t + .16, 587, { d: .14, v: .12, type: 'triangle' }); tone(t + .32, 784, { d: .3, v: .13, type: 'triangle' }); },
  join: t => { tone(t, 523, { d: .12, v: .1, type: 'triangle' }); tone(t + .1, 784, { d: .2, v: .1, type: 'triangle' }); },
};
export const NAMES = Object.keys(FX);
export function play(name, arg) { if (!ac || ac.state !== 'running' || !cfg.fx) return; try { FX[name](ac.currentTime + .005, arg); } catch (e) { console.error('เสียง', name, e); } }

let scene = 'cafe', nodes = [], gen = 0;
export function setScene(k) { if (scene === k) return; scene = k; if (ambOn) { stopAmb(); ambience(); } }
function stopAmb() { gen++; ambOn = false; for (const n of nodes) try { n.stop(); } catch {} nodes = []; }
function ambience() { // เสียงบรรยากาศตามธีม สังเคราะห์ทั้งหมด
  ambOn = true; const t = ac.currentTime, id = gen, bed = (f, q, v, rate, type = 'bandpass', depth = .5) => {
    const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain();
    s.buffer = noise; s.loop = true; s.playbackRate.value = .7 + rate % .3; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = v; l.frequency.value = rate; lg.gain.value = v * depth; l.connect(lg).connect(g.gain); s.connect(b).connect(g).connect(amb); s.start(t); l.start(t); nodes.push(s, l); };
  const every = (a, b, f) => { const go = () => { if (id !== gen) return; if (cfg.amb > 0 && ac.state === 'running' && !document.hidden) f(ac.currentTime); setTimeout(go, R(a, b)); }; setTimeout(go, R(1500, 3000)); };
  const clink = n => { const f = R(2100, 3600); for (let i = 0; i < R(1, 4); i++) tone(n + i * R(.09, .2), f * R(.97, 1.03), { d: .22, v: R(.02, .07), out: amb }); };
  if (scene === 'rain') { bed(5200, .4, .16, .09, 'highpass', .25); bed(900, .5, .2, .05, 'bandpass', .3); every(90, 420, n => hiss(n, { f: R(1800, 5200), q: 5, d: .03, v: R(.02, .07), out: amb })); every(16000, 38000, n => hiss(n, { f: 130, f2: 60, q: .6, d: 3.2, v: .42, a: .5, type: 'lowpass', out: amb })); }
  else if (scene === 'sea') { bed(520, .5, .3, .11, 'lowpass', .85); bed(2600, .4, .12, .083, 'bandpass', .95); every(6000, 17000, n => { for (let i = 0; i < 3; i++) tone(n + i * .22, R(1500, 1800), { d: .18, v: .035, f2: 1150, out: amb }); }); }
  else if (scene === 'library') { bed(180, .6, .09, .05); every(1000, 1000, n => hiss(n, { f: 2400, q: 8, d: .015, v: .05, out: amb })); every(9000, 22000, n => { hiss(n, { f: 2600, f2: 5200, q: .7, d: .3, v: .1, a: .1, out: amb }); }); }
  else { bed(260, .8, .2, .13); bed(520, 1.2, .1, .21); bed(130, .6, .2, .07); every(3500, 11000, clink); }
}
// ---------- อ่านออกเสียงคำ ----------
let voice = null; const synth = window.speechSynthesis;
export const canSpeak = !!synth && 'SpeechSynthesisUtterance' in window;
const pickVoice = () => { const v = synth.getVoices().filter(v => /^en/i.test(v.lang)); voice = v.find(x => /en[-_]US/i.test(x.lang) && /google|samantha|natural|aria|jenny/i.test(x.name)) || v.find(x => /en[-_]US/i.test(x.lang)) || v[0] || null; };
if (canSpeak) { try { pickVoice(); synth.addEventListener?.('voiceschanged', pickVoice); } catch {} }
export function speak(w) { if (!canSpeak) return false; try { synth.cancel(); const u = new SpeechSynthesisUtterance(w.toLowerCase()); u.lang = 'en-US'; if (voice) u.voice = voice; u.rate = .82; u.volume = Math.min(1, .35 + cfg.fx * .65); synth.speak(u); return true; } catch { return false; } }
document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); });
