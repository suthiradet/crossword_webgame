// หน้าจอทั้งหมดและตัวเชื่อมระหว่างฉาก 3 มิติกับกติกา
import { Table } from './scene.js';
import { ERR, guide } from './guide.js';
import { Local, Online, mem } from './net.js';
import * as snd from './audio.js';
import { TILES, evaluate, makeDicts, value } from '../shared/engine.js';
import { Thai } from '../shared/thai.js';
import { BOT_NAMES, CHATS, LEVELS, cleanName } from '../shared/options.js';

const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), sleep = ms => new Promise(r => setTimeout(r, ms));
const on = (el, f) => el.addEventListener('click', e => { snd.unlock(); snd.play('tap'); f(e); });
const ICON = Object.fromEntries(Object.entries({
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6', hide: 'M4 4l16 16M9.5 5.9A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.500a17 17 0 0 1-3 3.700M6.2 7.700A16.5 16.5 0 0 0 2.5 12s3.5 6.5 9.5 6.500a9 9 0 0 0 4-.9M10 10a3 3 0 0 0 4 4', cam: 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a3.7 3.7 0 1 0 0-7.4 3.7 3.7 0 0 0 0 7.4', book: 'M12 6c-2-1.6-5-2-8-2v14c3 0 6 .4 8 2 2-1.6 5-2 8-2V4c-3 0-6 .4-8 2zm0 0v14', vol: 'M4 9v6h4l5 4V5L8 9zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11', chat: 'M4 5h16v11H11l-5 4v-4H4z', out: 'M14 4H5v16h9M10 12h11M17 8l4 4-4 4', list: 'M5 7h14M5 12h14M5 17h9',
  mix: 'M3 7h4l9 10h5M3 17h4l2.5-2.800M13.5 9.8 16 7h5M18 4l3 3-3 3M18 14l3 3-3 3', back: 'M9 6 4 11l5 5M4 11h10a5 5 0 0 1 0 10h-3', swap: 'M7 4 3 8l4 4M3 8h14M17 12l4 4-4 4M21 16H7', skip: 'M5 5l9 7-9 7zM18 5v14', help: 'M9.5 18h5M10 21h4M12 3a6 6 0 0 0-3.5 10.900c.6.5 1 1.3 1 2.100h5c0-.8.4-1.6 1-2.100A6 6 0 0 0 12 3z', flag: 'M6 21V4h12l-3 4 3 4H6',
}).map(([k, d]) => [k, `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`]));

let thai = null, dicts, table, online, session = null, V = null, room = null, recvAt = 0, queue = Promise.resolve(), pendingMsgs = 0, sending = false, tickLast = -1, viewMode = 'play', epoch = 0, dealing = false;
const screen = s => { document.body.dataset.screen = s; };
const myTurn = () => V && !V.over && !dealing && V.turn === V.me && !$('curtain').offsetParent;

// ---------- โหลด ----------
async function boot() {
  const bar = p => $('loadBar').style.width = p * 100 + '%'; let got = 0; const total = 830000;
  const load = async f => { const r = await fetch('shared/' + f); if (!r.ok) throw new Error(f); if (!r.body) return r.text(); const rd = r.body.getReader(), parts = []; for (;;) { const { done, value: v } = await rd.read(); if (done) break; parts.push(v); got += v.length; bar(Math.min(.9, got / total)); } return new Blob(parts).text(); };
  try {
    const [f, c, a] = await Promise.all([load('full.txt'), load('common.txt'), load('avoid.txt'), ...['600 40px "Zilla Slab"', '700 40px "Zilla Slab"', '500 20px Mitr', '600 20px Mitr', '400 20px Mitr'].flatMap(x => [document.fonts.load(x, 'A1'), document.fonts.load(x, 'กข')]).map(p => p.catch(() => {}))]);
    dicts = makeDicts(f, c, a); $('loadText').textContent = 'กำลังวางกระดาน…'; bar(.95); await sleep(30);
    table = new Table($('table'), { pending: onPending, blank: pickBlank, touch: snd.unlock, rack: drawRack, slotPos, slotAt, ghost }); applyUi();
  } catch (e) { console.error(e); $('loadText').textContent = /webgl/i.test(e.message) ? 'เบราว์เซอร์นี้เปิดภาพ 3 มิติไม่ได้ ลองเปิดการเร่งด้วยฮาร์ดแวร์ หรือใช้ Chrome, Edge, Safari รุ่นใหม่' : 'โหลดเกมไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วรีเฟรชหน้านี้'; return; }
  bar(1); window.__cafe = { table, get view() { return V; }, get session() { return session; }, dicts, evaluate };
  online = new Online(onMsg, netState); $('name').value = mem.get('name') || ''; home(true);
  fetch('shared/thai.txt').then(r => r.ok ? r.text() : Promise.reject(r.status)).then(t => { thai = new Thai(t); if (V) hud(); }).catch(e => console.error('โหลดคำแปลไม่ได้', e));
  document.fonts.ready.then(() => table.dirty = true); setInterval(tick, 250);
}

