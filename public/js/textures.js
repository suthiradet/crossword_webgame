// พื้นผิวทั้งหมดวาดด้วยแคนวาส ไม่ต้องโหลดรูปภาพ
import * as THREE from 'three';
import { N, PREMIUM, value } from '../shared/engine.js';

export const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export function tex(c, color = true) { const t = new THREE.CanvasTexture(c); if (color) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; }

export function wood({ w = 1024, h = 1024, base, dark, light, planks = 0, lines = 260, alpha = .13 }) {
  const [c, g] = cv(w, h); g.fillStyle = base; g.fillRect(0, 0, w, h);
  const strips = planks || 1, sh = h / strips;
  for (let p = 0; p < strips; p++) {
    g.save(); g.beginPath(); g.rect(0, p * sh, w, sh); g.clip();
    g.fillStyle = rnd() < .5 ? dark : light; g.globalAlpha = .06 + rnd() * .16; g.fillRect(0, p * sh, w, sh);
    const ky = p * sh + sh * (.25 + rnd() * .5), kx = w * rnd(), kr = sh * .3, amp = sh * .12;
    for (let i = 0; i < lines / strips; i++) {
      const y0 = p * sh + rnd() * sh; g.strokeStyle = rnd() < .62 ? dark : light; g.globalAlpha = alpha * (.3 + rnd()); g.lineWidth = .5 + rnd() * 2.6 * (h / 1024);
      const f = 1 + rnd() * .4, ph = p * 2.1; g.beginPath();
      for (let x = -10; x <= w + 10; x += w / 40) {
        const d = Math.exp(-((x - kx) ** 2) / (w * w * .012)), y = y0 + Math.sin(x / w * 5 * f + ph) * amp * .35 + Math.sign(y0 - ky) * d * kr * Math.exp(-Math.abs(y0 - ky) / kr);
        x < 0 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      g.stroke();
    }
    g.globalAlpha = .55; g.fillStyle = dark; if (planks) g.fillRect(0, p * sh, w, 2.5);
    g.restore();
  }
  for (let i = 0; i < w * 3; i++) { g.globalAlpha = .05 + rnd() * .09; g.fillStyle = rnd() < .6 ? dark : light; g.fillRect(rnd() * w, rnd() * h, 3 + rnd() * 16, 1); }
  return c;
}

export const PCOL = { '': '#24423b', W3: '#b32a18', W2: '#f0a392', L3: '#0f5688', L2: '#8fd0e0' };
// big = ตัวเลขใหญ่ตัวเดียว ช่องคูณทั้งคำมีกรอบ (แยกออกได้แม้ตาบอดสี) / ไม่ big = มีคำกำกับ
export function boardTexture(big = false) {
  const S = 136, M = 4, [c, g] = cv(N * S); g.fillStyle = '#1b302b'; g.fillRect(0, 0, c.width, c.width);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < N * N; i++) {
    const x = (i % N) * S, y = ((i / N) | 0) * S, p = PREMIUM[i], mid = i === 112;
    g.fillStyle = PCOL[p]; g.fillRect(x + M, y + M, S - 2 * M, S - 2 * M);
    for (let k = 0; k < 60; k++) { g.globalAlpha = .05; g.fillStyle = rnd() < .5 ? '#000' : '#fff'; g.fillRect(x + M + rnd() * (S - 12), y + M + rnd() * (S - 12), 2 + rnd() * 5, 1.5); } g.globalAlpha = 1;
    if (mid) { star(g, x + S / 2, y + S / 2 + 2, 46, '#7d241a'); continue; }
    if (!p) continue;
    g.fillStyle = p === 'W3' || p === 'L3' ? '#ffffff' : '#1c1014';
    if (big) {
      if (p[0] === 'W') { g.strokeStyle = g.fillStyle; g.lineWidth = 7; g.strokeRect(x + 13, y + 13, S - 26, S - 26); }
      g.font = '600 74px Mitr'; g.fillText('×', x + S / 2 - 30, y + S / 2 + 3); g.font = '600 100px Mitr'; g.fillText(p[1], x + S / 2 + 18, y + S / 2 + 4); continue;
    }
    g.font = '600 39px Mitr'; g.fillText(p[0] === 'W' ? 'คำ' : 'ตัว', x + S / 2, y + 47);
    g.font = '600 62px Mitr'; g.fillText('×' + p[1], x + S / 2, y + 93);
  }
  return tex(c);
}
export function star(g, x, y, r, fill) {
  g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? r * .46 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fillStyle = fill; g.fill();
}

