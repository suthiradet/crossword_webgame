import {getClubProfile, displayFace} from './club.js';
// หน้าจอทั้งหมดและตัวเชื่อมระหว่างฉาก 3 มิติกับกติกา
import { RealMode } from './real-mode.js';
const real = new RealMode(() => table, () => V, m => { if (session===online) online.send(m); }, toast, ()=>{ui.real=false;applyUi();});
import { Table } from './scene.js';
import { ERR, guide } from './guide.js';
import { Local, Online, mem } from './net.js';
import * as snd from './audio.js';
import { TILES, evaluate, makeDicts, value } from '../shared/engine.js';
import { Thai } from '../shared/thai.js';
import { BOT_NAMES, CHATS, LEVELS, TEAMS, cleanChar, cleanName } from '../shared/options.js';
import { CHARS, avatar, line } from './characters.js';
import { SKINS, THEMES } from './themes.js';
import { HUES, analyse, chart, stats } from './recap.js';

const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), sleep = ms => new Promise(r => setTimeout(r, ms));
const on = (el, f) => el.addEventListener('click', e => { snd.unlock(); snd.play('tap'); f(e); });
const ICON = Object.fromEntries(Object.entries({
  stop: 'M6 21V4M6 5h12l-2.5 4L18 13H6', theme: 'M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.6-2.2-.5-1.6.4-2.8 2-2.8H18a3 3 0 0 0 3-3.4C20.6 7 16.7 3 12 3zM7.5 12v.01M9.5 7.800v.01M14.5 7.800v.01', say: 'M4 9.500v5h3.500L12 18V6L7.5 9.500zM15.5 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11',
  eye: 'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6', hide: 'M4 4l16 16M9.5 5.9A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.500a17 17 0 0 1-3 3.700M6.2 7.700A16.5 16.5 0 0 0 2.5 12s3.5 6.5 9.5 6.500a9 9 0 0 0 4-.9M10 10a3 3 0 0 0 4 4', cam: 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a3.7 3.7 0 1 0 0-7.4 3.7 3.7 0 0 0 0 7.4', book: 'M12 6c-2-1.6-5-2-8-2v14c3 0 6 .4 8 2 2-1.6 5-2 8-2V4c-3 0-6 .4-8 2zm0 0v14', vol: 'M4 9v6h4l5 4V5L8 9zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11', chat: 'M4 5h16v11H11l-5 4v-4H4z', out: 'M14 4H5v16h9M10 12h11M17 8l4 4-4 4', list: 'M5 7h14M5 12h14M5 17h9',
  mix: 'M3 7h4l9 10h5M3 17h4l2.5-2.800M13.5 9.8 16 7h5M18 4l3 3-3 3M18 14l3 3-3 3', back: 'M9 6 4 11l5 5M4 11h10a5 5 0 0 1 0 10h-3', swap: 'M7 4 3 8l4 4M3 8h14M17 12l4 4-4 4M21 16H7', skip: 'M5 5l9 7-9 7zM18 5v14', help: 'M9.5 18h5M10 21h4M12 3a6 6 0 0 0-3.5 10.900c.6.5 1 1.3 1 2.100h5c0-.8.4-1.6 1-2.100A6 6 0 0 0 12 3z', flag: 'M6 21V4h12l-3 4 3 4H6',
}).map(([k, d]) => [k, `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`]));

let thai = null, dicts, table, online, session = null, V = null, room = null, recvAt = 0, queue = Promise.resolve(), pendingMsgs = 0, sending = false, tickLast = -1, viewMode = 'play', epoch = 0, dealing = false, endShown = '', review = null, recapFor = null, recapData = null, recapTab = 'score', recapWho = 0;
const screen = s => { document.body.dataset.screen = s; if(s!=='game') real.stop(); };
const myTurn = () => V && !V.over && !dealing && V.turn === V.me && !$('curtain').offsetParent;

// ---------- โหลด ----------
let clubPortrait = null, clubName = '';
getClubProfile((name, pic) => {
  if (session) return;
  clubName = name;
  clubPortrait = pic;
  $('name').value = name;
  $('clubBadge').innerHTML = displayFace(myChar,pic) + ' TableClub';
  $('clubBadge').hidden = false;
});
async function boot() {
  const bar = p => $('loadBar').style.width = p * 100 + '%'; let got = 0; const total = 830000;
  const load = async f => { const r = await fetch('shared/' + f); if (!r.ok) throw new Error(f); if (!r.body) return r.text(); const rd = r.body.getReader(), parts = []; for (;;) { const { done, value: v } = await rd.read(); if (done) break; parts.push(v); got += v.length; bar(Math.min(.9, got / total)); } return new Blob(parts).text(); };
  try {
    const [f, c, a] = await Promise.all([load('full.txt'), load('common.txt'), load('avoid.txt'), ...['600 40px "Zilla Slab"', '700 40px "Zilla Slab"', '500 20px Mitr', '600 20px Mitr', '400 20px Mitr'].flatMap(x => [document.fonts.load(x, 'A1'), document.fonts.load(x, 'กข')]).map(p => p.catch(() => {}))]);
    dicts = makeDicts(f, c, a); $('loadText').textContent = 'กำลังวางกระดาน…'; bar(.95); await sleep(30);
    table = new Table($('table'), { pending: onPending, blank: pickBlank, touch: snd.unlock, rack: drawRack, slotPos, slotAt, ghost }); applyUi();
  } catch (e) { console.error(e); $('loadText').textContent = /webgl/i.test(e.message) ? 'เบราว์เซอร์นี้เปิดภาพ 3 มิติไม่ได้ ลองเปิดการเร่งด้วยฮาร์ดแวร์ หรือใช้ Chrome, Edge, Safari รุ่นใหม่' : 'โหลดเกมไม่สำเร็จ ตรวจอินเทอร์เน็ตแล้วรีเฟรชหน้านี้'; return; }
  bar(1); window.__cafe = { table, get view() { return V; }, get session() { return session; }, dicts, evaluate };
  online = new Online(onMsg, netState); online.char = myChar; drawChars(); $('name').value = clubName || mem.get('name') || ''; home(true);
  fetch('shared/thai.txt').then(r => r.ok ? r.text() : Promise.reject(r.status)).then(t => { thai = new Thai(t); if (V) hud(); }).catch(e => console.error('โหลดคำแปลไม่ได้', e));
  document.fonts.ready.then(() => table.dirty = true); setInterval(tick, 250);
}