// ---------- หน้าแรก ----------
const nameNow = () => { const n = cleanName($('name').value); mem.set('name', $('name').value.trim() ? n : null); return n; };
const linkRoom = () => (new URLSearchParams(location.search).get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
const setUrl = code => { try { history.replaceState(null, '', code ? '?room=' + code : location.pathname); } catch {} };
function home(first) {
  epoch++; dealing = false; session = null; V = null; room = null; screen('home'); $('bubbles').replaceChildren(); $('curtain').hidden = true; if ($('dlg').open) $('dlg').close();
  table.locked = true; table.demo(); table.goHome(innerWidth > 700 ? 210 : 0); if (innerWidth <= 700) { table.off = [0, innerHeight * .28]; table.applyOffset(); }
  const code = first ? linkRoom() : ''; $('invite').hidden = !code; if (code) { $('goInvite').textContent = `เข้าห้อง ${code} ที่เพื่อนชวน`; $('goQuick').classList.remove('main'); }
  let saved; try { saved = JSON.parse(mem.get('local')); } catch {} let seat; try { seat = JSON.parse(mem.get('seat')); } catch {}
  const b = $('goBack'); b.hidden = true; if (seat && Date.now() - seat.at < 20 * 60e3 && !code) { b.hidden = false; b.textContent = `กลับเข้าห้อง ${seat.room}`; b.onclick = () => { snd.unlock(); online.token = seat.token; if (online.ws) { online.ws.onclose = null; online.ws.close(); online.ws = null; online.ready = false; } session = online; online.connect(nameNow(), seat.room); }; }
  else if (saved?.g) { b.hidden = false; b.textContent = 'เล่นเกมที่ค้างไว้ต่อ'; b.onclick = () => { snd.unlock(); runLocal(saved.seats, saved.opts, saved.g); }; }
}
function netState(s) {
  $('net').hidden = !(s === 'lost' && session === online && online.room); const t = { connecting: 'กำลังเชื่อมต่อ ถ้าเซิร์ฟเวอร์หลับอยู่อาจใช้เวลาราว 1 นาที', on: '', lost: 'กำลังลองเชื่อมต่อใหม่…', off: 'หน้านี้เล่นออนไลน์ไม่ได้ เพราะไม่ได้เปิดผ่านเซิร์ฟเวอร์เกม ยังเล่นกับบอทและผลัดกันเล่นได้' }[s]; $('netState').textContent = t;
  if (s === 'off' && session === online) session = null;
}
function goOnline(m) { session = online; online.retry(); online.connect(nameNow()); online.send({ t: 'name', name: nameNow() }); online.send(m); }

const optsForm = (o, dis = '') => {
  const f = (name, legend, list, note = '') => `<fieldset><legend>${legend}</legend>${list.map(([v, t]) => `<label><input type="radio" name="${name}" value="${v}" ${String(o[name]) === String(v) ? 'checked' : ''} ${dis}><span>${t}</span></label>`).join('')}</fieldset>${note}`;
  return `<div class="opts">${f('mode', 'การตรวจคำ', [['auto', 'ตรวจให้อัตโนมัติ'], ['challenge', 'ชาเลนจ์แบบแข่งขัน']], `<p class="note" data-note>${NOTE[o.mode]}</p>`)}${f('clock', 'เวลารวมต่อคน', [[0, 'ไม่จับเวลา'], [600, '10 นาที'], [900, '15 นาที'], [1320, '22 นาที']])}${f('hints', 'ตัวช่วยแนะนำคำต่อคน', [[0, 'ปิด'], [3, '3 ครั้ง'], [5, '5 ครั้ง'], [99, 'ไม่จำกัด']])}</div>`;
};
const NOTE = { auto: 'เห็นคะแนนและคำที่ผิดก่อนยืนยัน เหมาะกับมือใหม่', challenge: 'ระบบไม่บอกว่าคำถูกไหม คู่แข่งกดชาเลนจ์เพื่อตรวจได้' };
const readOpts = el => { const g = n => el.querySelector(`[name=${n}]:checked`)?.value; return { mode: g('mode'), clock: +g('clock'), hints: +g('hints') }; };
const noteFix = el => el.addEventListener('change', () => { const n = el.querySelector('[data-note]'), v = el.querySelector('[name=mode]:checked')?.value; if (n && v) n.textContent = NOTE[v]; });

function setupBot() {
  const o = { n: 1, level: 2, mode: 'auto', clock: 0, hints: 5, ...JSON.parse(mem.get('bot') || '{}') };
  modal('เล่นกับบอท', `<div class="opts"><fieldset><legend>จำนวนบอท</legend>${[1, 2, 3].map(n => `<label><input type="radio" name="n" value="${n}" ${o.n === n ? 'checked' : ''}><span>${n} ตัว</span></label>`).join('')}</fieldset><fieldset><legend>ความเก่ง</legend>${[1, 2, 3].map(n => `<label><input type="radio" name="level" value="${n}" ${o.level === n ? 'checked' : ''}><span>${LEVELS[n]}</span></label>`).join('')}</fieldset></div>${optsForm(o)}<button class="btn main wide" id="ok">เริ่มเกม</button>`, d => {
    noteFix(d); on($('ok'), () => { const n = +d.querySelector('[name=n]:checked').value, level = +d.querySelector('[name=level]:checked').value, opts = readOpts(d); mem.set('bot', JSON.stringify({ n, level, ...opts })); closeModal(); runLocal([{ name: nameNow() === 'ผู้เล่น' ? 'คุณ' : nameNow(), bot: 0 }, ...BOT_NAMES.slice(0, n).map(name => ({ name, bot: level }))], opts); });
  });
}
function setupLocal() {
  modal('ผลัดกันเล่นเครื่องเดียว', `<div class="pane" id="names">${[1, 2, 3, 4].map(i => `<label class="field" for="p${i}">ผู้เล่น ${i}${i > 2 ? ' (ไม่บังคับ)' : ''}<input id="p${i}" maxlength="16" value="${i === 1 ? esc($('name').value) : ''}" placeholder="${i > 2 ? 'เว้นว่างไว้ถ้าไม่มี' : 'ผู้เล่น ' + i}"></label>`).join('')}</div>${optsForm({ mode: 'auto', clock: 0, hints: 3 })}<button class="btn main wide" id="ok">เริ่มเกม</button>`, d => {
    noteFix(d); on($('ok'), () => { const names = [1, 2, 3, 4].map(i => $('p' + i).value.trim() || (i < 3 ? 'ผู้เล่น ' + i : '')).filter(Boolean).map(cleanName), seen = {}; const seats = names.map(n => ({ name: seen[n] ? `${n.slice(0, 13)} ${++seen[n]}` : (seen[n] = 1, n), bot: 0 })), o = readOpts(d); closeModal(); runLocal(seats, o); });
  });
}
function runLocal(seats, opts, saved) { epoch++; dealing = false; session = new Local(onMsg, dicts, seats, opts, saved); session.busy = () => pendingMsgs > 1; V = null; saved ? session.push({ t: 'resume' }) : session.start(); }

// ---------- ห้องรอ ----------
function drawLobby() {
  const r = room, host = r.me === r.host, L = $('lobby'), url = location.origin + location.pathname + '?room=' + r.code;
  L.innerHTML = r.quick ? `<h2>กำลังหาคู่เล่น</h2><p>เปิดหน้านี้ไว้ เกมจะเริ่มทันทีเมื่อมีคนเข้ามา</p><button class="btn" id="lbLeave">ยกเลิก</button>` : `<h2>ห้องของ${host ? 'คุณ' : ' ' + esc(r.seats[r.host]?.name ?? '')}</h2>
<div class="codebox"><b>${esc(r.code)}</b><button class="btn" id="lbCopy">คัดลอกลิงก์</button></div>
<ul class="seats">${r.seats.map((s, i) => `<li><i class="${s.on ? 'on' : ''}"></i><span>${esc(s.name)}${i === r.me ? ' (คุณ)' : ''} <small>${s.bot ? 'บอท' + LEVELS[s.bot] : i === r.host ? 'เจ้าของห้อง' : s.on ? '' : 'หลุดการเชื่อมต่อ'}</small></span>${host && i !== r.me ? `<button data-kick="${i}" aria-label="นำ ${esc(s.name)} ออก">เอาออก</button>` : ''}</li>`).join('')}${r.seats.length < r.size ? `<li class="free">ยังว่างอีก ${r.size - r.seats.length} ที่</li>` : ''}</ul>
${host && r.seats.length < r.size ? `<div class="row"><button class="btn" data-bot="1">+ บอทง่าย</button><button class="btn" data-bot="2">+ บอทกลาง</button><button class="btn" data-bot="3">+ บอทเก่ง</button></div>` : ''}
${optsForm(r.opts, host ? '' : 'disabled')}
${host ? `<button class="btn main wide" id="lbStart" ${r.seats.length < 2 ? 'disabled' : ''}>${r.seats.length < 2 ? 'รอเพื่อนเข้าห้อง' : 'เริ่มเกม'}</button>` : '<p class="small">รอเจ้าของห้องเริ่มเกม</p>'}<button class="btn" id="lbLeave">ออกจากห้อง</button>`;
  on($('lbLeave'), () => { online.leave(); setUrl(''); home(); }); if ($('lbStart')) on($('lbStart'), () => online.send({ t: 'start' }));
  if ($('lbCopy')) on($('lbCopy'), async e => { try { await navigator.clipboard.writeText(url); e.target.textContent = 'คัดลอกแล้ว'; } catch { modal('ลิงก์เข้าห้อง', `<input id="u" readonly value="${esc(url)}">`, () => $('u').select()); } });
  L.querySelectorAll('[data-bot]').forEach(b => on(b, () => online.send({ t: 'bot', level: +b.dataset.bot }))); L.querySelectorAll('[data-kick]').forEach(b => on(b, () => online.send({ t: 'kick', i: +b.dataset.kick })));
  const f = L.querySelector('.opts'); if (f && host) f.addEventListener('change', () => online.send({ t: 'opts', opts: readOpts(L) }));
}

// ---------- รับข้อความ ----------
function onMsg(m) {
  if (m.t === 'room') { const n = room?.seats.length ?? 0; if (session !== online) session = online; if (room && m.seats.length > n) snd.play('join'); room = m; setUrl(m.quick ? '' : m.code); if (!m.playing) { screen('lobby'); drawLobby(); } else { if (V?.over && $('again')) againState(); hud(); } return; }
  if (m.t === 'game') { if (m.local ? !(session instanceof Local) : session !== online) return; pendingMsgs++; const e = epoch; queue = queue.then(() => e === epoch ? onGame(m) : 0).catch(console.error).finally(() => pendingMsgs--); return; }
  if (m.t === 'err' && m.err === 'noroom' && session === online && (V || room)) { setUrl(''); home(); snd.play('bad'); return toast('ห้องนี้ปิดไปแล้ว เซิร์ฟเวอร์อาจเพิ่งเริ่มใหม่', 'bad'); }
  if (m.t === 'err') { sending = false; snd.play('bad'); toast(m.err === 'word' && m.bad ? `ไม่มีคำว่า ${m.bad.join(', ')} ในพจนานุกรม` : ERR[m.err] || 'ทำรายการไม่สำเร็จ', 'bad'); if (V) { lock(); bar(); } return; }
  if (m.t === 'hint') { if (V) V.players[V.me].hints = m.left; return showHints(m.moves, m.left); }
  if (m.t === 'chat') { snd.play('chat'); const p = document.createElement('p'), b = document.createElement('b'); b.textContent = m.name; p.append(b, m.text); $('bubbles').append(p); while ($('bubbles').children.length > 3) $('bubbles').firstChild.remove(); setTimeout(() => p.remove(), 6500); return; }
  if (m.t === 'left' || m.t === 'moved') { setUrl(''); home(); toast({ kick: 'เจ้าของห้องนำคุณออกจากห้อง', idle: 'ห้องปิดเพราะไม่มีการเล่นนานเกินไป' }[m.why] || 'เกมนี้ถูกเปิดในอีกหน้าต่างหนึ่ง', 'bad'); }
}
async function onGame({ ev, view, local }) {
  const old = V, e = epoch, fresh = !old || !ev || ev.t === 'start' || ev.t === 'resume' || view.seq !== old.seq + 1 && view.seq !== old.seq;
  sending = false; const swap = local && session.humans > 1 && (!old || old.me !== view.me || ev?.t === 'start') && !view.over;
  if (fresh) {
    dealing = !view.over; V = view; recvAt = performance.now(); if ($('dlg').open) $('dlg').close(); screen('game'); table.clear(); table.seats(view.me, view.players.length); table.setBoard(view.board); table.pad.userData.write(view.players, view.log); hud(); lastWord(view); layout(); table.fit(viewMode = 'play', 1100);
    if (ev?.t === 'start') { const who = view.players[view.turn].name; toast(`จับเบี้ย: ${view.players.map((p, i) => `${p.name} ${view.draws[i] === '?' ? 'เบี้ยว่าง' : view.draws[i]}`).join(', ')}`); await sleep(500); toast(`${who} เริ่มก่อน`, 'big'); }
    if (e !== epoch) return; if (swap) await curtain(view); if (e !== epoch) return;
    view.players.forEach((p, i) => i !== view.me && table.fillOther(i, p.n)); lock(); await table.setRack(view.rack); dealing = false;
  } else {
    if (ev && view.seq !== old.seq) { const mine = ev.pi === old.me; if (!mine || ev.t !== 'play') V = { ...old, turn: -1 }; else V = { ...old, turn: -1 }; lock(); bar(); say(ev, view); let land; if (ev.t === 'play') { const w = evaluate(unpack(old.board), ev.tiles).words; if (w?.length) { ev.cells = w[0].cells; land = wordCard(ev, view, w, true); } } await table.animate(ev, old.me, land); if (ev.t === 'challenge' && ev.won && e === epoch) wordCard(null); if (e !== epoch) return; }
    V = view; recvAt = performance.now(); table.setBoard(view.board); table.pad.userData.write(view.players, view.log); table.dirty = true; hud();
    if (swap) { await sleep(500); if (e !== epoch) return; table.recall(true); table.flush(); table.clear(); table.seats(view.me, view.players.length); table.setBoard(view.board); await curtain(view); if (e !== epoch) return; view.players.forEach((p, i) => i !== view.me && table.fillOther(i, p.n, false)); await table.setRack(view.rack); }
    else { view.players.forEach((p, i) => i !== view.me && table.fillOther(i, p.n)); const w = table.setRack(view.rack); lock(); onPending(); await (pendingMsgs > 1 ? 0 : w); }
  }
  if (e !== epoch) return; lock(); hud(); onPending();
  if (view.over) return finish(view); if (view.turn === view.me && (fresh || old.turn !== view.me)) { snd.play('turn'); if (!mem.get('tip')) { mem.set('tip', '1'); toast('ลากเบี้ยจากแป้นไปวางบนกระดาน แล้วกดยืนยัน'); } }
}
function say(ev, v) {
  const n = esc(v.players[ev.pi]?.name ?? ''), me = ev.pi === v.me && !(session instanceof Local && session.humans > 1);
  if (ev.t === 'play' && ev.bingo) toast(`${me ? 'คุณ' : v.players[ev.pi].name}ลงครบ 7 ตัว รับเพิ่ม 50 คะแนน`, 'big'); if (ev.t === 'pass' && !me) toast(`${n} ${ev.auto ? 'หลุดการเชื่อมต่อ ระบบผ่านตาให้' : 'ผ่าน'}`); if (ev.t === 'exchange' && !me) toast(`${n} แลกเบี้ย ${ev.n} ตัว`); if (ev.t === 'leave') toast(`${n} ออกจากเกม`);
  if (ev.t === 'challenge') toast(ev.won ? `ชาเลนจ์สำเร็จ ไม่มีคำว่า ${ev.bad.join(', ')} ถอนคำออก` : `คำถูกต้องทุกคำ ${v.players[ev.pi].name} เสียตา`, 'big');
}
// การ์ดโชว์คำล่าสุดพร้อมคำแปล ตัวอักษรขึ้นพร้อมเบี้ยที่ลงกระดาน
const sense = l => l.th.slice(0, 3).map(s => esc(s.t)).join(', ');
function wordCard(ev, v, words, live) {
  const box = $('word'); if (!ev) { box.className = ''; box.innerHTML = '<p class="small idle">คำที่แต่ละคนวางจะขึ้นตรงนี้ พร้อมคำแปลไทย</p>'; return () => {}; }
  const main = words[0], fresh = new Map(ev.tiles.map(t => [t.i, t])), lk = w => thai?.look(w), m = lk(main.w), b = unpack(v.board), rest = words.slice(1);
  box.className = live ? 'hush' : ''; box.style.setProperty('--n', Math.max(5, main.w.length));
  box.innerHTML = `<div class="by"><span>${esc(v.players[ev.pi].name)} วางคำว่า</span><b class="num">+${ev.score}</b></div><div class="ts" role="img" aria-label="${esc(main.w)}">${main.cells.map((c, k) => `<span data-c="${c}" class="${live && fresh.has(c) ? 'wait' : ''} ${(fresh.get(c) ?? b[c])?.b ? 'bl' : ''}">${main.w[k]}</span>`).join('')}</div><div class="th">${m ? `${m.base ? `<em>${esc(m.note)} ${esc(m.base)}</em> <br>` : ''}${esc(m.th[0].t)}` : '<em>ยังไม่มีคำแปลในเกม</em>'}</div><div class="more"><span class="who">${esc(v.players[ev.pi].name)}</span>${[m?.th.slice(1).map(s => esc(s.t)).join(', '), m ? '' : mean(main.w), ...rest.map(w => { const l = lk(w.w); return `<b>${esc(w.w)}</b> ${l ? esc(l.th[0].t) : 'ไม่มีคำแปล'}`; })].filter(Boolean).map((t, k) => `<span class="bit${k ? '' : ' first'}">${t}</span>`).join('')}</div>`;
  requestAnimationFrame(layout);
  return i => { if (i < 0) { box.classList.remove('hush'); box.querySelectorAll('.wait').forEach(e => e.classList.remove('wait')); } else box.querySelector(`[data-c="${i}"]`)?.classList.remove('wait'); };
}
function lastWord(v) { // ตอนเข้าเกมกลางคัน: สร้างการ์ดจากตาล่าสุดที่ยังอยู่บนกระดาน
  const k = v.log.findLastIndex(e => e.t === 'play'), e = v.log[k]; if (!e || v.log.slice(k).some(x => x.t === 'challenge' && x.won)) return wordCard(null);
  const b = unpack(v.board); for (const t of e.tiles) b[t.i] = null; const r = evaluate(b, e.tiles); r.words?.length ? wordCard(e, v, r.words, false) : wordCard(null);
}
function curtain(v) { return new Promise(res => { $('curtainName').textContent = 'ตาของ ' + v.players[v.me].name; $('curtain').hidden = false; $('curtainGo').focus(); const e = epoch; $('curtainGo').onclick = () => { snd.unlock(); snd.play('tap'); $('curtain').hidden = true; if (e === epoch) recvAt = performance.now(); res(); }; }); }
const lock = () => { table.locked = !V || !!V.over; if (table.locked) table.setCursor(null); };

// ---------- แถบคะแนน บันทึก ปุ่ม ----------
const mmss = ms => { const n = ms < 0, s = Math.floor(Math.abs(ms) / 1000); return (n ? '-' : '') + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const leftMs = i => V.opts.clock * 1000 - V.players[i].used - (i === V.turn && !V.over ? performance.now() - recvAt : 0);
const shown = [], gloss = w => { const l = thai?.look(w); return l ? `<small>${esc(l.th[0].t)}</small>` : ''; };
function hud() {
  if (!V || document.body.dataset.screen !== 'game') return; const box = $('scores'); box.className = 'n' + V.players.length;
  box.innerHTML = V.players.map((p, i) => `<div class="pc ${i === V.turn && !V.over ? 'now' : ''} ${p.left ? 'out' : ''}" data-i="${i}"><i class="${p.bot || !room || session !== online || room.seats[i]?.on ? 'on' : ''}"></i><b>${esc(p.name)}</b><strong class="num">${p.score}</strong><small><span class="x">${p.left ? 'ออกแล้ว' : i === V.me && session === online ? 'คุณ' : p.bot ? 'บอท' + LEVELS[p.bot] : ''}</span><span class="t num"></span></small></div>`).join('');
  box.querySelectorAll('strong').forEach((el, i) => { const a = shown[i] ?? 0, b = V.players[i].score; shown[i] = b; if (a === b) return; const t0 = performance.now(); const f = t => { const k = Math.min(1, (t - t0) / 650); el.textContent = Math.round(a + (b - a) * k); if (k < 1 && el.isConnected) requestAnimationFrame(f); }; requestAnimationFrame(f); });
  const nm = i => esc(V.players[i]?.name ?? ''); $('log').innerHTML = `<h3>บันทึกการเล่น</h3>` + (V.log.slice().reverse().map(e => e.t === 'play' ? `<p><span class="num">+${e.score}</span>${nm(e.pi)} <b>${e.words.map(w => esc(w.w)).join(', ')}</b>${gloss(e.words[0].w)}</p>` : `<p class="n">${nm(e.pi)} ${{ pass: 'ผ่าน', exchange: `แลกเบี้ย ${e.n} ตัว`, leave: 'ออกจากเกม', accept: 'ยอมรับคำสุดท้าย', challenge: e.won ? `ชาเลนจ์สำเร็จ ถอน ${esc((e.bad || []).join(', '))}` : 'ชาเลนจ์พลาด' }[e.t] || ''}</p>`).join('') || '<p class="n">ยังไม่มีใครลงคำ</p>');
  bar(); tick();
}
function tick() {
  if (!V || document.body.dataset.screen !== 'game') return; const c = V.opts.clock, cards = $('scores').children;
  for (let i = 0; i < cards.length; i++) { const ms = c ? leftMs(i) : 0; cards[i].querySelector('.t').textContent = V.players[i].left ? '' : c ? mmss(ms) : `เบี้ย ${V.players[i].n}`; cards[i].classList.toggle('late', !!c && ms < 60e3); }
  const opp = V.turn >= 0 && V.turn !== V.me ? V.turn : (V.me + 1) % V.players.length, f = i => c ? mmss(leftMs(i)) : String(V.players[i].score); if (table.clock.userData.show(f(V.me), f(opp), V.turn === V.me ? 0 : 1)) table.hands(V.turn === V.me ? 0 : 1);
  if (c && myTurn()) { const s = Math.ceil(leftMs(V.me) / 1000); if (s <= 20 && s > 0 && s !== tickLast) { tickLast = s; snd.play('tick'); } }
}
let preview = null;
function onPending() {
  if (!V) return; const ts = table.tiles(); preview = ts.length && !table.waitingBlank ? evaluate(unpack(V.board), ts, V.opts.mode === 'auto' ? dicts.full : null) : null;
  table.mark(preview?.words.length ? preview.words.map(w => ({ cells: w.cells, color: w.valid === null ? '#ffd27a' : w.valid ? '#7fd1c4' : '#ff6b5e' })) : []); bar();
}
const unpack = s => [...s].map(c => c === '.' ? null : { l: c.toUpperCase(), b: c !== c.toUpperCase() });
function status() {
  if (!V) return ''; if (V.over) return 'จบเกมแล้ว'; if (V.final && V.turn === V.me) return 'คู่แข่งใช้เบี้ยหมดแล้ว ยอมรับคำสุดท้าย หรือชาเลนจ์';
  if (table.waitingBlank) return 'เลือกตัวอักษรให้เบี้ยว่าง';
  if (preview) { if (preview.words.length) return preview.words.map(w => `<span class="${w.valid === null ? '' : w.valid ? 'ok' : 'no'}"><b>${esc(w.w)}</b> ${w.valid === false ? 'ไม่มีคำนี้' : w.score}</span>`).join(' + ') + (preview.bingo ? ' + โบนัส 50' : '') + (preview.err ? '' : ` = <b>${preview.score} คะแนน</b>`); return `<span class="no">${ERR[preview.err]}</span>`; }
  if (V.turn === V.me) return `ตาของคุณ <span class="num">เหลือเบี้ยในถุง ${V.bag} ตัว</span>`; if (V.turn < 0) return 'กำลังเล่น…'; const p = V.players[V.turn]; return `${esc(p.name)} กำลังคิด เหลือเบี้ยในถุง ${V.bag} ตัว`;
}
function bar() {
  if (!V) return; $('status').innerHTML = status(); document.body.classList.toggle('placing', table.pending.size > 0 || !!V.over || !!V.final); const mine = myTurn() && !sending, has = table.pending.size > 0, B = (id, ic, t, off, cls = '') => `<button id="${id}" class="${cls}" ${off ? 'disabled' : ''}>${ICON[ic] || ''}<span>${t}</span></button>`, foc = document.activeElement?.id;
  $('bar').innerHTML = V.over ? B('bEnd', 'list', 'ดูผลการแข่งขัน', 0, 'go') : V.final && V.turn === V.me ? B('bDuel', 'flag', 'ชาเลนจ์', !mine, 'duel') + B('bAccept', '', 'ยอมรับ จบเกม', !mine, 'go') :
    (has ? B('bBack', 'back', 'เก็บกลับ') : B('bMix', 'mix', 'สลับเบี้ย')) + B('bSwap', 'swap', 'แลก', !mine || V.bag < 7) + B('bPass', 'skip', 'ผ่าน', !mine) + B('bHelp', 'help', 'ตัวช่วย') + (V.can && !has ? B('bDuel', 'flag', 'ชาเลนจ์', !mine, 'duel') : '') + B('bGo', '', preview && !preview.err ? `ยืนยัน +${preview.score}` : 'ยืนยันคำ', !mine || !preview || !!preview.err, 'go');
  if (foc && $(foc)) $(foc).focus(); requestAnimationFrame(layout);
}
$('bar').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; snd.unlock(); ({ bBack: () => table.recall(), bMix: () => table.shuffle(), bSwap: exchange, bPass: () => (snd.play('tap'), ask('ผ่านตานี้?', 'คุณจะไม่ได้คะแนนในตานี้', 'ผ่าน', () => act({ t: 'pass' }))), bHelp: () => (snd.play('tap'), helper()), bGo: submit, bDuel: () => ask('ชาเลนจ์คำล่าสุด?', 'ถ้าทุกคำถูกต้อง คุณจะเสียตานี้', 'ชาเลนจ์', () => act({ t: 'challenge' })), bAccept: () => act({ t: 'accept' }), bEnd: () => finish(V) }[b.id])?.(); });
function act(m) { if (!myTurn() || sending) return; sending = true; table.setCursor(null); bar(); session.send(m); setTimeout(() => { if (sending) { sending = false; bar(); } }, 6000); }
function submit() { if (preview && !preview.err && !table.waitingBlank) act({ t: 'play', tiles: table.tiles() }); else if (preview?.err) { snd.play('bad'); toast(preview.bad?.length ? `ไม่มีคำว่า ${preview.bad.join(', ')} ในพจนานุกรม` : ERR[preview.err], 'bad'); } }
// ---------- แป้นติดขอบล่าง ----------
$('rack').innerHTML = Array.from({ length: 7 }, (_, k) => `<div class="slot"><button class="tile" data-k="${k}" hidden></button></div>`).join('');
function drawRack(list) { list.forEach((t, k) => { const b = $('rack').children[k].firstChild; b.hidden = !t; if (!t) return; const v = value(t.l); b.replaceChildren(t.l === '?' ? '' : t.l); if (v) { const s = document.createElement('small'); s.textContent = v; b.append(s); } b.classList.toggle('zero-l', t.l === '?'); b.setAttribute('aria-pressed', t.sel); b.setAttribute('aria-label', (t.l === '?' ? 'เบี้ยว่าง' : t.l) + ` ${v} คะแนน`); }); }
function slotPos(k) { const r = $('rack').children[k].getBoundingClientRect(); return r.width ? [r.left + r.width / 2, r.top + r.height / 2] : [innerWidth / 2 + (k - 3) * 48, innerHeight - 40]; }
function slotAt(e) { const r = $('rack').getBoundingClientRect(); if (!r.width || e.clientY < r.top || e.clientX < r.left - 30 || e.clientX > r.right + 30) return -1; const a = $('rack').children[0].getBoundingClientRect(), b = $('rack').children[6].getBoundingClientRect(); return Math.max(0, Math.min(6, Math.round((e.clientX - a.left - a.width / 2) / ((b.left - a.left) / 6)))); }
function ghost(e, t) { const g = $('ghost'); g.hidden = !e; if (!e) return; const w = $('rack').children[0].offsetWidth; g.textContent = t.l === '?' ? '' : t.l; g.style.cssText = `left:${e.clientX}px;top:${e.clientY - (e.pointerType === 'touch' ? 22 : 0)}px;width:${w}px`; }
{ const R = $('rack'); R.addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b || !e.isPrimary || e.button) return; if (table.grab(e, table.slots[+b.dataset.k])) { R.setPointerCapture(e.pointerId); e.preventDefault(); } }); for (const [n, f] of [['pointermove', 'dragMove'], ['pointerup', 'dragUp'], ['pointercancel', 'dragUp']]) R.addEventListener(n, e => R.hasPointerCapture(e.pointerId) && table[f](e)); R.addEventListener('click', e => { const b = e.target.closest('button'); if (b && e.detail === 0 && !table.locked) table.select(table.slots[+b.dataset.k]); }); }