let ink = '#120805', blankInk = '#b01f0c';
export function setInk(a, b) { ink = a; blankInk = b; for (const m of faces.values()) { m.map.dispose(); m.dispose(); } faces.clear(); }
export function nameMaterial(g) { // ตัวอักษรชื่อผู้ชนะ รองรับภาษาไทย
  const [c, x] = cv(256); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = ink; x.font = '600 138px Mitr'; const w = x.measureText(g).width; if (w > 215) x.font = `600 ${138 * 215 / w | 0}px Mitr`; x.fillText(g, 128, 146); return new THREE.MeshStandardMaterial({ map: tex(c), transparent: true, roughness: .75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
}
const faces = new Map();
export function faceMaterial(l, blank) { // ตัวอักษรบนเบี้ย แบบแกะสลักลงสี
  const key = l + (blank ? '*' : ''); if (faces.has(key)) return faces.get(key);
  const [c, g] = cv(256); g.scale(256 / 192, 256 / 192); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  if (l !== '?') {
    const draw = (t, x, y, f) => {
      g.font = f; g.fillStyle = blank ? blankInk : ink; g.fillText(t, x, y);
    };
    draw(l, blank ? 96 : l === 'W' || l === 'M' ? 88 : 82, 143, `700 ${l === 'W' || l === 'M' ? 150 : 172}px "Zilla Slab"`);
    if (!blank) draw(String(value(l)), value(l) > 9 ? 160 : 167, 180, '700 52px "Zilla Slab"');
  } else { g.strokeStyle = 'rgba(80,45,28,.28)'; g.lineWidth = 5; g.beginPath(); g.arc(96, 96, 40, 0, 7); g.stroke(); }
  const m = new THREE.MeshStandardMaterial({ map: tex(c), transparent: true, roughness: .75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  faces.set(key, m); return m;
}
export function softDot(color = '255,255,255') {
  const [c, g] = cv(128), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, `rgba(${color},1)`); r.addColorStop(.4, `rgba(${color},.45)`); r.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); return tex(c);
}
export function backdrop() { // หน้าต่างคาเฟ่ยามเย็น ไฟถนนเป็นดวงเบลอ
  const [c, g] = cv(2048, 768), s = g.createLinearGradient(0, 0, 0, 768);
  s.addColorStop(0, '#3a2747'); s.addColorStop(.42, '#a4506a'); s.addColorStop(.66, '#f09a68'); s.addColorStop(.8, '#5b3340'); s.addColorStop(1, '#22141a'); g.fillStyle = s; g.fillRect(0, 0, 2048, 768);
  for (let i = 0; i < 26; i++) { const x = rnd() * 2048, w = 60 + rnd() * 150, h = 130 + rnd() * 230; g.fillStyle = `rgba(48,27,42,${.35 + rnd() * .3})`; g.fillRect(x, 640 - h, w, h); }
  for (let i = 0; i < 190; i++) {
    const x = rnd() * 2048, y = 330 + rnd() * 330, r = 5 + rnd() * 26, col = ['255,196,120', '255,150,96', '255,226,180', '250,120,120', '150,205,205'][rnd() * 5 | 0];
    const q = g.createRadialGradient(x, y, r * .5, x, y, r); q.addColorStop(0, `rgba(${col},${.18 + rnd() * .4})`); q.addColorStop(.86, `rgba(${col},.3)`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  g.fillStyle = '#1d1116'; for (let x = 0; x < 2048; x += 341) g.fillRect(x, 0, 22, 768); g.fillRect(0, 210, 2048, 13); g.fillRect(0, 676, 2048, 92);
  return tex(c);
}
export function cloth() {
  const [c, g] = cv(256); g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 4) for (let x = 0; x < 256; x += 4) { const v = ((x + y) / 4) % 2 ? 150 : 95; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 3, 3); }
  const t = tex(c, false); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 3); return t;
}
