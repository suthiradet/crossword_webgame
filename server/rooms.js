// ห้องเล่นออนไลน์: เซิร์ฟเวอร์เป็นผู้ตัดสินทุกตา ผู้เล่นแต่ละคนได้รับเฉพาะข้อมูลที่ควรเห็น
import { randomBytes, randomInt } from 'node:crypto';
import { botAct } from '../public/shared/bot.js';
import { Game, OVER_FORFEIT, showMs } from '../public/shared/game.js';
import { BOT_NAMES, CHATS, cleanName, cleanOpts } from '../public/shared/options.js';

const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const TIMES = { show: true, botMin: 1400, botMax: 3200, awayPass: 45e3, emptyRoom: 10 * 60e3, idleRoom: 60 * 60e3 };
const MAX_ROOMS = 500, SEATS = 4;

export class Lobby {
  constructor(dicts, times = {}) {
    this.dicts = dicts; this.times = { ...TIMES, ...times }; this.rooms = new Map();
    this.timer = setInterval(() => this.sweep(), 1000); this.timer.unref?.();
  }
  close() { clearInterval(this.timer); for (const r of this.rooms.values()) clearTimeout(r.botTimer); }

  handle(c, m) { // c = {send, name, token, room}
    if (!m || typeof m !== 'object') return;
    const fn = this['on_' + m.t]; if (typeof fn !== 'function' || !Object.hasOwn(Lobby.prototype, 'on_' + m.t)) return;
    if (m.t !== 'hello' && !c.token) return;
    fn.call(this, c, m);
  }
  err(c, err, more) { c.send({ t: 'err', err, ...more }); }

  on_hello(c, m) {
    c.name = cleanName(m.name);
    c.token = /^[a-f0-9]{32}$/.test(m.token) ? m.token : randomBytes(16).toString('hex');
    c.send({ t: 'welcome', token: c.token });
    for (const r of this.rooms.values()) { // กลับเข้าที่นั่งเดิมเมื่อหลุด
      const s = r.seats.find(s => s.token === c.token && !s.gone);
      if (s && (!m.room || m.room === r.code)) return this.attach(r, s, c);
    }
    if (m.room) this.on_join(c, { code: m.room });
  }
  on_name(c, m) { c.name = cleanName(m.name); }
  on_create(c, m) {
    if (this.rooms.size >= MAX_ROOMS) return this.err(c, 'full');
    this.on_leave(c);
    let code; do code = Array.from({ length: 5 }, () => ABC[randomInt(ABC.length)]).join(''); while (this.rooms.has(code));
    const r = { code, opts: cleanOpts(m.opts), pub: !!m.pub, size: m.pub ? 2 : SEATS, seats: [], game: null, host: 0, touched: Date.now(), quick: !!m.quick };
    this.rooms.set(code, r); this.sit(r, c);
  }
  on_join(c, m) {
    const r = this.rooms.get(String(m.code || '').toUpperCase().trim());
    if (!r) return this.err(c, 'noroom');
    if (c.room === r) return this.sync(r);
    const mine = r.seats.find(s => s.token === c.token && !s.gone); if (mine) return this.attach(r, mine, c);
    if (r.game) return this.err(c, 'started');
    if (r.seats.length >= r.size) return this.err(c, 'roomfull');
    this.on_leave(c); this.sit(r, c);
  }
  on_quick(c) {
    for (const r of this.rooms.values())
      if (r.quick && !r.game && r.seats.length < r.size && r.seats.some(s => s.c) && r !== c.room) { this.on_leave(c); return this.sit(r, c); }
    if (c.room?.quick && !c.room.game) return;
    this.on_create(c, { pub: true, quick: true, opts: { clock: 900 } });
  }
  sit(r, c) {
    r.seats.push({ token: c.token, name: this.unique(r, c.name), bot: 0, c, away: 0, miss: 0, again: false });
    c.room = r; r.touched = Date.now(); this.sync(r);
    if (r.quick && r.seats.length === r.size) this.start(r);
  }
  unique(r, name) { let n = name, k = 2; while (r.seats.some(s => s.name === n)) n = name.slice(0, 13) + ' ' + k++; return n; }
  attach(r, s, c) {
    if (s.c && s.c !== c) { const old = s.c; old.room = null; old.send({ t: 'moved' }); }
    if (c.room && c.room !== r) this.on_leave(c);
    s.c = c; s.away = 0; s.miss = 0; c.room = r; c.name = s.name; this.sync(r); this.push(r, null, s);
  }
  seat(c) { return c.room ? c.room.seats.findIndex(s => s.c === c) : -1; }