// ---------- เลือกสิ่งที่จะแสดง ----------
const ui = { rack: true, word: true, scores: true, log: true, dock: true, big: false, bare: false }; try { Object.assign(ui, JSON.parse(mem.get('ui') || '{}')); } catch {}
let bigNow = false;
function applyUi() {
  mem.set('ui', JSON.stringify(ui)); const c = document.body.classList; for (const k of ['word', 'scores', 'log', 'dock']) c.toggle('no-' + k, ui.bare || !ui[k]); c.toggle('no-rack', !ui.rack); c.toggle('bare', ui.bare);
  const e = document.querySelector('#tools [data-a=eye]'); e.innerHTML = ICON[ui.bare ? 'hide' : 'eye']; e.title = ui.bare ? 'แสดงเมนู' : 'แสดงหรือซ่อนเมนู'; e.setAttribute('aria-label', e.title);
  if (bigNow !== ui.big) { bigNow = ui.big; table.boardMesh.userData.labels(ui.big); } if (table.sticky !== ui.rack) table.setSticky(ui.rack); table.busy = performance.now(); requestAnimationFrame(layout);
}
const VIEW = [['rack', 'แป้นเบี้ยติดขอบล่าง', 'ปิดแล้วใช้แป้นไม้บนโต๊ะแทน'], ['word', 'การ์ดคำและคำแปล'], ['scores', 'คะแนนผู้เล่น'], ['log', 'บันทึกการเล่น'], ['dock', 'แถบปุ่ม', 'ปิดแล้วจะขึ้นมาเองเมื่อวางเบี้ย'], ['big', 'ช่องโบนัสแบบตัวเลขล้วน', 'มีกรอบ = คำ ไม่มีกรอบ = ตัว']];
function viewPanel() {
  if (ui.bare) { ui.bare = false; return applyUi(); } const p = $('view'); if (!p.hidden) return p.hidden = true;
  p.innerHTML = `<h3>แสดงบนหน้าจอ</h3>${VIEW.map(([k, t, n]) => `<label for="v-${k}"><span>${t}${n ? `<small>${n}</small>` : ''}</span><input type="checkbox" role="switch" id="v-${k}" ${ui[k] ? 'checked' : ''}></label>`).join('')}<button class="btn main" id="v-bare">ซ่อนทั้งหมด</button>`; p.hidden = false;
  VIEW.forEach(([k]) => $('v-' + k).onchange = e => { snd.play('tap'); ui[k] = e.target.checked; applyUi(); }); on($('v-bare'), () => { p.hidden = true; ui.bare = true; applyUi(); toast('กดรูปตาเพื่อแสดงเมนูอีกครั้ง'); });
}
addEventListener('pointerdown', e => { if (!$('view').hidden && !e.target.closest('#view, [data-a=eye]')) $('view').hidden = true; }, true);

