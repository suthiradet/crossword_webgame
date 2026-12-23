// โมเดลวัตถุบนโต๊ะ: กระดาน แป้น ถุงผ้า นาฬิกา สมุดคะแนน กาแฟ โคมไฟ ฯลฯ
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';
import { boardTexture, cloth, cv, softDot, tex, wood } from './textures.js';

export const TABLE_Y = -.62;
const std = o => new THREE.MeshStandardMaterial(o);
const mesh = (g, m, x = 0, y = 0, z = 0, cast = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; return o; };
const lathe = (pts, m, seg = 48) => mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg), m);

export function buildRoom(scene) {
  const table = mesh(new RoundedBoxGeometry(76, 1.6, 54, 3, .5), std({ roughness: .46, metalness: 0, envMapIntensity: .7 }), 0, TABLE_Y - .8, 5, false);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(62, 62, 46, 48, 1, true, Math.PI * .62, Math.PI * .76), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, toneMapped: false }));
  wall.position.set(0, 8, 8); wall.scale.x = -1;
  const floor = mesh(new THREE.PlaneGeometry(200, 200), std({ color: '#1c1014', roughness: 1 }), 0, -16, 0, false); floor.rotation.x = -Math.PI / 2; scene.add(table, wall, floor); return { table, wall, floor };
}
export function buildTrophy() {
  const g = new THREE.Group(), gold = std({ color: '#f2b84b', metalness: .95, roughness: .2, emissive: '#7a4a08', emissiveIntensity: .25, side: THREE.DoubleSide });
  g.add(lathe([[0, 0], [1.5, 0], [1.5, .5], [1.2, .6], [0, .6]], std({ color: '#3a2016', roughness: .4 })), lathe([[0, .6], [1, .6], [.95, .8], [.3, 1.1], [.22, 1.9], [.5, 2.2], [1.3, 2.9], [1.65, 4], [1.7, 4.9], [1.58, 4.9], [1.5, 4], [1.15, 3], [0, 2.5]], gold));
  for (const s of [-1, 1]) { const h = mesh(new THREE.TorusGeometry(.72, .13, 10, 26, Math.PI * 1.2), gold, s * 1.75, 4, 0); h.rotation.z = s > 0 ? -Math.PI * .6 : Math.PI * .4; g.add(h); }
  const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .24 : .55; st[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const star = mesh(new THREE.ExtrudeGeometry(st, { depth: .1, bevelEnabled: false }), std({ color: '#fff1c9', metalness: .5, roughness: .25 }), 0, 3.9, 1.66); star.rotation.x = .22; g.add(star); return g;
}
export function buildBoard() {
  const g = new THREE.Group(), walnut = tex(wood({ base: '#4a2716', dark: '#1f0e07', light: '#7a482b', lines: 420 }));
  const wm = std({ map: walnut, roughness: .38 });
  g.add(mesh(new RoundedBoxGeometry(17.3, .56, 17.3, 4, .16), wm, 0, -.34, 0));
  const brass = std({ color: '#d2a25a', metalness: .9, roughness: .32 });
  for (const s of [-1, 1]) { g.add(mesh(new THREE.BoxGeometry(15.5, .06, .09), brass, 0, -.045, s * 7.68, false), mesh(new THREE.BoxGeometry(.09, .06, 15.5), brass, s * 7.68, -.045, 0, false)); }
  const top = mesh(new THREE.PlaneGeometry(15, 15), std({ roughness: .95, envMapIntensity: .3, color: '#d9d9d9', emissive: '#ffffff', emissiveIntensity: .3 }), 0, -.045, 0, false); top.rotation.x = -Math.PI / 2; g.add(top);
  g.userData.labels = big => { const m = top.material; m.map?.dispose(); m.map = m.emissiveMap = boardTexture(big); m.needsUpdate = true; }; g.userData.labels(false);
  const ridge = new THREE.InstancedMesh(new THREE.BoxGeometry(15.1, .075, .055), std({ color: '#203832', roughness: .55 }), 32), m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
  for (let i = 0; i < 16; i++) { m.makeTranslation(0, -.01, i - 7.5); ridge.setMatrixAt(i, m); m.makeRotationFromQuaternion(q).setPosition(i - 7.5, -.01, 0); ridge.setMatrixAt(16 + i, m); }
  ridge.receiveShadow = true; g.add(ridge);
  return g;
}
const rackShape = (() => { const s = new THREE.Shape(); s.moveTo(-.55, 0); s.lineTo(.72, 0); s.quadraticCurveTo(.8, 0, .8, .1); s.lineTo(.8, .3); s.quadraticCurveTo(.78, .4, .66, .36); s.lineTo(.5, .27); s.lineTo(-.1, .92); s.quadraticCurveTo(-.2, 1.02, -.32, .95); s.lineTo(-.55, .1); s.closePath(); return s; })();
let rackMat;
export function buildRack(len = 8) {
  rackMat ??= std({ map: (() => { const t = tex(wood({ w: 512, h: 512, base: '#8a4f2c', dark: '#45220f', light: '#bd7c4c', lines: 200 })); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(.13, .5); return t; })(), roughness: .4 });
  const g = new THREE.ExtrudeGeometry(rackShape, { depth: 1, bevelEnabled: true, bevelSize: .03, bevelThickness: .008, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, -.5); g.rotateY(-Math.PI / 2); g.scale(len, 1, 1); g.computeVertexNormals();
  return mesh(g, rackMat);
}
export function buildBag() {
  const g = new THREE.Group(), m = std({ color: '#8e2f3a', roughness: .95, bumpMap: cloth(), bumpScale: 1.4, side: THREE.DoubleSide });
  const body = lathe([[0, 0], [1.5, .02], [1.95, .3], [2.1, .9], [1.95, 1.7], [1.45, 2.4], [.95, 2.75], [.82, 2.9], [1.05, 3.15], [1.32, 3.38], [1.22, 3.4], [.9, 3.1], [.7, 2.9]], m, 72);
  const p = body.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), f = 1 + Math.sin(a * 9) * .035 * Math.min(1, y) + Math.sin(a * 17 + 1) * .05 * Math.max(0, (y - 1.6) / 1.8) + Math.sin(a * 2 + y) * .05; p.setXYZ(i, x * f, y, z * f); }
  body.geometry.computeVertexNormals(); g.add(body);
  const cord = std({ color: '#e9c98f', roughness: .8 }), ring = mesh(new THREE.TorusGeometry(.86, .075, 8, 40), cord, 0, 2.88, 0); ring.rotation.x = Math.PI / 2; g.add(ring);
  for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3([[0, 2.88, .86], [s * .35, 2.6, 1.3], [s * .5, 1.7, 1.95], [s * .75, .8, 2.2]].map(v => new THREE.Vector3(...v))); g.add(mesh(new THREE.TubeGeometry(c, 20, .055, 6), cord), mesh(new THREE.SphereGeometry(.15, 14, 10), std({ color: '#d2a25a', metalness: .8, roughness: .3 }), s * .75, .72, 2.22)); }
  return g;
}
export function buildClock() {
  const g = new THREE.Group(), [c, ctx] = cv(512, 176), map = tex(c);
  g.add(mesh(new RoundedBoxGeometry(4.6, 1.9, 1.5, 4, .22), std({ map: tex(wood({ w: 512, h: 256, base: '#5a2f1a', dark: '#26110a', light: '#8d5633', lines: 160 })), roughness: .35 }), 0, .95, 0));
  g.add(mesh(new RoundedBoxGeometry(4.05, 1.34, .1, 3, .05), std({ color: '#d2a25a', metalness: .85, roughness: .3 }), 0, .98, .74, false));
  const lcd = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.16), std({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: .55, roughness: .3 })); lcd.position.set(0, .98, .8); g.add(lcd);
  const bar = new THREE.Group(); bar.position.set(0, 2.02, 0); const steel = std({ color: '#e8dfd2', metalness: .95, roughness: .22 });
  bar.add(mesh(new RoundedBoxGeometry(3.5, .13, .5, 3, .06), steel)); for (const s of [-1, 1]) bar.add(mesh(new THREE.CylinderGeometry(.34, .38, .2, 28), steel, s * 1.4, .14, 0)); g.add(bar);
  let last = '';
  g.userData.show = (a, b, on) => { // เวลาของเรา | เวลาของคู่แข่ง
    const key = a + b + on; if (key === last) return false; last = key;
    ctx.fillStyle = '#1f2b22'; ctx.fillRect(0, 0, 512, 176); ctx.fillStyle = '#2e4132'; ctx.fillRect(on * 256 + 6, 6, 244, 164);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '600 84px Mitr';
    [a, b].forEach((t, i) => { ctx.fillStyle = i === on ? '#d9ffb9' : '#7f9a7c'; ctx.fillText(t, 128 + i * 256, 94); });
    map.needsUpdate = true; return true;
  };
  g.userData.bar = bar; g.userData.show('--', '--', 0); return g;
}
export function buildPad() { // สมุดจดคะแนน
  const g = new THREE.Group(), [c, x] = cv(640, 820), map = tex(c);
  for (let i = 0; i < 4; i++) g.add(mesh(new THREE.BoxGeometry(4.6, .05, 5.9), std({ color: i % 2 ? '#e8dcc6' : '#f7eedd', roughness: .95 }), (i % 2) * .03, .03 + i * .05, 0));
  const page = mesh(new THREE.PlaneGeometry(4.6, 5.9), std({ map, roughness: .95 }), 0, .211, 0, false); page.rotation.x = -Math.PI / 2; g.add(page);
  const wire = std({ color: '#8c8580', metalness: .9, roughness: .35 }); for (let i = 0; i < 13; i++) { const r = mesh(new THREE.TorusGeometry(.13, .025, 6, 16), wire, -2 + i / 3, .14, -2.95); r.rotation.y = Math.PI / 2; g.add(r); }
  const pencil = new THREE.Group(); pencil.add(mesh(new THREE.CylinderGeometry(.11, .11, 4, 6), std({ color: '#d9603b', roughness: .45 })), mesh(new THREE.ConeGeometry(.11, .36, 6), std({ color: '#e5c08f', roughness: .8 }), 0, 2.18, 0), mesh(new THREE.ConeGeometry(.04, .13, 6), std({ color: '#2a2224' }), 0, 2.31, 0), mesh(new THREE.CylinderGeometry(.115, .115, .28, 12), std({ color: '#e9a3a0' }), 0, -2.1, 0));
  pencil.rotation.set(Math.PI / 2, 0, .5); pencil.position.set(3.1, .12, .4); g.add(pencil);
  g.userData.write = (players, log) => {
    x.fillStyle = '#fbf4e6'; x.fillRect(0, 0, 640, 820); x.strokeStyle = '#a9c4cf'; x.lineWidth = 1.5; for (let y = 130; y < 820; y += 46) { x.beginPath(); x.moveTo(0, y); x.lineTo(640, y); x.stroke(); }
    x.fillStyle = '#33272b'; x.textBaseline = 'alphabetic'; const n = players.length, w = 600 / n; x.textAlign = 'center';
    players.forEach((p, i) => {
      const cx = 20 + w * (i + .5); x.font = `500 ${n > 2 ? 30 : 38}px Mitr`; x.fillStyle = '#7b2532'; x.fillText(p.name.slice(0, n > 2 ? 7 : 11), cx, 76);
      if (i) { x.strokeStyle = '#d59a93'; x.beginPath(); x.moveTo(20 + w * i, 24); x.lineTo(20 + w * i, 800); x.stroke(); }
      const rows = log.filter(e => (e.t === 'play' && e.pi === i) || (e.t === 'challenge' && e.won && e.target === i)).map(e => e.score).slice(-12);
      x.font = '400 34px Mitr'; x.fillStyle = '#3a4a68'; rows.forEach((s, k) => x.fillText(s > 0 ? '+' + s : s, cx, 164 + k * 46));
      x.font = '600 50px Mitr'; x.fillStyle = '#33272b'; x.fillText(p.score, cx, 790);
    });
    x.strokeStyle = '#33272b'; x.lineWidth = 3; x.beginPath(); x.moveTo(30, 730); x.lineTo(610, 727); x.stroke(); map.needsUpdate = true;
  };
  g.userData.write([{ name: 'คะแนน', score: '' }], []); return g;
}
export function buildCoffee() {
  const g = new THREE.Group(), china = std({ color: '#f3ebdf', roughness: .22, side: THREE.DoubleSide });
  g.add(lathe([[0, .06], [1, .06], [1.3, .1], [2.1, .3], [2.15, .36], [1.3, .18], [0, .16]], china));
  const cup = lathe([[0, .2], [.6, .2], [.68, .3], [1.05, .7], [1.28, 1.3], [1.33, 1.72], [1.26, 1.72], [1.2, 1.3], [.98, .75], [.6, .4], [0, .36]], china); g.add(cup);
  const [c, x] = cv(256); const r = x.createRadialGradient(128, 128, 20, 128, 128, 128); r.addColorStop(0, '#c98d55'); r.addColorStop(.75, '#a5683a'); r.addColorStop(1, '#5d3218'); x.fillStyle = r; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = '#f4dfc0'; x.lineCap = 'round'; for (let i = 0; i < 5; i++) { x.lineWidth = 13 - i * 1.4; const y = 70 + i * 22, w = 62 - i * 10; x.beginPath(); x.moveTo(128 - w, y - 16); x.quadraticCurveTo(128 - w * .5, y + 16, 128, y + 14); x.quadraticCurveTo(128 + w * .5, y + 16, 128 + w, y - 16); x.stroke(); } x.lineWidth = 6; x.beginPath(); x.moveTo(128, 52); x.lineTo(128, 204); x.stroke();
  const top = mesh(new THREE.CircleGeometry(1.27, 40), std({ map: tex(c), roughness: .3 }), 0, 1.52, 0, false); top.rotation.x = -Math.PI / 2; g.add(top);
  const h = mesh(new THREE.TorusGeometry(.42, .1, 10, 28, Math.PI * 1.25), china, 1.38, 1.02, 0); h.rotation.z = -Math.PI * .62; g.add(h);
  const spoon = std({ color: '#e6ddd0', metalness: .95, roughness: .2 }), bowl = mesh(new THREE.SphereGeometry(.26, 18, 12), spoon, -.9, .36, 1.45); bowl.scale.set(1.5, .3, 1); const stem = mesh(new THREE.CapsuleGeometry(.045, 1.9, 4, 8), spoon, .35, .4, 1.5); stem.rotation.z = Math.PI / 2; g.add(bowl, stem);
  const dot = softDot('255,240,225'), steam = [];
  for (let i = 0; i < 7; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, transparent: true, opacity: 0, depthWrite: false })); s.userData.o = i / 7; g.add(s); steam.push(s); }
  g.userData.tick = t => steam.forEach(s => { const k = (t * .16 + s.userData.o) % 1; s.position.set(Math.sin(k * 5 + s.userData.o * 9) * .35, 1.7 + k * 3.4, Math.cos(k * 4 + s.userData.o * 5) * .2); s.scale.setScalar(.7 + k * 2); s.material.opacity = Math.sin(k * Math.PI) * .13; });
  return g;
}
export function buildLamp() {
  const g = new THREE.Group(), brass = std({ color: '#c8944c', metalness: .9, roughness: .3 });
  g.add(lathe([[0, 0], [1.5, 0], [1.55, .14], [.4, .34], [.16, .6], [.12, 5.2], [0, 5.2]], brass));
  const shade = lathe([[2.35, 4.4], [1.25, 6.7], [1.2, 6.7], [2.3, 4.4]], std({ color: '#ffd9a6', emissive: '#ff9d4d', emissiveIntensity: .95, roughness: .9, side: THREE.DoubleSide })); shade.castShadow = false; g.add(shade);
  const l = new THREE.PointLight('#ffb066', 130, 40, 1.8); l.position.y = 5; g.add(l);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot('255,170,90'), transparent: true, opacity: .32, depthWrite: false })); halo.position.y = 5.4; halo.scale.setScalar(12); g.add(halo); return g;
}
export function buildPlate() {
  const g = new THREE.Group(); g.add(lathe([[0, .05], [1.5, .05], [2.2, .26], [2.26, .32], [1.5, .14], [0, .13]], std({ color: '#3f6d73', roughness: .3, side: THREE.DoubleSide })));
  const dough = std({ color: '#c98b4e', roughness: .9 }), chip = std({ color: '#3a1d12', roughness: .5 });
  [[-.55, .28, .2], [.6, .28, -.3], [.05, .56, .1]].forEach(([x, y, z], k) => { const c = mesh(new THREE.SphereGeometry(.86, 26, 14), dough, x, y, z); c.scale.y = .24; c.rotation.set(k * .1, k, k === 2 ? .12 : 0); for (let i = 0; i < 8; i++) { const a = i * 2.4, r = .16 + (i % 4) * .17, s = mesh(new THREE.SphereGeometry(.085, 8, 6), chip, Math.cos(a) * r, .8 * Math.sqrt(1 - r * r / .74), Math.sin(a) * r, false); s.scale.y = 2.4; c.add(s); } g.add(c); });
  return g;
}
export function buildPlant() {
  const g = new THREE.Group(); g.add(lathe([[0, 0], [1.05, 0], [1.35, 2], [1.5, 2.05], [1.5, 2.3], [1.25, 2.3], [1.2, 1.9], [0, 1.9]], std({ color: '#d77a52', roughness: .85 })));
  const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(.55, .5, .55, 1.6, 0, 2.5); s.bezierCurveTo(-.55, 1.6, -.55, .5, 0, 0); const geo = new THREE.ShapeGeometry(s, 10), p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -.16 * p.getY(i) ** 2 + Math.abs(p.getX(i)) * .4); geo.computeVertexNormals();
  const ms = ['#3f7a4a', '#5b9455', '#2f6242'].map(c => std({ color: c, roughness: .6, side: THREE.DoubleSide }));
  for (let i = 0; i < 24; i++) { const l = mesh(geo, ms[i % 3], 0, 2 + (i % 5) * .22, 0); l.rotation.set(0, i * 2.4, 0); l.rotateX(.25 + (i % 6) * .17); l.scale.setScalar(.75 + (i % 4) * .16); g.add(l); }
  return g;
}
export function buildCandle() {
  const g = new THREE.Group(); g.add(lathe([[0, .04], [.7, .04], [.75, .1], [.75, 1.3], [.7, 1.3], [.7, .14], [0, .14]], new THREE.MeshPhysicalMaterial({ color: '#ffd9b8', transparent: true, opacity: .32, roughness: .08, side: THREE.DoubleSide })), mesh(new THREE.CylinderGeometry(.66, .66, .62, 30), std({ color: '#fff0d8', emissive: '#ff9a4a', emissiveIntensity: .35, roughness: .7 }), 0, .46, 0));
  const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot('255,190,100'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); f.position.y = 1.02; g.add(f);
  g.userData.tick = t => { const k = 1 + Math.sin(t * 9) * .06 + Math.sin(t * 23) * .05; f.scale.set(.75 * k, 1.15 * k, 1); }; return g;
}
