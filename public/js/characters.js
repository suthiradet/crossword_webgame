// ตัวละครคู่แข่ง: แก้วเครื่องดื่มมีหน้าตา ท่าทาง และคำพูดของตัวเอง
import * as THREE from 'three';
import { cv, tex } from './textures.js';

// kind: ทรงแก้ว, c: สีแก้ว, d: สีเครื่องดื่ม, pale: หน้าสีอ่อนสำหรับแก้วสีเข้ม
export const CHARS = [
  { name: 'ลาเต้', kind: 'mug', c: '#f1e4cf', d: '#c98d55', top: 'foam', trait: 'ใจเย็น สุภาพ' },
  { name: 'มอคค่า', kind: 'mug', c: '#6b3a26', d: '#4a2415', top: 'cream', pale: 1, trait: 'มั่นใจในตัวเอง' },
  { name: 'เอสเย็น', kind: 'glass', c: '#cfe6ea', d: '#7a4a2c', top: 'ice', trait: 'นิ่งและกวนนิดๆ' },
  { name: 'โกโก้', kind: 'mug', c: '#d8574a', d: '#5b2f1d', top: 'marsh', pale: 1, trait: 'ร่าเริง' },
  { name: 'ชาไทย', kind: 'glass', c: '#f3c79b', d: '#e2752e', top: 'straw', trait: 'ตื่นเต้นง่าย' },
  { name: 'คาปู', kind: 'mug', c: '#9fc3b4', d: '#e9d5b5', top: 'heart', trait: 'ขี้อาย' },
];
const LINES = {
  think: [['ขอดูดีๆ ก่อนนะ', 'อืม น่าสนใจ'], ['ตานี้ของง่าย', 'เตรียมตัวไว้เลย'], ['…', 'เย็นไว้'], ['คำไหนดีน้า', 'ลุ้นๆ'], ['โอ๊ย เลือกไม่ถูก', 'เดี๋ยวนะเดี๋ยว'], ['เอ่อ ขอคิดแป๊บ', 'อย่าจ้องสิ']],
  good: [['โชคดีจัง', 'ลงตัวพอดี'], ['บอกแล้วไง', 'ระดับนี้แหละ'], ['ก็งั้นๆ', 'ชิลๆ'], ['เย้ แต้มเยอะ', 'สนุกจัง'], ['ว้าวๆๆ', 'เห็นไหมเห็นไหม'], ['ได้จริงด้วย', 'เขินเลย']],
  low: [['ค่อยเป็นค่อยไป'], ['อุ่นเครื่องก่อน'], ['ประหยัดแรง'], ['น้อยแต่น่ารัก'], ['อ้าว ได้แค่นี้เหรอ'], ['ขอโทษนะ ได้นิดเดียว']],
  bingo: [['ครบ 7 ตัว ดีใจจัง'], ['นี่แหละแชมป์'], ['เจ็ดตัว เย็นเจี๊ยบ'], ['บิงโกกก!'], ['กรี๊ด 7 ตัว!'], ['เอ๊ะ ครบ 7 ตัวเหรอ']],
  swap: [['เบี้ยไม่เข้าทาง ขอเปลี่ยน'], ['เปลี่ยนอาวุธ'], ['เบี้ยพวกนี้ไม่เย็นพอ'], ['จั่วใหม่ๆ'], ['ไม่ไหวๆ ขอแลก'], ['ขอแลกหน่อยนะ']],
  pass: [['ตานี้ขอผ่านนะ'], ['ให้โอกาสก่อน'], ['ผ่าน'], ['พักก่อน'], ['ไปไม่ถูกเลย'], ['ขอข้ามไปก่อน']],
  wow: [['คำนี้สวยมาก'], ['ไม่เลวนี่'], ['โอเค ยอมรับ'], ['เก่งจังเลย'], ['โห แต้มขนาดนั้น'], ['สุดยอดเลย']],
  sad: [['พลาดไปแล้ว'], ['เป็นไปได้ยังไง'], ['ละลายเลย'], ['แง'], ['ไม่น่าเลย'], ['ว่าแล้วเชียว']],
  win: [['ขอบคุณที่เล่นด้วยกัน'], ['ตามคาด'], ['เย็นชนะร้อน'], ['ชนะแล้วว'], ['ชนะจริงดิ!'], ['ไม่อยากเชื่อเลย']],
  lose: [['เล่นดีมาก ยินดีด้วย'], ['ตาหน้าเอาคืน'], ['แพ้ก็ยังเย็นอยู่'], ['สนุกมาก อีกตานะ'], ['โอ๊ย เกือบแล้ว'], ['เก่งจริงๆ']],
};
export const line = (k, mood) => { const l = LINES[mood]?.[k]; return l ? l[Math.random() * l.length | 0] : ''; };

