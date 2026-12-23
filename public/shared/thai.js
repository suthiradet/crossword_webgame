// คำแปลไทย: หาคำตรงก่อน ถ้าไม่มีจึงถอดรูปผันกลับไปหาคำหลัก
const VOW = /[aeiou]/, DBL = /([bdfgklmnprstvz])\1$/;
// คืนรายการ [คำหลักที่เป็นไปได้, ความสัมพันธ์]
export function bases(w) {
  const out = [], add = (b, r) => b.length > 1 && VOW.test(b + (b.includes('y') ? 'a' : '')) && out.push([b, r]), end = s => w.endsWith(s), cut = n => w.slice(0, -n);
  const stem = (n, r) => { const b = cut(n); if (DBL.test(b)) add(b.slice(0, -1), r); const e = /^[^aeiou]*[aeiouy][^aeiouwxy]$/.test(b) && !DBL.test(b); if (e) add(b + 'e', r); add(b, r); if (!e) add(b + 'e', r); if (b.endsWith('i')) add(b.slice(0, -1) + 'y', r); };
  if (end('ies')) add(cut(3) + 'y', 's'); if (end('ves')) { add(cut(3) + 'f', 's'); add(cut(3) + 'fe', 's'); }
  if (end('s') && !end('ss')) { add(cut(1), 's'); if (end('es')) add(cut(2), 's'); if (end('sses') || end('zzes')) add(cut(3), 's'); } if (end('men')) add(cut(3) + 'man', 's');
  if (end('ing')) { stem(3, 'ing'); if (end('ying')) add(cut(4) + 'ie', 'ing'); } if (end('ed')) stem(2, 'ed');
  if (end('est')) stem(3, 'est'); if (end('er')) stem(2, 'er'); if (end('or')) stem(2, 'er');
  if (end('ily')) add(cut(3) + 'y', 'ly'); if (end('ly')) { add(cut(2), 'ly'); add(cut(1) + 'e', 'ly'); } if (end('iness')) add(cut(5) + 'y', 'ness'); if (end('ness')) add(cut(4), 'ness');
  if (end('y')) stem(1, 'y'); if (end('able') || end('ible')) stem(4, 'able'); if (end('less')) add(cut(4), 'less'); if (end('ful')) add(cut(3), 'ful'); if (end('ish')) stem(3, 'y'); if (end('like')) add(cut(4), 'y');
  for (const [p, r] of [['un', 'un'], ['non', 'un'], ['re', 're'], ['mis', 'mis'], ['out', 'out'], ['over', 'over']]) if (w.startsWith(p) && w.length > p.length + 2) add(w.slice(p.length), r);
  return out;
}
export const REL = { s: 'รูปเติม s ของ', ing: 'รูป -ing ของ', ed: 'รูปอดีตของ', est: 'ขั้นสุดของ', er: 'ขั้นกว่า หรือผู้ทำ จากคำว่า', ly: 'คำขยาย จากคำว่า', ness: 'คำนาม จากคำว่า', y: 'คำคุณศัพท์ จากคำว่า', able: 'สามารถ… จากคำว่า', less: 'ไม่มี… จากคำว่า', ful: 'เต็มไปด้วย… จากคำว่า', un: 'ตรงข้ามกับ', re: 'ทำซ้ำ จากคำว่า', mis: 'ทำผิดพลาด จากคำว่า', out: 'ทำได้เหนือกว่า จากคำว่า', over: 'มากเกินไป จากคำว่า' };

export class Thai {
  constructor(text) { this.m = new Map(text.split('\n').filter(Boolean).map(l => { const k = l.indexOf('\t'); return [l.slice(0, k), l.slice(k + 1)]; })); }
  get(w) { const v = this.m.get(w); return v ? v.split('|').map(s => { const k = s.indexOf(':'); return { pos: s.slice(0, k), t: s.slice(k + 1) }; }) : null; }
  look(word) { // {th:[{pos,t}], base, note} หรือ null
    const w = word.toLowerCase(), own = this.get(w); if (own) { const r = own[0].t.match(/ช่อง.*ของ|พหูพจน์|รูป|ย่อ/) && own[0].t.match(/ของ(?:คำว่า)? ?([a-z]+)$/), b = r && this.get(r[1]); return b ? { th: b, base: r[1].toUpperCase(), note: own[0].t.slice(0, r.index) + 'ของ' } : { th: own }; }
    let q = bases(w); for (let d = 0; d < 2; d++) { for (const [b, r] of q) { const t = this.get(b); if (t) return { th: t, base: b.toUpperCase(), note: REL[r] }; } q = q.flatMap(([b, r]) => bases(b).map(([c]) => [c, r])); }
    return null;
  }
}
