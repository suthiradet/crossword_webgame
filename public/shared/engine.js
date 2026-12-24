// แกนของเกม: กระดาน เบี้ย พจนานุกรม ตรวจการวาง คิดคะแนน และหาตาเดิน
// ใช้ไฟล์เดียวกันทั้งบนเซิร์ฟเวอร์และในเบราว์เซอร์
export const N = 15, CELLS = N * N, CENTER = 112, RACK = 7, BINGO = 50;

// ตัวอักษร: [จำนวน, คะแนน]   '?' คือเบี้ยว่าง (blank)
export const TILES = {
  A: [8, 1], B: [2, 4], C: [3, 3], D: [4, 2], E: [12, 1], F: [2, 4], G: [3, 3], H: [3, 3], I: [8, 1],
  J: [1, 9], K: [1, 6], L: [5, 1], M: [3, 3], N: [6, 1], O: [7, 1], P: [3, 3], Q: [1, 10], R: [6, 1],
  S: [5, 1], T: [6, 1], U: [3, 2], V: [1, 5], W: [1, 5], X: [1, 8], Y: [2, 4], Z: [1, 9], '?': [2, 0],
};
export const value = l => TILES[l][1];

// ช่องพิเศษ: กำหนดหนึ่งเสี้ยวแล้วสะท้อนให้สมมาตรทั้ง 8 ทิศ
const SEED = {
  W3: [[0, 2]],
  W2: [[1, 5], [3, 3], [4, 6], [7, 7]],
  L3: [[2, 2], [5, 5], [0, 7]],
  L2: [[1, 1], [0, 5], [2, 4], [5, 7], [6, 6], [3, 7]],
};
export const PREMIUM = new Array(CELLS).fill('');
for (const k in SEED) for (const [a, b] of SEED[k])
  for (const [r, c] of [[a, b], [b, a]])
    for (const y of [r, 14 - r]) for (const x of [c, 14 - c]) PREMIUM[y * N + x] = k;

export function newBag(rng = Math.random) {
  const bag = [];
  for (const l in TILES) for (let i = 0; i < TILES[l][0]; i++) bag.push(l);
  return shuffle(bag, rng);
}
export function shuffle(a, rng = Math.random) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// ---------- พจนานุกรมแบบ DAWG ----------
// แต่ละขอบเป็นเลข 32 บิต: ตัวอักษร 0-4, จบคำ 5, ขอบสุดท้ายของโหนด 6, โหนดลูก 7 ขึ้นไป
export class Dict {
  constructor(edges) { this.e = edges; this.root = edges[0]; }
  static fromBase64(txt) {
    const bin = atob(txt.trim()), u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return new Dict(new Uint32Array(u8.buffer));
  }
  edge(node, ch) { // ch = 0..25  คืนค่าขอบ หรือ 0
    if (!node) return 0;
    for (let i = node; ; i++) { const e = this.e[i]; if ((e & 31) === ch) return e; if (e & 64) return 0; }
  }
  has(word) {
    let n = this.root, e = 0;
    if (word.length < 2) return false;
    for (let i = 0; i < word.length; i++) {
      const c = word.charCodeAt(i) - 65;
      if (c < 0 || c > 25) return false;
      e = this.edge(n, c); if (!e) return false; n = e >>> 7;
    }
    return !!(e & 32);
  }
}

// ---------- ตรวจการวางและคิดคะแนน ----------
// board: อาร์เรย์ 225 ช่อง ค่าเป็น null หรือ {l:'A', b:เป็นเบี้ยว่างหรือไม่}
// tiles: [{i:ช่อง, l:'A', b:bool}]
export function evaluate(board, tiles, dict = null) {
  const fail = err => ({ ok: false, err, words: [], score: 0 });
  if (!Array.isArray(tiles) || !tiles.length || tiles.length > RACK) return fail('empty');
  const put = new Map();
  for (const t of tiles) {
    if (!t || !Number.isInteger(t.i) || t.i < 0 || t.i >= CELLS || !/^[A-Z]$/.test(t.l)) return fail('bad');
    if (board[t.i] || put.has(t.i)) return fail('taken');
    put.set(t.i, t);
  }
  const at = i => put.get(i) || board[i];
  const rows = new Set(tiles.map(t => (t.i / N) | 0)), cols = new Set(tiles.map(t => t.i % N));
  if (rows.size > 1 && cols.size > 1) return fail('line');
  let across = rows.size === 1;
  const span = (i, d) => { // ช่วงคำที่ผ่านช่อง i ในแนว d (1 นอน, 15 ตั้ง)
    let a = i, b = i;
    while ((d === 1 ? a % N > 0 : a >= N) && at(a - d)) a -= d;
    while ((d === 1 ? b % N < 14 : b < CELLS - N) && at(b + d)) b += d;
    const out = []; for (let k = a; k <= b; k += d) out.push(k); return out;
  };
  if (tiles.length === 1) across = span(tiles[0].i, 1).length > 1 || span(tiles[0].i, N).length < 2;
  const D = across ? 1 : N, X = across ? N : 1;
  const main = span(tiles[0].i, D);
  if (tiles.some(t => !main.includes(t.i))) return fail('gap');
  const first = !board.some(Boolean);
  if (first) {
    if (!put.has(CENTER)) return fail('center');
    if (tiles.length < 2) return fail('short');
  }
  const words = [];
  const add = cells => {
    let sum = 0, mul = 1, w = '';
    for (const i of cells) {
      const t = at(i), v = t.b ? 0 : value(t.l), p = put.has(i) ? PREMIUM[i] : '';
      w += t.l; sum += v * (p === 'L2' ? 2 : p === 'L3' ? 3 : 1);
      if (p === 'W2') mul *= 2; if (p === 'W3') mul *= 3;
    }
    words.push({ w, cells, score: sum * mul, valid: dict ? dict.has(w) : null });
  };
  if (main.length > 1) add(main);
  for (const t of tiles) { const s = span(t.i, X); if (s.length > 1) add(s); }
  const touches = words.some(w => w.cells.some(i => !put.has(i)));
  if (!first && !touches) return fail('apart');
  if (!words.length) return fail('short');
  const bingo = tiles.length === RACK;
  const score = words.reduce((s, w) => s + w.score, 0) + (bingo ? BINGO : 0);
  const bad = dict ? words.filter(w => !w.valid).map(w => w.w) : [];
  return { ok: !bad.length, err: bad.length ? 'word' : null, bad, words, score, bingo };
}