// ---------- หน้าแรก ----------
let myChar = cleanChar(Number(mem.get('char') ?? Math.floor(Math.random() * CHARS.length)));
function drawChars() { $('chars').innerHTML = CHARS.map((c, i) => `<button type="button" role="radio" aria-checked="${i === myChar}" data-c="${i}" title="${c.name}" aria-label="${c.name}">${avatar(i)}</button>`).join(''); $('chars').querySelectorAll('button').forEach(b => on(b, () => { myChar = +b.dataset.c; mem.set('char', String(myChar)); online.char = myChar; drawChars(); })); }
const nameNow = () => { const n = cleanName($('name').value); if (!clubName) mem.set('name', $('name').value.trim() ? n : null); return n; };
const linkRoom = () => (new URLSearchParams(location.search).get('room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);
const setUrl = code => { try { history.replaceState(null, '', code ? '?room=' + code : location.pathname); } catch {} };
function home(first) {
  epoch++; dealing = false; session = null; V = null; room = null; screen('home'); $('bubbles').replaceChildren(); $('talk').replaceChildren(); $('vote').hidden = $('skip').hidden = true; document.body.classList.remove('finale'); review = null; recapFor = null; $('curtain').hidden = true; if ($('dlg').open) $('dlg').close();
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
function goOnline(m) { session = online; online.retry(); online.connect(nameNow()); online.send({ t: 'name', name: nameNow(), portrait: clubPortrait, char: myChar }); online.send(m); }

const optsForm = (o, dis = '') => {
  const f = (name, legend, list, note = '') => `<fieldset><legend>${legend}</legend>${list.map(([v, t]) => `<label><input type="radio" name="${name}" value="${v}" ${String(o[name]) === String(v) ? 'checked' : ''} ${dis}><span>${t}</span></label>`).join('')}</fieldset>${note}`;
  return `<div class="opts">${f('team', 'รูปแบบ', [[false, 'แยกกันเล่น'], [true, 'ทีม 2 ต่อ 2']])}${f('mode', 'การตรวจคำ', [['auto', 'ตรวจให้อัตโนมัติ'], ['challenge', 'ชาเลนจ์แบบแข่งขัน']], `<p class="note" data-note>${NOTE[o.mode]}</p>`)}${f('clock', 'เวลารวมต่อคน', [[0, 'ไม่จับเวลา'], [600, '10 นาที'], [900, '15 นาที'], [1320, '22 นาที']], '<p class="note">ใครหมดเวลาจะลงคำต่อไม่ได้ คนที่ยังมีเวลาเล่นต่อจนจบเกม</p>')}${f('hints', 'ตัวช่วยแนะนำคำต่อคน', [[0, 'ปิด'], [3, '3 ครั้ง'], [5, '5 ครั้ง'], [99, 'ไม่จำกัด']])}</div>`;
};
const NOTE = { auto: 'เห็นคะแนนและคำที่ผิดก่อนยืนยัน เหมาะกับมือใหม่', challenge: 'ระบบไม่บอกว่าคำถูกไหม คู่แข่งกดชาเลนจ์เพื่อตรวจได้' };
const readOpts = el => { const g = n => el.querySelector(`[name=${n}]:checked`)?.value; return { mode: g('mode'), clock: +g('clock'), hints: +g('hints'), team: g('team') === 'true' }; };
const noteFix = el => el.addEventListener('change', () => { const n = el.querySelector('[data-note]'), v = el.querySelector('[name=mode]:checked')?.value; if (n && v) n.textContent = NOTE[v]; });

function setupBot() {
  const o = { n: 1, level: 2, mode: 'auto', clock: 0, hints: 5, team: false, ...JSON.parse(mem.get('bot') || '{}') };
  modal('เล่นกับบอท', `<div class="opts"><fieldset><legend>จำนวนบอท</legend>${[1, 2, 3].map(n => `<label><input type="radio" name="n" value="${n}" ${o.n === n ? 'checked' : ''}><span>${n} ตัว</span></label>`).join('')}</fieldset><fieldset><legend>ความเก่ง</legend>${[1, 2, 3].map(n => `<label><input type="radio" name="level" value="${n}" ${o.level === n ? 'checked' : ''}><span>${LEVELS[n]}</span></label>`).join('')}</fieldset></div>${optsForm(o)}<button class="btn main wide" id="ok">เริ่มเกม</button>`, d => {
    const pair = () => { const team = d.querySelector('[name=team]:checked').value === 'true'; d.querySelectorAll('[name=n]').forEach(r => { r.disabled = team && r.value !== '3'; if (team && r.value === '3') r.checked = true; }); }; d.addEventListener('change', pair); pair();
    noteFix(d); on($('ok'), () => { const n = +d.querySelector('[name=n]:checked').value, level = +d.querySelector('[name=level]:checked').value, opts = readOpts(d); mem.set('bot', JSON.stringify({ n, level, ...opts })); closeModal(); runLocal([{ name: nameNow() === 'ผู้เล่น' ? 'คุณ' : nameNow(), bot: 0, portrait: clubPortrait, char: myChar }, ...BOT_NAMES.map((name, char) => ({ name, char, bot: level })).filter(b => b.char !== myChar).sort(() => Math.random() - .5).slice(0, n)], opts); });
  });
}
function setupLocal() {
  modal('ผลัดกันเล่นเครื่องเดียว', `<div class="pane" id="names">${[1, 2, 3, 4].map(i => `<label class="field" for="p${i}">ผู้เล่น ${i}${i > 2 ? ' (ไม่บังคับ)' : ''}<input id="p${i}" maxlength="16" value="${i === 1 ? esc($('name').value) : ''}" placeholder="${i > 2 ? 'เว้นว่างไว้ถ้าไม่มี' : 'ผู้เล่น ' + i}"></label>`).join('')}</div>${optsForm({ mode: 'auto', clock: 0, hints: 3, team: false })}<button class="btn main wide" id="ok">เริ่มเกม</button>`, d => {
    noteFix(d); on($('ok'), () => { const names = [1, 2, 3, 4].map(i => $('p' + i).value.trim() || (i < 3 ? 'ผู้เล่น ' + i : '')).filter(Boolean).map(cleanName), seen = {}; const seats = names.map(n => ({ name: seen[n] ? `${n.slice(0, 13)} ${++seen[n]}` : (seen[n] = 1, n), bot: 0, portrait: Object.keys(seen).length===1 ? clubPortrait : null, char: (myChar + Object.keys(seen).length - 1) % CHARS.length })), o = readOpts(d); if (o.team && seats.length !== 4) return toast('แบบทีมต้องใส่ชื่อครบ 4 คน', 'bad'); closeModal(); runLocal(seats, o); });
  });
}
function runLocal(seats, opts, saved) { epoch++; dealing = false; session = new Local(onMsg, dicts, seats, opts, saved); session.busy = () => pendingMsgs > 1; session.held = () => pendingMsgs > 0; V = null; saved ? session.push({ t: 'resume' }) : session.start(); }

// ---------- ห้องรอ ----------
function drawLobby() {
  const r = room, host = r.me === r.host, L = $('lobby'), url = location.origin + location.pathname + '?room=' + r.code;
  L.innerHTML = r.quick ? `<h2>กำลังหาคู่เล่น</h2><p>เปิดหน้านี้ไว้ เกมจะเริ่มทันทีเมื่อมีคนเข้ามา</p><button class="btn" id="lbLeave">ยกเลิก</button>` : `<h2>ห้องของ${host ? 'คุณ' : ' ' + esc(r.seats[r.host]?.name ?? '')}</h2>
<div class="codebox"><b>${esc(r.code)}</b><button class="btn" id="lbCopy">คัดลอกลิงก์</button></div>
<ul class="seats">${r.seats.map((s, i) => `<li>${displayFace(s.char,s.portrait)}<i class="${s.on ? 'on' : ''}"></i><span>${esc(s.name)}${i === r.me ? ' (คุณ)' : ''} <small>${r.opts.team ? `<em class="tm t${i % 2}">${TEAMS[i % 2]}</em> ` : ''}${s.bot ? 'บอท' + LEVELS[s.bot] : i === r.host ? 'เจ้าของห้อง' : s.on ? '' : 'หลุดการเชื่อมต่อ'}</small></span>${host && r.opts.team && r.seats.length > 1 ? `<button data-swap="${i}" aria-label="สลับทีมของ ${esc(s.name)}">สลับทีม</button>` : ''}${host && i !== r.me ? `<button data-kick="${i}" aria-label="นำ ${esc(s.name)} ออก">เอาออก</button>` : ''}</li>`).join('')}${r.seats.length < r.size ? `<li class="free">ยังว่างอีก ${r.size - r.seats.length} ที่</li>` : ''}</ul>
${host && r.seats.length < r.size ? `<div class="row"><button class="btn" data-bot="1">+ บอทง่าย</button><button class="btn" data-bot="2">+ บอทกลาง</button><button class="btn" data-bot="3">+ บอทเก่ง</button></div>` : ''}
${optsForm(r.opts, host ? '' : 'disabled')}
${host ? `<button class="btn main wide" id="lbStart" ${r.seats.length < 2 || r.opts.team && r.seats.length < 4 ? 'disabled' : ''}>${r.opts.team && r.seats.length < 4 ? 'แบบทีมต้องครบ 4 ที่ เพิ่มบอทได้' : r.seats.length < 2 ? 'รอเพื่อนเข้าห้อง' : 'เริ่มเกม'}</button>` : '<p class="small">รอเจ้าของห้องเริ่มเกม</p>'}<button class="btn" id="lbLeave">ออกจากห้อง</button>`;
  on($('lbLeave'), () => { online.leave(); setUrl(''); home(); }); if ($('lbStart')) on($('lbStart'), () => online.send({ t: 'start' }));
  if ($('lbCopy')) on($('lbCopy'), async e => { try { await navigator.clipboard.writeText(url); e.target.textContent = 'คัดลอกแล้ว'; } catch { modal('ลิงก์เข้าห้อง', `<input id="u" readonly value="${esc(url)}">`, () => $('u').select()); } });
  L.querySelectorAll('[data-bot]').forEach(b => on(b, () => online.send({ t: 'bot', level: +b.dataset.bot }))); L.querySelectorAll('[data-swap]').forEach(b => on(b, () => online.send({ t: 'swap', i: +b.dataset.swap }))); L.querySelectorAll('[data-kick]').forEach(b => on(b, () => online.send({ t: 'kick', i: +b.dataset.kick })));
  const f = L.querySelector('.opts'); if (f && host) f.addEventListener('change', () => online.send({ t: 'opts', opts: readOpts(L) }));
}

// ---------- รับข้อความ ----------
function onMsg(m) {
  if(m.t==='pose') return real.pose(m.i,m.kind,m.target);
  if (m.t === 'room') { const n = room?.seats.length ?? 0; if (session !== online) session = online; if (room && m.seats.length > n) snd.play('join'); room = m; setUrl(m.quick ? '' : m.code); if (!m.playing) { screen('lobby'); drawLobby(); } else { if (V?.over && $('again')) againState(); hud(); } return; }
  if (m.t === 'game') { if (m.local ? !(session instanceof Local) : session !== online) return; pendingMsgs++; const e = epoch; queue = queue.then(() => e === epoch ? onGame(m) : 0).catch(console.error).finally(() => pendingMsgs--); return; }
  if (m.t === 'err' && m.err === 'noroom' && session === online && (V || room)) { setUrl(''); home(); snd.play('bad'); return toast('ห้องนี้ปิดไปแล้ว เซิร์ฟเวอร์อาจเพิ่งเริ่มใหม่', 'bad'); }
  if (m.t === 'err') { sending = false; snd.play('bad'); toast(m.err === 'word' && m.bad ? `ไม่มีคำว่า ${m.bad.join(', ')} ในพจนานุกรม` : ERR[m.err] || 'ทำรายการไม่สำเร็จ', 'bad'); if (V) { lock(); bar(); } return; }
  if (m.t === 'hint') { if (V) V.players[V.me].hints = m.left; return showHints(m.moves, m.left); }
  if (m.t === 'vote') return onVote(m);
  if (m.t === 'chat') { snd.play('chat'); if (V && m.i !== V.me) table.mood(m.i, 'talk', 1600); const p = document.createElement('p'), b = document.createElement('b'); b.textContent = m.name + (m.team ? ' (ทีม)' : ''); p.className = m.team ? 'team' : ''; p.append(b, m.text); $('bubbles').append(p); while ($('bubbles').children.length > 3) $('bubbles').firstChild.remove(); setTimeout(() => p.remove(), 6500); return; }
  if (m.t === 'left' || m.t === 'moved') { setUrl(''); home(); toast({ kick: 'เจ้าของห้องนำคุณออกจากห้อง', idle: 'ห้องปิดเพราะไม่มีการเล่นนานเกินไป' }[m.why] || 'เกมนี้ถูกเปิดในอีกหน้าต่างหนึ่ง', 'bad'); }
}
async function onGame({ ev, view, local }) {
  const old = V, e = epoch, fresh = !old || !ev || ev.t === 'start' || ev.t === 'resume' || view.seq !== old.seq + 1 && view.seq !== old.seq;
  sending = false; const swap = local && session.humans > 1 && (!old || old.me !== view.me || ev?.t === 'start') && !view.over;
  if (fresh) {
    dealing = !view.over; V = view; recvAt = performance.now(); if ($('dlg').open) $('dlg').close(); screen('game'); table.clear(); review = null; recapFor = null; $('vote').hidden = true; table.seats(view.me, view.players); table.setBoard(view.board); table.pad.userData.write(view.players, view.log); hud(); lastWord(view); layout(); table.fit(viewMode = 'play', 1100); if(ui.real && !view.over) real.start();
    if (ev?.t === 'start') { const who = view.players[view.turn].name; toast(`จับเบี้ย: ${view.players.map((p, i) => `${p.name} ${view.draws[i] === '?' ? 'เบี้ยว่าง' : view.draws[i]}`).join(', ')}`); await sleep(500); toast(`${who} เริ่มก่อน`, 'big'); }
    if (e !== epoch) return; if (swap) await curtain(view); if (e !== epoch) return;
    view.players.forEach((p, i) => i !== view.me && table.fillOther(i, p.n)); lock(); await table.setRack(view.rack); dealing = false;
  } else {
    if (ev && view.seq !== old.seq) { const mine = ev.pi === old.me; if (!mine || ev.t !== 'play') V = { ...old, turn: -1 }; else V = { ...old, turn: -1 }; lock(); bar(); say(ev, view); let land; if (ev.t === 'play') { const w = evaluate(unpack(old.board), ev.tiles).words; if (w?.length) { ev.cells = w[0].cells; land = wordCard(ev, view, w, true); } } table.think(-1); await table.animate(ev, old.me, land && (i => { land(i); if (i < 0 && ui.speak) snd.speak(ev.words[0].w); })); react(ev, view); if (ev.t === 'challenge' && ev.won && e === epoch) wordCard(null); if (e !== epoch) return; }
    V = view; recvAt = performance.now(); if (view.players[view.me].timeup) { table.endDrag(); table.recall(true); } table.setBoard(view.board); table.pad.userData.write(view.players, view.log); table.dirty = true; hud();
    if (swap) { await sleep(500); if (e !== epoch) return; table.recall(true); table.flush(); table.clear(); table.seats(view.me, view.players); table.setBoard(view.board); await curtain(view); if (e !== epoch) return; view.players.forEach((p, i) => i !== view.me && table.fillOther(i, p.n, false)); await table.setRack(view.rack); }
    else { view.players.forEach((p, i) => i !== view.me && table.fillOther(i, p.n)); const w = table.setRack(view.rack); lock(); onPending(); await (pendingMsgs > 1 ? 0 : w); }
  }
  if (e !== epoch) return; lock(); hud(); onPending();
  table.think(view.over ? -1 : view.turn); if (view.over) return fresh || !ev ? finish(view) : ending(view); if (view.players[view.turn].bot && Math.random() < .28) talk(view.turn, line(view.players[view.turn].char, 'think')); if (view.turn === view.me && (fresh || old.turn !== view.me)) { snd.play('turn'); if (!mem.get('tip')) { mem.set('tip', '1'); toast('ลากเบี้ยจากแป้นไปวางบนกระดาน แล้วกดยืนยัน'); } }
}
function say(ev, v) {
  const n = esc(v.players[ev.pi]?.name ?? ''), me = ev.pi === v.me && !(session instanceof Local && session.humans > 1);
  if (ev.t === 'play' && ev.bingo) toast(`${me ? 'คุณ' : v.players[ev.pi].name}ลงครบ 7 ตัว รับเพิ่ม 50 คะแนน`, 'big'); if (ev.t === 'pass' && !me) toast(`${n} ${ev.auto ? 'หลุดการเชื่อมต่อ ระบบผ่านตาให้' : 'ผ่าน'}`); if (ev.t === 'exchange' && !me) toast(`${n} แลกเบี้ย ${ev.n} ตัว`); if (ev.t === 'leave') toast(`${n} ออกจากเกม`);
  if (ev.t === 'time') toast(v.over ? 'ทุกคนหมดเวลาแล้ว กำลังนับคะแนน' : me ? 'เวลาของคุณหมดแล้ว คนที่ยังมีเวลาจะเล่นต่อจนจบเกม' : `${v.players[ev.pi].name} หมดเวลา คนที่ยังมีเวลาเล่นต่อ`, 'big');
  if (ev.t === 'end') toast('ตกลงจบเกม กำลังสรุปผล', 'big');
  if (ev.t === 'challenge') toast(ev.won ? `ชาเลนจ์สำเร็จ ไม่มีคำว่า ${ev.bad.join(', ')} ถอนคำออก` : `คำถูกต้องทุกคำ ${v.players[ev.pi].name} เสียตา`, 'big');
}
// ---------- ตัวละครพูดและแสดงท่าทาง ----------
function talk(i, text) {
  if (!text || !ui.talk || !V) return; const at = table.charAt(i), card = $('scores').querySelector(`[data-i="${i}"]`)?.getBoundingClientRect(), p = document.createElement('p'); if (!at && !card?.width) return; $('talk').querySelector(`[data-t="${i}"]`)?.remove();
  p.dataset.t = i; p.textContent = text; if (at) { p.style.left = Math.min(innerWidth - 110, Math.max(110, at[0])) + 'px'; p.style.top = at[1] + 'px'; } else if (innerWidth > 1099) { p.className = 'side'; p.style.left = card.right + 12 + 'px'; p.style.top = card.top + card.height / 2 + 'px'; } else { p.className = 'low'; p.style.left = Math.min(innerWidth - 100, Math.max(100, card.left + card.width / 2)) + 'px'; p.style.top = card.bottom + 8 + 'px'; } $('talk').append(p); setTimeout(() => p.remove(), 2800);
}
function react(ev, v) {
  const P = v.players, bot = i => P[i]?.bot, say = (i, k, chance = 1) => bot(i) && Math.random() < chance && talk(i, line(P[i].char, k));
  if (ev.t === 'play') { const big = ev.score >= 30; if (ev.bingo) { table.mood(ev.pi, 'spin', 2600); say(ev.pi, 'bingo'); } else if (big) { table.mood(ev.pi, 'happy', 1900); say(ev.pi, 'good', .75); } else if (ev.score < 9) say(ev.pi, 'low', .45);
    if (ev.score >= 40) { const o = P.findIndex((p, i) => i !== ev.pi && p.bot && !p.left); if (o >= 0) { table.mood(o, 'wow', 1500); say(o, 'wow', .7); } } }
  if (ev.t === 'time') table.mood(ev.pi, 'sad', 2200); if (ev.t === 'exchange') say(ev.pi, 'swap'); if (ev.t === 'pass') say(ev.pi, 'pass'); if (ev.t === 'challenge') { const [a, b] = ev.won ? [ev.pi, ev.target] : [ev.target, ev.pi]; table.mood(a, 'happy', 1800); table.mood(b, 'sad', 2200); say(b, 'sad'); }
}

// ---------- ขอจบเกม ----------
let voteEnd = 0, voteTimer;
function askEnd() {
  if (!V || V.over) return; const solo = session instanceof Local, many = !solo && room.seats.filter((s, i) => !s.bot && s.on && !s.gone && i !== room.me).length;
  ask('ขอจบเกมตอนนี้?', solo || !many ? 'จบทันทีแล้วสรุปผลตามคะแนนที่ทำได้ ไม่หักเบี้ยที่เหลือบนแป้น' : 'ระบบจะถามคนอื่นในห้อง ถ้าเห็นด้วยเกินครึ่งจะจบและสรุปผลทันที ไม่หักเบี้ยที่เหลือบนแป้น', solo || !many ? 'จบและสรุปผล' : 'ส่งคำขอ', () => session.send({ t: 'end' }));
}
function onVote(m) {
  const p = $('vote'); clearInterval(voteTimer); if (m.done) { p.hidden = true; if (m.ok === false) toast('ยังไม่จบเกม เพราะเสียงเห็นด้วยไม่ถึงครึ่ง เล่นต่อได้เลย'); return; } if (!V) return;
  const me = room.me, voted = m.yes.includes(me) || m.no.includes(me); if (p.hidden) snd.play('vote'); voteEnd = performance.now() + m.left; p.hidden = false;
  p.innerHTML = `<p>${m.by === me ? 'รอคนอื่นตอบคำขอจบเกม' : `<b>${esc(m.name)}</b> ขอจบเกมและสรุปผล`}</p><p class="small">เห็นด้วย ${m.yes.length} จาก ${m.need} เสียงที่ต้องใช้ เหลือ <span id="voteT" class="num"></span> วินาที</p>${voted ? '' : '<div class="row"><button class="btn" id="vNo">เล่นต่อ</button><button class="btn main" id="vYes">จบเกม</button></div>'}`;
  if (!voted) { on($('vYes'), () => online.send({ t: 'vote', yes: true })); on($('vNo'), () => online.send({ t: 'vote', yes: false })); } const t = () => { const e = $('voteT'); if (e) e.textContent = Math.max(0, Math.ceil((voteEnd - performance.now()) / 1000)); }; t(); voteTimer = setInterval(t, 500);
}

// การ์ดโชว์คำล่าสุดพร้อมคำแปล ตัวอักษรขึ้นพร้อมเบี้ยที่ลงกระดาน
const sayBtn = w => snd.canSpeak ? `<button class="say" data-say="${esc(w)}" aria-label="ฟังเสียงคำว่า ${esc(w)}" title="ฟังเสียงคำ">${ICON.say}</button>` : '';
document.addEventListener('click', e => { const b = e.target.closest?.('[data-say]'); if (b) { snd.unlock(); if (!snd.speak(b.dataset.say)) toast('เบราว์เซอร์นี้อ่านออกเสียงไม่ได้', 'bad'); } });
const sense = l => l.th.slice(0, 3).map(s => esc(s.t)).join(', ');
function wordCard(ev, v, words, live) {
  const box = $('word'); if (!ev) { box.className = ''; box.innerHTML = '<p class="small idle">คำที่แต่ละคนวางจะขึ้นตรงนี้ พร้อมคำแปลไทย</p>'; return () => {}; }
  const main = words[0], fresh = new Map(ev.tiles.map(t => [t.i, t])), lk = w => thai?.look(w), m = lk(main.w), b = unpack(v.board), rest = words.slice(1);
  box.className = live ? 'hush' : ''; box.style.setProperty('--n', Math.max(5, main.w.length));
  box.innerHTML = `<div class="by"><span>${esc(v.players[ev.pi].name)} วางคำว่า</span>${sayBtn(main.w)}<b class="num">+${ev.score}</b></div><div class="ts" role="img" aria-label="${esc(main.w)}">${main.cells.map((c, k) => `<span data-c="${c}" class="${live && fresh.has(c) ? 'wait' : ''} ${(fresh.get(c) ?? b[c])?.b ? 'bl' : ''}">${main.w[k]}</span>`).join('')}</div><div class="th">${m ? `${m.base ? `<em>${esc(m.note)} ${esc(m.base)}</em> <br>` : ''}${esc(m.th[0].t)}` : '<em>ยังไม่มีคำแปลในเกม</em>'}</div><div class="more"><span class="who">${esc(v.players[ev.pi].name)}</span>${[m?.th.slice(1).map(s => esc(s.t)).join(', '), m ? '' : mean(main.w), ...rest.map(w => { const l = lk(w.w); return `<b>${esc(w.w)}</b> ${l ? esc(l.th[0].t) : 'ไม่มีคำแปล'}`; })].filter(Boolean).map((t, k) => `<span class="bit${k ? '' : ' first'}">${t}</span>`).join('')}</div>`;
  requestAnimationFrame(layout);
  return i => { if (i < 0) { box.classList.remove('hush'); box.querySelectorAll('.wait').forEach(e => e.classList.remove('wait')); } else box.querySelector(`[data-c="${i}"]`)?.classList.remove('wait'); };
}
function lastWord(v) { // ตอนเข้าเกมกลางคัน: สร้างการ์ดจากตาล่าสุดที่ยังอยู่บนกระดาน
  const k = v.log.findLastIndex(e => e.t === 'play'), e = v.log[k]; if (!e || v.log.slice(k).some(x => x.t === 'challenge' && x.won)) return wordCard(null);
  const b = unpack(v.board); for (const t of e.tiles) b[t.i] = null; const r = evaluate(b, e.tiles); r.words?.length ? wordCard(e, v, r.words, false) : wordCard(null);
}
function curtain(v) { return new Promise(res => { $('curtainName').textContent = 'ตาของ ' + v.players[v.me].name; $('curtain').hidden = false; $('curtainGo').focus(); const e = epoch; $('curtainGo').onclick = () => { snd.unlock(); snd.play('tap'); $('curtain').hidden = true; if (e === epoch) { recvAt = performance.now(); session.ready?.(); } res(); }; }); }
const lock = () => { table.locked = !V || !!V.over || !!review || sending || V.players[V.me].timeup; if (table.locked) table.setCursor(null); };

// ---------- แถบคะแนน บันทึก ปุ่ม ----------
const mmss = ms => { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const leftMs = i => Math.max(0, V.opts.clock * 1000 - V.players[i].used - (i === V.turn && !V.over ? performance.now() - recvAt : 0));
const shown = [], gloss = w => { const l = thai?.look(w); return l ? `<small>${esc(l.th[0].t)}</small>` : ''; };
function hud() {
  if (!V || document.body.dataset.screen !== 'game') return; const box = $('scores'); box.className = 'n' + V.players.length;
  const mate = V.mate && !V.over ? V.mate : null; if (V.opts.team) return hudTeam(box, mate);
  box.innerHTML = V.players.map((p, i) => `<div class="pc ${i === V.turn && !V.over ? 'now' : ''} ${p.left || p.timeup ? 'out' : ''}" data-i="${i}">${displayFace(p.char,session===online?room?.seats[i]?.portrait:session?.seats?.[i]?.portrait)}<i class="${p.bot || !room || session !== online || room.seats[i]?.on ? 'on' : ''}"></i><b>${esc(p.name)}</b><strong class="num">${p.score}</strong><small><span class="x">${p.left ? 'ออกแล้ว' : p.timeup ? 'หมดเวลา' : i === V.me && session === online ? 'คุณ' : p.bot ? 'บอท' + LEVELS[p.bot] : ''}</span><span class="t num"></span></small></div>`).join('');
  hudRest(box);
}
function hudTeam(box, mate) { // การ์ดละทีม รวมคะแนนสองคน
  box.className = 'teams'; const on = i => V.players[i].bot || !room || session !== online || room.seats[i]?.on;
  box.innerHTML = [0, 1].map(t => { const ids = [t, t + 2], sum = ids.reduce((s, i) => s + V.players[i].score, 0), mine = V.me % 2 === t; return `<div class="pc tc t${t} ${!V.over && ids.includes(V.turn) ? 'now' : ''}"><b>${TEAMS[t]}${mine ? ' (คุณ)' : ''}</b><strong class="num" data-v="${sum}">${sum}</strong>${ids.map(i => { const p = V.players[i]; return `<div class="mb ${i === V.turn && !V.over ? 'go' : ''} ${p.left || p.timeup ? 'out' : ''}" data-i="${i}">${displayFace(p.char,session===online?room?.seats[i]?.portrait:session?.seats?.[i]?.portrait)}<i class="${on(i) ? 'on' : ''}"></i><span>${esc(p.name)}</span><span class="t num"></span>${mate?.i === i ? `<span class="mr" aria-label="เบี้ยของเพื่อนร่วมทีม">${mate.rack.map(l => l === '?' ? '□' : l).join(' ')}</span>` : ''}</div>`; }).join('')}</div>`; }).join(''); hudRest(box);
}
function hudRest(box) {
  box.querySelectorAll('strong').forEach((el, i) => { const a = shown[i] ?? 0, b = V.opts.team ? +el.dataset.v : V.players[i].score; shown[i] = b; if (a === b) return; const t0 = performance.now(); const f = t => { const k = Math.min(1, (t - t0) / 650); el.textContent = Math.round(a + (b - a) * k); if (k < 1 && el.isConnected) requestAnimationFrame(f); }; requestAnimationFrame(f); });
  const nm = i => esc(V.players[i]?.name ?? ''); $('log').innerHTML = `<h3>บันทึกการเล่น</h3>` + (V.log.slice().reverse().map(e => e.t === 'play' ? `<p><span class="num">+${e.score}</span>${nm(e.pi)} <b>${e.words.map(w => esc(w.w)).join(', ')}</b>${gloss(e.words[0].w)}</p>` : `<p class="n">${nm(e.pi)} ${{ pass: 'ผ่าน', exchange: `แลกเบี้ย ${e.n} ตัว`, leave: 'ออกจากเกม', time: 'หมดเวลา', accept: 'ยอมรับคำสุดท้าย', end: 'จบเกมตามที่ตกลงกัน', challenge: e.won ? `ชาเลนจ์สำเร็จ ถอน ${esc((e.bad || []).join(', '))}` : 'ชาเลนจ์พลาด' }[e.t] || ''}</p>`).join('') || '<p class="n">ยังไม่มีใครลงคำ</p>');
  bar(); tick();
}
function tick() {
  if (!V || document.body.dataset.screen !== 'game') return; const c = V.opts.clock, cards = V.players.map((_, i) => $('scores').querySelector(`[data-i="${i}"]`)); if (cards.some(x => !x)) return;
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
  if (V.turn === V.me) return `ตาของคุณ <span class="num">เหลือเบี้ยในถุง ${V.bag} ตัว</span>`; if (V.turn < 0) return 'กำลังเล่น…'; const p = V.players[V.turn]; return `${V.players[V.me].timeup ? 'เวลาของคุณหมดแล้ว ' : ''}${esc(p.name)} กำลังคิด เหลือเบี้ยในถุง ${V.bag} ตัว`;
}
function bar() {
  if (!V) return; $('status').innerHTML = status(); document.body.classList.toggle('placing', table.pending.size > 0 || !!V.over || !!V.final); const mine = myTurn() && !sending, has = table.pending.size > 0, B = (id, ic, t, off, cls = '') => `<button id="${id}" class="${cls}" ${off ? 'disabled' : ''}>${ICON[ic] || ''}<span>${t}</span></button>`, foc = document.activeElement?.id;
  if (review) $('status').textContent = review; $('bar').innerHTML = review ? B('bEnd', 'back', 'กลับไปสรุป', 0, 'go') : V.over ? B('bBoard', 'eye', 'ดูกระดาน') + B('bEnd', 'list', 'ดูสรุปผล', 0, 'go') : V.final && V.turn === V.me ? B('bDuel', 'flag', 'ชาเลนจ์', !mine, 'duel') + B('bAccept', '', 'ยอมรับ จบเกม', !mine, 'go') :
    (has ? B('bBack', 'back', 'เก็บกลับ') : B('bMix', 'mix', 'สลับเบี้ย')) + B('bSwap', 'swap', 'แลก', !mine || V.bag < 7) + B('bPass', 'skip', 'ผ่าน', !mine) + B('bHelp', 'help', 'ตัวช่วย') + (V.can && !has ? B('bDuel', 'flag', 'ชาเลนจ์', !mine, 'duel') : '') + B('bGo', '', preview && !preview.err ? `ยืนยัน +${preview.score}` : 'ยืนยันคำ', !mine || !preview || !!preview.err, 'go');
  if (foc && $(foc)) $(foc).focus(); requestAnimationFrame(layout);
}
$('bar').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; snd.unlock(); ({ bBack: () => table.recall(), bMix: () => table.shuffle(), bSwap: exchange, bPass: () => (snd.play('tap'), ask('ผ่านตานี้?', 'คุณจะไม่ได้คะแนนในตานี้', 'ผ่าน', () => act({ t: 'pass' }))), bHelp: () => (snd.play('tap'), helper()), bGo: submit, bDuel: () => ask('ชาเลนจ์คำล่าสุด?', 'ถ้าทุกคำถูกต้อง คุณจะเสียตานี้', 'ชาเลนจ์', () => act({ t: 'challenge' })), bAccept: () => act({ t: 'accept' }), bEnd: () => { review = null; finish(V, recapTab); }, bBoard: () => showBoard(V.board) }[b.id])?.(); });
function act(m) { if (!myTurn() || sending) return; table.endDrag(); sending = true; lock(); bar(); session.send(m); setTimeout(() => { if (sending) { sending = false; lock(); bar(); } }, 6000); }
function submit() { if (preview && !preview.err && !table.waitingBlank) act({ t: 'play', tiles: table.tiles() }); else if (preview?.err) { snd.play('bad'); toast(preview.bad?.length ? `ไม่มีคำว่า ${preview.bad.join(', ')} ในพจนานุกรม` : ERR[preview.err], 'bad'); } }
// ---------- แป้นติดขอบล่าง ----------
$('rack').innerHTML = Array.from({ length: 7 }, (_, k) => `<div class="slot"><button class="tile" data-k="${k}" hidden></button></div>`).join('');
function drawRack(list) { list.forEach((t, k) => { const b = $('rack').children[k].firstChild; b.hidden = !t; if (!t) return; const v = value(t.l); b.replaceChildren(t.l === '?' ? '' : t.l); if (v) { const s = document.createElement('small'); s.textContent = v; b.append(s); } b.classList.toggle('zero-l', t.l === '?'); b.setAttribute('aria-pressed', t.sel); b.setAttribute('aria-label', (t.l === '?' ? 'เบี้ยว่าง' : t.l) + ` ${v} คะแนน`); }); }
function slotPos(k) { const r = $('rack').children[k].getBoundingClientRect(); return r.width ? [r.left + r.width / 2, r.top + r.height / 2] : [innerWidth / 2 + (k - 3) * 48, innerHeight - 40]; }
function slotAt(e) { const r = $('rack').getBoundingClientRect(); if (!r.width || e.clientY < r.top || e.clientX < r.left - 30 || e.clientX > r.right + 30) return -1; const a = $('rack').children[0].getBoundingClientRect(), b = $('rack').children[6].getBoundingClientRect(); return Math.max(0, Math.min(6, Math.round((e.clientX - a.left - a.width / 2) / ((b.left - a.left) / 6)))); }
function ghost(e, t) { const g = $('ghost'); g.hidden = !e; if (!e) return; const w = $('rack').children[0].offsetWidth; g.textContent = t.l === '?' ? '' : t.l; g.style.cssText = `left:${e.clientX}px;top:${e.clientY - (e.pointerType === 'touch' ? 22 : 0)}px;width:${w}px`; }
{ const R = $('rack'); R.addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b || !e.isPrimary || e.button) return; if (table.grab(e, table.slots[+b.dataset.k])) { R.setPointerCapture(e.pointerId); e.preventDefault(); } }); for (const [n, f] of [['pointermove', 'dragMove'], ['pointerup', 'dragUp'], ['pointercancel', 'dragUp']]) R.addEventListener(n, e => R.hasPointerCapture(e.pointerId) && table[f](e)); R.addEventListener('click', e => { const b = e.target.closest('button'); if (b && e.detail === 0 && !table.locked) table.select(table.slots[+b.dataset.k]); }); }

