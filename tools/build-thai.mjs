// สร้าง public/shared/thai.txt จาก yaitron.xml (LEXiTRON ของเนคเทค)   node tools/build-thai.mjs <yaitron.xml>
import { readFileSync, writeFileSync } from 'node:fs';
import { makeDicts } from '../public/shared/engine.js';
const x = readFileSync(process.argv[2], 'utf8'), un = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const rd = f => readFileSync(new URL('../public/shared/' + f, import.meta.url), 'utf8'), D = makeDicts(rd('full.txt'), rd('common.txt'), rd('avoid.txt'));
const en = new Map(), back = new Map(), freq = new Map(); const push = (m, k, v) => m.has(k) ? m.get(k).push(v) : m.set(k, [v]);
const seg = new Intl.Segmenter('th', { granularity: 'word' });
for (const m of x.matchAll(/<entry lang=['"](\w+)['"]>([\s\S]*?)<\/entry>/g)) {
  const g = t => { const r = m[2].match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)); return r ? un(r[1]).replace(/\s+/g, ' ').trim() : ''; };
  const h = g('headword'), t = g('translation');
  if (m[1] === 'eng') { if (/^[a-z]{2,15}$/.test(h) && t) push(en, h, { pos: g('pos'), t, sim: g('translation-similar') }); }
  else { if (/^[a-z]{2,15}$/.test(t)) push(back, t, { pos: g('pos'), t: h }); for (const s of seg.segment(g('example') + ' ' + g('definition'))) if (s.isWordLike) freq.set(s.segment, (freq.get(s.segment) || 0) + 1); }
}
const common = t => { const w = [...seg.segment(t)].filter(s => s.isWordLike).map(s => freq.get(s.segment) || 0); return w.length ? Math.log10(1 + Math.min(...w)) : 0; };
const POS = { N: 'น.', V: 'ก.', VI: 'ก.', VT: 'ก.', AUX: 'ก.', ADJ: 'ว.', ADV: 'ว.', PREP: 'บุพ.', CONJ: 'สัน.', PRON: 'สรรพ.', INT: 'อุทาน', IDM: 'สำนวน', PHRV: 'ก.', ABBR: 'ย่อ' };
const SLANG = /สแลง|ไม่เป็นทางการ|โบราณ|หยาบ|ภาษาพูด|ในแง่ร้าย|ดูถูก/;
const pick = w => {
  const bk = back.get(w) || [], bs = new Map(bk.map(b => [b.t, common(b.t)])), list = (en.get(w) || []).map((s, i) => {
    let v = common(s.t) - i * .02; if (bs.has(s.t)) v += 4 + bs.get(s.t); else if (s.sim.split(/,\s*/).some(k => bs.has(k))) v += 2.5;
    if (s.pos === 'SL' || SLANG.test(s.t)) v -= 9; if (/[(（]/.test(s.t)) v -= .8; if (s.t.length > 20) v -= 1; if (s.t.length > 34) v -= 1.5; return { ...s, v }; });
  if (!list.length) for (const b of bk) list.push({ ...b, v: common(b.t) });
  list.sort((a, b) => b.v - a.v); const out = [], seen = new Set();
  for (const s of list) { const t = s.t.replace(/[|\t\n]/g, ' ').replace(/^[\s\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]+/, '').replace(/\s*\((?:คำ)?(?:สแลง|ไม่เป็นทางการ|โบราณ)[^)]*\)/g, '').trim(); if (!t || seen.has(t) || [...seen].some(q => t.startsWith(q) && t.length < q.length + 6)) continue; if (out.length && s.v < -5) break; seen.add(t); out.push((POS[s.pos] || '') + ':' + (t.length > 60 ? t.slice(0, 58) + '…' : t)); if (out.length === 3) break; }
  return out.join('|');
};
const keys = [...new Set([...en.keys(), ...back.keys()])].filter(w => D.full.has(w.toUpperCase())).sort(), lines = [];
for (const w of keys) { const p = pick(w); if (p) lines.push(w + '\t' + p); }
for (const l of readFileSync(new URL('../data/thai-extra.tsv', import.meta.url), 'utf8').split('\n')) if (l.includes('\t')) { const k = l.split('\t')[0]; if (!D.full.has(k.toUpperCase())) { console.log('ไม่อยู่ในคลังคำ:', k); continue; } const i = lines.findIndex(x => x.startsWith(k + '\t')); i < 0 ? lines.push(l) : lines[i] = l; } // ความหมายที่เรียบเรียงเองทับของเดิม
// คำกริยาที่เปลี่ยนรูป: บอกความหมายด้วย ไม่ใช่แค่ "กริยาช่องที่ 2 ของ ..."
const map = new Map(lines.map(l => l.split('\t')));
for (const [w, g] of map) {
  map.set(w, [...new Set(g.split('|').map(x => {
    const m = x.match(/(?:กริยา|กิริยา)ช่อง[^a-z]*(?:ของ|จาก)[^a-z]*([a-z]+)/); if (!m || m[1] === w) return x;
    const b = map.get(m[1])?.split('|').find(y => y.startsWith('ก.:') && !/กริยาช่อง|กิริยาช่อง/.test(y)); return b ? `${b.replace(/\s*\([^)]*\)/g, '')} (${/2/.test(x) ? 'อดีต' : 'ช่อง 3 '}ของ ${m[1]})` : x;
  }))].join('|'));
}
lines.length = 0; for (const [w, g] of map) lines.push(w + '\t' + g);
lines.sort();
writeFileSync(new URL('../public/shared/thai.txt', import.meta.url), lines.join('\n') + '\n'); console.log(lines.length, 'คำ', (Buffer.byteLength(lines.join('\n')) / 1024 | 0) + ' KB');