// ---------- ใบหน้า ----------
const faceTex = new Map();
function face(mood, pale) {
  const key = mood + pale; if (faceTex.has(key)) return faceTex.get(key);
  const [c, g] = cv(256), ink = pale ? '#fff1de' : '#33191a'; g.strokeStyle = g.fillStyle = ink; g.lineWidth = 11; g.lineCap = 'round';
  g.globalAlpha = .55; g.fillStyle = pale ? '#ff9d8a' : '#ee8f7d'; for (const x of [44, 212]) { g.beginPath(); g.ellipse(x, 150, 23, 14, 0, 0, 7); g.fill(); } g.globalAlpha = 1; g.fillStyle = ink;
  const eye = (x, y = 108, r = 17) => { g.beginPath(); g.ellipse(x, y, r, r * 1.25, 0, 0, 7); g.fill(); g.fillStyle = pale ? '#6b3a26' : '#fff'; g.beginPath(); g.arc(x + r * .35, y - r * .5, r * .36, 0, 7); g.fill(); g.fillStyle = ink; }, arc = (x, y, r, a, b) => { g.beginPath(); g.arc(x, y, r, a, b); g.stroke(); };
  if (mood === 'blink') { for (const x of [80, 176]) { g.beginPath(); g.moveTo(x - 18, 110); g.lineTo(x + 18, 110); g.stroke(); } arc(128, 146, 22, .3, Math.PI - .3); }
  else if (mood === 'happy') { arc(80, 118, 20, Math.PI + .2, -.2); arc(176, 118, 20, Math.PI + .2, -.2); g.beginPath(); g.moveTo(98, 146); g.quadraticCurveTo(128, 206, 158, 146); g.closePath(); g.fill(); }
  else if (mood === 'sad') { eye(80, 114, 14); eye(176, 114, 14); g.lineWidth = 8; g.beginPath(); g.moveTo(58, 82); g.lineTo(96, 70); g.moveTo(198, 82); g.lineTo(160, 70); g.stroke(); g.lineWidth = 11; arc(128, 186, 22, Math.PI + .4, -.4); }
  else if (mood === 'think') { eye(86, 98); eye(182, 98); g.beginPath(); g.moveTo(112, 162); g.quadraticCurveTo(130, 152, 150, 164); g.stroke(); g.lineWidth = 8; g.beginPath(); g.moveTo(156, 62); g.lineTo(200, 70); g.stroke(); }
  else if (mood === 'wow') { eye(80, 104, 21); eye(176, 104, 21); g.beginPath(); g.ellipse(128, 172, 15, 20, 0, 0, 7); g.fill(); }
  else { eye(80); eye(176); arc(128, 142, 24, .3, Math.PI - .3); }
  const t = tex(c); faceTex.set(key, t); return t;
}
const std = o => new THREE.MeshStandardMaterial({ roughness: .35, ...o });
export function buildCharacter(k) {
  const C = CHARS[k] || CHARS[0], root = new THREE.Group(), g = new THREE.Group(); root.add(g);
  const add = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const lathe = (pts, m) => add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 40), m), glass = C.kind === 'glass', skin = std({ color: C.c, side: THREE.DoubleSide }), R = glass ? 1.02 : 1.2, H = glass ? 2.75 : 2.05;
  if (glass) { lathe([[0, .2], [.8, .2], [.84, .26], [1.0, H * .84], [0, H * .84]], std({ color: C.d, roughness: .25 })); add(new THREE.CylinderGeometry(1.08, .88, H, 40, 1, true), new THREE.MeshPhysicalMaterial({ color: C.c, transparent: true, opacity: .34, roughness: .06, side: THREE.DoubleSide }), 0, H / 2 + .15, 0); }
  else { lathe([[0, .15], [.85, .15], [1.05, .3], [1.18, .8], [1.2, H], [1.27, H + .1], [1.12, H + .1], [1.08, H - .1], [0, H - .1]], skin); const h = add(new THREE.TorusGeometry(.5, .14, 10, 26), skin, -1.45, 1.15, -.1); h.rotation.y = .2; }
  // หน้าติดบนผิวโค้งด้านหน้า
  const fm = new THREE.MeshBasicMaterial({ map: face('idle', C.pale), transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3 }), f = new THREE.Mesh(new THREE.CylinderGeometry(R + .06, R + (glass ? -.06 : .04), 1.5, 24, 1, true, -.68, 1.36), fm); f.position.y = glass ? 1.35 : 1.15; g.add(f);
  // แขนและเท้า
  const limb = std({ color: C.pale ? '#fbe3c8' : '#5a3226' }), arms = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(s * (R + .05), 1.05, .15); const a = new THREE.Mesh(new THREE.CapsuleGeometry(.1, .5, 4, 8), limb); a.position.y = -.3; a.castShadow = true; const hand = new THREE.Mesh(new THREE.SphereGeometry(.17, 12, 10), limb); hand.position.y = -.64; hand.castShadow = true; p.add(a, hand); p.rotation.z = s * .5; g.add(p); return p; });
  for (const s of [-1, 1]) { const o = add(new THREE.SphereGeometry(.3, 14, 10), limb, s * .45, .13, .35); o.scale.set(1, .5, 1.35); }
  // ของแต่งด้านบน
  const cream = std({ color: '#fff4e2', roughness: .6 }), y = H + (glass ? .1 : .02);
  if (C.top === 'foam' || C.top === 'heart') { const o = add(new THREE.SphereGeometry(1.06, 30, 14, 0, Math.PI * 2, 0, Math.PI / 2), cream, 0, y - .06, 0); o.scale.y = .42; if (C.top === 'heart') { const s = new THREE.Shape(); s.moveTo(0, -.3); s.bezierCurveTo(-.6, .1, -.3, .5, 0, .2); s.bezierCurveTo(.3, .5, .6, .1, 0, -.3); const m = add(new THREE.ExtrudeGeometry(s, { depth: .08, bevelEnabled: false }), std({ color: '#a5683a' }), 0, y + .33, .1); m.rotation.x = -1.35; } else for (let i = 0; i < 3; i++) add(new THREE.TorusGeometry(.2 + i * .22, .035, 6, 30), std({ color: '#c98d55' }), 0, y + .38 - i * .055, 0).rotation.x = Math.PI / 2; }
  if (C.top === 'cream') [[.95, 0, .42], [.68, .38, .36], [.4, .7, .3]].forEach(([r, h, q]) => { const o = add(new THREE.TorusGeometry(r * .55, q, 12, 30), cream, 0, y + h + .1, 0); o.rotation.x = Math.PI / 2; }), add(new THREE.ConeGeometry(.2, .4, 14), cream, 0, y + 1.15, 0), add(new THREE.SphereGeometry(.2, 14, 12), std({ color: '#c2303a', roughness: .2 }), .1, y + 1.33, .1);
  if (C.top === 'marsh') [[-.4, .1, .3, .3], [.42, .12, .1, -.4], [0, .3, -.35, .2], [.05, .48, .2, .5]].forEach(([x, h, z, r]) => { const o = add(new THREE.CylinderGeometry(.33, .33, .42, 18), cream, x, y + h, z); o.rotation.set(r, r * 2, r); });
  if (C.top === 'ice') [[-.35, 0, .2], [.36, .05, .1], [0, .1, -.4]].forEach(([x, h, z], i) => { const o = add(new THREE.BoxGeometry(.62, .62, .62), new THREE.MeshPhysicalMaterial({ color: '#e4f6fa', transparent: true, opacity: .72, roughness: .05 }), x, y - .2 + h, z); o.rotation.set(i, i * 2, .4); });
  if (C.top === 'ice' || C.top === 'straw') { const o = add(new THREE.CylinderGeometry(.09, .09, 2.2, 12), std({ color: C.top === 'ice' ? '#2b78a8' : '#fff1e0' }), .42, y + .55, -.1); o.rotation.z = -.22; }
  if (C.top === 'straw') { const o = add(new THREE.SphereGeometry(1, 26, 12, 0, 7, 0, Math.PI / 2), std({ color: '#f7a864', roughness: .5 }), 0, y - .1, 0); o.scale.y = .34; }

  const st = { mood: 'idle', until: 0, from: 0, on: false, seed: k * 1.7, shown: '' };
  const set = m => { if (st.shown !== m) { st.shown = m; fm.map = face(m, C.pale); } };
  root.userData = {
    mood(m, ms = 1800) { st.mood = m; st.from = performance.now(); st.until = st.from + ms; },
    active(on) { st.on = on; },
    get moving() { return performance.now() < st.until; },
    tick(t) {
      const now = performance.now(), live = now < st.until, m = live ? st.mood : st.on ? 'think' : 'idle', k = (now - st.from) / 1000, b = t + st.seed;
      set(m === 'idle' && (b % 4.3) < .14 ? 'blink' : m === 'talk' ? 'idle' : m);
      let y = 0, rz = 0, ry = 0, sq = 1 + Math.sin(b * 2) * .012, la = .5, ra = .5;
      if (m === 'happy') { y = Math.abs(Math.sin(k * 8)) * .75; sq = 1 + Math.sin(k * 16) * .07; la = ra = 2.5 + Math.sin(k * 16) * .3; }
      else if (m === 'wow') { y = Math.max(0, Math.sin(Math.min(k * 6, Math.PI))) * .5; la = ra = 1.7; }
      else if (m === 'sad') { sq = .9; rz = Math.sin(k * 2.4) * .06; la = ra = .15; }
      else if (m === 'think') { rz = Math.sin(b * 1.3) * .09; ra = 2.3 + Math.sin(b * 3) * .1; }
      else if (m === 'talk') { sq = 1 + Math.sin(k * 14) * .03; ra = 1.4 + Math.sin(k * 9) * .4; }
      if (m === 'spin') { ry = k * 9; y = Math.abs(Math.sin(k * 7)) * .9; set('happy'); la = ra = 2.6; }
      g.position.y += (y - g.position.y) * .4; g.rotation.z += (rz - g.rotation.z) * .2; g.rotation.y = ry; g.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq)); arms[0].rotation.z += (-la - arms[0].rotation.z) * .3; arms[1].rotation.z += (ra - arms[1].rotation.z) * .3;
      return m !== 'idle';
    },
  };
  return root;
}
// รูปหน้าตัวละครแบบ 2 มิติสำหรับหน้าจอ
export function avatar(k) {
  const C = CHARS[k] || CHARS[0], ink = C.pale ? '#fff1de' : '#33191a', gl = C.kind === 'glass';
  const top = { foam: '<ellipse cx="24" cy="13" rx="13" ry="5" fill="#fff4e2"/>', heart: '<ellipse cx="24" cy="13" rx="13" ry="5" fill="#fff4e2"/><path d="M24 15c-4-3-3-5-1.5-5 1 0 1.5 1 1.5 1s.5-1 1.5-1c1.5 0 2.5 2-1.5 5z" fill="#a5683a"/>', cream: '<ellipse cx="24" cy="12" rx="12" ry="5" fill="#fff4e2"/><ellipse cx="24" cy="8" rx="7" ry="4" fill="#fff4e2"/><circle cx="25" cy="4.5" r="2.5" fill="#c2303a"/>', marsh: '<rect x="13" y="7" width="9" height="8" rx="2.5" fill="#fff4e2"/><rect x="24" y="6" width="9" height="9" rx="2.5" fill="#fff4e2" transform="rotate(12 28 10)"/>', ice: '<path d="M29 2l-3 14" stroke="#2b78a8" stroke-width="2.5"/><rect x="14" y="7" width="8" height="8" rx="1.5" fill="#e4f6fa"/><rect x="23" y="8" width="8" height="8" rx="1.5" fill="#cfeaf0"/>', straw: '<path d="M30 1l-3 14" stroke="#fff1e0" stroke-width="2.5"/><ellipse cx="24" cy="13" rx="12" ry="4" fill="#f7a864"/>' }[C.top];
  return `<svg class="av" viewBox="0 0 48 48" aria-hidden="true">${gl ? '' : `<path d="M12 23c-7-1-7 12 1 11" fill="none" stroke="${C.c}" stroke-width="3.5"/>`}${top}<path d="${gl ? 'M12 13h24l-3 31H15z' : 'M10.5 14h27v17c0 8-5 13-13.5 13s-13.5-5-13.5-13z'}" fill="${gl ? C.d : C.c}"/><circle cx="19" cy="26" r="2.3" fill="${gl ? '#33191a' : ink}"/><circle cx="29" cy="26" r="2.3" fill="${gl ? '#33191a' : ink}"/><path d="M20.5 32c2 2.5 5 2.5 7 0" fill="none" stroke="${gl ? '#33191a' : ink}" stroke-width="2" stroke-linecap="round"/></svg>`.replace(/(\d)\.(\d)00/g, '$1.$2');
}