// ---------- เลือกสิ่งที่จะแสดง ----------
const ui = { theme: 'cafe', skin: 'maple', follow: true, talk: true, speak: false, rack: true, word: true, scores: true, log: true, dock: true, big: false, bare: false }; try { Object.assign(ui, JSON.parse(mem.get('ui') || '{}')); } catch {}
const REAL_ENABLED = false;
if (!REAL_ENABLED) ui.real = false;
else if (new URLSearchParams(location.search).get('preview') === 'real') ui.real = true;
let bigNow = false;
function applyUi() {
  if (ui.real) ui.rack=true;
  mem.set('ui', JSON.stringify(ui)); const c = document.body.classList; for (const k of ['word', 'scores', 'log', 'dock']) c.toggle('no-' + k, ui.bare || !ui[k]); c.toggle('no-rack', !ui.rack); c.toggle('bare', ui.bare);
  const e = document.querySelector('#tools [data-a=eye]'); e.innerHTML = ICON[ui.bare ? 'hide' : 'eye']; e.title = ui.bare ? 'แสดงเมนู' : 'แสดงหรือซ่อนเมนู'; e.setAttribute('aria-label', e.title);
  table.followOn = ui.follow; look();
  if (bigNow !== ui.big) { bigNow = ui.big; table.boardMesh.userData.labels(ui.big); } if (table.sticky !== ui.rack) table.setSticky(ui.rack); table.busy = performance.now(); requestAnimationFrame(layout);
}
let lookNow = '';
function look() { if (lookNow === ui.theme + ui.skin) return; lookNow = ui.theme + ui.skin; if (!THEMES[ui.theme]) ui.theme = 'cafe'; if (!SKINS[ui.skin]) ui.skin = 'maple'; const r = document.documentElement.style, S = SKINS[ui.skin]; S.css.forEach((c, i) => r.setProperty('--t' + (i + 1), c)); r.setProperty('--ti', S.ink); r.setProperty('--tb', S.blank); table.setTheme(ui.theme); table.setSkin(ui.skin); snd.setScene(THEMES[ui.theme].amb); }
function themePanel() {
  modal('ธีมและลายเบี้ย', `${REAL_ENABLED ? `<h3>โหมดภาพ</h3><div class="row"><button class="btn main" id="realToggle">${ui.real?'กลับฉากเดิม':'เปิดฉากสมจริง'}</button><a href="real/credits.txt" target="_blank" rel="noopener">เครดิตฉาก</a></div><p class="small">ใช้ WebGPU เมื่อเริ่มเกม · ลากพื้นที่ว่างเพื่อมองรอบโต๊ะ · ปิดแป้นล่างได้ที่รูปตา</p>` : ''}<h3>ฉาก</h3><div class="cards">${Object.entries(THEMES).map(([k, t]) => `<button data-th="${k}" aria-pressed="${ui.theme === k}"><i style="background:linear-gradient(${t.sw[2]},${t.sw[1]} 55%,${t.sw[0]} 56%)"></i>${t.name}</button>`).join('')}</div><h3>ลายเบี้ย</h3><div class="cards">${Object.entries(SKINS).map(([k, s]) => `<button data-sk="${k}" aria-pressed="${ui.skin === k}"><b style="background:linear-gradient(${s.css[0]},${s.css[1]});color:${s.ink};box-shadow:0 3px 0 ${s.css[2]}">A</b>${s.name}</button>`).join('')}</div><p class="small">เห็นเฉพาะเครื่องคุณ คนอื่นในห้องเลือกของตัวเองได้</p>`, d => { if (REAL_ENABLED) on($('realToggle'),()=>{ui.real=!ui.real;applyUi();closeModal(); if(!ui.real) real.stop(); else if(document.body.dataset.screen==='game') real.start(); else toast('จะเปิดฉากสมจริงเมื่อเริ่มเกม');}); d.querySelectorAll('[data-th],[data-sk]').forEach(b => on(b, () => { if (b.dataset.th) ui.theme = b.dataset.th; else ui.skin = b.dataset.sk; applyUi(); d.querySelectorAll('[aria-pressed]').forEach(x => x.setAttribute('aria-pressed', x.dataset.th === ui.theme || x.dataset.sk === ui.skin)); })); });
}
const VIEW = [['rack', 'แป้นเบี้ยติดขอบล่าง', 'ปิดแล้วใช้แป้นไม้บนโต๊ะแทน'], ['word', 'การ์ดคำและคำแปล'], ['scores', 'คะแนนผู้เล่น'], ['log', 'บันทึกการเล่น'], ['dock', 'แถบปุ่ม', 'ปิดแล้วจะขึ้นมาเองเมื่อวางเบี้ย'], ['follow', 'กล้องซูมตามคำที่ลง'], ['talk', 'คำพูดของตัวละคร'], ['big', 'ช่องโบนัสแบบตัวเลขล้วน', 'มีกรอบ = คำ ไม่มีกรอบ = ตัว']];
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
addEventListener('resize', layout); $('word').addEventListener('click', e => { if (!e.target.closest('button,a')) $('word').classList.toggle('full'); });
on($('curtainQuit'), quit);