// ---------- หาตาเดินทั้งหมด (วิธีของ Appel และ Jacobson) ----------
const drain = g => { for (;;) { const r = g.next(); if (r.done) return r.value; } };
// คิดเป็นช่วงสั้นๆ แล้วปล่อยให้งานอื่นได้ทำ ภาพจึงไม่สะดุดและห้องอื่นบนเซิร์ฟเวอร์ไม่ต้องรอ
export async function soon(g, slice = 6) {
  for (let t = performance.now(); ;) {
    const r = g.next(); if (r.done) return r.value;
    if (performance.now() - t > slice && !globalThis.document?.hidden) { await new Promise(f => setTimeout(f)); t = performance.now(); }
  }
}
export const generate = (board, rack, dict, limit) => drain(scan(board, rack, dict, limit));
export function* scan(board, rack, dict, limit = 60000) {
  const moves = [], seen = new Set(), empty = !board.some(Boolean);
  const cnt = new Array(27).fill(0);
  for (const l of rack) cnt[l === '?' ? 26 : l.charCodeAt(0) - 65]++;
  for (const across of [true, false]) {
    if (empty && !across) break;
    const ix = across ? (r, c) => r * N + c : (r, c) => c * N + r;
    for (let r = 0; r < N; r++) {
      const L = [], cross = [], anchor = [];
      for (let c = 0; c < N; c++) {
        const t = board[ix(r, c)]; L[c] = t ? t.l.charCodeAt(0) - 65 : -1;
      }
      for (let c = 0; c < N; c++) {
        cross[c] = 0x3ffffff; anchor[c] = false;
        if (L[c] >= 0) continue;
        let up = '', dn = '';
        for (let y = r - 1; y >= 0 && board[ix(y, c)]; y--) up = board[ix(y, c)].l + up;
        for (let y = r + 1; y < N && board[ix(y, c)]; y++) dn += board[ix(y, c)].l;
        if (up || dn) {
          let m = 0;
          for (let k = 0; k < 26; k++) if (dict.has(up + String.fromCharCode(65 + k) + dn)) m |= 1 << k;
          cross[c] = m; anchor[c] = true;
        }
        if (L[c - 1] >= 0 || L[c + 1] >= 0) anchor[c] = true;
        if (empty && ix(r, c) === CENTER) anchor[c] = true;
      }
      const placed = [];
      const record = () => {
        const tiles = placed.map(p => ({ i: ix(r, p.c), l: String.fromCharCode(65 + p.k), b: p.b }));
        const key = tiles.map(t => t.i + t.l + (t.b ? '*' : '')).sort().join();
        if (seen.has(key)) return; seen.add(key);
        const e = evaluate(board, tiles, dict);
        if (e.ok) moves.push({ tiles, score: e.score, words: e.words, bingo: e.bingo });
      };
      const right = (node, c, end, a) => {
        if (moves.length >= limit) return;
        if (c >= N || L[c] < 0) {
          if (end && c > a && placed.length) record();
          if (c >= N) return;
          if (!node) return;
          for (let i = node; ; i++) {
            const e = dict.e[i], k = e & 31;
            if (cross[c] & (1 << k)) for (const b of [false, true]) {
              const s = b ? 26 : k; if (!cnt[s]) continue;
              cnt[s]--; placed.push({ c, k, b });
              right(e >>> 7, c + 1, e & 32, a);
              placed.pop(); cnt[s]++;
            }
            if (e & 64) break;
          }
        } else { const e = dict.edge(node, L[c]); if (e) right(e >>> 7, c + 1, e & 32, a); }
      };
      const left = (node, a, room, len) => {
        // วางส่วนหน้าที่สะสมไว้ให้ชิดซ้ายของจุดยึด แล้วต่อไปทางขวา
        for (let i = 0; i < len; i++) placed[i].c = a - len + i;
        right(node, a, 0, a);
        if (!room || !node) return;
        for (let i = node; ; i++) {
          const e = dict.e[i], k = e & 31;
          for (const b of [false, true]) {
            const s = b ? 26 : k; if (!cnt[s]) continue;
            cnt[s]--; placed.push({ c: 0, k, b });
            left(e >>> 7, a, room - 1, len + 1);
            placed.pop(); cnt[s]++;
            for (let j = 0; j < len; j++) placed[j].c = a - len + j;
          }
          if (e & 64) break;
        }
      };
      for (let a = 0; a < N; a++) {
        if (!anchor[a]) continue;
        yield;
        if (a && L[a - 1] >= 0) {
          let s = a; while (s && L[s - 1] >= 0) s--;
          let node = dict.root, ok = true;
          for (let c = s; c < a; c++) { const e = dict.edge(node, L[c]); if (!e) { ok = false; break; } node = e >>> 7; }
          if (ok) right(node, a, 0, a);
        } else {
          let room = 0; while (a - room - 1 >= 0 && L[a - room - 1] < 0 && !anchor[a - room - 1]) room++;
          left(dict.root, a, Math.min(room, RACK - 1), 0);
        }
      }
    }
  }
  return moves.sort((a, b) => b.score - a.score);
}