function layout() {
  if (document.body.dataset.screen !== 'game') return; const R = id => $(id).getBoundingClientRect(), root = document.documentElement.style, wide = innerWidth >= 1100, low = !wide && innerWidth > 640 && innerHeight <= 560;
  const s = R('scores'), k = ui.rack ? innerHeight - R('rack').top : 0; root.setProperty('--rk', Math.round(k || 8) + 'px'); if (!wide && !low) root.setProperty('--dt', Math.round((s.height ? s.bottom : 8) + 7) + 'px');
  const d = R('dock'), w = R('word'), dockOn = ui.dock && !ui.bare, top = dockOn ? d.bottom + 4 : wide || low || !s.height ? 10 : s.bottom + 6; root.setProperty('--lt', Math.round(Math.max(d.bottom, top) + 6) + 'px');
  const foot = wide || low || !w.height ? k : innerHeight - w.top; root.setProperty('--wb', Math.round(foot || 8) + 'px');
  table.setInset({ t: Math.round(top), r: low ? 54 : 0, b: Math.round(foot ? foot + 5 : 8), l: low && (s.height || w.height) ? 194 : 0 });
}
addEventListener('resize', layout);
on($('curtainQuit'), quit);

// ---------- เครื่องมือมุมขวา ----------
const TOOLS = [['eye', 'eye', 'แสดงหรือซ่อนเมนู'], ['log', 'list', 'บันทึกการเล่น', 'tLog'], ['chat', 'chat', 'แชท'], ['cam', 'cam', 'เปลี่ยนมุมกล้อง'], ['guide', 'book', 'วิธีเล่น'], ['sound', 'vol', 'เสียง'], ['quit', 'out', 'ออกจากเกม']];
$('tools').innerHTML = [...TOOLS, ['menu', 'list', 'เมนู', 'tMenu']].map(([a, i, t, c = '']) => `<button class="ico ${c}" data-a="${a}" title="${t}" aria-label="${t}">${ICON[i]}</button>`).join('');
$('tools').addEventListener('click', e => { const a = e.target.closest('button')?.dataset.a; if (!a) return; snd.unlock(); snd.play('tap'); tool(a); });
function menu() { modal('เมนู', `<div class="menu">${TOOLS.map(([a, i, t]) => `<button class="btn" data-a="${a}">${ICON[i]}<span>${t}</span></button>`).join('')}</div>`, d => d.querySelectorAll('[data-a]').forEach(b => on(b, () => { closeModal(); tool(b.dataset.a); }))); }
function tool(a) { ({ menu, eye: viewPanel, log: () => { if (ui.bare || !ui.log) { ui.log = true; ui.bare = false; applyUi(); } $('log').classList.toggle('open'); }, chat, cam: () => { viewMode = table.moved ? 'play' : { play: 'top', top: 'low', low: 'play' }[viewMode]; table.fit(viewMode); }, guide: () => modal('วิธีเล่น', guide()), sound, quit })[a](); }
function quit() {
  const loc = session instanceof Local; if (!V || V.over) return leaveNow();
  modal('ออกจากเกม?', loc ? '<p>เก็บเกมนี้ไว้เล่นต่อภายหลังได้</p><div class="row"><button class="btn main" id="keep">เก็บไว้เล่นต่อ</button><button class="btn warn" id="drop">ทิ้งเกมนี้</button></div>' : '<p>ถ้าออกตอนนี้จะถือว่ายอมแพ้ และกลับเข้าเกมนี้ไม่ได้</p><div class="row"><button class="btn" id="stay">เล่นต่อ</button><button class="btn warn" id="drop">ยอมแพ้และออก</button></div>', () => { if ($('keep')) on($('keep'), () => { session.suspend(); home(); }); if ($('stay')) on($('stay'), closeModal); on($('drop'), leaveNow); });
}
function leaveNow() { session?.leave(); setUrl(''); home(); }
function chat() {
  if (session !== online) return toast('แชทใช้ได้เมื่อเล่นออนไลน์'); modal('แชท', `<div class="row">${CHATS.map((c, i) => `<button class="btn" data-n="${i}">${c}</button>`).join('')}</div><form id="cf" class="row"><input id="ct" maxlength="120" placeholder="พิมพ์ข้อความ" aria-label="ข้อความ" style="flex:3 1 160px"><button class="btn main">ส่ง</button></form>`, d => { d.querySelectorAll('[data-n]').forEach(b => on(b, () => { online.send({ t: 'chat', n: +b.dataset.n }); closeModal(); })); $('cf').onsubmit = e => { e.preventDefault(); if ($('ct').value.trim()) online.send({ t: 'chat', text: $('ct').value }); closeModal(); }; });
}
function sound() { const l = snd.levels(); modal('เสียง', `<label class="field" for="sfx">เสียงเอฟเฟกต์<input id="sfx" type="range" min="0" max="1" step=".05" value="${l.fx}"></label><label class="field" for="amb">บรรยากาศคาเฟ่<input id="amb" type="range" min="0" max="1" step=".05" value="${l.amb}"></label>`, () => { $('sfx').oninput = e => snd.setLevel('fx', +e.target.value); $('sfx').onchange = () => { snd.unlock(); snd.play('place'); }; $('amb').oninput = e => { snd.unlock(); snd.setLevel('amb', +e.target.value); }; }); }

