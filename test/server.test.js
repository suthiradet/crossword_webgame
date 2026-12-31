import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { createServer } from '../server/index.js';
import { chooseMove, makeDicts } from '../public/shared/engine.js';
import { readFileSync } from 'node:fs';
const rd = f => readFileSync(new URL('../public/shared/' + f, import.meta.url), 'utf8');
const D = makeDicts(rd('full.txt'), rd('common.txt'), rd('avoid.txt'));
const unpack = s => [...s].map(c => c === '.' ? null : { l: c.toUpperCase(), b: c !== c.toUpperCase() });

async function up(times) { const s = createServer({ times }); await new Promise(r => s.server.listen(0, r)); s.port = s.server.address().port; s.stop = () => { s.wss.clients.forEach(c => c.terminate()); s.server.close(); }; return s; }
async function join(port, name, extra = {}) {
  const ws = new WebSocket(`ws://localhost:${port}/ws`), box = [], wait = [];
  const c = { ws, box, send: m => ws.send(JSON.stringify(m)), next: (t, ok = () => true) => { const i = box.findIndex(m => m.t === t && ok(m)); if (i >= 0) return Promise.resolve(box.splice(i, 1)[0]); return new Promise((res, rej) => { const k = { t, ok, res }; wait.push(k); setTimeout(() => rej(new Error(name + ' รอ ' + t + ' นานเกินไป')), 8000).unref(); }); } };
  ws.on('message', d => { const m = JSON.parse(d); if (m.t === 'room') c.room = m; if (m.t === 'game') c.view = m.view; const i = wait.findIndex(k => k.t === m.t && k.ok(m)); if (i >= 0) wait.splice(i, 1)[0].res(m); else box.push(m); });
  await new Promise(r => ws.on('open', r)); c.send({ t: 'hello', name, ...extra }); c.token = (await c.next('welcome')).token; return c;
}
test('สองคนสร้างห้อง เข้าร่วม และเล่นจนจบเกม', async () => {
  const s = await up(); const a = await join(s.port, 'นิด'), b = await join(s.port, 'นิด');
  a.send({ t: 'create', opts: { clock: 900 } }); const room = await a.next('room');
  b.send({ t: 'join', code: room.code.toLowerCase() }); await b.next('room');
  assert.notEqual(b.room.seats[0].name, b.room.seats[1].name);
  b.send({ t: 'start' }); await new Promise(r => setTimeout(r, 50)); assert.ok(!b.view, 'คนที่ไม่ใช่เจ้าของห้องเริ่มเกมไม่ได้');
  a.send({ t: 'start' }); await a.next('game'); await b.next('game');
  const P = [a, b]; const off = P[1 - a.view.turn]; off.send({ t: 'pass' }); assert.equal((await off.next('err')).err, 'turn');
  for (let k = 0; k < 200 && !a.view.over; k++) {
    const c = P[a.view.turn], v = c.view, m = chooseMove(unpack(v.board), v.rack, v.bag, 3, D);
    c.send(m.type === 'play' ? { t: 'play', tiles: m.tiles } : { t: m.type, letters: m.letters });
    const [x, y] = await Promise.all(P.map(p => p.next('game'))); assert.equal(x.view.board, y.view.board); assert.equal(x.view.seq, y.view.seq);
    assert.ok(!('rack' in y.view.players[0])); s.wss.clients.forEach(() => 0); await new Promise(r => setTimeout(r, 65));
  }
  assert.ok(a.view.over); assert.deepEqual(a.view.players.map(p => p.score), b.view.players.map(p => p.score));
  a.send({ t: 'again' }); b.send({ t: 'again' }); const g = await a.next('game', m => m.ev?.t === 'start'); assert.equal(g.view.board.replaceAll('.', ''), '');
  s.stop();
});
test('หลุดแล้วกลับเข้าเกมเดิม / ขาดนานระบบผ่านตาแทน / ข้อความมั่วไม่ทำให้ล่ม', async () => {
  const s = await up({ awayPass: 900 }); const a = await join(s.port, 'A'), b = await join(s.port, 'B');
  a.send({ t: 'create' }); const { code } = await a.next('room'); b.send({ t: 'join', code }); await b.next('room'); a.send({ t: 'start' }); await a.next('game'); await b.next('game');
  const P = [a, b], who = a.view.turn, gone = P[who], stay = P[1 - who], rack = gone.view.rack;
  gone.ws.close(); await stay.next('room', m => !m.seats[who].on);
  const ev = await stay.next('game', m => m.ev?.t === 'pass'); assert.ok(ev.ev.auto);
  const back = await join(s.port, 'X', { token: gone.token }); await back.next('game'); assert.deepEqual(back.view.rack.sort(), rack.sort()); assert.equal(back.view.me, who);
  for (const m of [null, 1, 'x', [], {}, { t: 'handle' }, { t: 'constructor' }, { t: 'play' }, { t: 'play', tiles: 5 }, { t: 'play', tiles: [null, {}] }, { t: 'play', tiles: [{ i: 1e9, l: '__proto__' }] }, { t: 'exchange', letters: [{}] }, { t: 'kick', i: 0 }, { t: 'chat', text: {} }]) stay.send(m);
  stay.ws.send('{{{'); stay.send({ t: 'ping' }); await stay.next('pong');
  back.send({ t: 'leave' }); await stay.next('game', m => m.view.over?.reason === 'left'); assert.deepEqual(stay.view.over.winners, [1 - who]);
  const r = await fetch(`http://localhost:${s.port}/..%2fpackage.json`); assert.equal(r.status, 404);
  s.stop();
});
test('จับคู่ด่วน และห้องที่มีบอท', async () => {
  const s = await up({ botMin: 5, botMax: 10, show: false }); const a = await join(s.port, 'A'), b = await join(s.port, 'B'), c = await join(s.port, 'C');
  a.send({ t: 'quick' }); await a.next('room'); b.send({ t: 'quick' }); await Promise.all([a.next('game'), b.next('game')]); assert.equal(a.room.code, b.room.code);
  c.send({ t: 'create', opts: { mode: 'challenge' } }); await c.next('room'); c.send({ t: 'bot', level: 3 }); c.send({ t: 'bot', level: 1 }); await c.next('room', m => m.seats.length === 3);
  c.send({ t: 'start' }); await c.next('game');
  if (c.view.turn !== 0) await c.next('game', m => m.view.turn === 0); c.send({ t: 'hint' }); const h = await c.next('hint'); assert.equal(h.left, 2);
  c.send({ t: 'pass' }); await c.next('game', m => m.ev?.pi === 1 && m.ev.t !== 'start'); s.stop();
});
test('โหวตจบเกม: สองคนต้องตกลงทั้งคู่ ปฏิเสธแล้วเล่นต่อ หมดเวลาแล้วยกเลิก', async () => {
  const s = await up({ vote: 700, voteAgain: 0 }); const a = await join(s.port, 'A'), b = await join(s.port, 'B');
  a.send({ t: 'create' }); const { code } = await a.next('room'); b.send({ t: 'join', code }); await b.next('room'); a.send({ t: 'start' }); await a.next('game'); await b.next('game');
  b.send({ t: 'end' }); const v = await a.next('vote'); assert.equal(v.by, 1); assert.equal(v.need, 2); a.send({ t: 'vote', yes: false }); assert.equal((await b.next('vote', m => m.done)).ok, false); assert.ok(!a.view.over);
  a.box.length = b.box.length = 0; a.send({ t: 'end' }); await b.next('vote', m => !m.done); assert.equal((await b.next('vote', m => m.done)).ok, false);
  a.box.length = b.box.length = 0; a.send({ t: 'end' }); await b.next('vote', m => !m.done); b.send({ t: 'vote', yes: true }); const g = await b.next('game', m => m.ev?.t === 'end'); assert.equal(g.view.over.reason, 'agreed'); s.stop();
});
test('ห้องทีม: ต้องครบ 4 สลับทีมได้ แชททีมไม่รั่ว และเล่นกับบอทขอจบได้ทันที', async () => {
  const s = await up({ botMin: 5, botMax: 10, show: false }); const a = await join(s.port, 'A', { char: 3 }), b = await join(s.port, 'B', { char: 99 });
  a.send({ t: 'create', opts: { team: true, clock: 0 } }); const { code } = await a.next('room'); b.send({ t: 'join', code }); await b.next('room'); assert.deepEqual(b.room.seats.map(x => x.char), [3, 0]);
  a.send({ t: 'start' }); assert.equal((await a.next('err')).err, 'team4'); b.send({ t: 'swap', i: 0 }); a.send({ t: 'bot', level: 1 }); a.send({ t: 'bot', level: 1 }); await a.next('room', m => m.seats.length === 4);
  a.send({ t: 'start' }); await a.next('game'); await b.next('game'); assert.equal(a.view.mate.i, 2); assert.equal(b.view.mate.i, 3); assert.notDeepEqual(a.view.players.map(p => p.team), [0, 0, 0, 0]);
  a.send({ t: 'chat', text: 'ลับ', team: true }); a.send({ t: 'chat', text: 'เปิด' }); assert.equal((await b.next('chat')).text, 'เปิด');
  b.send({ t: 'leave' }); await a.next('game', m => m.ev?.t === 'leave'); a.send({ t: 'end' }); await a.next('game', m => m.view.over?.reason === 'agreed'); s.stop();
});
test('หมดเวลาออนไลน์: ข้ามคนที่หมดเวลา บอทก็หมดเวลาได้ ครบทุกคนแล้วจบทันที', async () => {
  const s = await up({ botMin: 6e4, botMax: 6e4, show: false }); const a = await join(s.port, 'A'), b = await join(s.port, 'B');
  a.send({ t: 'create', opts: { clock: 600 } }); const { code } = await a.next('room'); b.send({ t: 'join', code }); await b.next('room'); a.send({ t: 'bot', level: 1 }); await a.next('room', m => m.seats.length === 3); a.send({ t: 'start' }); await a.next('game'); await b.next('game');
  const g = [...s.lobby.rooms.values()][0].game, order = [];
  for (let k = 0; k < 3; k++) { const i = g.turn; order.push(i); g.players[i].used = 600e3; const m = await a.next('game', m => m.ev?.t === 'time'); assert.equal(m.ev.pi, i); if (k < 2) { assert.ok(!m.view.over); assert.ok(!order.includes(m.view.turn)); if (i < 2) { const c = [a, b][i]; c.send({ t: 'pass' }); assert.equal((await c.next('err')).err, 'turn'); } } else assert.equal(m.view.over.reason, 'time'); }
  s.stop();
});
test('TableClub shares only supported portraits with room members',async t=>{
  const s=await up(); t.after(()=>s.stop());
  const a=await join(s.port,'Guest'), b=await join(s.port,'Bob',{portrait:'https://invalid.test/image'});
  a.send({t:'name',name:'มะลิ',portrait:0});
  a.send({t:'create',opts:{clock:900}});
  const {code}=await a.next('room');
  b.send({t:'join',code});
  const {seats}=await b.next('room');
  assert.equal(seats[0].name,'มะลิ');
  assert.equal(seats[0].portrait,0);
  assert.equal(seats[1].portrait,null);
});