// ---------- บอท ----------
const LEAVE = { '?': 22, S: 8, E: 4, R: 2, X: 3, Z: 3, A: 1, N: 1, T: 1, H: 1, L: 0, D: 0, C: 1, M: 1, P: 0, O: -1, I: -1, U: -3, Q: -8, V: -5, W: -3, J: -2, K: -1, G: -2, B: -2, F: -2, Y: 0 };
export function leaveValue(rack) {
  let v = 0, vow = 0; const n = {};
  for (const l of rack) { v += LEAVE[l]; if ('AEIOU'.includes(l)) vow++; if (n[l]) v -= 3; n[l] = 1; }
  return v - Math.abs(vow - (rack.length - vow)) * 1.2;
}
export function without(rack, tiles) {
  const r = rack.slice();
  for (const t of tiles) { const k = r.indexOf(t.b ? '?' : t.l); if (k < 0) return null; r.splice(k, 1); }
  return r;
}
// level 1 ง่าย, 2 กลาง, 3 เก่ง   คืน {type:'play',tiles} | {type:'exchange',letters} | {type:'pass'}
export const chooseMove = (...a) => drain(choosing(...a));
export function* choosing(board, rack, bagLeft, level, dicts, rng = Math.random) {
  const clean = m => m.words.every(w => !dicts.avoid.has(w.w));
  const moves = (yield* scan(board, rack, level === 3 ? dicts.full : dicts.common)).filter(clean);
  if (!moves.length && level < 3) moves.push(...(yield* scan(board, rack, dicts.full)).filter(clean).slice(-3));
  if (moves.length) {
    if (level === 1) {
      const soft = moves.filter(m => m.score <= 16 && !m.bingo), pool = soft.length ? soft.slice(0, 25) : moves.slice(-8);
      return { type: 'play', tiles: pool[Math.floor(rng() * pool.length)].tiles };
    }
    if (level === 2) {
      const top = moves.slice(0, Math.max(1, Math.min(6, Math.ceil(moves.length * .15))));
      return { type: 'play', tiles: top[Math.floor(rng() * top.length)].tiles };
    }
    let best = null, bv = -1e9;
    for (const m of moves.slice(0, 400)) {
      const left = without(rack, m.tiles);
      const v = m.score + (bagLeft ? leaveValue(left) : left.length ? -left.reduce((s, l) => s + value(l), 0) : 20);
      if (v > bv) { bv = v; best = m; }
    }
    return { type: 'play', tiles: best.tiles };
  }
  if (bagLeft >= RACK) return { type: 'exchange', letters: rack.filter(l => !'?SE'.includes(l)).slice(0, 5).concat(rack.every(l => '?SE'.includes(l)) ? [rack[0]] : []) };
  return { type: 'pass' };
}

// ตัวช่วย: คืนตาเดินที่แนะนำไม่เกิน n ตา โดยให้คำที่คนทั่วไปรู้จักมาก่อน
export function suggest(board, rack, dicts, n = 3) {
  const out = [], used = new Set();
  for (const d of [dicts.common, dicts.full]) {
    for (const m of generate(board, rack, d)) {
      const w = m.words[0].w;
      if (used.has(w) || m.words.some(x => dicts.avoid.has(x.w))) continue;
      used.add(w); out.push(m); if (out.length >= n) return out;
    }
  }
  return out;
}
export function makeDicts(full, common, avoid) {
  return { full: Dict.fromBase64(full), common: Dict.fromBase64(common), avoid: new Set(atob(avoid.trim()).split(' ')) };
}
