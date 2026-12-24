// สรุปหลังเกม: เล่นย้อนทุกตาเพื่อหาคำที่ดีกว่า และวาดกราฟคะแนน
import { evaluate, scan, soon } from '../shared/engine.js';

export const HUES = ['#d95f36', '#1f9c8a', '#c08a1e', '#9a6fe0']; // ผ่านการตรวจตาบอดสีบนพื้น #2b1b22
const str = b => b.map(t => !t ? '.' : t.b ? t.l.toLowerCase() : t.l).join('');

export async function analyse(v, dicts, tick = () => {}) {
  const board = new Array(225).fill(null), racks = new Map((v.hist || []).map(h => [h.seq, h.rack])), cum = v.players.map(() => 0), out = []; let last = null;
  const evs = v.log.filter(e => ['play', 'exchange', 'pass', 'challenge'].includes(e.t));
  for (const [k, e] of evs.entries()) {
    if (e.t === 'challenge') { if (e.won && last) { for (const t of e.tiles) board[t.i] = null; cum[e.target] += e.score; last.undone = true; last.cum = cum.slice(); } continue; }
    const rack = racks.get(e.seq), T = { n: out.length + 1, pi: e.pi, t: e.t, score: e.score || 0, w: e.words?.[0].w || '', bingo: e.bingo, before: str(board), best: null };
    if (rack) { const m = (await soon(scan(board, rack, dicts.common))).find(m => m.words.every(w => !dicts.avoid.has(w.w))); if (m) T.best = { w: m.words[0].w, score: m.score, tiles: m.tiles, cells: m.words[0].cells }; }
    if (e.t === 'play') { T.cells = evaluate(board, e.tiles).words[0]?.cells; for (const t of e.tiles) board[t.i] = { l: t.l, b: t.b }; cum[e.pi] += e.score; }
    T.cum = cum.slice(); out.push(T); last = T; if (k % 4 === 3) { tick(k / evs.length); await new Promise(r => setTimeout(r)); }
  }
  return out;
}
export function stats(turns, pi) {
  const mine = turns.filter(t => t.pi === pi), plays = mine.filter(t => t.t === 'play' && !t.undone), rated = mine.filter(t => t.best && !t.undone), got = rated.reduce((s, t) => s + t.score, 0), can = rated.reduce((s, t) => s + Math.max(t.score, t.best.score), 0);
  return { avg: mine.length ? plays.reduce((s, t) => s + t.score, 0) / mine.length : 0, eff: can ? Math.round(got / can * 100) : null, long: plays.reduce((a, t) => t.w.length > a.length ? t.w : a, ''), top: plays.reduce((a, t) => !a || t.score > a.score ? t : a, null), bingos: plays.filter(t => t.bingo).length,
    miss: mine.filter(t => t.best && t.best.score > t.score + 3 && !t.undone).sort((a, b) => (b.best.score - b.score) - (a.best.score - a.score)).slice(0, 3) };
}
// กราฟเส้นคะแนนสะสม: series = [{name, color, get(turn)}]
export function chart(box, turns, series) {
  const W = Math.max(280, box.clientWidth), H = 210, L = 34, R = 86, T = 12, B = 26, n = turns.length, max = Math.max(20, ...turns.flatMap(t => series.map(s => s.get(t)))), step = [10, 20, 25, 50, 100, 200, 250].find(s => max / s <= 5) || 500, top = Math.ceil(max / step) * step, X = k => L + (W - L - R) * (n ? k / n : 0), Y = v => T + (H - T - B) * (1 - v / top), ns = 'http://www.w3.org/2000/svg';
  const el = (t, a, p, txt) => { const e = document.createElementNS(ns, t); for (const k in a) e.setAttribute(k, a[k]); if (txt !== undefined) e.textContent = txt; p?.append(e); return e; }, svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': 'กราฟคะแนนสะสมในแต่ละตา' });
  for (let v = 0; v <= top; v += step) { el('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), stroke: '#4a313a', 'stroke-width': 1 }, svg); el('text', { x: L - 7, y: Y(v) + 5, 'text-anchor': 'end', class: 'ax' }, svg, v); }
  el('text', { x: L, y: H - 6, class: 'ax' }, svg, 'เริ่ม'); el('text', { x: W - R, y: H - 6, 'text-anchor': 'end', class: 'ax' }, svg, `ตาที่ ${n}`);
  const ends = series.map((s, i) => ({ i, y: Y(n ? s.get(turns[n - 1]) : 0) })).sort((a, b) => a.y - b.y); ends.forEach((e, k) => { if (k) e.y = Math.max(e.y, ends[k - 1].y + 17); }); const over = ends.at(-1).y - (H - B); if (over > 0) ends.forEach(e => e.y -= over);
  series.forEach((s, i) => { el('path', { d: 'M' + [[X(0), Y(0)], ...turns.map((t, k) => [X(k + 1), Y(s.get(t))])].map(p => p.map(q => q.toFixed(1)).join()).join('L'), fill: 'none', stroke: s.color, 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg); if (n) el('circle', { cx: X(n), cy: Y(s.get(turns[n - 1])), r: 4.5, fill: s.color, stroke: '#2b1b22', 'stroke-width': 2 }, svg); });
  for (const e of ends) el('text', { x: W - R + 10, y: e.y + 5, class: 'lb' }, svg, series[e.i].name.slice(0, 9));
  const line = el('line', { y1: T, y2: H - B, stroke: '#fbeee3', 'stroke-width': 1, opacity: 0 }, svg), dots = series.map(s => el('circle', { r: 4, fill: s.color, stroke: '#2b1b22', 'stroke-width': 2, opacity: 0 }, svg)), tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true;
  const show = k => { const t = turns[k - 1]; line.setAttribute('x1', X(k)); line.setAttribute('x2', X(k)); line.setAttribute('opacity', .5); dots.forEach((d, i) => { d.setAttribute('cx', X(k)); d.setAttribute('cy', Y(series[i].get(t))); d.setAttribute('opacity', 1); }); tip.replaceChildren(); const h = document.createElement('b'); h.textContent = `ตาที่ ${k}${t.w ? ' ' + t.w + ' +' + t.score : ''}`; tip.append(h); series.forEach(s => { const p = document.createElement('span'), d = document.createElement('i'); d.style.background = s.color; p.append(d, `${s.name} ${s.get(t)}`); tip.append(p); }); tip.hidden = false; tip.style.left = Math.min(W - 150, Math.max(0, X(k) + (k > n / 2 ? -158 : 12))) + 'px'; }, hide = () => { tip.hidden = true; for (const e of [line, ...dots]) e.setAttribute('opacity', 0); };
  svg.addEventListener('pointermove', e => { const r = svg.getBoundingClientRect(), k = Math.round(((e.clientX - r.left) * W / r.width - L) / (W - L - R) * n); if (n) show(Math.max(1, Math.min(n, k))); }); svg.addEventListener('pointerleave', hide);
  const lg = document.createElement('div'); lg.className = 'lgd'; series.forEach(s => { const p = document.createElement('span'), d = document.createElement('i'); d.style.background = s.color; p.append(d, s.name); lg.append(p); }); box.replaceChildren(lg, svg, tip);
}