// ---------- เครื่องมือมุมขวา ----------
const TOOLS = [['eye', 'eye', 'แสดงหรือซ่อนเมนู'], ['log', 'list', 'บันทึกการเล่น', 'tLog'], ['chat', 'chat', 'แชท'], ['cam', 'cam', 'เปลี่ยนมุมกล้อง'], ['theme', 'theme', 'ธีมและลายเบี้ย'], ['guide', 'book', 'วิธีเล่น'], ['sound', 'vol', 'เสียง'], ['end', 'stop', 'ขอจบเกม'], ['quit', 'out', 'ออกจากเกม']];
$('tools').innerHTML = [...TOOLS, ['menu', 'list', 'เมนู', 'tMenu']].map(([a, i, t, c = '']) => `<button class="ico ${c}" data-a="${a}" title="${t}" aria-label="${t}">${ICON[i]}</button>`).join('');
$('tools').addEventListener('click', e => { const a = e.target.closest('button')?.dataset.a; if (!a) return; snd.unlock(); snd.play('tap'); tool(a); });
function menu() { modal('เมนู', `<div class="menu">${TOOLS.map(([a, i, t]) => `<button class="btn" data-a="${a}">${ICON[i]}<span>${t}</span></button>`).join('')}</div>`, d => d.querySelectorAll('[data-a]').forEach(b => on(b, () => { closeModal(); tool(b.dataset.a); }))); }
function tool(a) { if(a==='cam' && real.active) return real.camera(); ({ menu, eye: viewPanel, theme: themePanel, end: askEnd, log: () => { if (ui.bare || !ui.log) { ui.log = true; ui.bare = false; applyUi(); } $('log').classList.toggle('open'); }, chat, cam: () => { viewMode = table.moved ? 'play' : { play: 'top', top: 'low', low: 'play' }[viewMode]; table.fit(viewMode); }, guide: () => modal('วิธีเล่น', guide()), sound, quit })[a](); }
function quit() {
  const loc = session instanceof Local; if (!V || V.over) return leaveNow();
  modal('ออกจากเกม?', loc ? '<p>เก็บเกมนี้ไว้เล่นต่อภายหลังได้</p><div class="row"><button class="btn main" id="keep">เก็บไว้เล่นต่อ</button><button class="btn" id="endNow">จบและสรุปผล</button><button class="btn warn" id="drop">ทิ้งเกมนี้</button></div>' : '<p>ถ้าออกตอนนี้จะถือว่ายอมแพ้ และกลับเข้าเกมนี้ไม่ได้</p><div class="row"><button class="btn" id="stay">เล่นต่อ</button><button class="btn main" id="endNow">ขอจบและสรุปผล</button><button class="btn warn" id="drop">ยอมแพ้และออก</button></div>', () => { if ($('keep')) on($('keep'), () => { session.suspend(); home(); }); if ($('stay')) on($('stay'), closeModal); on($('endNow'), () => { closeModal(); askEnd(); }); on($('drop'), leaveNow); });
}
function leaveNow() { session?.leave(); setUrl(''); home(); }
function chat() {
  if (session !== online) return toast('แชทใช้ได้เมื่อเล่นออนไลน์'); modal('แชท', `${V?.opts.team ? '<label class="sw" for="tmOnly"><span>ส่งเฉพาะทีม</span><input type="checkbox" role="switch" id="tmOnly" checked></label>' : ''}<div class="row">${CHATS.map((c, i) => `<button class="btn" data-n="${i}">${c}</button>`).join('')}</div><form id="cf" class="row"><input id="ct" maxlength="120" placeholder="พิมพ์ข้อความ" aria-label="ข้อความ" style="flex:3 1 160px"><button class="btn main">ส่ง</button></form>`, d => { d.querySelectorAll('[data-n]').forEach(b => on(b, () => { online.send({ t: 'chat', n: +b.dataset.n, team: !!$('tmOnly')?.checked }); closeModal(); })); $('cf').onsubmit = e => { e.preventDefault(); if ($('ct').value.trim()) online.send({ t: 'chat', text: $('ct').value, team: !!$('tmOnly')?.checked }); closeModal(); }; });
}
function sound() { const l = snd.levels(); modal('เสียง', `<label class="field" for="sfx">เสียงเอฟเฟกต์<input id="sfx" type="range" min="0" max="1" step=".05" value="${l.fx}"></label><label class="field" for="amb">บรรยากาศคาเฟ่<input id="amb" type="range" min="0" max="1" step=".05" value="${l.amb}"></label>${snd.canSpeak ? `<label class="sw" for="autoSay"><span>อ่านออกเสียงคำที่วางให้อัตโนมัติ<small>ฟังเองได้ทุกเมื่อที่ปุ่มลำโพงบนการ์ดคำ</small></span><input type="checkbox" role="switch" id="autoSay" ${ui.speak ? 'checked' : ''}></label>` : ''}`, () => { if ($('autoSay')) $('autoSay').onchange = e => { ui.speak = e.target.checked; applyUi(); if (ui.speak) snd.speak('hello'); }; $('sfx').oninput = e => snd.setLevel('fx', +e.target.value); $('sfx').onchange = () => { snd.unlock(); snd.play('place'); }; $('amb').oninput = e => { snd.unlock(); snd.setLevel('amb', +e.target.value); }; }); }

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
    if (tab === 'check') { P.innerHTML = `<input id="q" maxlength="15" placeholder="พิมพ์คำภาษาอังกฤษ" aria-label="คำที่ต้องการเช็ก" autocapitalize="characters" autocomplete="off" spellcheck="false"><div id="ans"></div>`; $('q').oninput = () => { const w = $('q').value.toUpperCase().replace(/[^A-Z]/g, ''); $('ans').innerHTML = w.length < 2 ? '' : dicts.full.has(w) ? `<div class="word"><b>${w}</b><span class="good">ใช้ได้ เบี้ยรวม ${[...w].reduce((s, l) => s + value(l), 0)} คะแนน</span>${thLine(w)}${sayBtn(w)}${mean(w)}</div>` : `<div class="word"><b>${w}</b><span class="no">ไม่มีในพจนานุกรม</span></div>`; }; $('q').focus(); }
    if (tab === 'hint') { const n = V.players[V.me].hints; P.innerHTML = `<p>แนะนำคำที่ลงได้จริงจากเบี้ยบนแป้นของคุณ 3 คำ ${n > 90 ? '' : `เหลือสิทธิ์ ${n} ครั้ง`}</p><button class="btn main" id="hg" ${!myTurn() || n < 1 ? 'disabled' : ''}>${!myTurn() ? 'ใช้ได้เมื่อถึงตาคุณ' : n < 1 ? 'ใช้ครบแล้ว' : 'ขอคำแนะนำ'}</button><div class="pane" id="hs"></div>`; on($('hg'), () => { table.recall(true); $('hg').disabled = true; session.send({ t: 'hint' }); }); if (hintList?.seq === V.seq && hintList.me === V.me) drawHints(hintList.moves); }
    if (tab === 'left') { const c = {}; for (const l in TILES) c[l] = TILES[l][0]; for (const ch of V.board) if (ch !== '.') c[ch === ch.toUpperCase() ? ch : '?']--; for (const l of V.rack) c[l]--; P.innerHTML = `<p>เบี้ยที่ยังไม่เห็น ทั้งในถุงและบนแป้นคู่แข่ง รวม ${Object.values(c).reduce((a, b) => a + b)} ตัว</p><div class="letters">${Object.keys(c).map(l => `<div class="tile ${c[l] ? '' : 'zero'}" role="img" aria-label="${l === '?' ? 'เบี้ยว่าง' : l} เหลือ ${c[l]}">${l === '?' ? '' : l}<small>${c[l]}</small></div>`).join('')}</div>`; }
    if (tab === 'two') { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', two = [...A].flatMap(a => [...A].map(b => a + b)).filter(w => dicts.full.has(w)), q = []; for (const a of A) for (const b of A) for (const w of ['Q' + a + b, a + 'Q' + b, a + b + 'Q', ...['J', 'X', 'Z'].flatMap(z => [z + a + b, a + z + b, a + b + z])]) if (dicts.common.has(w)) q.push(w); P.innerHTML = `<h3>คำ 2 ตัวอักษรที่ใช้ได้</h3><p class="two">${two.join(' ')}</p><h3>คำ 3 ตัวที่มี Q J X Z</h3><p class="two">${[...new Set(q)].sort().join(' ')}</p>`; }
  });
}
function showHints(moves) { hintList = { seq: V.seq, me: V.me, moves }; snd.play('step', 3); helper('hint'); }
function drawHints(moves) { $('hs').innerHTML = moves.length ? moves.map((m, i) => `<div class="word"><b>${esc(m.w)}</b><span>${m.score} คะแนน</span>${thLine(m.w)}${sayBtn(m.w)}${mean(m.w)}<button class="btn" data-h="${i}">วางให้ดู</button></div>`).join('') : '<p>ไม่มีคำที่ลงได้ ลองแลกเบี้ยหรือผ่าน</p>'; $('hs').querySelectorAll('[data-h]').forEach(b => on(b, () => { closeModal(); if (hintList.seq === V.seq) table.place(moves[+b.dataset.h].tiles); })); }