  on_opts(c, m) { const r = c.room; if (r && !r.game && this.seat(c) === r.host && !r.quick) { r.opts = cleanOpts(m.opts); this.sync(r); } }
  on_bot(c, m) {
    const r = c.room; if (!r || r.game || this.seat(c) !== r.host || r.quick) return;
    if (r.seats.length >= r.size) return this.err(c, 'roomfull');
    const name = BOT_NAMES.find(n => !r.seats.some(s => s.name === n));
    r.seats.push({ token: '', name, bot: [1, 2, 3].includes(m.level) ? m.level : 2, c: null, away: 0, miss: 0, again: true }); this.sync(r);
  }
  on_kick(c, m) {
    const r = c.room, i = m.i; if (!r || r.game || this.seat(c) !== r.host || i === r.host || !r.seats[i]) return;
    const [s] = r.seats.splice(i, 1); if (i < r.host) r.host--;
    if (s.c) { s.c.room = null; s.c.send({ t: 'left', why: 'kick' }); } this.sync(r);
  }
  on_start(c) {
    const r = c.room; if (!r || r.game || this.seat(c) !== r.host) return;
    if (r.seats.length < 2) return this.err(c, 'alone');
    this.start(r);
  }
  start(r) {
    r.game = new Game(r.seats.map(s => ({ name: s.name, bot: s.bot })), r.opts, this.dicts);
    r.seats.forEach(s => { s.again = !!s.bot; s.miss = 0; });
    this.sync(r); this.push(r, { t: 'start' }); this.think(r);
  }
  on_again(c) {
    const r = c.room, i = this.seat(c); if (i < 0 || !r.game?.over) return;
    r.seats[i].again = true;
    if (!this.rematch(r)) this.sync(r);
  }
  rematch(r) { // เริ่มเกมใหม่เมื่อทุกคนที่ยังอยู่กดเล่นอีกตา
    if (!r.game?.over) return false;
    const here = r.seats.filter(s => s.bot || s.c);
    if (here.length > 1 && here.every(s => s.again)) { r.seats = here; r.host = Math.max(0, here.findIndex(s => s.c)); r.game = null; this.start(r); return true; }
    return false;
  }
  act(c, run) {
    const r = c.room, i = this.seat(c); if (i < 0 || !r.game) return;
    const res = run(r.game, i);
    if (!res.ok) return this.err(c, res.err, res.bad ? { bad: res.bad } : undefined);
    r.touched = Date.now(); r.seats[i].miss = 0;
    if (res.ev) { this.push(r, res.ev); this.think(r); }
    return res;
  }
  on_play(c, m) { this.act(c, (g, i) => g.play(i, m.tiles)); }
  on_exchange(c, m) { this.act(c, (g, i) => g.exchange(i, m.letters)); }
  on_pass(c) { this.act(c, (g, i) => g.pass(i)); }
  on_challenge(c) { this.act(c, (g, i) => g.challenge(i)); }
  on_accept(c) { this.act(c, (g, i) => g.accept(i)); }
  on_hint(c) { const res = this.act(c, (g, i) => g.hint(i)); if (res) c.send({ t: 'hint', moves: res.moves, left: res.left }); }
  on_chat(c, m) {
    const r = c.room, i = this.seat(c); if (i < 0) return;
    const text = Number.isInteger(m.n) ? CHATS[m.n] : String(m.text ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 120);
    if (text) for (const s of r.seats) s.c?.send({ t: 'chat', i, name: r.seats[i].name, text });
  }
  on_ping(c) { c.send({ t: 'pong' }); }
  on_leave(c) {
    const r = c.room, i = this.seat(c); c.room = null; if (i < 0) return;
    const s = r.seats[i];
    if (r.game && !r.game.over) {
      s.c = null; s.gone = true; const res = r.game.leave(i); this.sync(r); if (res.ok) this.push(r, res.ev); this.think(r);
    } else if (r.game) { s.c = null; s.gone = true; if (!this.rematch(r)) this.sync(r); }
    else { r.seats.splice(i, 1); if (i < r.host) r.host--; else if (i === r.host) r.host = Math.max(0, r.seats.findIndex(s => s.c)); this.sync(r); }
    if (!r.seats.some(s => s.c) && (!r.game || r.game.over || r.seats.every(s => s.bot || s.gone))) this.drop(r);
  }
  gone(c) { // การเชื่อมต่อหลุด: เก็บที่นั่งไว้ให้กลับมา
    const r = c.room, i = this.seat(c); if (i < 0) return;
    if (!r.game && r.quick) return this.on_leave(c);
    r.seats[i].c = null; r.seats[i].away = Date.now();
    if (!r.game && i === r.host) { const n = r.seats.findIndex(s => s.c); if (n >= 0) r.host = n; }
    this.sync(r);
  }
  drop(r) { clearTimeout(r.botTimer); this.rooms.delete(r.code); }

