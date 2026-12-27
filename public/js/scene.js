// ฉาก 3 มิติ การลากเบี้ย กล้อง และแอนิเมชัน
import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';
import { N, RACK } from '../shared/engine.js';
import { PACE } from '../shared/game.js';
import { cv, faceMaterial, nameMaterial, setInk, tex, wood } from './textures.js';
import { SKINS, THEMES, buildTheme } from './themes.js';
import { buildCharacter } from './characters.js';
import * as P from './props.js';
import { play as sfx } from './audio.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0), X = V(1, 0, 0);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = { io: t => t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2, out: t => 1 - (1 - t) ** 3, back: t => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2, lin: t => t };
const cellPos = i => V(i % N - 7, .1, ((i / N) | 0) - 7);
import { pickRatio } from './quality.js';
const FLAT = new THREE.Quaternion();

export class Table {
  constructor(canvas, hooks) {
    this.hooks = hooks; this.canvas = canvas; this.tweens = []; this.board = new Map(); this.pending = new Map(); this.slots = new Array(RACK).fill(null); this.others = []; this.sel = null; this.drag = null; this.locked = true; this.inset = { t: 0, r: 0, b: 0, l: 0 }; this.marks = []; this.moved = false;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12;
    this.full = Math.min(devicePixelRatio || 1, 2); this.ratio = this.full; this.sticky = false; this.rackSig = '';
    const s = this.s = new THREE.Scene(); s.background = new THREE.Color('#1c1014'); s.fog = new THREE.Fog('#2a171b', 48, 95);
    const pm = new THREE.PMREMGenerator(r); s.environment = pm.fromScene(new RoomEnvironment(), .04).texture; s.environmentIntensity = .32;
    this.cam = new THREE.PerspectiveCamera(34, 1, .5, 160);
    s.add(this.hemi = new THREE.HemisphereLight());
    const key = this.key = new THREE.DirectionalLight('#fff', 2.7); key.position.set(-13, 21, -9); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -19, right: 19, top: 17, bottom: -17, near: 4, far: 52 }); key.shadow.bias = -.0006; key.shadow.normalBias = .025; key.shadow.radius = 4; s.add(key);
    const rim = this.rim = new THREE.DirectionalLight('#fff', .7); rim.position.set(14, 8, -16); s.add(rim);

    this.room = P.buildRoom(s); this.boardMesh = P.buildBoard(); s.add(this.boardMesh);
    const at = (o, x, z, ry = 0, k = 1) => { o.position.set(x, P.TABLE_Y, z); o.rotation.y = ry; o.scale.setScalar(k); s.add(o); return o; };
    this.bag = at(P.buildBag(), -12.6, 6.2, .4); this.clock = at(P.buildClock(), 12.9, 5.2, -.42); this.pad = at(P.buildPad(), -13.3, -1.6, .16); this.clock.rotation.order = 'YXZ'; this.clock.rotation.x = -.62; this.clock.position.y += .42;
    this.myRack = P.buildRack(1); this.myRack.position.y = P.TABLE_Y; s.add(this.myRack);

    this.tileGeo = new RoundedBoxGeometry(.93, .27, .93, 3, .07); this.faceGeo = new THREE.PlaneGeometry(.9, .9).rotateX(-Math.PI / 2);
    this.tileMat = [0, 1, 2].map(() => new THREE.MeshStandardMaterial({ roughness: .42 })); this.setSkin('maple'); this.setTheme('cafe'); this.followOn = true;
    const [c, g] = cv(128); g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.roundRect(8, 8, 112, 112, 20); g.stroke(); g.fillStyle = 'rgba(255,255,255,.22)'; g.fill();
    this.ghost = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex(c), transparent: true, depthWrite: false, toneMapped: false })); this.ghost.position.y = .05; this.ghost.visible = false; s.add(this.ghost);
    const [c2, a] = cv(128); a.fillStyle = '#fff'; a.beginPath(); a.moveTo(26, 44); a.lineTo(66, 44); a.lineTo(66, 24); a.lineTo(106, 64); a.lineTo(66, 104); a.lineTo(66, 84); a.lineTo(26, 84); a.fill();
    this.cursor = new THREE.Mesh(new THREE.PlaneGeometry(.86, .86).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex(c2), transparent: true, depthWrite: false, color: '#ffb27a', toneMapped: false })); this.cursor.visible = false; s.add(this.cursor); this.cur = null;

    const o = this.ctl = new OrbitControls(this.cam, canvas); Object.assign(o, { enableDamping: true, dampingFactor: .09, minPolarAngle: .02, maxPolarAngle: 1.22, minAzimuthAngle: -1.1, maxAzimuthAngle: 1.1, minDistance: 9, maxDistance: 62, rotateSpeed: .55, zoomSpeed: .8, panSpeed: .7, screenSpacePanning: false }); o.touches.TWO = THREE.TOUCH.DOLLY_PAN;
    this.grabs = 0; o.addEventListener('start', () => { this.moved = true; this.grabs++; this.camTween = null; }); o.addEventListener('change', () => { this.busy = performance.now(); const t = o.target; t.x = THREE.MathUtils.clamp(t.x, -7, 7); t.z = THREE.MathUtils.clamp(t.z, -7, 9); t.y = 0; });
    this.bindPointer(); addEventListener('resize', () => { this.resize(); this.n = 0; }); this.resize();
    this.t0 = performance.now(); this.busy = 0; this.slow = 0; this.loop = this.loop.bind(this); r.setAnimationLoop(this.loop);
  }

  setTheme(k) {
    const T = THEMES[k] || THEMES.cafe, b = buildTheme(THEMES[k] ? k : 'cafe'); if (this.theme) this.s.remove(this.theme.g); this.theme = b; this.s.add(b.g);
    const m = this.room.table.material; m.map = b.table; m.needsUpdate = true; const w = this.room.wall.material; w.map = b.wall; w.needsUpdate = true; this.room.floor.material.color.set(T.bg);
    this.s.background.set(T.bg); this.s.fog.color.set(T.fog); this.hemi.color.set(T.hemi[0]); this.hemi.groundColor.set(T.hemi[1]); this.hemi.intensity = T.hemi[2]; this.key.color.set(T.key[0]); this.key.intensity = T.key[1]; this.rim.color.set(T.rim[0]); this.rim.intensity = T.rim[1]; this.r.toneMappingExposure = T.exp; this.dirty = true; this.busy = performance.now();
  }
  setSkin(k) {
    const S = SKINS[k] || SKINS.maple, c = wood({ w: 256, h: 256, ...S.body, lines: 60, alpha: .16 }); this.tileMat.forEach((m, i) => { m.map?.dispose(); m.map = tex(c); m.color.set(S.tint[i]); m.needsUpdate = true; });
    setInk(S.ink, S.blank); for (const t of this.s.children) if (t.userData.l) this.letter(t, t.userData.l, t.userData.b); this.dirty = true; this.busy = performance.now();
  }

  // ---------- วงรอบวาดภาพ ----------
  loop(now) {
    const dt = Math.min(.05, (now - (this.prev ?? now)) / 1000);
    const active = this.tweens.length || this.finaleFx || this.others.some(o => o?.char?.userData.moving) || this.drag || this.confetti || this.camTween || this.home || now - this.busy < 350;
    if (!active && now - (this.prev ?? 0) < 30) return; // ภาพนิ่ง: วาดราว 30 ภาพ/วินาทีก็พอ ประหยัดแบต
    this.n = (this.n || 0) + 1; if (this.n === 12 || this.n === 150 && this.ratio < this.full) this.tune(true);
    if (active && this.was) this.gauge(now, now - (this.prev ?? now)); this.was = active; this.prev = now; this.step(now, dt); if (!this.realPoint) this.r.render(this.s, this.cam);
  }
  sharp() { const k = [this.ratio, this.W, this.H].join(); if (this.sized === k) return; this.sized = k; this.r.setPixelRatio(this.ratio); this.r.setSize(this.W, this.H, false); }
  // ความละเอียดตัดสินจากเวลาที่การ์ดจอใช้วาดจริง ไม่ใช่จำนวนภาพต่อวินาที
  // เพราะเบราว์เซอร์ในโหมดประหยัดพลังงานล็อกที่ 30 ภาพ/วินาทีเองทั้งที่เครื่องยังว่าง ลดความละเอียดไปก็ไม่เร็วขึ้น
  cost() {
    const gl = this.r.getContext(), px = new Uint8Array(4); let best = Infinity;
    for (let i = 0; i < 6 && best > 5; i++) { const t = performance.now(); this.r.render(this.s, this.cam); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const ms = performance.now() - t; if (i > 1) best = Math.min(best, ms); if (ms > 120 && i > 1) break; }
    return best;
  }
  tune(fresh) {
    if (document.hidden) return; if (fresh) { this.ratio = this.full; this.sharp(); }
    const q = pickRatio(this.ratio, this.cost()); if (q === this.ratio) return; this.ratio = q; this.sharp();
    const m = this.key.shadow; if (m.mapSize.x > 1024) { m.mapSize.set(1024, 1024); m.map?.dispose(); m.map = null; this.dirty = true; }
  }
  gauge(now, ms) { // ช้ากว่า 25 ภาพ/วินาทีต่อเนื่อง ค่อยวัดการ์ดจอใหม่
    if (ms > 400) return; this.slow = this.slow * .96 + ms * .04; if (this.slow > 40 && now - (this.tuned || 0) > 8000) { this.tuned = now; this.slow = 16; this.tune(); }
  }
  step(now, dt) {
    const t = (now - this.t0) / 1000;
    for (const w of this.tweens.slice()) {
      const k = (now - w.at) / w.dur; if (k < 0) continue; if (!w.on) { w.on = true; w.start?.(); }
      const c = Math.min(1, k); w.fn(w.ease(c), c); this.dirty = true; if (c === 1) { this.tweens.splice(this.tweens.indexOf(w), 1); w.done(); }
    }
    if (this.camTween) { const c = this.camTween, k = Math.min(1, (now - c.at) / c.dur), e = EASE.io(k); this.cam.position.lerpVectors(c.p0, c.p1, e); this.ctl.target.lerpVectors(c.t0, c.t1, e); this.off = [0, 1].map(i => c.o0[i] + (c.o1[i] - c.o0[i]) * e); this.applyOffset(); if (k === 1) this.camTween = null; }
    if (this.home && !calm) { const a = Math.sin(t * .12) * .4; this.cam.position.set(Math.sin(a) * 25, 15, Math.cos(a) * 25 - 1); this.cam.lookAt(0, 0, 0); this.ctl.target.set(0, 0, 0); } else this.ctl.update();
    if (this.drag) { const d = this.drag, m = d.tile; d.v.lerp(d.to.clone().sub(m.position), .4); m.position.lerp(d.to, 1 - .0000001 ** Math.min(dt * 2.6, 1)); m.rotation.set(THREE.MathUtils.clamp(d.v.z * .35, -.5, .5), 0, THREE.MathUtils.clamp(-d.v.x * .35, -.5, .5)); m.scale.lerp(V(1.12, 1.12, 1.12), .25); this.dirty = true; }
    if (!calm) this.theme.tick(t); for (const o of this.others) if (o?.char) { if (o.char.userData.tick(calm ? 0 : t) && !calm) this.dirty = true; }
    if (this.finaleFx) this.finaleFx(t, dt); if (this.cursor.visible) this.cursor.material.opacity = .65 + Math.sin(t * 5) * .3;
    for (const m of this.marks) if (m.userData.pulse) m.material.opacity = .5 + Math.sin(t * 6) * .35;
    if (this.confetti) this.stepConfetti(dt);
    this.syncRack();
    if (this.dirty) { this.r.shadowMap.needsUpdate = true; this.dirty = false; }
  }
  tween(dur, fn, { ease = 'io', delay = 0, start } = {}) { if (calm) { dur = Math.min(dur, 120); delay *= .3; } return new Promise(done => this.tweens.push({ at: performance.now() + delay, dur, fn, ease: EASE[ease], done, start })); }
  wait(ms) { return new Promise(r => setTimeout(r, calm ? ms / 3 : ms)); }
  flush() { for (const w of this.tweens.splice(0)) { w.start && !w.on && w.start(); w.fn(1, 1); w.done(); } this.dirty = true; }

  // ---------- กล้อง ----------
  resize(keep) {
    const w = innerWidth, h = innerHeight; this.W = w; this.H = h; this.sharp(); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    const portrait = this.portrait = (w - this.inset.l - this.inset.r) / (h - this.inset.t - this.inset.b) < .92; this.rs = portrait ? 1.98 : 1.3; this.rz = portrait ? 10.7 : 10.1;
    this.myRack.scale.set(RACK * this.rs + .5, this.rs * .92, this.rs * .92); this.myRack.position.z = this.rz; this.slots.forEach((t, k) => t && !t.userData.fly && this.snap(t, this.slotXf(k))); this.dirty = true; this.busy = performance.now();
    if (!keep) this.fit(this.mode || 'play', 0);
  }
  setInset(i) { if (JSON.stringify(i) !== JSON.stringify(this.inset)) { this.inset = i; this.resize(true); if (!this.moved && !this.following && !this.finaleFx) this.fit(this.mode || 'play', 300); } }
  applyOffset() { const [x, y] = this.off || [0, 0]; this.cam.setViewOffset(this.W, this.H, x, y, this.W, this.H); }
  fit(mode = 'play', dur = 900) { // หาระยะกล้องที่เห็นกระดานและแป้นของเราพอดีพื้นที่ว่าง
    const was = this.mode; this.mode = mode; this.moved = false; if ((was === 'top') !== (mode === 'top')) this.slots.forEach((t, k) => t && !t.userData.fly && this.fly(t, this.slotXf(k), { dur: Math.max(1, dur * .6), h: 0 })); const st = this.sticky, i = this.inset, fw = this.W - i.l - i.r, fh = this.H - i.t - i.b;
    const ang = mode === 'top' ? .03 : mode === 'low' ? .98 : this.portrait ? .2 : .4, dir = V(0, Math.cos(ang), Math.sin(ang)), tgt = V(0, 0, st ? .1 : 1.4);
    const zf = st ? 8.75 : this.rz + this.rs * .75, pts = [V(-8.5, 0, -8.5), V(8.5, 0, -8.5), V(-8.5, 0, zf), V(8.5, 0, zf)]; if (!this.portrait && !st) pts.push(V(-9, 0, -10.6), V(9, 0, -10.6));
    const c = this.cam.clone(); c.clearViewOffset(); let lo = 8, hi = 120, box;
    for (let k = 0; k < 24; k++) { const d = (lo + hi) / 2; c.position.copy(tgt).addScaledVector(dir, d); c.up.set(0, 1, 0); c.lookAt(tgt); c.updateMatrixWorld(); const q = pts.map(p => p.clone().project(c)), xs = q.map(p => p.x), ys = q.map(p => p.y); box = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; (box[1] - box[0]) / 2 <= fw / this.W * .97 && (box[3] - box[2]) / 2 <= fh / this.H * .97 ? hi = d : lo = d; }
    this.ctl.maxDistance = Math.max(62, hi * 1.3); this.s.fog.near = hi + 22; this.s.fog.far = hi + 75;
    const o1 = [((box[0] + box[1]) / 2 * .5 + .5) * this.W - (i.l + fw / 2), (.5 - (box[2] + box[3]) / 4) * this.H - (i.t + fh / 2)], p1 = tgt.clone().addScaledVector(dir, hi);
    this.home = false; if (!dur) { this.camTween = null; this.cam.position.copy(p1); this.ctl.target.copy(tgt); this.off = o1; this.applyOffset(); this.ctl.update(); return; }
    this.camTween = { at: performance.now(), dur, p0: this.cam.position.clone(), p1, t0: this.ctl.target.clone(), t1: tgt, o0: this.off || [0, 0], o1 };
  }
  // กล้องซูมตามคำที่เพิ่งลง แล้วถอยกลับที่เดิม ถ้าผู้เล่นจับกล้องเองจะไม่แย่ง
  follow(cells) {
    if (!this.followOn || calm || this.drag || this.pending.size || this.home) return () => {};
    const p0 = this.cam.position.clone(), t0 = this.ctl.target.clone(), moved = this.moved, g = this.grabs, c = cells.reduce((a, i) => a.add(cellPos(i)), V(0, 0, 0)).divideScalar(cells.length); c.y = 0;
    const t1 = t0.clone().lerp(c, .85), dir = p0.clone().sub(t0), d = Math.max(14, dir.length() * .62), go = (p1, t1, dur) => { this.camTween = { at: performance.now(), dur, p0: this.cam.position.clone(), p1, t0: this.ctl.target.clone(), t1, o0: this.off || [0, 0], o1: this.off || [0, 0] }; };
    this.following = true; go(t1.clone().addScaledVector(dir.normalize(), d), t1, 1000);
    return () => { this.following = false; if (g !== this.grabs || this.home) return; if (moved) go(p0, t0, 850); else this.fit(this.mode || 'play', 850); };
  }
  goHome(shift = 0) { this.home = true; this.camTween = null; this.moved = false; this.off = [-shift, 0]; this.applyOffset(); if (calm) { this.cam.position.set(6, 15, 24); this.ctl.target.set(0, 0, 0); this.ctl.update(); } }

  // ---------- เบี้ย ----------
  make(l, b = false) { const t = new THREE.Mesh(this.tileGeo, this.tileMat[Math.random() * 3 | 0]); t.castShadow = t.receiveShadow = true; const f = new THREE.Mesh(this.faceGeo, faceMaterial('?', false)); f.position.y = .137; f.receiveShadow = true; t.add(f); t.userData = { l: '?', b: false }; this.letter(t, l, b); this.s.add(t); return t; }
  letter(t, l, b = false) { t.userData.l = l; t.userData.b = b; t.children[0].visible = l !== ' '; if (l !== ' ') t.children[0].material = faceMaterial(l, b); }
  kill(t) { this.s.remove(t); this.dirty = true; }
  snap(t, x) { t.position.copy(x.p); t.quaternion.copy(x.q); t.scale.setScalar(x.s); this.dirty = true; }
  cellXf(i) { return { p: cellPos(i), q: FLAT, s: 1 }; }
  rackXf(k, n, a, s, z, tilt = .86) { const flat = tilt < .5, p = V((k - (n - 1) / 2) * s, P.TABLE_Y + (flat ? 1.12 : .64) * s, z + (flat ? .15 : .27) * s).applyAxisAngle(Y, a), q = new THREE.Quaternion().setFromAxisAngle(Y, a).multiply(new THREE.Quaternion().setFromAxisAngle(X, tilt)); return { p, q, s: s * .97 }; }
  slotXf(k) {
    if (this.sticky) { const q = this.hooks.slotPos(k), r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(q[0] / this.W * 2 - 1, 1 - q[1] / this.H * 2), this.cam); const p = r.ray.intersectPlane(new THREE.Plane(Y, -.9), V(0, 0, 0)) || V(0, .9, 10); return { p, q: FLAT, s: 1 }; }
    return this.rackXf(k, RACK, 0, this.rs, this.rz, this.mode === 'top' ? .12 : .86); }
  bagXf() { return { p: this.bag.position.clone().add(V(0, 2.7, 0)), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 3, Math.random() * 3, 1)), s: .7 }; }
  fly(t, x, { dur = 420, h = 1.6, delay = 0, sound, spin = 0, ease } = {}) {
    const id = t.userData.fly = (t.userData.fly || 0) + 1; let p0, q0, s0; const mid = new THREE.Quaternion();
    return this.tween(dur, (e, k) => { if (t.userData.fly !== id) return; t.position.lerpVectors(p0, x.p, e); t.position.y += Math.sin(k * Math.PI) * h; t.quaternion.slerpQuaternions(q0, x.q, e); if (spin) t.quaternion.premultiply(mid.setFromAxisAngle(X, Math.sin(k * Math.PI) * spin)); t.scale.setScalar(s0 + (x.s - s0) * e); }, { delay, ease, start: () => { t.userData.air = true; p0 = t.position.clone(); q0 = t.quaternion.clone(); s0 = t.scale.x; } })
      .then(() => { if (t.userData.fly === id) { t.userData.fly = 0; t.userData.air = false; if (sound) sfx(sound); return true; } return false; });
  }
  // แป้นติดขอบจอ: เบี้ยบนแป้นแสดงเป็นปุ่มด้านล่าง ส่วนตัว 3 มิติจะปรากฏเฉพาะตอนลอยหรือถูกลาก
  setSticky(on) { this.sticky = on; this.myRack.visible = !on; this.rackSig = ''; this.slots.forEach((t, k) => t && !t.userData.fly && this.snap(t, this.slotXf(k))); this.fit(this.mode || 'play', 500); this.dirty = true; }
  syncRack() {
    for (const t of this.slots) if (t) t.visible = !!t.userData.air || (!t.userData.fly && !this.sticky);
    if (!this.sticky) return; const sig = this.slots.map(t => !t ? '.' : (t.userData.fly ? '~' : '') + t.userData.home + (t === this.sel ? '^' : '')).join();
    if (sig !== this.rackSig) { this.rackSig = sig; this.hooks.rack(this.slots.map(t => t && !t.userData.fly ? { l: t.userData.home, sel: t === this.sel } : null)); }
  }
  shift(t, k, o) { if (this.sticky) this.snap(t, this.slotXf(k)); else this.fly(t, this.slotXf(k), o); }
  shakeBag() { return this.tween(420, (_, k) => { this.bag.rotation.z = Math.sin(k * 26) * .07 * (1 - k); this.bag.scale.set(1 + Math.sin(k * Math.PI) * .05, 1 - Math.sin(k * Math.PI) * .07, 1 + Math.sin(k * Math.PI) * .05); }); }

  clear() {
    this.endFinale(); this.flush(); this.endDrag(); for (const t of [...this.board.values(), ...this.pending.values(), ...this.slots.filter(Boolean), ...this.others.flatMap(o => o ? [...o.tiles, o.rack, o.char] : [])]) this.s.remove(t);
    this.board.clear(); this.pending.clear(); this.slots.fill(null); this.others = []; this.sel = null; this.mark([]); this.setCursor(null); this.stopConfetti(); this.dirty = true;
  }
  demo() { // คำที่โชว์หน้าแรก
    this.clear(); let k = 0; const put = (w, r, c, d) => [...w].forEach((l, i) => { const p = d ? (r + i) * N + c : r * N + c + i; if (this.board.has(p)) return; const t = this.make(l); this.snap(t, this.cellXf(p)); this.board.set(p, t); if (!calm) { t.position.y = 14; this.fly(t, this.cellXf(p), { dur: 520, h: 0, delay: 300 + k++ * 55, sound: 'place', ease: 'out' }); } });
    put('CROSSWORD', 7, 3); put('COFFEE', 6, 5, 1); put('WORDS', 4, 11, 1);
  }
  seats(me, players) { // จัดที่นั่งคู่แข่งรอบโต๊ะ
    const n = players.length;
    for (const o of this.others) if (o) { o.tiles.forEach(t => this.s.remove(t)); this.s.remove(o.rack, o.char); }
    this.others = new Array(n).fill(null); const angs = { 2: [Math.PI], 3: [-Math.PI / 2, Math.PI / 2], 4: [-Math.PI / 2, Math.PI, Math.PI / 2] }[n] || [];
    angs.forEach((a, k) => { const rack = P.buildRack(1); rack.scale.set(7.6, 1, 1); rack.rotation.y = a; rack.position.copy(V(0, P.TABLE_Y, 9.9).applyAxisAngle(Y, a)); this.s.add(rack); const i = (me + 1 + k) % n, char = buildCharacter(players[i].char), [cx, cz] = { 2: [[11.4, -6.4]], 3: [[-12.6, 5.6], [11.4, -6.4]], 4: [[-12.6, 5.6], [10.2, -9.6], [12.2, -5.6]] }[n][k]; char.position.set(cx, P.TABLE_Y, cz); char.rotation.order = 'YXZ'; char.rotation.y = Math.atan2(-cx * .55, 14 - cz); char.rotation.x = -.3; char.scale.setScalar(1.18); this.s.add(char); this.others[i] = { a, rack, tiles: [], char }; });
    // ของตกแต่งหลบแป้นด้านข้าง
    const side = n > 2 ? 1.6 : 0; this.bag.position.x = n > 2 ? -16.6 : -12.6; this.bag.position.z = n > 2 ? 9 : 6.2; this.pad.position.x = -13.3 - side; this.clock.position.x = 12.9 + side; this.theme.g.position.x = 0; this.dirty = true;
  }
  mood(i, m, ms) { this.others[i]?.char?.userData.mood(m, ms); }
  think(i) { this.others.forEach((o, k) => o?.char?.userData.active(k === i)); }
  charAt(i) { const c = this.others[i]?.char; if (!c) return null; const q = c.position.clone().add(V(0, 4.6, 0)).project(this.cam), x = (q.x + 1) * this.W / 2, y = (1 - q.y) * this.H / 2, mid = (1 - c.position.clone().add(V(0, 1.6, 0)).project(this.cam).y) * this.H / 2; return x > 60 && x < this.W - 60 && mid > 50 && y < this.H - 60 ? [x, Math.max(y, 62)] : null; }
  otherXf(o, k) { return this.rackXf(k, RACK, o.a, 1.02, 9.9); }
  fillOther(pi, n, anim = true) {
    const o = this.others[pi]; if (!o) return; const all = [];
    while (o.tiles.length > n) this.s.remove(o.tiles.pop());
    o.tiles.forEach((t, k) => all.push(this.fly(t, this.otherXf(o, k), { dur: 200, h: 0 })));
    for (let j = 0; o.tiles.length < n; j++) { const t = this.make(' '), x = this.otherXf(o, o.tiles.length); if (anim) { this.snap(t, this.bagXf()); all.push(this.fly(t, x, { delay: j * 80, h: 3, sound: 'rack' })); } else this.snap(t, x); o.tiles.push(t); }
    return Promise.all(all);
  }
  setBoard(str) { for (let i = 0; i < str.length; i++) { const c = str[i], t = this.board.get(i); if (c === '.') { if (t) { this.kill(t); this.board.delete(i); } continue; } const l = c.toUpperCase(), b = c !== l; if (t && t.userData.l === l) continue; if (t) this.kill(t); this.bump(i); const n = this.make(l, b); this.snap(n, this.cellXf(i)); this.board.set(i, n); } }
  bump(i) { const t = this.pending.get(i); if (t) { this.pending.delete(i); this.toRack(t); this.changed(); } } // มีคนลงทับช่องที่เราเตรียมไว้

  setRack(letters, anim = true) { // เบี้ยของเราอยู่ได้ 3 ที่: บนแป้น วางรอบนกระดาน และตัวที่กำลังลากอยู่ ต้องนับครบก่อนแจกเพิ่ม
    const held = this.drag?.tile, need = letters.slice(), keep = t => { const k = need.indexOf(t.userData.home || t.userData.l); if (k < 0) return false; need.splice(k, 1); return true; }, all = [], drop = [];
    this.slots.forEach((t, k) => { if (t && !keep(t)) { drop.push(t); this.slots[k] = null; } }); for (const [i, t] of this.pending) if (!keep(t)) { drop.push(t); this.pending.delete(i); }
    if (held && !keep(held)) { this.drag = null; this.endDrag(true); drop.push(held); } const free = held && this.drag ? held.userData.slot : -1;
    drop.forEach((t, j) => anim ? this.fly(t, this.bagXf(), { delay: j * 60, h: 3 }).then(() => this.kill(t)) : this.kill(t));
    const wait = drop.length && anim ? 420 + drop.length * 60 : 0; if (need.length && anim) this.tween(1, () => {}, { delay: wait }).then(() => { sfx('bag'); this.shakeBag(); });
    need.forEach((l, j) => { const k = this.slots.findIndex((t, q) => !t && q !== free && ![...this.pending.values()].some(p => p.userData.slot === q)), s = k < 0 ? this.slots.indexOf(null) : k; const t = this.make(l); t.userData.home = l; t.userData.mine = true; t.userData.slot = s; this.slots[s] = t; if (anim) { this.snap(t, this.bagXf()); t.visible = false; all.push(this.fly(t, this.slotXf(s), { dur: 520, delay: wait + 160 + j * 95, h: 3.4, sound: 'rack' })); this.tween(1, () => { t.visible = true; }, { delay: wait + 160 + j * 95 }); } else this.snap(t, this.slotXf(s)); });
    if (drop.length || need.length) this.changed(); return Promise.all(all);
  }
  toRack(t, want = t.userData.slot) {
    let k = want ?? 0; if (this.slots[k] && this.slots[k] !== t) k = this.slots.indexOf(null); if (k < 0) { this.kill(t); return Promise.resolve(); } // แป้นเต็มแล้ว ไม่ให้มีตัวที่ 8
    if (t.userData.home === '?') this.letter(t, '?', false); t.userData.slot = k; this.slots[k] = t; return this.fly(t, this.slotXf(k), { dur: 260, h: .8, sound: 'rack' });
  }
  recall(quiet) { if (!this.pending.size) return; for (const t of this.pending.values()) this.toRack(t); this.pending.clear(); if (!quiet) sfx('slide'); this.changed(); }
  shuffle() { const ts = this.slots.filter(Boolean); if (ts.length < 2) return; const free = this.slots.map((t, k) => t ? k : -1).filter(k => k >= 0); for (let i = free.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[free[i], free[j]] = [free[j], free[i]]; } this.slots.fill(null); ts.forEach((t, i) => { t.userData.slot = free[i]; this.slots[free[i]] = t; this.shift(t, free[i], { dur: 380, h: .8 + Math.random() * 1.2 }); }); sfx('shuffle'); }
  put(t, i, sound = true) { // วางเบี้ยของเราลงช่อง
    const k = this.slots.indexOf(t); if (k >= 0) this.slots[k] = null; t.visible = true; for (const [c, q] of this.pending) if (q === t) this.pending.delete(c);
    this.pending.set(i, t); this.fly(t, this.cellXf(i), { dur: 190, h: .35, sound: sound && 'place' }); this.select(null);
    if (t.userData.home === '?' && !t.userData.b) this.hooks.blank(l => { if (this.pending.get(i) !== t) return; if (l) this.letter(t, l, true); else { this.pending.delete(i); this.toRack(t); } this.changed(); }); this.changed();
  }
  place(tiles) { // ใช้กับตัวช่วย: วางให้ตามที่แนะนำ
    this.recall(true); tiles.forEach((m, j) => { const t = this.slots.find(t => t && t.userData.home === (m.b ? '?' : m.l)); if (!t) return; if (m.b) this.letter(t, m.l, true); this.slots[this.slots.indexOf(t)] = null; t.visible = true; this.pending.set(m.i, t); this.fly(t, this.cellXf(m.i), { dur: 320, h: 1.2, delay: j * 90, sound: 'place' }); }); this.changed();
  }
  tiles() { return [...this.pending].map(([i, t]) => ({ i, l: t.userData.l, b: t.userData.b })).filter(t => t.l !== '?'); }
  get waitingBlank() { return [...this.pending.values()].some(t => t.userData.l === '?'); }
  changed() { this.busy = performance.now(); this.hooks.pending(); }
  select(t) { const o = this.sel; this.sel = null; if (o && this.slots.includes(o) && !this.sticky) this.fly(o, this.slotXf(o.userData.slot), { dur: 140, h: 0 }); if (t && t !== o) { this.sel = t; if (this.sticky) return; const x = this.slotXf(t.userData.slot); x.p.y += .55; this.fly(t, x, { dur: 150, h: 0 }); } }

  // ---------- กรอบไฮไลต์และตัวเลขลอย ----------
  mark(list) { // list: [{cells, color, pulse}]
    for (const m of this.marks) { this.s.remove(m); m.geometry.dispose(); m.material.dispose(); } this.marks = [];
    for (const { cells, color, pulse } of list) {
      const a = cellPos(cells[0]), b = cellPos(cells.at(-1)), w = b.x - a.x + 1.02, h = b.z - a.z + 1.02, o = new THREE.Shape(), rr = (s, w, h, r) => { s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2); };
      rr(o, w + .1, h + .1, .2); const hole = new THREE.Path(); rr(hole, w - .08, h - .08, .14); o.holes.push(hole);
      const m = new THREE.Mesh(new THREE.ShapeGeometry(o, 5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .95, depthWrite: false, toneMapped: false })); m.position.set((a.x + b.x) / 2, .262, (a.z + b.z) / 2); m.userData.pulse = pulse; m.renderOrder = 3; this.s.add(m); this.marks.push(m);
    }
  }
  float(text, i, color = '#ffb27a', big = 1) {
    const [c, g] = cv(512, 256); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 150px Mitr'; g.lineWidth = 22; g.lineJoin = 'round'; g.strokeStyle = '#2b1b22'; g.strokeText(text, 256, 128); g.fillStyle = color; g.fillText(text, 256, 128);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(c), transparent: true, depthTest: false, toneMapped: false })), p = cellPos(i); p.x = THREE.MathUtils.clamp(p.x, -5, 5); s.renderOrder = 9; this.s.add(s); const z = 5.2 * big;
    return this.tween(1500, (_, k) => { const q = EASE.back(Math.min(1, k * 4)); s.scale.set(z * q, z / 2 * q, 1); s.position.set(p.x, 1.2 + k * 2, p.z - 1.7 - k); s.material.opacity = k > .7 ? (1 - k) / .3 : 1; }, { ease: 'lin' }).then(() => { this.s.remove(s); s.material.map.dispose(); s.material.dispose(); });
  }
  burst(n = 220) { // กระดาษสีฉลอง
    if (calm) return; this.stopConfetti(); const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(.26, .4), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .6 }), n), cols = ['#ff8a5c', '#7fd1c4', '#ffd27a', '#e2a097', '#fff1e0', '#c2402e'].map(c => new THREE.Color(c)), ps = [];
    for (let i = 0; i < n; i++) { m.setColorAt(i, cols[i % 6]); const s = i % 2 ? 1 : -1; ps.push({ p: V(s * 11, 1, 2 + Math.random() * 3), v: V(-s * (4 + Math.random() * 11), 11 + Math.random() * 11, -Math.random() * 9), r: V(Math.random() * 6, Math.random() * 6, 0), w: V(Math.random() * 9, Math.random() * 9, 0) }); }
    m.frustumCulled = false; this.s.add(m); this.confetti = { m, ps, age: 0 };
  }
  stepConfetti(dt) { const { m, ps } = this.confetti, x = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = V(1, 1, 1); this.confetti.age += dt; ps.forEach((c, i) => { if (c.p.y > -.5) { c.v.y -= 13 * dt; c.v.multiplyScalar(1 - 1.1 * dt); c.p.addScaledVector(c.v, dt); c.r.addScaledVector(c.w, dt); } else c.p.y = -.52; x.compose(c.p, q.setFromEuler(e.set(c.p.y > -.5 ? c.r.x : Math.PI / 2, c.r.y, 0)), one); m.setMatrixAt(i, x); }); m.instanceMatrix.needsUpdate = true; if (this.confetti.age > 7) this.stopConfetti(); }
  // ---------- ฉากจบ ----------
  async finale(title, names) { // เบี้ยบนกระดานกระจาย ถ้วยรางวัลขึ้น แล้วเบี้ยเรียงเป็นชื่อผู้ชนะ
    this.endFinale(); this.setCursor(null); this.mark([]); this.locked = true; const ts = [...this.board.values()], mine = this.finaleTiles = []; this.board.clear();
    const cup = this.cupMesh = P.buildTrophy(), sp = this.spot = new THREE.SpotLight('#ffe2a8', 0, 60, .5, .6, 1.2); cup.position.set(0, 0, -3.6); cup.scale.setScalar(.001); sp.position.set(0, 24, 6); sp.target = cup; this.s.add(cup, sp);
    let spin = 0; this.finaleFx = (t, dt) => { spin += dt; cup.rotation.y = calm ? 0 : Math.sin(spin * .9) * .7; this.dirty = true; };
    const w = this.W / this.H < .92 ? 1.75 : 1.14, p1 = V(0, 12.5 * w, 20 * w), t1 = V(0, 1.9, -.6); this.mode = 'end'; this.moved = false; this.camTween = { at: performance.now(), dur: calm ? 1 : 1500, p0: this.cam.position.clone(), p1, t0: this.ctl.target.clone(), t1, o0: this.off || [0, 0], o1: [0, 0] };
    ts.forEach((t, j) => { const a = Math.random() * 6.3, r = 17 + Math.random() * 9; this.fly(t, { p: V(Math.cos(a) * r, 1, Math.sin(a) * r * .7), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(a, a * 2, a)), s: .6 }, { dur: 900, h: 7, delay: j * 9 }).then(() => this.kill(t)); }); sfx('bag'); await this.wait(650);
    this.tween(900, e => { cup.scale.setScalar(Math.max(.001, e * 1.25)); sp.intensity = e * 900; }, { ease: 'back' }); const seg = s => 'Segmenter' in Intl ? [...new Intl.Segmenter('th', { granularity: 'grapheme' }).segment(s)].map(x => x.segment) : [...s];
    const room = Math.min(14.6, 1.66 * Math.tan(this.cam.fov * Math.PI / 360) * p1.distanceTo(t1) * this.W / this.H), rows = [title, ...names.slice(0, 2)].map(seg), all = []; let k = 0; await this.wait(500);
    rows.forEach((g, r) => { const s = Math.min(r ? 1.45 : 1.2, room / g.length), z = 1 + r * 2.3; g.forEach((ch, i) => { if (ch === ' ') return; const t = this.make(' '); t.children[0].visible = true; t.children[0].material = nameMaterial(ch); t.userData = { fly: 0 }; const x = { p: V((i - (g.length - 1) / 2) * s, .1 + .14 * s, z), q: new THREE.Quaternion().setFromAxisAngle(X, .22), s: s * .95 }; t.position.set(x.p.x, 15, z); t.scale.setScalar(s); mine.push(t); all.push(this.fly(t, x, { dur: 560, h: 0, delay: k++ * 85, sound: 'place', ease: 'out' })); }); });
    await Promise.all(all); if (this.finaleTiles !== mine) return; this.burst(320); mine.forEach((t, i) => this.tween(420, (_, q) => { t.position.y += Math.sin(q * Math.PI * 2) * .06; }, { delay: i * 40 })); await this.wait(2600);
  }
  endFinale() { if (!this.finaleFx) return; this.finaleFx = null; for (const t of this.finaleTiles) this.s.remove(t); this.finaleTiles = []; this.s.remove(this.cupMesh, this.spot); this.spot.dispose(); if (this.mode === 'end') this.mode = 'play'; this.dirty = true; }
  stopConfetti() { if (this.confetti) { this.s.remove(this.confetti.m); this.confetti.m.dispose(); this.confetti = null; } }

  // ---------- เล่นเหตุการณ์ในเกม ----------
  async animate(ev, me, landed = () => {}) {
    this.busy = performance.now();
    if (ev.t === 'play') {
      const cells = ev.tiles.map(t => t.i), back = this.follow(ev.cells || cells);
      if (ev.pi === me) { for (const t of ev.tiles) { const q = this.pending.get(t.i); if (q) { this.pending.delete(t.i); q.userData = { l: t.l, b: t.b, fly: q.userData.fly }; this.board.set(t.i, q); } } this.mark([]); }
      else {
        const o = this.others[ev.pi], all = []; cells.forEach(i => this.bump(i));
        ev.tiles.slice().sort((a, b) => a.i - b.i).forEach((m, j) => { const t = o?.tiles.splice(Math.random() * o.tiles.length | 0, 1)[0] || this.make(' '); this.letter(t, m.l, m.b); this.board.set(m.i, t); this.realLand?.(m.i,t,j,ev.pi); all.push(this.fly(t, this.cellXf(m.i), { dur: PACE.fly, delay: j * PACE.tile, h: 3, spin: .5, sound: 'place' }).then(() => landed(m.i))); }); await Promise.all(all);
      }
      const seq = (ev.cells || ev.tiles.map(t => t.i)).slice().sort((a, b) => a - b), beat = ev.pi === me ? 170 : 95; if (ev.cells) this.mark([{ cells: ev.cells, color: '#ffd27a', pulse: true }]); seq.forEach((i, j) => { const t = this.board.get(i); if (t) this.tween(260, (_, k) => { if (!t.userData.fly) t.position.y = .1 + Math.sin(k * Math.PI) * .5; }, { delay: j * beat, start: () => { sfx('step', j); landed(i); } }); });
      await this.wait(seq.length * beat + 200); landed(-1); sfx(ev.bingo ? 'bingo' : 'score', ev.score); if (ev.bingo) this.burst(); this.float('+' + ev.score, seq.length > 1 && seq[1] - seq[0] >= N ? seq[0] : seq[seq.length >> 1], ev.bingo ? '#ffd27a' : '#ffb27a', ev.bingo ? 1.4 : 1); await this.wait(ev.bingo ? 1700 : 1100); this.mark([]); back();
    } else if (ev.t === 'challenge') {
      sfx('challenge'); if (ev.won) { this.mark(ev.tiles.map(t => ({ cells: [t.i], color: '#ff6b5e', pulse: true }))); await this.wait(900); this.mark([]); sfx('bad'); const o = this.others[ev.target]; ev.tiles.forEach(m => { const t = this.board.get(m.i); if (!t) return; this.board.delete(m.i); if (o) { this.letter(t, ' '); this.fly(t, this.otherXf(o, o.tiles.length), { h: 2.5 }); o.tiles.push(t); } else { this.fly(t, this.bagXf(), { h: 2.5 }).then(() => this.kill(t)); } }); await this.wait(500); } else await this.wait(700);
    } else if (ev.t === 'exchange' && ev.pi !== me) { const o = this.others[ev.pi]; if (o) { sfx('swap'); this.shakeBag(); await Promise.all(o.tiles.splice(0, ev.n).map((t, j) => this.fly(t, this.bagXf(), { delay: j * 70, h: 3 }).then(() => this.kill(t)))); } }
    else if (ev.t === 'pass') sfx('press');
  }
  hands(on) { const b = this.clock.userData.bar, z0 = b.rotation.z, z1 = on === 0 ? .07 : -.07; if (Math.abs(z0 - z1) > .01) { sfx('press'); this.tween(130, e => { b.rotation.z = z0 + (z1 - z0) * e; }); } }

  // ---------- เมาส์และนิ้ว ----------
  bindPointer() {
    const el = this.canvas, ray = new THREE.Raycaster(), pl = new THREE.Plane(Y, 0), hit = V(0, 0, 0);
    const at = (e, y) => { if (this.realPoint) return this.realPoint(e); ray.setFromCamera(new THREE.Vector2(e.clientX / this.W * 2 - 1, 1 - e.clientY / this.H * 2), this.cam); pl.constant = -y; return ray.ray.intersectPlane(pl, hit) ? hit.clone() : null; };
    const cell = p => { if (!p) return -1; const c = Math.round(p.x + 7), r = Math.round(p.z + 7); return c >= 0 && c < N && r >= 0 && r < N ? r * N + c : -1; };
    const scr = p => { const q = p.clone().project(this.cam); return [(q.x + 1) * this.W / 2, (1 - q.y) * this.H / 2]; };
    const pick = e => { if (this.realPoint) return this.pending.get(cell(at(e,0))); let best = null, bd = 1e9; const try1 = (t, r) => { const [x, y] = scr(t.position), d = Math.hypot(x - e.clientX, y - e.clientY), ex = t.position.clone().add(V(r, 0, 0)), [x2] = scr(ex), lim = Math.max(e.pointerType === 'touch' ? 20 : 8, Math.abs(x2 - x)); if (d < lim && d < bd) { bd = d; best = t; } }; if (!this.sticky) for (const t of this.slots) if (t) try1(t, this.rs * .68); for (const t of this.pending.values()) try1(t, .66); return best; };
    const slotAt = p => THREE.MathUtils.clamp(Math.round(p.x / this.rs + (RACK - 1) / 2), 0, RACK - 1);
    const target = e => { const g = at(e, .1); if (g && !this.realPoint && e.pointerType === 'touch') g.z -= this.drag?.lift || 0; return g; };
    const where = e => { const k = this.sticky ? this.hooks.slotAt(e) : -1, g = target(e); if (k >= 0 || !g) return { g, c: -1, k }; const c = cell(g); return { g, c, k: !this.sticky && c < 0 && g.z > 8.2 ? slotAt(g) : -1 }; };
    let down = null;
    this.grab = (e, t) => { this.busy = performance.now(); this.hooks.touch?.(); if (this.locked || !t) return false; down = { x: e.clientX, y: e.clientY, t: performance.now(), tile: t }; this.ctl.enabled = false; return true; };
    el.addEventListener('pointerdown', e => {
      this.busy = performance.now(); this.hooks.touch?.(); if (this.home || !e.isPrimary || e.button) return; down = { x: e.clientX, y: e.clientY, t: performance.now(), tile: null };
      if (this.locked) return; const t = pick(e); if (!t) return; down.tile = t; this.ctl.enabled = false; el.setPointerCapture(e.pointerId); e.stopImmediatePropagation();
    }, { capture: true });
    const move = this.dragMove = e => {
      if (e.buttons) this.busy = performance.now(); if (!down?.tile) { if (!e.buttons && !this.locked && !this.home) el.style.cursor = pick(e) ? 'grab' : ''; return; }
      if (!this.drag) { if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 6) return; const t = down.tile, k = this.slots.indexOf(t); if (this.locked || k < 0 && ![...this.pending.values()].includes(t)) { down = null; this.ctl.enabled = true; return; } // เบี้ยถูกเก็บไประหว่างกดค้าง
        if (this.sel) this.select(null); if (k >= 0) this.slots[k] = null; for (const [c, q] of this.pending) if (q === t) { this.pending.delete(c); down.from = c; } if (down.from !== undefined) this.changed(); t.userData.fly = (t.userData.fly || 0) + 1; t.visible = true; if (this.sticky && k >= 0) { const g0 = at(e, 1.3); if (g0) t.position.copy(g0); t.quaternion.identity(); } this.drag = { tile: t, to: t.position.clone(), v: V(0, 0, 0), lift: this.portrait ? 1.5 : .6 }; el.style.cursor = 'grabbing'; sfx('pick'); }
      const { g, c, k: over } = where(e); this.hooks.ghost(this.realPoint || over >= 0 && this.sticky ? e : null, this.drag.tile.userData); if (!g) return; this.drag.to.set(g.x, 1.3, g.z); const ok = c >= 0 && !this.board.has(c) && !this.pending.has(c); this.ghost.visible = c >= 0; if (c >= 0) { const p = cellPos(c); this.ghost.position.set(p.x, this.board.has(c) || this.pending.has(c) ? .26 : .05, p.z); this.ghost.material.color.set(ok ? '#ffd9b0' : '#ff6b5e'); }
      if (over >= 0) { const k = over; if (this.slots[k]) { // เลื่อนเบี้ยอื่นหลบ
        const free = this.slots.indexOf(null), dir = free > k ? -1 : 1; for (let q = free; q !== k; q += dir) { const t = this.slots[q + dir]; this.slots[q] = t; if (t) { t.userData.slot = q; this.shift(t, q, { dur: 130, h: 0 }); } } this.slots[k] = null; } this.drag.tile.userData.slot = k; }
    }; el.addEventListener('pointermove', move);
    const up = this.dragUp = e => {
      if (!down) return; const d = down; down = null; this.ctl.enabled = true; el.style.cursor = '';
      if (this.drag) { const t = this.drag.tile, c = e.type === 'pointerup' ? where(e).c : -1; this.endDrag(true); if (c >= 0 && !this.board.has(c) && !this.pending.has(c)) this.put(t, c); else { if (c >= 0) sfx('slide'); this.toRack(t, t.userData.slot); this.changed(); } return; }
      if (e.type !== 'pointerup' || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || performance.now() - d.t > 600 || this.locked || this.home) return;
      if (d.tile && !this.slots.includes(d.tile) && ![...this.pending.values()].includes(d.tile)) return;
      if (d.tile) { if (this.slots.includes(d.tile)) { sfx('pick'); this.select(d.tile); } else { for (const [k, q] of this.pending) if (q === d.tile) this.pending.delete(k); this.toRack(d.tile); this.changed(); } return; }
      const c = cell(at(e, 0)); if (c < 0 || this.board.has(c)) return this.setCursor(null); if (this.sel) return this.put(this.sel, c); sfx('tap'); this.setCursor(c, this.cur?.i === c ? !this.cur.down : this.cur?.down);
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }
  endDrag(keep) { const d = this.drag; this.drag = null; this.ghost.visible = false; this.hooks.ghost(null); this.ctl.enabled = true; if (d && !keep) { this.toRack(d.tile, d.tile.userData.slot); } }

  // ---------- พิมพ์จากคีย์บอร์ด ----------
  setCursor(i, down = false) { this.cur = i === null || i < 0 ? null : { i, down }; const c = this.cursor; c.visible = !!this.cur; if (this.cur) { const p = cellPos(i); c.position.set(p.x, .05, p.z); c.rotation.y = down ? -Math.PI / 2 : 0; } this.busy = performance.now(); }
  type(l) {
    if (this.locked || !this.cur) return false; const t = this.slots.find(t => t?.userData.home === l) || this.slots.find(t => t?.userData.home === '?'); if (!t) { sfx('bad'); return true; }
    if (t.userData.home === '?') this.letter(t, l, true); const { i, down } = this.cur; if (this.pending.has(i) || this.board.has(i)) return true; (this.typed ??= []).push(i); this.put(t, i);
    let k = i; do { k = down ? k + N : (k % N === 14 ? -1 : k + 1); if (k >= N * N) k = -1; } while (k >= 0 && (this.board.has(k) || this.pending.has(k))); if (k >= 0) this.setCursor(k, down); else this.cursor.visible = false; return true;
  }
  erase() { let i; while ((i = this.typed?.pop()) !== undefined && !this.pending.has(i)); if (i === undefined) i = [...this.pending.keys()].pop(); const t = this.pending.get(i); if (!t) return; this.pending.delete(i); this.toRack(t); this.setCursor(i, this.cur?.down); this.changed(); }
}