// ---------- จบเกม ----------
const sideName = v => v.opts.team ? (v.over.winners.length > 2 ? TEAMS.join(' และ ') : TEAMS[v.over.winners[0] % 2]) : v.over.winners.map(i => v.players[i].name).join(' และ '), isTie = v => v.opts.team ? v.over.winners.length > 2 : v.over.winners.length > 1;
async function ending(v) { real.stop(); // ฉากจบก่อน แล้วค่อยเปิดสรุปผล
  const e = epoch, o = v.over, multi = session instanceof Local && session.humans > 1, won = o.winners.includes(v.me); bar(); $('vote').hidden = true; endShown = v.seq + sideName(v); snd.play(won || multi ? 'win' : 'lose');
  v.players.forEach((p, i) => { const w = o.winners.includes(i); table.mood(i, w ? 'happy' : 'sad', 5200); if (p.bot && Math.random() < .8) setTimeout(() => e === epoch && talk(i, line(p.char, w ? 'win' : 'lose')), 700 + i * 500); });
  document.body.classList.add('finale'); $('skip').hidden = false; let skip; const s = new Promise(r => skip = r); $('skip').onclick = () => { snd.play('tap'); skip(); };
  await Promise.race([table.finale(isTie(v) ? 'DRAW' : 'WINNER', v.opts.team ? (isTie(v) ? [] : [TEAMS[o.winners[0] % 2]]) : o.winners.map(i => v.players[i].name)).catch(console.error), s]); document.body.classList.remove('finale'); $('skip').hidden = true; if (e === epoch && V === v) finish(v);
}
function showBoard(str, cells) { table.endFinale(); table.setBoard(str); table.mark(cells ? [{ cells, color: '#ffd27a', pulse: true }] : []); table.fit('play', 900); lock(); bar(); }
function finish(v, tab = 'score') {
  const o = v.over, multi = session instanceof Local && session.humans > 1, won = o.winners.includes(v.me), names = sideName(v), key = v.seq + names; recapTab = tab;
  if (endShown !== key) { endShown = key; snd.play(won || multi ? 'win' : 'lose'); }
  if (tab === 'score') recapWho = v.me;
  modal(isTie(v) ? `${esc(names)} เสมอกัน` : multi || !won ? `${esc(names)} ชนะ` : v.opts.team ? 'ทีมคุณชนะ' : 'คุณชนะ', `<div class="tabs" role="tablist"><button role="tab" data-t="score" aria-selected="${tab === 'score'}">ผลคะแนน</button><button role="tab" data-t="recap" aria-selected="${tab === 'recap'}">สรุปการเล่น</button></div><div class="pane" id="endPane"></div><div class="row"><button class="btn main" id="again">เล่นอีกตา</button><button class="btn" id="endHome">กลับหน้าแรก</button></div><p class="small" id="againNote"></p>`, d => {
    d.querySelectorAll('[data-t]').forEach(b => on(b, () => finish(v, b.dataset.t))); tab === 'score' ? scorePane(v, $('endPane')) : recapPane(v, $('endPane'));
    on($('again'), () => { session.send({ t: 'again' }); if (session === online) $('again').disabled = true; }); on($('endHome'), leaveNow); if (session === online) againState();
  });
}
function scorePane(v, box) {
  const o = v.over, rest = o.rows.some(r => r.plus || r.minus), P = v.players, order = P.map((_, i) => i).sort((a, b) => v.opts.team ? (o.winners.includes(b) - o.winners.includes(a)) || a % 2 - b % 2 || a - b : P[a].left - P[b].left || P[b].score - P[a].score);
  box.innerHTML = `<p>${{ out: `${esc(P[o.out]?.name ?? '')} ใช้เบี้ยหมดแป้น`, stall: 'ไม่มีใครลงคำติดต่อกันจนครบกำหนด', left: 'ผู้เล่นอีกฝ่ายออกจากเกม', agreed: 'ตกลงจบเกมก่อน นับคะแนนตามที่ทำได้ ไม่หักเบี้ยที่เหลือ', time: 'ทุกคนหมดเวลา แต่ละคนถูกหักคะแนนตามเบี้ยที่เหลือของตัวเอง' }[o.reason]}</p>${v.opts.team ? `<div class="vs">${[0, 1].map(t => `<div class="t${t} ${o.winners.includes(t) || o.winners.includes(t + 2) ? 'top' : ''}">${TEAMS[t]}<strong class="num">${P[t].score + P[t + 2].score}</strong></div>`).join('')}</div>` : ''}<table><thead><tr><th>ผู้เล่น</th><th>ในเกม</th>${rest ? '<th>เบี้ยเหลือ</th>' : ''}<th>รวม</th></tr></thead><tbody>${order.map(i => { const r = o.rows[i], p = P[i], d = r.plus - r.minus; return `<tr class="${o.winners.includes(i) ? 'top' : ''}"><td><span class="nm">${displayFace(p.char,session===online?room?.seats[i]?.portrait:session?.seats?.[i]?.portrait)}${esc(p.name)}${p.left ? ' (ออก)' : p.timeup ? ' (หมดเวลา)' : ''}</span></td><td>${r.before}</td>${rest ? `<td>${d > 0 ? '+' + d : d}</td>` : ''}<td><strong>${p.score}</strong></td></tr>`; }).join('')}</tbody></table>${order.filter(i => P[i].best).map(i => `<p class="small">คำที่ดีที่สุดของ ${esc(P[i].name)}: ${esc(P[i].best.w)} ${P[i].best.s} คะแนน</p>`).join('')}`;
}
async function recapPane(v, box) {
  if (recapFor !== v) { box.innerHTML = '<p>กำลังทบทวนทุกตา…</p><div class="track"><i id="rcBar"></i></div>'; const data = await analyse(v, dicts, p => { const b = $('rcBar'); if (b) b.style.width = p * 100 + '%'; }); recapFor = v; recapData = data; }
  if (!box.isConnected) return; const T = recapData, P = v.players, team = v.opts.team, i = recapWho, S = stats(T, i), series = team ? [0, 1].map(t => ({ name: TEAMS[t], color: HUES[t], get: x => x.cum[t] + x.cum[t + 2] })) : P.map((p, k) => ({ name: p.name, color: HUES[k], get: x => x.cum[k] }));
  if (!T.length) { box.innerHTML = '<p>เกมนี้ยังไม่มีใครลงคำ จึงไม่มีอะไรให้สรุป</p>'; return; }
  const th = w => { const l = thai?.look(w); return l ? esc(l.th[0].t) : ''; };
  box.innerHTML = `<h3>คะแนนสะสม</h3><div class="chart" id="ch"></div>${v.over.reason === 'agreed' ? '' : '<p class="small">กราฟนับถึงตาสุดท้าย ก่อนคิดเบี้ยที่เหลือ</p>'}<div class="tabs" id="who">${P.map((p, k) => `<button data-w="${k}" aria-selected="${k === i}">${esc(p.name)}</button>`).join('')}</div>
<div class="facts"><div><strong>${S.avg.toFixed(1)}</strong>คะแนนเฉลี่ยต่อตา</div><div><strong>${S.eff === null ? '–' : S.eff + '%'}</strong>ของคะแนนที่ทำได้*</div><div><strong>${esc(S.long || '–')}</strong>คำยาวที่สุด</div><div><strong>${S.bingos}</strong>ครั้งที่ลงครบ 7 ตัว</div></div>
<h3>ตาที่น่าทำได้ดีกว่า</h3>${S.miss.length ? S.miss.map((t, k) => `<div class="word miss"><p>ตาที่ ${t.n} ${t.w ? `ลง <b>${esc(t.w)}</b> ได้ ${t.score}` : t.t === 'pass' ? 'ผ่าน' : 'แลกเบี้ย'} แต่มี <b>${esc(t.best.w)}</b> ได้ <strong>${t.best.score}</strong></p><span class="mean">${th(t.best.w)}</span>${sayBtn(t.best.w)}<button class="btn" data-see="${k}">ดูบนกระดาน</button></div>`).join('') : '<p>ไม่พบตาที่พลาดคำดีกว่ามาก เล่นได้คุ้มเบี้ยแล้ว</p>'}
<details><summary>ดูทุกตา (${T.length})</summary><table><thead><tr><th>ตา</th><th style="text-align:left">ผู้เล่น</th><th style="text-align:left">คำ</th><th>ได้</th><th>ดีที่สุด*</th></tr></thead><tbody>${T.map(t => `<tr><td>${t.n}</td><td style="text-align:left">${esc(P[t.pi].name)}</td><td style="text-align:left">${t.w ? esc(t.w) + (t.undone ? ' (ถูกถอน)' : '') : t.t === 'pass' ? 'ผ่าน' : 'แลก'}</td><td>${t.undone ? 0 : t.score}</td><td>${t.best ? Math.max(t.best.score, t.score) : '–'}</td></tr>`).join('')}</tbody></table></details><p class="small">* เทียบกับคำที่พบบ่อยซึ่งลงได้จริงจากเบี้ยในตานั้น</p>`;
  chart($('ch'), T, series); box.querySelectorAll('[data-w]').forEach(b => on(b, () => { recapWho = +b.dataset.w; recapPane(v, box); }));
  box.querySelectorAll('[data-see]').forEach(b => on(b, () => { const t = S.miss[+b.dataset.see], c = [...t.before]; for (const m of t.best.tiles) c[m.i] = m.b ? m.l.toLowerCase() : m.l; review = `ตาที่ ${t.n}: ${t.best.w} ได้ ${t.best.score} คะแนน`; closeModal(); showBoard(c.join(''), t.best.cells); }));
}
function againState() { if (!room || !$('againNote')) return; const here = room.seats.filter(s => s.on && !s.gone), yes = here.filter(s => s.again && !s.bot).map(s => s.name); $('again').disabled = room.seats[room.me].again || here.length < 2; $('againNote').textContent = here.length < 2 ? 'ทุกคนออกจากห้องแล้ว' : yes.length ? `${yes.join(', ')} พร้อมเล่นอีกตา` : ''; }

