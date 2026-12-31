// เก็บไฟล์เกมไว้ในเครื่อง: เล่นกับบอทได้แม้ไม่มีเน็ต และเปิดเกมได้ทันทีระหว่างรอเซิร์ฟเวอร์ตื่น
// เก็บเฉพาะไฟล์ที่เซิร์ฟเวอร์ของเกมส่งมาเอง (หัวข้อ x-app) จึงไม่เก็บหน้ารอของผู้ให้บริการ
const CACHE = 'cafe-v1.2-classic4';
const CORE = ['./', 'style.css', 'icon.svg', 'manifest.json', 'js/main.js', 'js/club.js', 'shared/club.js', 'js/real-mode.js', 'js/net.js', 'js/scene.js', 'js/quality.js', 'js/props.js', 'js/textures.js', 'js/themes.js', 'js/characters.js', 'js/recap.js', 'js/audio.js', 'js/guide.js', 'shared/engine.js', 'shared/game.js', 'shared/bot.js', 'shared/options.js', 'shared/thai.js', 'shared/full.txt', 'shared/common.txt', 'shared/avoid.txt', 'shared/thai.txt', 'vendor/three.module.js', 'vendor/three.core.js', 'vendor/OrbitControls.js', 'vendor/RoundedBoxGeometry.js', 'vendor/RoomEnvironment.js'];
const ours = r => r && r.ok && r.headers.get('x-app') === 'cafe';
const keep = async (key, r) => { if (ours(r)) await (await caches.open(CACHE)).put(key, r.clone()); return r; };
self.addEventListener('install', e => e.waitUntil(Promise.allSettled(CORE.map(async u => keep(u, await fetch(u, { cache: 'no-cache' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname === '/healthz') return;
  const key = e.request.mode === 'navigate' && !u.pathname.startsWith('/real/') ? './' : u.pathname, net = fetch(e.request).then(r => keep(key, r));
  e.respondWith((async () => {
    const old = await caches.match(key, { ignoreSearch: true }); if (!old) return net;
    const slow = new Promise(r => setTimeout(r, e.request.mode === 'navigate' ? 2500 : 4000)); // เซิร์ฟเวอร์ช้าหรือหลับ ใช้ไฟล์ในเครื่องก่อน
    const r = await Promise.race([net.catch(() => null), slow]); net.catch(() => {}); return ours(r) || r?.status === 304 ? r : old;
  })());
});
