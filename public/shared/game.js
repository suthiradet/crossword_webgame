// ลำดับการเล่นหนึ่งเกม: จั่ว วาง แลก ผ่าน ชาเลนจ์ จบเกม
import { RACK, CELLS, evaluate, newBag, shuffle, suggest, value, without } from './engine.js';

const START = Date.now;
// จังหวะโชว์คำ (มิลลิวินาที): เบี้ยลงทีละตัว แล้วค้างให้อ่านคำแปล นาฬิกาของคนถัดไปเริ่มหลังโชว์จบ
export const PACE = { tile: 430, fly: 820, hold: 2300, bingo: 700 };
export const showMs = ev => ev?.t === 'play' ? ev.tiles.length * PACE.tile + PACE.hold + (ev.bingo ? PACE.bingo : 0) : 0;

export class Game {
  // opts: { team:ทีม 2 ต่อ 2 (ที่นั่งเลขคู่/เลขคี่), mode:'auto'|'challenge', clock:วินาทีต่อคน (0=ไม่จับเวลา), hints:จำนวนตัวช่วยต่อคน }
  constructor(players, opts, dicts, { rng = Math.random, now = START } = {}) {
    this.opts = { mode: 'auto', clock: 0, hints: 3, team: false, ...opts }; if (players.length !== 4) this.opts.team = false;
    Object.defineProperties(this, { dicts: { value: dicts }, rng: { value: rng }, now: { value: now } });
    this.bag = newBag(rng);
    this.board = new Array(CELLS).fill(null);
    this.players = players.map(p => ({ name: p.name, bot: p.bot | 0, score: 0, rack: [], used: 0, hints: this.opts.hints, left: false, char: p.char | 0, best: null, bingos: 0 }));
    // จับเบี้ยหาผู้เริ่ม: ใกล้ A ที่สุดเริ่มก่อน เบี้ยว่างมาก่อน A
    const rank = l => l === '?' ? 0 : l.charCodeAt(0);
    let ds; do { shuffle(this.bag, rng); ds = this.players.map((_, i) => this.bag[i]); }
    while (ds.filter(l => rank(l) === Math.min(...ds.map(rank))).length > 1);
    this.draws = ds;
    this.turn = ds.findIndex(l => rank(l) === Math.min(...ds.map(rank)));
    shuffle(this.bag, rng);
    for (const p of this.players) this.#draw(p);
    this.seq = 1; this.scoreless = 0; this.last = null; this.final = false; this.over = null; this.log = []; this.hist = [];
    this.since = now();
  }
  static restore(o, dicts) {
    const g = new Game(o.players, o.opts, dicts);
    Object.assign(g, o); g.since = Date.now(); return g;
  }
  pause() { this.#tick(); return JSON.parse(JSON.stringify(this)); }

  #draw(p) { const got = []; while (p.rack.length < RACK && this.bag.length) { const l = this.bag.pop(); p.rack.push(l); got.push(l); } return got; }
  #tick() { const t = this.now(); if (!this.over) this.players[this.turn].used += Math.max(0, t - this.since); this.since = Math.max(t, this.since); }
  #next() { do this.turn = (this.turn + 1) % this.players.length; while (!this.#can(this.turn)); }
  #can(i) { const p = this.players[i]; return !p.left && !p.timeup; }
  team(i) { return this.opts.team ? i % 2 : i; }
  get sides() { return new Set(this.players.flatMap((p, i) => p.left ? [] : [this.team(i)])).size; }
  get active() { return this.players.filter((_, i) => this.#can(i)).length; } // คนที่ยังลงคำได้: ยังไม่ออกและยังมีเวลา
  #emit(ev) { ev.seq = ++this.seq; this.log.push(ev); return { ok: true, ev }; }
  #guard(pi) { return this.over ? 'over' : pi !== this.turn ? 'turn' : null; }
  #stall(ev) {
    if (!this.over && ++this.scoreless >= 3 * this.active) this.#finish('stall');
    return this.#emit(ev);
  }

  play(pi, tiles) {
    const err = this.#guard(pi) || (this.final ? 'final' : null); if (err) return { ok: false, err };
    const p = this.players[pi];
    if (!Array.isArray(tiles)) return { ok: false, err: 'bad' };
    tiles = tiles.slice(0, 8).map(t => ({ i: t?.i, l: String(t?.l), b: !!t?.b }));
    const e = evaluate(this.board, tiles, this.opts.mode === 'auto' ? this.dicts.full : null);
    if (!e.ok) return { ok: false, err: e.err, bad: e.bad };
    const rest = without(p.rack, tiles); if (!rest) return { ok: false, err: 'rack' };
    this.#tick();
    const before = p.rack; p.rack = rest; this.hist.push({ seq: this.seq + 1, pi, rack: before.slice() });
    for (const t of tiles) this.board[t.i] = { l: t.l, b: t.b };
    p.score += e.score; if (e.bingo) p.bingos++;
    const top = { w: e.words[0].w, s: e.score }; const prevBest = p.best;
    if (!p.best || e.score > p.best.s) p.best = top;
    const drawn = this.#draw(p);
    this.scoreless = 0;
    const words = e.words.map(w => ({ w: w.w, s: w.score }));
    this.last = { pi, tiles, before, drawn, score: e.score, words: words.map(w => w.w), prevBest, bingo: e.bingo };
    const ev = { t: 'play', pi, tiles, words, score: e.score, bingo: e.bingo, drew: drawn.length };
    this.#next();
    if (!p.rack.length) { if (this.opts.mode === 'auto' || this.turn === pi) this.#finish('out', pi); else this.final = true; }
    this.since += showMs(ev);
    return this.#emit(ev);
  }
  challenge(pi) {
    const err = this.#guard(pi); if (err) return { ok: false, err };
    const L = this.last;
    if (this.opts.mode !== 'challenge' || !L || this.team(L.pi) === this.team(pi)) return { ok: false, err: 'nochallenge' };
    this.#tick();
    const bad = L.words.filter(w => !this.dicts.full.has(w)), who = this.players[L.pi];
    this.last = null;
    if (bad.length) {
      for (const t of L.tiles) this.board[t.i] = null;
      who.rack = L.before; who.score -= L.score; who.best = L.prevBest; if (L.bingo) who.bingos--;
      this.bag.push(...L.drawn); shuffle(this.bag, this.rng);
      this.final = false;
      return this.#stall({ t: 'challenge', pi, target: L.pi, won: true, bad, tiles: L.tiles, score: -L.score });
    }
    if (this.final) { this.#finish('out', L.pi); return this.#emit({ t: 'challenge', pi, target: L.pi, won: false, bad }); }
    this.#next();
    return this.#stall({ t: 'challenge', pi, target: L.pi, won: false, bad });
  }
  accept(pi) {
    const err = this.#guard(pi) || (this.final ? null : 'bad'); if (err) return { ok: false, err };
    this.#tick(); this.#finish('out', this.last.pi);
    return this.#emit({ t: 'accept', pi });
  }
  exchange(pi, letters) {
    const err = this.#guard(pi) || (this.final ? 'final' : null); if (err) return { ok: false, err };
    if (this.bag.length < RACK) return { ok: false, err: 'bag' };
    if (!Array.isArray(letters) || !letters.length || letters.length > RACK) return { ok: false, err: 'pick' };
    const p = this.players[pi], rest = without(p.rack, letters.map(l => ({ l: String(l), b: l === '?' })));
    if (!rest) return { ok: false, err: 'rack' };
    this.#tick(); this.hist.push({ seq: this.seq + 1, pi, rack: p.rack.slice() });
    p.rack = rest; this.#draw(p); this.bag.push(...letters); shuffle(this.bag, this.rng);
    this.last = null; this.#next();
    return this.#stall({ t: 'exchange', pi, n: letters.length });
  }
  pass(pi, auto = false) {
    const err = this.#guard(pi); if (err) return { ok: false, err };
    if (this.final) return this.accept(pi);
    this.#tick(); this.hist.push({ seq: this.seq + 1, pi, rack: this.players[pi].rack.slice() }); this.last = null; this.#next();
    return this.#stall({ t: 'pass', pi, auto });
  }
  leave(pi) {
    const p = this.players[pi]; if (this.over || !p || p.left) return { ok: false, err: 'over' };
    this.#tick();
    if (this.final) { p.left = true; this.#finish('out', this.last.pi); return this.#emit({ t: 'leave', pi }); }
    p.left = true; this.bag.push(...p.rack); p.rack = []; shuffle(this.bag, this.rng);
    if (this.last?.pi === pi) this.last = null;
    if (this.sides < 2) this.#finish('left');
    else if (!this.active) this.#finish('time');
    else if (this.turn === pi) { this.last = null; this.#next(); }
    return this.#emit({ t: 'leave', pi });
  }
  // หมดเวลา: คนนั้นหยุดเล่นจนจบเกม คนที่ยังมีเวลาเล่นต่อ เมื่อทุกคนหมดเวลา จบและนับคะแนนทันที
  timeout() {
    if (this.over || this.overtime() < 0) return { ok: false, err: 'time' };
    const pi = this.turn, p = this.players[pi]; this.#tick(); p.used = this.opts.clock * 1000; p.timeup = true;
    if (this.final) this.#finish('out', this.last.pi);
    else { this.last = null; if (this.active) this.#next(); else this.#finish('time'); }
    return this.#emit({ t: 'time', pi });
  }
  // ทุกคนตกลงจบก่อน: นับคะแนนตามที่ทำได้ ไม่หักเบี้ยที่เหลือ
  end(pi) {
    if (this.over) return { ok: false, err: 'over' };
    this.#tick(); this.#finish('agreed'); return this.#emit({ t: 'end', pi });
  }
  hint(pi) {
    const err = this.#guard(pi); if (err) return { ok: false, err };
    const p = this.players[pi]; if (p.hints < 1) return { ok: false, err: 'nohint' };
    const moves = suggest(this.board, p.rack, this.dicts).map(m => ({ tiles: m.tiles, w: m.words[0].w, score: m.score }));
    p.hints--; return { ok: true, moves, left: p.hints };
  }
  #finish(reason, out = -1) {
    const sum = r => r.reduce((s, l) => s + value(l), 0);
    const rows = this.players.map(p => ({ before: p.score, rack: p.rack.slice(), minus: p.left || reason === 'agreed' || reason === 'time' ? 0 : sum(p.rack), plus: 0 }));
    if (out >= 0) rows[out].plus = rows.reduce((s, r, i) => this.team(i) === this.team(out) ? s : s + r.minus, 0);
    rows.forEach((r, i) => {
      const p = this.players[i];
      p.score += r.plus - r.minus; r.total = p.score;
    });
    const total = this.players.map((_, i) => this.players.reduce((s, q, k) => this.team(k) === this.team(i) ? s + q.score : s, 0));
    const here = this.players.map((_, i) => this.players.some((q, k) => !q.left && this.team(k) === this.team(i)));
    const top = Math.max(...total.filter((_, i) => here[i]));
    this.final = false;
    this.over = { reason, out, rows, winners: this.players.flatMap((_, i) => here[i] && total[i] === top ? [i] : []) };
  }
  overtime(pi = this.turn) { // ติดลบ = ยังมีเวลาเหลือ
    if (!this.opts.clock || this.over) return -Infinity;
    return this.players[pi].used + (pi === this.turn ? Math.max(0, this.now() - this.since) : 0) - this.opts.clock * 1000;
  }
  // สิ่งที่ผู้เล่นคนหนึ่งมองเห็นได้ (ไม่มีเบี้ยของคนอื่น และไม่มีเบี้ยในถุง)
  view(pi) {
    const run = this.over ? 0 : Math.max(0, this.now() - this.since);
    return {
      seq: this.seq, me: pi, opts: this.opts, turn: this.turn, bag: this.bag.length, final: this.final, over: this.over, draws: this.draws,
      board: this.board.map(t => !t ? '.' : t.b ? t.l.toLowerCase() : t.l).join(''),
      rack: this.players[pi]?.rack.slice() ?? [],
      can: this.opts.mode === 'challenge' && !this.over && !!this.last && this.team(this.last.pi) !== this.team(pi) && this.turn === pi,
      mate: this.opts.team && !this.over ? (m => this.players[m]?.left ? null : { i: m, rack: this.players[m].rack.slice() })((pi + 2) % 4) : null,
      players: this.players.map((p, i) => ({ name: p.name, bot: p.bot, char: p.char, team: this.team(i), score: p.score, n: p.rack.length, left: p.left, timeup: !!p.timeup, hints: p.hints, best: p.best, bingos: p.bingos, used: p.used + (i === this.turn ? run : 0) })),
      log: this.over ? this.log : this.log.slice(-60), hist: this.over ? this.hist : undefined, // เบี้ยย้อนหลังเปิดเผยเมื่อจบเกมแล้วเท่านั้น
    };
  }
}