// ---------- ปุ่มและคีย์บอร์ด ----------
on($('goQuick'), () => goOnline({ t: 'quick' })); on($('goCreate'), () => goOnline({ t: 'create', opts: { mode: 'auto', clock: 900, hints: 3 } })); on($('goInvite'), () => goOnline({ t: 'join', code: linkRoom() }));
$('joinForm').addEventListener('submit', e => { e.preventDefault(); snd.unlock(); const c = $('code').value.trim().toUpperCase(); if (c.length !== 5) return toast('รหัสห้องมี 5 ตัว', 'bad'); goOnline({ t: 'join', code: c }); });
on($('goBot'), setupBot); on($('goLocal'), setupLocal); on($('homeGuide'), () => modal('วิธีเล่น', guide())); on($('homeSound'), sound); on($('homeTheme'), themePanel);
let installer; addEventListener('beforeinstallprompt', e => { e.preventDefault(); installer = e; $('install').hidden = false; }); on($('install'), () => { installer?.prompt(); installer = null; $('install').hidden = true; });
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {});
addEventListener('keydown', e => {
  if (document.body.dataset.screen !== 'game' || $('dlg').open || !$('curtain').hidden || e.ctrlKey || e.metaKey || e.altKey || !V || V.over) return; snd.unlock(); const k = e.key, btn = document.activeElement?.tagName === 'BUTTON';
  if (/^[a-z]$/i.test(k)) { if (!table.cur && !table.pending.size) table.setCursor(V.board[112] === '.' ? 112 : V.board.indexOf('.')); table.type(k.toUpperCase()); return; }
  if (k === 'Tab') return;
  if (k === 'Backspace') { e.preventDefault(); return table.erase(); } if (k === 'Escape') return table.recall(); if (btn && (k === 'Enter' || k === ' ')) return; if (k === 'Enter') return submit(); if (k === ' ') { e.preventDefault(); return table.shuffle(); }
  const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -15, ArrowDown: 15 }[k]; if (d) { e.preventDefault(); let i = table.cur ? table.cur.i : 112 - d; const r = i / 15 | 0; do { const n = i + d; if (n < 0 || n > 224 || Math.abs(d) === 1 && (n / 15 | 0) !== r && table.cur) return; i = n; } while (V.board[i] !== '.' || table.pending.has(i)); table.setCursor(i, Math.abs(d) > 1); }
});
addEventListener('beforeunload', () => { if (session instanceof Local && V && !V.over && !session.dead) session.save(); });
boot();
