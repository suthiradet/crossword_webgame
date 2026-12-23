// สร้างพจนานุกรม DAWG จากรายการคำ (ผลลัพธ์อยู่ที่ public/shared/*.txt เป็น base64)
import { readFileSync, writeFileSync } from 'node:fs';
const read = f => readFileSync(new URL('../data/' + f, import.meta.url), 'utf8').split(/\s+/).map(s => s.trim().toUpperCase()).filter(w => /^[A-Z]{2,15}$/.test(w));
const extra = read('extra.txt');
const full = [...new Set([...read('enable1.txt'), ...extra])].sort();
const set = new Set(full);
const avoid = new Set(read('avoid.txt'));               // คำหยาบ: ลงได้ แต่บอทและตัวช่วยจะไม่แนะนำ
const common = [...new Set(read('common.txt'))].filter(w => set.has(w) && !avoid.has(w)).sort();

function build(words) {
  let id = 0; const mk = () => ({ id: id++, end: false, kids: new Map() });
  const root = mk(), reg = new Map(), stack = []; let prev = '';
  const sig = n => (n.end ? '1' : '0') + [...n.kids].map(([k, v]) => k + v.id).join();
  const fold = d => { while (stack.length > d) { const { p, k, n } = stack.pop(), s = sig(n); if (reg.has(s)) p.kids.set(k, reg.get(s)); else reg.set(s, n); } };
  for (const w of words) {
    let c = 0; while (c < w.length && c < prev.length && w[c] === prev[c]) c++;
    fold(c); let n = stack.length ? stack.at(-1).n : root;
    for (const k of w.slice(c)) { const x = mk(); n.kids.set(k, x); stack.push({ p: n, k, n: x }); n = x; }
    n.end = true; prev = w;
  }
  fold(0);
  const pos = new Map([[root, 1]]), order = [root]; let at = 1 + root.kids.size;
  for (let i = 0; i < order.length; i++) for (const n of order[i].kids.values()) if (n.kids.size && !pos.has(n)) { pos.set(n, at); at += n.kids.size; order.push(n); }
  const out = new Uint32Array(at); out[0] = 1;
  for (const n of order) { let i = pos.get(n), left = n.kids.size; for (const [k, v] of n.kids) out[i++] = (k.charCodeAt(0) - 65) | (v.end ? 32 : 0) | (--left ? 0 : 64) | ((pos.get(v) || 0) << 7); }
  return out;
}
for (const [name, words] of [['full', full], ['common', common]]) {
  const b = Buffer.from(build(words).buffer).toString('base64');
  writeFileSync(new URL(`../public/shared/${name}.txt`, import.meta.url), b);
  console.log(name, words.length, 'คำ', (b.length / 1024 | 0) + ' KB');
}
writeFileSync(new URL('../public/shared/avoid.txt', import.meta.url), Buffer.from([...avoid].filter(w => set.has(w)).join(' ')).toString('base64'));
