// ธีมฉากและลายเบี้ย
import * as THREE from 'three';
import * as P from './props.js';
import { backdrop, cv, tex, wood } from './textures.js';

let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const std = o => new THREE.MeshStandardMaterial(o), Y0 = P.TABLE_Y;
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
const lathe = (pts, m) => mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 44), m);
const at = (g, o, x, z, ry = 0, k = 1) => { o.position.set(x, Y0, z); o.rotation.y = ry; o.scale.setScalar(k); g.add(o); return o; };

// ---------- ภาพหลังหน้าต่าง ----------
function rainWall() {
  const [c, g] = cv(2048, 768), s = g.createLinearGradient(0, 0, 0, 768); s.addColorStop(0, '#16202f'); s.addColorStop(.6, '#33485e'); s.addColorStop(1, '#141a24'); g.fillStyle = s; g.fillRect(0, 0, 2048, 768);
  for (let i = 0; i < 30; i++) { const x = rnd() * 2048, w = 60 + rnd() * 150, h = 150 + rnd() * 260; g.fillStyle = `rgba(14,22,34,${.4 + rnd() * .3})`; g.fillRect(x, 660 - h, w, h); }
  for (let i = 0; i < 150; i++) { const x = rnd() * 2048, y = 340 + rnd() * 310, r = 6 + rnd() * 30, col = ['255,190,120', '160,205,255', '255,120,110', '190,235,220'][rnd() * 4 | 0], q = g.createRadialGradient(x, y, r * .4, x, y, r); q.addColorStop(0, `rgba(${col},${.16 + rnd() * .34})`); q.addColorStop(.85, `rgba(${col},.24)`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = `rgba(${col},.07)`; g.fillRect(x - r * .3, y, r * .6, 130); }
  for (let i = 0; i < 900; i++) { const x = rnd() * 2048, y = rnd() * 680, r = .8 + rnd() * 2.8; g.fillStyle = 'rgba(215,232,245,.42)'; g.beginPath(); g.ellipse(x, y, r, r * 1.3, 0, 0, 7); g.fill(); if (rnd() < .09) { g.fillStyle = 'rgba(200,222,240,.16)'; g.fillRect(x - r * .4, y - 40 - rnd() * 130, r * .8, 40 + rnd() * 130); } }
  g.fillStyle = '#10141b'; for (let x = 0; x < 2048; x += 341) g.fillRect(x, 0, 22, 768); g.fillRect(0, 210, 2048, 13); g.fillRect(0, 676, 2048, 92); return tex(c);
}
function libraryWall() {
  const [c, g] = cv(2048, 768); g.fillStyle = '#2a170e'; g.fillRect(0, 0, 2048, 768); const cols = ['#7b2532', '#2f5a52', '#b98a3c', '#34456b', '#8a4a2a', '#d3bf97', '#4c3350', '#5e6b3a'];
  for (let r = 0; r < 5; r++) { const y = r * 150; for (let b = 0; b < 2048; b += 341) { let x = b + 26; while (x < b + 325) { const w = 11 + rnd() * 21, h = 86 + rnd() * 42; if (rnd() < .06) { x += 28; continue; } g.fillStyle = cols[rnd() * 8 | 0]; g.fillRect(x, y + 138 - h, w, h); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x + w - 3, y + 138 - h, 3, h); g.fillStyle = 'rgba(240,210,140,.5)'; g.fillRect(x + 2, y + 150 - h, w - 6, 3); g.fillRect(x + 2, y + 120, w - 6, 2); x += w + 1; } } g.fillStyle = '#59351e'; g.fillRect(0, y + 138, 2048, 13); }
  g.fillStyle = '#4a2a17'; for (let x = 0; x < 2048; x += 341) g.fillRect(x, 0, 24, 768); const v = g.createRadialGradient(1024, 460, 80, 1024, 420, 900); v.addColorStop(0, 'rgba(255,190,100,.32)'); v.addColorStop(1, 'rgba(12,6,3,.62)'); g.fillStyle = v; g.fillRect(0, 0, 2048, 768); return tex(c);
}
function seaWall() {
  const [c, g] = cv(2048, 768), s = g.createLinearGradient(0, 0, 0, 470); s.addColorStop(0, '#4aa9dc'); s.addColorStop(.7, '#a9dcec'); s.addColorStop(1, '#f6eacb'); g.fillStyle = s; g.fillRect(0, 0, 2048, 470);
  const u = g.createRadialGradient(1300, 170, 20, 1300, 170, 260); u.addColorStop(0, 'rgba(255,252,225,1)'); u.addColorStop(.18, 'rgba(255,244,190,.9)'); u.addColorStop(1, 'rgba(255,240,190,0)'); g.fillStyle = u; g.fillRect(900, 0, 800, 470);
  g.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 9; i++) { const x = rnd() * 2048, y = 70 + rnd() * 220; for (let k = 0; k < 7; k++) { g.beginPath(); g.ellipse(x + k * 26, y + Math.sin(k) * 9, 32, 15 + rnd() * 8, 0, 0, 7); g.fill(); } }
  const w = g.createLinearGradient(0, 450, 0, 700); w.addColorStop(0, '#1f86ad'); w.addColorStop(.6, '#37b3bd'); w.addColorStop(1, '#a5e3d8'); g.fillStyle = w; g.fillRect(0, 450, 2048, 250); for (let i = 0; i < 700; i++) { const y = 455 + rnd() ** 1.6 * 235; g.fillStyle = `rgba(255,255,255,${.12 + rnd() * .4})`; g.fillRect(rnd() * 2048, y, 8 + (y - 450) * .25 * rnd() + 6, 1.5 + (y - 450) * .008); }
  g.fillStyle = '#f2dcae'; g.fillRect(0, 696, 2048, 80); g.fillStyle = '#e9f7f2'; g.fillRect(0, 690, 2048, 7);
  for (const x0 of [150, 1010, 1830]) { g.strokeStyle = '#7a5234'; g.lineWidth = 20; g.beginPath(); g.moveTo(x0, 720); g.quadraticCurveTo(x0 + 24, 420, x0 + 90, 210); g.stroke(); for (let k = 0; k < 8; k++) { const a = -2.9 + k * .42; g.strokeStyle = k % 2 ? '#2f7d4a' : '#3f9857'; g.lineWidth = 15; g.beginPath(); g.moveTo(x0 + 90, 210); g.quadraticCurveTo(x0 + 90 + Math.cos(a) * 90, 160 + Math.sin(a) * 60, x0 + 90 + Math.cos(a) * 175, 235 + Math.sin(a) * 60); g.stroke(); } } return tex(c);
}
// ---------- ของบนโต๊ะแต่ละธีม ----------
function cafeProps(g) { const cup = at(g, P.buildCoffee(), 13.6, -1.2, -.5), candle = at(g, P.buildCandle(), 5.6, -13.4); at(g, P.buildLamp(), -13.4, -11.8); at(g, P.buildPlate(), 19, -6.5, .3); at(g, P.buildPlant(), 20.5, -14, 0, 1.5); return t => { cup.userData.tick(t); candle.userData.tick(t); }; }
function rainProps(g) {
  const base = cafeProps(g), n = 260, m = new THREE.InstancedMesh(new THREE.BoxGeometry(.035, 1.5, .035), new THREE.MeshBasicMaterial({ color: '#bcd6ea', transparent: true, opacity: .34 }), n), d = Array.from({ length: n }, () => [rnd() * 90 - 45, rnd() * 34, -24 - rnd() * 14, 22 + rnd() * 16]), x = new THREE.Matrix4(); m.frustumCulled = false; g.add(m); let last = 0;
  return t => { base(t); const dt = Math.min(.05, t - last); last = t; d.forEach((p, i) => { p[1] -= p[3] * dt; if (p[1] < -12) p[1] = 24; m.setMatrixAt(i, x.makeTranslation(p[0], p[1], p[2])); }); m.instanceMatrix.needsUpdate = true; };
}
function books(n, k = 0) { const g = new THREE.Group(), cols = ['#7b2532', '#2f5a52', '#b98a3c', '#34456b', '#8a4a2a']; let y = 0; for (let i = 0; i < n; i++) { const h = .5 + (i % 3) * .14, w = 4.6 - i * .22, d = 3.3 - (i % 2) * .3, b = new THREE.Group(); b.add(mesh(new THREE.BoxGeometry(w, h, d), std({ color: cols[(i + k) % 5], roughness: .7 })), mesh(new THREE.BoxGeometry(w - .12, h - .16, d + .02), std({ color: '#efe2c6', roughness: .95 }), .1, 0, .06), mesh(new THREE.BoxGeometry(.03, h * .5, d * .8), std({ color: '#d9b465', metalness: .6, roughness: .4 }), -w / 2 - .005, 0, 0)); b.position.y = y + h / 2; b.rotation.y = Math.sin(i * 2.3 + k) * .22; y += h; g.add(b); } return g; }
function libraryProps(g) {
  const cup = at(g, P.buildCoffee(), 13.6, -1.2, -.5), brass = std({ color: '#c8944c', metalness: .9, roughness: .3 }), lamp = new THREE.Group();
  lamp.add(lathe([[0, 0], [1.4, 0], [1.45, .16], [.35, .32], [.13, .5], [.11, 4.6], [0, 4.6]], brass)); const sh = mesh(new THREE.CylinderGeometry(1.05, 1.05, 4.4, 28, 1, true, -Math.PI / 2, Math.PI), std({ color: '#1f7a55', emissive: '#1c8a58', emissiveIntensity: .5, roughness: .2, side: THREE.DoubleSide }), 0, 4.55, 0); sh.rotation.z = Math.PI / 2; sh.rotation.y = 0; sh.castShadow = false; lamp.add(sh); const l = new THREE.PointLight('#ffcf8a', 120, 40, 1.8); l.position.y = 4; lamp.add(l); at(g, lamp, -13.4, -11.6, .3);
  at(g, books(5), 19, -7, .4); at(g, books(3, 2), -20.5, -8, -.3); at(g, books(4, 1), 21, -14.5, -.2);
  const ink = new THREE.Group(); ink.add(lathe([[0, 0], [.75, 0], [.8, .1], [.8, .9], [.4, 1.1], [.4, 1.35], [.3, 1.35], [.3, 1], [0, 1]], std({ color: '#1c2430', roughness: .12 }))); const q = new THREE.Shape(); q.moveTo(0, 0); q.bezierCurveTo(.6, 1, .5, 2.8, 0, 4); q.bezierCurveTo(-.35, 2.8, -.3, 1, 0, 0); const f = mesh(new THREE.ShapeGeometry(q, 14), std({ color: '#f3ead8', side: THREE.DoubleSide, roughness: .9 }), 0, .9, 0); f.rotation.set(-.2, .5, -.45); ink.add(f); at(g, ink, 5.8, -13.2); return t => cup.userData.tick(t);
}
function seaProps(g) {
  const co = new THREE.Group(), husk = std({ color: '#7fae4f', roughness: .8, side: THREE.DoubleSide }); co.add(lathe([[0, 0], [.8, .05], [1.45, .7], [1.6, 1.5], [1.35, 2.3], [1.05, 2.55], [.9, 2.5], [.9, 2.35], [0, 2.3]], husk)); const wt = mesh(new THREE.CircleGeometry(.9, 30), std({ color: '#f7f5ea', roughness: .25 }), 0, 2.4, 0); wt.rotation.x = -Math.PI / 2; const st = mesh(new THREE.CylinderGeometry(.08, .08, 2.8, 10), std({ color: '#ff6b5e' }), .35, 3.1, 0); st.rotation.z = -.3; const um = mesh(new THREE.ConeGeometry(1.05, .55, 8, 1, true), std({ color: '#ff8a5c', side: THREE.DoubleSide, flatShading: true }), -.75, 4, .1); um.rotation.z = .35; const uk = mesh(new THREE.CylinderGeometry(.035, .035, 2, 6), std({ color: '#d9b98a' }), -.45, 3.2, .1); uk.rotation.z = .35; co.add(st, um, uk); at(g, co, 13.6, -1.2);
  const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = i % 2 ? .62 : 1.5; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } star.closePath(); const sf = new THREE.Group(), sm = mesh(new THREE.ExtrudeGeometry(star, { depth: .18, bevelEnabled: true, bevelSize: .16, bevelThickness: .14, bevelSegments: 4 }), std({ color: '#ef7f55', roughness: .9 }), 0, .14, 0); sm.rotation.x = -Math.PI / 2; sf.add(sm); at(g, sf, 18.8, -6.6, .4);
  const shell = (c, k) => { const s = new THREE.Group(); for (let i = 0; i < 15; i++) { const a = i * .62, r = .95 * .86 ** i, o = mesh(new THREE.SphereGeometry(r * .62, 16, 12), std({ color: i % 2 ? c : '#fff0dd', roughness: .45 }), Math.cos(a) * r, r * .6 + i * .015, Math.sin(a) * r); s.add(o); } s.scale.setScalar(k); return s; }; at(g, shell('#f2b79c', 1.2), 5.6, -13); at(g, shell('#d8a6b8', .8), 16.6, -10.6, 2); at(g, shell('#e9c58f', .9), -19.8, -5, 1);
  const pl = at(g, P.buildPlant(), -14.2, -12.4, 0, 1.5); at(g, P.buildPlant(), 21, -14, 1, 1.7); return t => { pl.rotation.z = Math.sin(t * .8) * .025; };
}
export const THEMES = {
  cafe: { name: 'คาเฟ่ยามเย็น', sw: ['#4f2e1f', '#f09a68', '#a4506a'], amb: 'cafe', wood: { base: '#4f2e1f', dark: '#22110b', light: '#7b4f35' }, bg: '#1c1014', fog: '#2a171b', hemi: ['#ffd8bd', '#4a2438', .95], key: ['#ffd3a1', 2.7], rim: ['#ff8f7a', .7], exp: 1.12, wall: backdrop, props: cafeProps },
  rain: { name: 'คาเฟ่ฝนตก', sw: ['#3a2c2a', '#33485e', '#9cc0dc'], amb: 'rain', wood: { base: '#41302a', dark: '#1b1210', light: '#6a5145' }, bg: '#10141b', fog: '#1b2530', hemi: ['#b9d3ea', '#2b2a3c', 1.05], key: ['#dfe8f5', 1.9], rim: ['#7fb0e0', 1.1], exp: 1.12, wall: rainWall, props: rainProps },
  library: { name: 'ห้องสมุด', sw: ['#5c2f1c', '#1f7a55', '#d9b465'], amb: 'library', wood: { base: '#582a19', dark: '#250f07', light: '#8a4c2c' }, bg: '#150b07', fog: '#241208', hemi: ['#ffe0b0', '#3a2414', .85], key: ['#ffcf92', 2.6], rim: ['#6fd0a0', .5], exp: 1.12, wall: libraryWall, props: libraryProps },
  sea: { name: 'ริมทะเล', sw: ['#c9a67b', '#37b3bd', '#a9dcec'], amb: 'sea', wood: { base: '#b08c65', dark: '#80603f', light: '#d9bd96' }, bg: '#a9dcec', fog: '#bfe4ec', hemi: ['#e8f7ff', '#c9a67b', 1.25], key: ['#fff3d6', 3.1], rim: ['#9fe3ea', .6], exp: 1.0, wall: seaWall, props: seaProps },
};
export const SKINS = {
  maple: { name: 'เมเปิล', body: { base: '#f6e2bb', dark: '#d2ab78', light: '#fff3d9' }, tint: ['#ffffff', '#fff2df', '#f8e8d0'], ink: '#120805', blank: '#b01f0c', css: ['#fff0d2', '#ecd0a0', '#a87b48'] },
  walnut: { name: 'วอลนัท', body: { base: '#6a4029', dark: '#3a1f12', light: '#94603e' }, tint: ['#ffffff', '#f1e2d6', '#e4d3c6'], ink: '#fff3de', blank: '#ffb35c', css: ['#855537', '#5f3822', '#2e180d'] },
  ivory: { name: 'งาช้าง', body: { base: '#fbf8f0', dark: '#e6dfce', light: '#ffffff' }, tint: ['#ffffff', '#fbfaf6', '#f6f3ea'], ink: '#14213a', blank: '#c22a4a', css: ['#ffffff', '#ece6d8', '#a9a18e'] },
  pastel: { name: 'พาสเทล', body: { base: '#ffffff', dark: '#ececec', light: '#ffffff' }, tint: ['#ffd3dc', '#cfeadf', '#d3e0fa'], ink: '#2b1d3a', blank: '#c2185b', css: ['#ffe3ea', '#d6e4fb', '#9a93b8'] },
};
const cache = {};
export function buildTheme(k) {
  if (cache[k]) return cache[k]; const T = THEMES[k], g = new THREE.Group(), t = tex(wood({ w: 2048, h: 1024, ...T.wood, planks: 6, lines: 900 }));
  return cache[k] = { g, table: t, wall: T.wall(), tick: T.props(g) };
}