  sync(r) {
    r.seats.forEach((s, i) => s.c?.send({
      t: 'room', code: r.code, me: i, host: r.host, opts: r.opts, quick: r.quick, size: r.size, playing: !!r.game,
      seats: r.seats.map(s => ({ name: s.name, bot: s.bot, on: !!(s.bot || s.c), again: s.again, gone: !!s.gone })),
    }));
  }
  push(r, ev, only) { if (r.game) r.seats.forEach((s, i) => { if (s.c && (!only || s === only)) s.c.send({ t: 'game', ev, view: r.game.view(i) }); }); }
  think(r) {
    clearTimeout(r.botTimer); const g = r.game; if (!g || g.over) return;
    const i = g.turn, s = r.seats[i]; if (!s.bot) return;
    const { botMin, botMax } = this.times;
    r.botTimer = setTimeout(() => {
      if (r.game !== g || g.over || g.turn !== i) return;
      this.push(r, botAct(g, i, s.bot, this.dicts)); this.think(r);
    }, (this.times.show ? showMs(g.log.at(-1)) : 0) + botMin + Math.random() * (botMax - botMin));
  }
  sweep() {
    const now = Date.now();
    for (const r of this.rooms.values()) {
      const live = r.seats.some(s => s.c);
      if (!live) { r.empty ??= now; if (now - r.empty > this.times.emptyRoom) { this.drop(r); continue; } } else r.empty = undefined;
      if (now - r.touched > this.times.idleRoom) { for (const s of r.seats) if (s.c) { s.c.room = null; s.c.send({ t: 'left', why: 'idle' }); } this.drop(r); continue; }
      if (!r.game) { // ห้องรอ: เอาคนที่หายไปนานออก
        const n = r.seats.length; const host = r.seats[r.host];
        r.seats = r.seats.filter(s => s.bot || s.c || now - s.away < 60e3);
        if (r.seats.length !== n) { r.host = Math.max(0, r.seats.indexOf(host)); if (!r.seats[r.host]?.c) r.host = Math.max(0, r.seats.findIndex(s => s.c)); this.sync(r); }
        continue;
      }
      const g = r.game; if (g.over || !live) continue;
      const i = g.turn, s = r.seats[i]; if (s.bot) continue;
      let res = null;
      if (g.overtime() > OVER_FORFEIT) res = g.leave(i);
      else if (!s.c && now - Math.max(s.away, s.lastAuto || 0) > this.times.awayPass) { s.lastAuto = now; res = ++s.miss >= 3 ? g.leave(i) : g.pass(i, true); }
      if (res?.ok) { if (g.players[i].left) s.gone = true; this.sync(r); this.push(r, res.ev); this.think(r); }
    }
  }
}
