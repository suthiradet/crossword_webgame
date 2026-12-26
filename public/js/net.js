// ตัวกลางการเล่น: ออนไลน์ผ่าน WebSocket และในเครื่อง ใช้ข้อความรูปแบบเดียวกัน
import { Game, showMs } from '../shared/game.js';
import { botAct } from '../shared/bot.js';

const store = { get: (s, k) => { try { return s.getItem(k); } catch { return null; } }, set: (s, k, v) => { try { v === null ? s.removeItem(k) : s.setItem(k, v); } catch {} } };
export const mem = { get: k => store.get(localStorage, 'cafe.' + k), set: (k, v) => store.set(localStorage, 'cafe.' + k, v) };

export class Online {
  constructor(on, onState) { this.on = on; this.onState = onState; this.token = (() => { try { return sessionStorage.getItem('cafe.token'); } catch { return null; } })(); this.queue = []; this.ready = false; this.tries = 0; }
  connect(name, room, char = this.char | 0) {
    this.name = name; this.char = char; if (room) this.room = room; if (this.ws) return; this.onState('connecting');
    let ws; try { ws = new WebSocket(location.origin.replace(/^http/, 'ws') + '/ws'); } catch { return this.onState('off'); } this.ws = ws; this.opened = false;
    ws.onopen = () => { this.opened = this.ever = true; this.tries = 0; ws.send(JSON.stringify({ t: 'hello', name: this.name, char: this.char, token: this.token, room: this.room })); };
    ws.onmessage = e => { const m = JSON.parse(e.data);
      if (m.t === 'welcome') { this.token = m.token; store.set(sessionStorage, 'cafe.token', m.token); this.ready = true; this.onState('on'); for (const q of this.queue.splice(0)) this.send(q); clearInterval(this.beat); this.beat = setInterval(() => ws.readyState === 1 && ws.send('{"t":"ping"}'), 25e3); return; }
      if (m.t === 'room') { this.room = m.code; mem.set('seat', JSON.stringify({ token: this.token, room: m.code, at: Date.now() })); }
      if (m.t === 'left' || m.t === 'moved' || (m.t === 'err' && m.err === 'noroom')) this.forget(); this.on(m); };
    ws.onclose = () => { this.ws = null; this.ready = false; clearInterval(this.beat); if (!this.ever && ++this.tries > 2) { this.queue = []; return this.onState('off'); } this.onState('lost'); clearTimeout(this.again); this.again = setTimeout(() => this.connect(this.name), Math.min(8000, 600 * 2 ** this.tries++)); };
  }
  retry() { this.tries = 0; if (!this.ws) this.connect(this.name); }
  forget() { this.room = null; mem.set('seat', null); }
  send(m) { if (this.ready && this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); else if (m.t === 'create' || m.t === 'join' || m.t === 'quick') this.queue = [m]; }
  leave() { this.send({ t: 'leave' }); this.forget(); }
}

export class Local {
  constructor(on, dicts, seats, opts, saved) {
    this.on = on; this.dicts = dicts; this.seats = seats; this.opts = opts;
    if (saved) this.g = Game.restore(saved, dicts); else this.begin();
  }
  begin() { this.g = new Game(this.seats, this.opts, this.dicts); }
  get humans() { return this.seats.filter(s => !s.bot).length; }
  get me() { const g = this.g; if (this.humans === 1) return this.seats.findIndex(s => !s.bot); if (!this.seats[g.turn].bot) this.last = g.turn; return this.last ?? this.seats.findIndex(s => !s.bot); }
  start() { this.push({ t: 'start' }); }
  push(ev) { this.save(); this.on({ t: 'game', ev, view: this.g.view(this.me), local: true }); this.think(); }
  save() { mem.set('local', this.g.over || this.dead ? null : JSON.stringify({ g: this.g.pause(), seats: this.seats, opts: this.opts })); }
  // นาฬิกาหยุดระหว่างส่งเครื่องให้คนถัดไป เริ่มเดินเมื่อเขากดเริ่มตา
  ready() { this.g.since = Date.now(); }
  flag() { if (!this.dead && !this.held?.() && this.g.overtime() >= 0) { const r = this.g.timeout(); if (r.ok) this.push(r.ev); } }
  think() { clearTimeout(this.timer); this.beat ??= setInterval(() => this.flag(), 250); const g = this.g, i = g.turn, s = this.seats[i]; if (g.over || this.dead || !s.bot) return; const turn = this.thinking = {}, alive = () => this.g === g && !this.dead && this.thinking === turn; this.timer = setTimeout(async () => { if (!alive()) return; const ev = await botAct(g, i, s.bot, this.dicts, alive); if (ev) this.push(ev); }, (this.busy?.() ? 1500 : 0) + showMs(g.log.at(-1)) + 900 + Math.random() * 1500); }
  send(m) {
    const g = this.g, i = this.me; if (m.t === 'again') { this.begin(); this.last = undefined; return this.start(); }
    if (m.t === 'hint') { const r = g.hint(i); return this.on(r.ok ? { t: 'hint', moves: r.moves, left: r.left } : { t: 'err', err: r.err }); }
    const r = { play: () => g.play(i, m.tiles), exchange: () => g.exchange(i, m.letters), pass: () => g.pass(i), challenge: () => g.challenge(i), accept: () => g.accept(i), end: () => g.end(i) }[m.t]?.(); if (!r) return;
    r.ok ? this.push(r.ev) : this.on({ t: 'err', err: r.err, bad: r.bad });
  }
  leave() { this.dead = true; clearTimeout(this.timer); clearInterval(this.beat); mem.set('local', null); }
  suspend() { this.save(); this.dead = true; clearTimeout(this.timer); clearInterval(this.beat); }
}