// ---------- หน้าต่าง ----------
function modal(title, html, init, close) { const d = $('dlg'); d.onclose = null; if (d.open) d.close(); $('dlgBody').innerHTML = `<div class="head"><h2>${title}</h2><button class="x-btn" aria-label="ปิด">✕</button></div>${html}`; d.onclose = () => { d.onclose = null; close?.(); }; on(d.querySelector('.x-btn'), closeModal); d.showModal(); $('dlgBody').scrollTop = 0; init?.($('dlgBody')); }
const closeModal = () => $('dlg').open && $('dlg').close();
$('dlg').addEventListener('pointerdown', e => { if (e.target === $('dlg')) closeModal(); });
function ask(t, p, yes, f) { modal(t, `<p>${p}</p><div class="row"><button class="btn" id="n">ยกเลิก</button><button class="btn main" id="y">${yes}</button></div>`, () => { on($('n'), closeModal); on($('y'), () => { closeModal(); f(); }); $('y').focus(); }); }
function toast(t, cls = '') { const p = document.createElement('p'); p.className = cls; p.textContent = t; $('toasts').append(p); while ($('toasts').children.length > 3) $('toasts').firstChild.remove(); setTimeout(() => p.remove(), cls === 'big' ? 2600 : 3200); }
const tileBtn = (l, extra = '', n = '') => `<button class="tile" ${extra} aria-label="${l === '?' ? 'เบี้ยว่าง' : l}">${l === '?' ? '' : l}<small>${n}</small></button>`;
function pickBlank(cb) { let done; modal('เบี้ยว่างใช้แทนตัวอะไร', `<div class="letters">${[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(l => tileBtn(l, `data-l="${l}"`)).join('')}</div>`, d => d.querySelectorAll('[data-l]').forEach(b => on(b, () => { done = b.dataset.l; closeModal(); })), () => cb(done)); }
function exchange() {
  snd.play('tap'); table.recall(true); const sel = new Set(), r = V.rack; modal('แลกเบี้ย', `<p>เลือกตัวที่จะใส่กลับลงถุง การแลกจะเสียตานี้</p><div class="rack7">${r.map((l, i) => tileBtn(l, `data-k="${i}" aria-pressed="false"`, value(l) || '')).join('')}</div><button class="btn main wide" id="ok" disabled>เลือกเบี้ยก่อน</button>`, d => {
    d.querySelectorAll('[data-k]').forEach(b => on(b, () => { const k = +b.dataset.k; sel.has(k) ? sel.delete(k) : sel.add(k); b.setAttribute('aria-pressed', sel.has(k)); $('ok').disabled = !sel.size; $('ok').textContent = sel.size ? `แลก ${sel.size} ตัว` : 'เลือกเบี้ยก่อน'; })); on($('ok'), () => { const letters = [...sel].map(k => r[k]); closeModal(); snd.play('swap'); act({ t: 'exchange', letters }); });
  });
}
const mean = w => `<a href="https://dict.longdo.com/search/${encodeURIComponent(w.toLowerCase())}" target="_blank" rel="noopener">${thai?.look(w) ? 'ดูเพิ่มเติม' : 'ค้นคำแปล'}</a>`;
const thLine = w => { const l = thai?.look(w); return l ? `<span class="mean">${l.base ? `<small>${esc(l.note)} ${esc(l.base)}</small> ` : ''}${sense(l)}</span>` : ''; };
let hintList = null;
function helper(tab) {
  const auto = V.opts.mode === 'auto', tabs = [auto && ['check', 'เช็กคำ'], V.opts.hints && ['hint', 'แนะนำคำ'], ['left', 'เบี้ยที่เหลือ'], auto && ['two', 'คำสั้น']].filter(Boolean); tab ??= tabs[0][0];
  modal('ตัวช่วย', `<div class="tabs" role="tablist">${tabs.map(([k, t]) => `<button role="tab" data-t="${k}" aria-selected="${k === tab}">${t}</button>`).join('')}</div><div class="pane" id="pane"></div>`, d => {
    d.querySelectorAll('[data-t]').forEach(b => on(b, () => helper(b.dataset.t))); const P = $('pane');
    if (tab === 'check') { P.innerHTML = `<input id="q" maxlength="15" placeholder="พิมพ์คำภาษาอังกฤษ" aria-label="คำที่ต้องการเช็ก" autocapitalize="characters" autocomplete="off" spellcheck="false"><div id="ans"></div>`; $('q').oninput = () => { const w = $('q').value.toUpperCase().replace(/[^A-Z]/g, ''); $('ans').innerHTML = w.length < 2 ? '' : dicts.full.has(w) ? `<div class="word"><b>${w}</b><span class="good">ใช้ได้ เบี้ยรวม ${[...w].reduce((s, l) => s + value(l), 0)} คะแนน</span>${thLine(w)}${mean(w)}</div>` : `<div class="word"><b>${w}</b><span class="no">ไม่มีในพจนานุกรม</span></div>`; }; $('q').focus(); }
    if (tab === 'hint') { const n = V.players[V.me].hints; P.innerHTML = `<p>แนะนำคำที่ลงได้จริงจากเบี้ยบนแป้นของคุณ 3 คำ ${n > 90 ? '' : `เหลือสิทธิ์ ${n} ครั้ง`}</p><button class="btn main" id="hg" ${!myTurn() || n < 1 ? 'disabled' : ''}>${!myTurn() ? 'ใช้ได้เมื่อถึงตาคุณ' : n < 1 ? 'ใช้ครบแล้ว' : 'ขอคำแนะนำ'}</button><div class="pane" id="hs"></div>`; on($('hg'), () => { table.recall(true); $('hg').disabled = true; session.send({ t: 'hint' }); }); if (hintList?.seq === V.seq && hintList.me === V.me) drawHints(hintList.moves); }
    if (tab === 'left') { const c = {}; for (const l in TILES) c[l] = TILES[l][0]; for (const ch of V.board) if (ch !== '.') c[ch === ch.toUpperCase() ? ch : '?']--; for (const l of V.rack) c[l]--; P.innerHTML = `<p>เบี้ยที่ยังไม่เห็น ทั้งในถุงและบนแป้นคู่แข่ง รวม ${Object.values(c).reduce((a, b) => a + b)} ตัว</p><div class="letters">${Object.keys(c).map(l => `<div class="tile ${c[l] ? '' : 'zero'}" role="img" aria-label="${l === '?' ? 'เบี้ยว่าง' : l} เหลือ ${c[l]}">${l === '?' ? '' : l}<small>${c[l]}</small></div>`).join('')}</div>`; }
    if (tab === 'two') { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', two = [...A].flatMap(a => [...A].map(b => a + b)).filter(w => dicts.full.has(w)), q = []; for (const a of A) for (const b of A) for (const w of ['Q' + a + b, a + 'Q' + b, a + b + 'Q', ...['J', 'X', 'Z'].flatMap(z => [z + a + b, a + z + b, a + b + z])]) if (dicts.common.has(w)) q.push(w); P.innerHTML = `<h3>คำ 2 ตัวอักษรที่ใช้ได้</h3><p class="two">${two.join(' ')}</p><h3>คำ 3 ตัวที่มี Q J X Z</h3><p class="two">${[...new Set(q)].sort().join(' ')}</p>`; }
  });
}
function showHints(moves) { hintList = { seq: V.seq, me: V.me, moves }; snd.play('step', 3); helper('hint'); }
function drawHints(moves) { $('hs').innerHTML = moves.length ? moves.map((m, i) => `<div class="word"><b>${esc(m.w)}</b><span>${m.score} คะแนน</span>${thLine(m.w)}${mean(m.w)}<button class="btn" data-h="${i}">วางให้ดู</button></div>`).join('') : '<p>ไม่มีคำที่ลงได้ ลองแลกเบี้ยหรือผ่าน</p>'; $('hs').querySelectorAll('[data-h]').forEach(b => on(b, () => { closeModal(); if (hintList.seq === V.seq) table.place(moves[+b.dataset.h].tiles); })); }

// ---------- จบเกม ----------
let endShown = '';
function finish(v) {
  const o = v.over, multi = session instanceof Local && session.humans > 1, won = o.winners.includes(v.me), names = o.winners.map(i => v.players[i].name).join(' และ '), key = v.seq + names;
  if (endShown !== key) { endShown = key; snd.play(won || multi ? 'win' : 'lose'); if (won || multi) table.burst(300); }
  const order = v.players.map((p, i) => i).sort((a, b) => v.players[a].left - v.players[b].left || v.players[b].score - v.players[a].score), late = o.rows.some(r => r.late);
  modal(o.winners.length > 1 ? `${esc(names)} เสมอกัน` : multi || !won ? `${esc(names)} ชนะ` : 'คุณชนะ', `<p>${{ out: `${esc(v.players[o.out]?.name ?? '')} ใช้เบี้ยหมดแป้น`, stall: 'ไม่มีใครลงคำติดต่อกันจนครบกำหนด', left: 'ผู้เล่นคนอื่นออกจากเกม' }[o.reason]}</p><table><thead><tr><th>ผู้เล่น</th><th>ในเกม</th><th>เบี้ยเหลือ</th>${late ? '<th>เกินเวลา</th>' : ''}<th>รวม</th></tr></thead><tbody>${order.map(i => { const r = o.rows[i], p = v.players[i], d = r.plus - r.minus; return `<tr class="${o.winners.includes(i) ? 'top' : ''}"><td>${esc(p.name)}${p.left ? ' (ออก)' : ''}</td><td>${r.before}</td><td>${d > 0 ? '+' + d : d}</td>${late ? `<td>${r.late ? -r.late : 0}</td>` : ''}<td><strong>${p.score}</strong></td></tr>`; }).join('')}</tbody></table>${order.filter(i => v.players[i].best).map(i => `<p class="small">คำที่ดีที่สุดของ ${esc(v.players[i].name)}: ${esc(v.players[i].best.w)} ${v.players[i].best.s} คะแนน</p>`).join('')}<div class="row"><button class="btn main" id="again">เล่นอีกตา</button><button class="btn" id="endHome">กลับหน้าแรก</button></div><p class="small" id="againNote"></p>`, () => { on($('again'), () => { session.send({ t: 'again' }); if (session === online) $('again').disabled = true; }); on($('endHome'), leaveNow); if (session === online) againState(); });
}
function againState() { if (!room || !$('againNote')) return; const here = room.seats.filter(s => s.on && !s.gone), yes = here.filter(s => s.again && !s.bot).map(s => s.name); $('again').disabled = room.seats[room.me].again || here.length < 2; $('againNote').textContent = here.length < 2 ? 'ทุกคนออกจากห้องแล้ว' : yes.length ? `${yes.join(', ')} พร้อมเล่นอีกตา` : ''; }

// ---------- ปุ่มและคีย์บอร์ด ----------
on($('goQuick'), () => goOnline({ t: 'quick' })); on($('goCreate'), () => goOnline({ t: 'create', opts: { mode: 'auto', clock: 900, hints: 3 } })); on($('goInvite'), () => goOnline({ t: 'join', code: linkRoom() }));
$('joinForm').addEventListener('submit', e => { e.preventDefault(); snd.unlock(); const c = $('code').value.trim().toUpperCase(); if (c.length !== 5) return toast('รหัสห้องมี 5 ตัว', 'bad'); goOnline({ t: 'join', code: c }); });
on($('goBot'), setupBot); on($('goLocal'), setupLocal); on($('homeGuide'), () => modal('วิธีเล่น', guide())); on($('homeSound'), sound);
addEventListener('keydown', e => {
  if (document.body.dataset.screen !== 'game' || $('dlg').open || !$('curtain').hidden || e.ctrlKey || e.metaKey || e.altKey || !V || V.over) return; snd.unlock(); const k = e.key, btn = document.activeElement?.tagName === 'BUTTON';
  if (/^[a-z]$/i.test(k)) { if (!table.cur && !table.pending.size) table.setCursor(V.board[112] === '.' ? 112 : V.board.indexOf('.')); table.type(k.toUpperCase()); return; }
  if (k === 'Tab') return;
  if (k === 'Backspace') { e.preventDefault(); return table.erase(); } if (k === 'Escape') return table.recall(); if (btn && (k === 'Enter' || k === ' ')) return; if (k === 'Enter') return submit(); if (k === ' ') { e.preventDefault(); return table.shuffle(); }
  const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -15, ArrowDown: 15 }[k]; if (d) { e.preventDefault(); let i = table.cur ? table.cur.i : 112 - d; const r = i / 15 | 0; do { const n = i + d; if (n < 0 || n > 224 || Math.abs(d) === 1 && (n / 15 | 0) !== r && table.cur) return; i = n; } while (V.board[i] !== '.' || table.pending.has(i)); table.setCursor(i, Math.abs(d) > 1); }
});
addEventListener('beforeunload', () => { if (session instanceof Local && V && !V.over && !session.dead) session.save(); });
boot();
