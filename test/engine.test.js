import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TILES, PREMIUM, CENTER, CELLS, N, evaluate, generate, makeDicts, newBag, chooseMove, suggest, value } from '../public/shared/engine.js';
import { Game } from '../public/shared/game.js';
const rd = f => readFileSync(new URL('../public/shared/' + f, import.meta.url), 'utf8');
export const D = makeDicts(rd('full.txt'), rd('common.txt'), rd('avoid.txt'));
const rng = s => () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
const B = () => new Array(CELLS).fill(null);
const at = (r, c) => r * N + c;
const lay = (b, w, r, c, down) => [...w].forEach((l, k) => b[down ? at(r + k, c) : at(r, c + k)] = { l: l.toUpperCase(), b: l !== l.toUpperCase() });
const put = (w, r, c, down) => [...w].map((l, k) => ({ i: down ? at(r + k, c) : at(r, c + k), l: l.toUpperCase(), b: l !== l.toUpperCase() }));

test('เบี้ยครบ 100 ตัว และช่องพิเศษสมมาตร', () => {
  assert.equal(newBag().length, 100);
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { assert.equal(PREMIUM[at(r, c)], PREMIUM[at(c, r)]); assert.equal(PREMIUM[at(r, c)], PREMIUM[at(14 - r, c)]); }
  assert.equal(PREMIUM[CENTER], 'W2');
});
test('พจนานุกรมตรงกับรายการคำต้นฉบับทุกคำ', () => {
  const words = new Set((readFileSync(new URL('../data/enable1.txt', import.meta.url), 'utf8') + '\n' + readFileSync(new URL('../data/extra.txt', import.meta.url), 'utf8')).split(/\s+/).map(w => w.toUpperCase()).filter(w => w.length > 1 && w.length < 16));
  for (const w of words) assert.ok(D.full.has(w), w);
  for (const w of ['ZZZ', 'XQ', 'APPL', 'HELLOO', 'A', '', 'THEQ']) assert.ok(!D.full.has(w), w);
  let n = 0; const e = D.full.e, memo = new Map();
  const count = node => { if (!node) return 0; if (memo.has(node)) return memo.get(node); let s = 0; for (let i = node; ; i++) { if (e[i] & 32) s++; s += count(e[i] >>> 7); if (e[i] & 64) break; } memo.set(node, s); return s; };
  assert.equal(count(D.full.root), words.size);
});
test('กติกาการวาง', () => {
  const b = B();
  assert.equal(evaluate(b, put('CAT', 0, 0), D.full).err, 'center');
  assert.equal(evaluate(b, put('A', 7, 7), D.full).err, 'short');
  assert.equal(evaluate(b, [...put('CA', 7, 6), ...put('T', 7, 9)], D.full).err, 'gap');
  assert.equal(evaluate(b, [...put('CA', 7, 6), ...put('T', 8, 9)], D.full).err, 'line');
  assert.equal(evaluate(b, put('CXT', 7, 6), D.full).err, 'word');
  assert.ok(evaluate(b, put('CAT', 7, 6), D.full).ok);
  lay(b, 'CAT', 7, 6);
  assert.equal(evaluate(b, put('DOG', 0, 0), D.full).err, 'apart');
  assert.equal(evaluate(b, put('DOG', 7, 6), D.full).err, 'taken');
  assert.ok(evaluate(b, put('S', 7, 9), D.full).ok);
});
test('คะแนน: ช่องพิเศษ คำไขว้ เบี้ยว่าง และโบนัส 50', () => {
  const b = B();
  assert.equal(evaluate(b, put('CAT', 7, 6), D.full).score, (3 + 1 + 1) * 2);
  assert.equal(evaluate(b, put('cAT', 7, 6), D.full).score, 2 * 2);
  const seven = evaluate(b, put('RETAINS', 7, 4), D.full);
  // แถว 7: ช่อง 5 และ 9 เป็น L2, ดาวกลางเป็น W2
  assert.equal(seven.score, (7 + 1 + 1) * 2 + 50); assert.ok(seven.bingo);
  lay(b, 'CAT', 7, 6);
  const e = evaluate(b, put('SO', 7, 9, true), D.full); // CATS + SO
  assert.deepEqual(e.words.map(w => w.w).sort(), ['CATS', 'SO']);
  assert.equal(e.words.find(w => w.w === 'CATS').score, 5 + 2);
  assert.equal(e.words.find(w => w.w === 'SO').score, 2 + 1);
});
test('ตัวหาตาเดินตรงกับการลองทุกแบบ', () => {
  const r = rng(7);
  for (let round = 0; round < 6; round++) {
    const g = new Game([{ name: 'a' }, { name: 'b' }], {}, D, { rng: rng(round + 3) });
    for (let k = 0; k < 4; k++) { const m = chooseMove(g.board, g.players[g.turn].rack, g.bag.length, 2, D, r); g.play(g.turn, m.tiles); }
    const rack = g.players[g.turn].rack.filter(l => l !== '?').slice(0, 4);
    const got = new Set(generate(g.board, rack, D.full).map(m => m.tiles.map(t => t.i + t.l).sort().join()));
    const want = new Set();
    const lines = []; for (let a = 0; a < N; a++) { lines.push([...Array(N)].map((_, k) => at(a, k)), [...Array(N)].map((_, k) => at(k, a))); }
    const perms = []; const rec = (p, left) => { if (p.length) perms.push(p); left.forEach((l, i) => rec([...p, l], left.filter((_, j) => j !== i))); }; rec([], rack);
    for (const line of lines) for (let s = 0; s < N; s++) for (const p of perms) {
      if (g.board[line[s]]) continue;
      const t = []; let k = s; for (const l of p) { while (k < N && g.board[line[k]]) k++; if (k >= N) break; t.push({ i: line[k++], l, b: false }); }
      if (t.length === p.length && evaluate(g.board, t, D.full).ok) want.add(t.map(x => x.i + x.l).sort().join());
    }
    assert.deepEqual([...got].sort(), [...want].sort());
  }
});
test('บอทเล่นจนจบ 60 เกม เบี้ยไม่หายและคะแนนรวมถูกต้อง', () => {
  let ms = 0, n = 0, max = 0, tot = [0, 0, 0, 0], end = {};
  for (let s = 0; s < 60; s++) {
    const r = rng(s * 977 + 1), k = 2 + s % 3, g = new Game([...Array(k)].map((_, i) => ({ name: 'p' + i, bot: 1 + i % 3 })), {}, D, { rng: r });
    for (let t = 0; !g.over; t++) {
      assert.ok(t < 400);
      const pi = g.turn, p = g.players[pi], t0 = performance.now(), m = chooseMove(g.board, p.rack, g.bag.length, p.bot, D, r), dt = performance.now() - t0;
      ms += dt; n++; max = Math.max(max, dt);
      const res = m.type === 'play' ? g.play(pi, m.tiles) : m.type === 'exchange' ? g.exchange(pi, m.letters) : g.pass(pi);
      assert.ok(res.ok, JSON.stringify([res, m]));
      const all = [...g.bag, ...g.players.flatMap(p => p.rack), ...g.board.filter(Boolean).map(t => t.b ? '?' : t.l)].sort().join('');
      assert.equal(all, Object.entries(TILES).flatMap(([l, [c]]) => Array(c).fill(l)).sort().join(''));
    }
    const plays = g.players.map(() => 0); for (const e of g.log) if (e.t === 'play') plays[e.pi] += e.score;
    g.over.rows.forEach((r, i) => { assert.equal(r.before, plays[i]); assert.equal(r.total, r.before + r.plus - r.minus); });
    end[g.over.reason] = (end[g.over.reason] || 0) + 1;
    if (k === 3) g.players.forEach((p, i) => tot[i] += p.score);
  }
  console.log('เฉลี่ย', (ms / n).toFixed(1), 'ms สูงสุด', max.toFixed(0), 'ms', 'คะแนนรวม ง่าย/กลาง/เก่ง', tot.slice(0, 3), end);
  assert.ok(tot[0] < tot[1] && tot[1] < tot[2]);
});
test('ชาเลนจ์: คำผิดถูกถอน คำถูกทำให้ผู้ชาเลนจ์เสียตา', () => {
  const g = new Game([{ name: 'a' }, { name: 'b' }], { mode: 'challenge' }, D, { rng: rng(5) });
  const a = g.turn, b = 1 - a;
  g.players[a].rack = [...'ZXQATCO']; const rack = g.players[a].rack.slice(), bag = g.bag.length;
  assert.ok(g.play(a, put('ZXQ', 7, 6)).ok);
  assert.equal(g.view(b).can, true); assert.equal(g.view(a).can, false);
  const r = g.challenge(b); assert.ok(r.ev.won); assert.deepEqual(r.ev.bad, ['ZXQ']);
  assert.deepEqual(g.players[a].rack, rack); assert.equal(g.bag.length, bag); assert.equal(g.players[a].score, 0); assert.equal(g.turn, b); assert.ok(!g.board.some(Boolean));
  g.pass(b); g.play(a, put('CAT', 7, 6)); const r2 = g.challenge(b);
  assert.equal(r2.ev.won, false); assert.equal(g.turn, a); assert.equal(g.players[a].score, 10);
});
test('แลก ผ่าน เวลา ออกจากเกม และข้อมูลลับ', () => {
  let t = 0; const g = new Game([{ name: 'a' }, { name: 'b' }], { clock: 60 }, D, { rng: rng(9), now: () => t });
  const a = g.turn; t += 25e3;
  assert.equal(g.play(1 - a, put('CAT', 7, 6)).err, 'turn');
  assert.ok(g.exchange(a, g.players[a].rack.slice(0, 3)).ok); assert.equal(g.players[a].rack.length, 7); assert.equal(g.bag.length, 86);
  for (let k = 0; k < 5; k++) g.pass(g.turn);
  assert.equal(g.over.reason, 'stall');
  const v = JSON.stringify(g.view(a)); assert.ok(!/"bag":\[/.test(v));
  const h = new Game([{ name: 'a' }, { name: 'b' }, { name: 'c' }], {}, D); const q = h.turn;
  const vv = h.view(0); assert.ok(vv.players.every(p => !('rack' in p)));
  h.leave(q); assert.notEqual(h.turn, q); assert.ok(!h.over); h.leave(h.turn); assert.equal(h.over.reason, 'left'); assert.equal(h.over.winners.length, 1);
  const z = new Game([{ name: 'a' }, { name: 'b' }], {}, D); const hi = z.hint(z.turn);
  assert.ok(hi.ok && hi.left === 2); if (hi.moves[0]) assert.ok(z.play(z.turn, hi.moves[0].tiles).ok);
});
test('บันทึกแล้วเล่นต่อได้', () => {
  const g = new Game([{ name: 'a' }, { name: 'b' }], {}, D, { rng: rng(3) }); const t = g.turn;
  const m = chooseMove(g.board, g.players[t].rack, 86, 3, D); g.play(t, m.tiles);
  const h = Game.restore(JSON.parse(JSON.stringify(g.pause())), D); assert.deepEqual(h.view(0).board, g.view(0).board); assert.deepEqual(h.players, JSON.parse(JSON.stringify(g.players))); assert.ok(h.pass(h.turn).ok);
});
test('ทีม 2 ต่อ 2: คะแนนรวม โบนัสเบี้ยหมด เห็นเบี้ยเพื่อน ชาเลนจ์เพื่อนไม่ได้', () => {
  const mk = o => new Game([...'abcd'].map(name => ({ name })), { team: true, ...o }, D, { rng: rng(4) });
  const g = mk(); const v = g.view(1); assert.equal(v.mate.i, 3); assert.deepEqual(v.mate.rack, g.players[3].rack); assert.ok(!JSON.stringify(v.players).includes('rack')); assert.equal(v.hist, undefined);
  g.bag.length = 0; const t = g.turn; g.players.forEach((p, i) => { p.score = [10, 50, 20, 5][i]; p.rack = i === t ? [...'CAT'] : ['Q']; }); g.play(t, put('CAT', 7, 6));
  assert.equal(g.over.reason, 'out'); assert.equal(g.over.rows[t].plus, 20); assert.equal(g.over.rows[(t + 2) % 4].minus, 10);
  const sum = k => g.players[k].score + g.players[k + 2].score, w = sum(0) > sum(1) ? [0, 2] : [1, 3]; assert.deepEqual(g.over.winners, w);
  const c = mk({ mode: 'challenge' }); const a = c.turn; c.leave((a + 1) % 4); assert.ok(!c.over); c.players[a].rack = [...'CATXXXX']; c.play(a, put('CAT', 7, 6)); assert.equal(c.turn, (a + 2) % 4); assert.equal(c.challenge(c.turn).err, 'nochallenge');
  c.leave((a + 3) % 4); assert.equal(c.over.reason, 'left'); assert.deepEqual(c.over.winners, [a, (a + 2) % 4].sort());
});
test('ตกลงจบเกม: ไม่หักเบี้ยที่เหลือ และเปิดประวัติเบี้ยสำหรับสรุปผล', () => {
  const g = new Game([{ name: 'a' }, { name: 'b' }], {}, D, { rng: rng(8) });
  for (let k = 0; k < 6; k++) { const m = chooseMove(g.board, g.players[g.turn].rack, g.bag.length, 2, D); assert.ok(g.play(g.turn, m.tiles).ok); }
  const s = g.players.map(p => p.score); assert.ok(g.end(0).ok); assert.equal(g.over.reason, 'agreed'); assert.deepEqual(g.players.map(p => p.score), s); assert.equal(g.end(1).err, 'over');
  const v = g.view(0); assert.equal(v.hist.length, 6); assert.ok(v.hist.every(h => h.rack.length === 7 && v.log.some(e => e.seq === h.seq && e.pi === h.pi)));
});
test('บอทคิดเป็นช่วงสั้นๆ ได้ตาเดินเดียวกัน และไม่บล็อกงานอื่น', async () => {
  const { choosing, soon } = await import('../public/shared/engine.js');
  const bd = Array(225).fill(null); [...'STARE'].forEach((l, k) => { bd[110 + k] = { l, b: false }; });
  const rack = [...'??ERSTA'], one = chooseMove(bd, rack, 50, 3, D); let gap = 0, last = performance.now();
  const beat = setInterval(() => { const n = performance.now(); gap = Math.max(gap, n - last); last = n; }, 1);
  const two = await soon(choosing(bd, rack, 50, 3, D)); clearInterval(beat);
  assert.deepEqual(two, one); assert.ok(gap < 150, 'ค้างนาน ' + gap.toFixed(0) + ' ms');
});
test('หมดเวลา: คนนั้นหยุดเล่น คนอื่นเล่นต่อ ครบทุกคนแล้วจบและนับคะแนนทันที', () => {
  let t = 0; const g = new Game([{ name: 'a' }, { name: 'b' }, { name: 'c' }], { clock: 60 }, D, { rng: rng(9), now: () => t });
  const a = g.turn, b = (a + 1) % 3, c = (a + 2) % 3; g.players[a].score = 40;
  t += 59e3; assert.ok(!g.timeout().ok); t += 1e3; assert.equal(g.timeout().ev.t, 'time');
  assert.equal(g.turn, b); assert.equal(g.pass(a).err, 'turn'); assert.ok(g.view(a).players[a].timeup);
  g.pass(b); assert.equal(g.turn, c); g.pass(c); assert.equal(g.turn, b, 'ข้ามคนที่หมดเวลา');
  t += 60e3; assert.ok(g.timeout().ok); assert.equal(g.turn, c); assert.ok(!g.over);
  g.players[c].rack = [...'CATERSX']; const m = chooseMove(g.board, g.players[c].rack, 50, 3, D); assert.ok(g.play(c, m.tiles).ok); assert.equal(g.turn, c, 'เหลือคนเดียวเล่นต่อได้');
  t += 70e3; assert.ok(g.timeout().ok); assert.equal(g.over.reason, 'time'); for (const [i, r] of g.over.rows.entries()) { const sum = r.rack.reduce((s, l) => s + value(l), 0); assert.ok(sum > 0); assert.equal(r.minus, sum); assert.equal(r.plus, 0); assert.equal(g.players[i].score, r.before - sum); }
  assert.equal(g.over.rows[a].before, 40);
  assert.ok(!g.timeout().ok);
});
test('หมดเวลาระหว่างรอยอมรับคำสุดท้าย ถือว่ายอมรับ และคนที่เหลืออยู่ออก เกมจบ', () => {
  let t = 0; const g = new Game([{ name: 'a' }, { name: 'b' }], { clock: 60, mode: 'challenge' }, D, { rng: rng(9), now: () => t }), a = g.turn;
  g.bag.length = 0; g.players[a].rack = [...'CAT']; assert.ok(g.play(a, put('CAT', 7, 6)).ok); assert.ok(g.final); t += 80e3; assert.ok(g.timeout().ok); assert.equal(g.over.reason, 'out'); assert.equal(g.over.out, a);
  let u = 0; const h = new Game([{ name: 'a' }, { name: 'b' }, { name: 'c' }], { clock: 60 }, D, { rng: rng(9), now: () => u }); u += 60e3; h.timeout(); u += 60e3; h.timeout(); h.leave(h.turn); assert.equal(h.over.reason, 'time');
});
