/* Going Solo: screens. The rules live in engine.js, the jokes in daft.js. Online bands are run by the server. */
import GS from './engine.js';
import ICONS from './icons.js';
import { paper, shoot, album, missing, quirk, where } from './daft.js';
import { develop, dateFor } from './retro.js';
import music from './music.js';
{
const $ = s => document.querySelector(s), app = $('#app');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const { ROLES, STOPS, money } = GS;
const LINK = location.origin + '/';

/* ---------- this phone's memory ---------- */
const mem = {};
const ls = {
  get(k, d) { try { const v = localStorage.getItem('gs:' + k); return v === null ? (k in mem ? mem[k] : d) : JSON.parse(v); } catch { return k in mem ? mem[k] : d; } },
  set(k, v) { mem[k] = v; try { localStorage.setItem('gs:' + k, JSON.stringify(v)); } catch {} }
};
/* One secret key per band is what proves a seat is yours. There are no accounts. */
const keys = ls.get('keys', {});
const keyFor = id => { if (!keys[id]) { keys[id] = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''); } return keys[id]; };
const keepKey = id => { keyFor(id); ls.set('keys', keys); };
const uid = 'me', ID = /^[a-z]{8}$/;

/* ---------- state ---------- */
const games = {}, moves = {}, chats = {}, lost = {};
let page = 'home', gid = null, tab = 'gig', form = null, step = 0, busy = false, armed = '';
const LOCAL = 'solo';
const isLocal = id => id === LOCAL;

const game = id => games[id];
const jk = id => isLocal(id) ? games[LOCAL].seed : id; // which jokes this band gets
const seatOf = g => !g ? -1 : g === games[LOCAL] ? +Object.keys(g.seats)[0] : g.me ?? -1;
const doc = (id, t, i) => moves[id]?.['t' + t + '-s' + i];
const cache = {};
function tour(id) {
  const g = game(id); if (!g?.start) return null; if (!isLocal(id)) return g.s || null;
  const key = JSON.stringify([g.seats, g.seed, Object.keys(moves[id] || {}).sort()]);
  if (cache[id]?.key === key) return cache[id].s;
  const s = GS.replay({ ...g, names: TOK }, (t, i) => doc(id, t, i)?.m || null);
  cache[id] = { key, s }; return s;
}
function turnStart(id, t) {
  const g = game(id); if (t < 2) return g.start; if (!isLocal(id)) return g.ends?.[t - 2] || g.start;
  let m = g.start; for (const [k, v] of Object.entries(moves[id] || {})) if (k.startsWith('t' + (t - 1) + '-')) m = Math.max(m, v.at || 0); return m;
}
const clockTxt = id => { const g = game(id); return isLocal(id) ? '' : g.dl ? until(g.dl) : 'The clock starts when somebody turns up'; };
function until(ts) { const m = Math.round((ts - Date.now()) / 6e4); if (m <= 0) return 'time\u2019s up'; return m < 60 ? m + ' min left' : m < 2880 ? Math.round(m / 60) + ' hours left' : Math.round(m / 1440) + ' days left'; }

/* ---------- saving ---------- */
function saveLocal() { ls.set('local', { g: games[LOCAL], m: moves[LOCAL], c: chats[LOCAL] }); }
{ const L = ls.get('local'); if (L?.g) { games[LOCAL] = L.g; moves[LOCAL] = L.m || {}; chats[LOCAL] = L.c || {}; } }
function put(id, path, data) { const [c, d] = path.split('/'); ((c === 'moves' ? moves : chats)[id] ||= {})[d] = data; saveLocal(); }

/* ---------- the server ---------- */
function take(id, v) {
  const was = games[id]; if (!v || v.gone) { delete games[id]; return; }
  games[id] = { ...v, at: v.start || Date.now() }; delete lost[id];
  if (was && !was.start && v.start && id === gid) toast('And we\u2019re off.');
}
async function api(id, act = '', body, raw) {
  let r; const o = { method: act || !id ? 'POST' : 'GET', headers: { authorization: 'Bearer ' + keyFor(id || 'new') } };
  if (raw) o.body = raw; else if (o.method === 'POST') o.body = JSON.stringify(body || {});
  try { r = await fetch('/api/band' + (id ? '/' + id : '') + (act ? '/' + act : ''), o); } catch { throw { say: 'No signal. Try again in a moment.' }; }
  const v = await r.json().catch(() => ({})); if (!r.ok) throw { say: v.say || 'The van broke down. Try again.', status: r.status };
  return v;
}
const send = async (act, body, raw) => { const id = gid; take(id, await api(id, act, body, raw)); };
function forget(id) { delete games[id]; delete keys[id]; ls.set('keys', keys); }
async function look(id) { try { take(id, await api(id)); } catch (e) { if (e.status === 404) { lost[id] = 1; if (keys[id]) forget(id); } else throw e; } }
/* One live line, to whichever band is on screen */
let sock = null, sockId = '', wait = 1000, pinger;
function live(id) {
  if (isLocal(id) || !ID.test(id || '') || (sock && sockId === id && sock.readyState < 2)) return;
  hang(); sockId = id; const w = sock = new WebSocket(location.origin.replace(/^http/, 'ws') + '/api/band/' + id + '/ws');
  w.onopen = () => { wait = 1000; w.send(keyFor(id)); clearInterval(pinger); pinger = setInterval(() => w.readyState === 1 && w.send('ping'), 45000); };
  w.onmessage = e => { if (e.data === 'pong') return; try { take(id, JSON.parse(e.data)); } catch { return; } fresh(); };
  w.onclose = e => { if (sock !== w) return; sock = null; if (e.code === 4004) { forget(id); lost[id] = 1; return fresh(); } if (!document.hidden) setTimeout(() => { if (!sock && gid === id && page !== 'home') live(id); }, wait = Math.min(wait * 2, 30000)); };
}
function hang() { const w = sock; sock = null; clearInterval(pinger); w?.close(); }
/* Some networks block live lines. If ours isn't open, ask the server now and then instead */
setInterval(() => { if (!document.hidden && !busy && gid && page !== 'home' && page !== 'form' && !isLocal(gid) && games[gid] && sock?.readyState !== 1) look(gid).then(fresh, () => {}); }, 15000);
document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (page === 'home') refresh(); else if (gid && !isLocal(gid)) { look(gid).then(fresh, () => {}); live(gid); } });
let net = 'on';
async function refresh() { const r = await Promise.allSettled(Object.keys(keys).filter(k => ID.test(k)).map(look)); net = r.some(x => x.status === 'rejected') ? 'off' : 'on'; fresh(); }

/* ---------- notifications ---------- */
const app1 = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const canBell = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const online = () => Object.keys(keys).filter(k => ID.test(k) && seatOf(games[k]) >= 0);
const bellOn = id => !!(games[id] && !isLocal(id) && ls.get('bell') && ls.get('belled', {})[id] === ls.get('bell'));
let bellKey = null;
if (canBell) { navigator.serviceWorker.register('/sw.js').catch(() => {}); navigator.serviceWorker.addEventListener('message', e => { const id = e.data?.open; if (id && keys[id]) { form = null; go('game', id); } }); }
const subOf = s => { const j = s.toJSON(); return { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth }; };
async function subscribe() {
  const reg = await navigator.serviceWorker.ready; let s = await reg.pushManager.getSubscription(); if (s) return s;
  bellKey ||= (await (await fetch('/api/key')).json()).key;
  const raw = Uint8Array.from(atob(bellKey.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
}
/* Tell every band we're in where to find this phone */
async function enrol(test) {
  if (!canBell || Notification.permission !== 'granted') return; const s = await subscribe(), sub = subOf(s), done = ls.get('belled', {}); ls.set('bell', sub.endpoint);
  await Promise.allSettled(Object.keys(keys).filter(k => ID.test(k) && !games[k]).map(look));
  let first = test; for (const id of online()) { if (done[id] === sub.endpoint && !first) continue; try { take(id, await api(id, 'bell', { sub, test: first })); done[id] = sub.endpoint; ls.set('belled', done); } catch (e) { if (e.status === 502) { done[id] = sub.endpoint; ls.set('belled', done); } if (first) throw e; } first = false; }
}
const quietly = () => { if (ls.get('bell')) enrol().then(fresh, () => {}); };
/* A page added to an iPhone's Home Screen starts with an empty memory, but it does inherit cookies. So the keys travel in one. */
const pack = () => { document.cookie = 'gsk=' + online().slice(-20).map(k => k + '.' + keys[k]).join('_') + ';path=/;max-age=86400;secure;samesite=strict'; };
function unpack(x) { let n = 0; for (const [, id, key] of x.matchAll(/([a-z]{8})\.([0-9a-f]{32})/g)) if (!keys[id]) { keys[id] = key; n++; } if (n) ls.set('keys', keys); return n; }
if (app1) { const c = document.cookie.match(/(?:^|; )gsk=([^;]+)/); if (c) { unpack(c[1]); document.cookie = 'gsk=;path=/;max-age=0;secure;samesite=strict'; } }
const bellCard = id => isLocal(id) || bellOn(id) ? '' : `<button class="bell" data-a="bells">${ic('bell')}<span><b>Get a shout when it\u2019s your turn</b><span>Turn on notifications</span></span></button>`;
function vBells() {
  const on = ls.get('bell') && canBell && Notification.permission === 'granted', no = canBell && Notification.permission === 'denied';
  const list = `<ul class="what"><li>A night\u2019s happened and it\u2019s your turn</li><li>Everyone\u2019s waiting for you</li><li>Time\u2019s nearly up</li><li>Somebody pokes you, or has a quiet word</li></ul>`;
  return `<div class="pad st" style="padding-top:12px"><div class="row sp"><button class="lnk" data-a="unbells">Back</button>${noise()}</div><h1 style="font-size:44px">Notifications</h1>` + (on ? `<p><b>They\u2019re on for this phone.</b> You\u2019ll hear when:</p>${list}<button class="btn b" data-a="belltest" ${busy ? 'disabled' : ''}>${busy ? 'Shouting\u2026' : 'Send me a test'}</button><button class="lnk" data-a="belloff">Turn them off</button>`
    : no ? `<p><b>They\u2019re blocked on this phone.</b> ${isIOS ? 'Open Settings, then Notifications, find Going Solo and allow them.' : 'Allow notifications for this site in your browser\u2019s settings.'} Then come back here.</p>`
    : canBell ? `<p>We\u2019ll give you a shout when:</p>${list}<button class="btn" data-a="bellon" ${busy ? 'disabled' : ''}>${ic('bell')}${busy ? 'Asking your phone\u2026' : 'Turn on notifications'}</button>`
    : isIOS && !app1 ? `<p>iPhones only allow notifications from apps on your Home Screen, so put the game there first. It takes ten seconds.</p><ol class="what"><li>Open this page in <b>Safari</b>, if you\u2019re not there already.</li><li>Tap the <b>Share</b> button. You might need to tap the three dots first.</li><li>Choose <b>Add to Home Screen</b>, then <b>Add</b>.</li><li>Open <b>Going Solo</b> from your Home Screen and tap <b>Turn on notifications</b>.</li></ol><p class="dim">Your bands should come with you. If they don\u2019t, copy your private link below and paste it on the app\u2019s front page.</p>${gid && !isLocal(gid) && seatOf(games[gid]) >= 0 ? '<button class="btn b" data-a="copykey">Copy your private link</button>' : ''}<p class="dim">From then on, always play from the Home Screen.</p>`
    : '<p>This browser can\u2019t do notifications. Try Safari on an iPhone, or Chrome on Android.</p>') + '</div>';
}

/* ---------- small parts ---------- */
const pic = (id, key) => '/api/band/' + id + '/photo/' + key;
const face = (id, i) => { const p = game(id)?.seats?.[i]?.p; return !p ? 'img/p' + i + '.jpg' : /^[0-9a-f]{24}$/.test(p) ? pic(id, p) : isLocal(id) && /^data:image\/jpeg;base64,/.test(p) ? p : 'img/p' + i + '.jpg'; };
/* The selfie taken for one particular night, if there is one */
const shotOf = (id, i, n) => { const g = game(id); if (isLocal(id)) return g.shots?.[n] || ''; const x = g.shots?.find(q => q.i === i && q.n === n); return x ? pic(id, x.key) : ''; };
const mugOf = (id, i, n) => shotOf(id, i, n) || face(id, i);
const fimg = (id, i) => `<span class="face k${i}"><img src="${esc(face(id, i))}" alt=""></span>`;
const nameOf = (id, i) => GS.names(game(id) || {})[i];
/* Every player has a colour and an instrument, used wherever their name appears */
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;
/* Music on or off. It's on every screen that has room for it, and the phone remembers */
const noise = () => `<button class="noise" data-a="music" aria-label="Music" aria-pressed="${music.on}">${ic(music.on ? 'volume-2' : 'volume-x')}</button>`;
const INST = ['mic-vocal', 'guitar', 'drum', 'glasses'];
const chip = (id, i) => `<span class="nm k${i}">${ic(INST[i])}${esc(nameOf(id, i))}</span>`;
const mark = (id, i) => `<mark class="k${i}">${esc(nameOf(id, i))}</mark>`;
const TOK = ['\uE000', '\uE001', '\uE002', '\uE003'];
const tell = (id, x) => esc(x).replace(/[\uE000-\uE003]/g, c => mark(id, c.charCodeAt(0) - 0xE000));
/* The button that gets your secret mission done, while there's still a mission to do */
let quest = null;
const isQuest = (a, v) => quest && quest.a === a && String(quest.v) === String(v);
const opt = (a, v, on, title, d, x = {}) => `<button class="opt${x.bad ? ' bad' : ''}" data-a="${a}" data-v="${esc(v)}" aria-pressed="${!!on}" ${x.off ? 'disabled' : ''}>${x.img || (x.i ? `<i class="ib">${ic(x.i)}</i>` : '')}<span><b>${title}</b>${x.fx?.length ? `<em>${x.fx.map(f => `<u>${f}</u>`).join('')}</em>` : ''}${d ? `<span>${d}</span>` : ''}${isQuest(a, v) ? `<span class="qt">${ic('lock')}Your secret mission</span>` : ''}</span><i class="tick"></i></button>`;
const who = (id, list, a, sel) => `<div class="who">${list.map(i => `<button data-a="${a}" data-v="${i}" class="k${i}" aria-pressed="${sel === i}"><span class="wf"><img src="${esc(face(id, i))}" alt=""></span>${ic(INST[i])}${esc(nameOf(id, i))}</button>`).join('')}</div>`;
const mood = p => p.heat >= p.r.solo ? 'Could walk any night' : p.heat >= 40 ? 'Buzzing' : p.heat >= 25 ? 'Being talked about' : 'Quiet';
const pledgeTxt = (id, p) => !p.pledge || p.pledge.k === 'none' ? 'Promised nothing' : p.pledge.k === 'even' ? 'Promises an even split' : `Promises to look after ${mark(id, p.pledge.m)}`;
const dirtN = n => n === 1 ? '1 piece of dirt' : n + ' pieces of dirt';
let tt; function toast(x) { const t = $('#toast'); t.textContent = x; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, 3600); }

const NTH = ['1st', '2nd', '3rd', '4th'];
function gap(id, s, me) {
  const B = GS.board(s, me), n = B.findIndex(x => x.i === me), o = B[n ? n - 1 : 1], d = money(Math.abs(B[n].w - o.w));
  if (Math.round(B[n].w) === Math.round(o.w)) return `You\u2019re level with ${mark(id, o.i)}`;
  return `You\u2019re ${NTH[n]}, ${d} ${n ? 'behind' : 'ahead of'} ${mark(id, o.i)}`;
}
/* Standings after a given night, with who moved */
function standings(id, s, n, me) {
  const B = GS.board(s, me, s.hist[n - 1].board), P = n > 1 ? GS.board(s, me, s.hist[n - 2].board) : null, top = Math.max(1, B[0].w);
  return `<ol class="lb">${B.map((x, k) => { const m = P ? P.findIndex(y => y.i === x.i) - k : 0; return `<li class="k${x.i}"><span>${k + 1}</span><div>${chip(id, x.i)}${x.i === me ? ' you' : ''}<small>${m > 0 ? 'Up ' + m : m < 0 ? 'Down ' + -m : ''}</small><b>${money(x.w)}</b><i style="width:${Math.max(0, x.w) / top * 100}%"></i></div></li>`; }).join('')}</ol>`;
}

/* ---------- old business ---------- */
/* What the band remembers from last time: who holds the trophy, and who has a grudge match with whom */
const oldOf = id => { const g = game(id); return !g || g.v < 6 ? null : isLocal(id) ? GS.reunion(g.past, GS.keysOf(g)) : g.old || null; };
const whyTxt = (id, m) => tell(id, GS.why(m, i => TOK[i]));
const matchRow = (id, m, r) => `<div class="match"><div class="row">${fimg(id, m.a)}${ic('swords')}${fimg(id, m.b)}<b class="g">${mark(id, m.a)} v ${mark(id, m.b)}</b><b>${r || money(GS.STAKE)}</b></div><p class="sm">${whyTxt(id, m)}</p></div>`;
const champTxt = (id, o) => o.champ >= 0 ? `${mark(id, o.champ)} holds the Golden Plunger${o.run > 1 ? `, and has won it ${o.run} times in a row` : ''}. Somebody take it off them.` : `The Golden Plunger is up for grabs. ${esc(o.name)} won it last time and isn\u2019t here to defend it.`;
function oldCard(id, o) {
  if (!o) return ''; const won = o.won.map((n, i) => [n, i]).filter(x => x[0]).sort((a, b) => b[0] - a[0]);
  return `<section class="old"><h2>Old business</h2><p class="champ"><img src="img/plunger.jpg" alt="The Golden Plunger, on a velvet cushion"><span>${ic('trophy')}${champTxt(id, o)}</span></p>${o.tours > 1 && won.length ? `<p class="dim sm">Tours won: ${won.map(([n, i]) => esc(nameOf(id, i)) + ' ' + n).join(', ')}.</p>` : ''}${o.match.length ? `<h3>Grudge matches</h3><p class="dim sm">When the tour ends, whoever\u2019s richer takes ${money(GS.STAKE)} off the other.</p>${o.match.map(m => matchRow(id, m)).join('')}` : ''}</section>`;
}
/* How the trophy and the grudges came out, and what they'll be if the same four go again */
function oldEnd(id, s, w) {
  const o = s.old, kept = o && o.champ === w, run = kept ? o.run + 1 : 1, k = ['a', 'b', 'c', 'd'], seats = Object.fromEntries(k.map((u, i) => [i, { u, n: u }])), next = GS.reunion(GS.legacy(s, { seats }), k);
  const line = kept ? `keeps the Golden Plunger. That\u2019s ${run} in a row.` : o?.champ >= 0 ? `takes the Golden Plunger off ${mark(id, o.champ)}.` : 'wins the Golden Plunger, a trophy nobody asked for and everybody now wants.';
  return { top: `<p class="champ"><img src="img/plunger.jpg" alt="The Golden Plunger, on a velvet cushion"><span>${ic('trophy')}${mark(id, w)} ${line}</span></p>`, done: o?.match.length ? `<h2 class="gap" style="margin-bottom:6px">Grudge matches</h2>${o.match.map(m => { const W = s.p.map(p => GS.worth(s, p) - p.bet), d = W[m.a] - W[m.b]; return matchRow(id, m, d ? `${esc(nameOf(id, d > 0 ? m.a : m.b))} +${money(GS.STAKE)}` : 'A draw'); }).join('')}` : '',
    next: next.match.length ? `<h2 class="gap" style="margin-bottom:6px">This isn\u2019t over</h2><p class="dim">Get the same people back together and these are the grudge matches, for ${money(GS.STAKE)} each.</p>${next.match.map(m => matchRow(id, m)).join('')}` : '' };
}
const regroup = id => { const n = game(id)?.next; return !!n && !lost[n] && (!games[n]?.start || seatOf(games[n]) >= 0); };
const isBack = id => { const n = game(id)?.next; return !!n && seatOf(games[n]) >= 0; };

/* ---------- screens ---------- */
function status(id) {
  const g = game(id), me = seatOf(g);
  if (!g.start) return { t: Object.keys(g.seats || {}).length + ' of 4 in the band', now: me >= 0 && !g.seats[me].rdy ? 'Ready?' : '' };
  if (me < 0) return { t: 'Left without you', now: '' };
  const s = tour(id), seen = ls.get('seen:' + id, 0);
  if (s.hist.length > seen) return { t: s.over ? 'The tour is over' : 'Night ' + s.hist.length + ' has happened', now: 'Read it' };
  if (s.over) return regroup(id) && !isBack(id) ? { t: 'The band\u2019s getting back together', now: 'Get in' } : { t: 'Tour over', now: '' };
  if (s.wait.includes(me)) return { t: `Night ${s.t}: ${STOPS[s.t - 1].v}`, now: 'Your turn' };
  return { t: 'Waiting for ' + s.wait.map(i => nameOf(id, i)).join(' and '), now: '' };
}
const ticket = id => { const g = game(id), st = status(id), s = tour(id); return `<button class="tk" data-a="open" data-v="${esc(id)}"><span class="in"><img src="img/${s ? 'v' + Math.min(6, s.t) : 'table'}.jpg" alt=""><span><b>${esc(g.band)}</b><span class="dim sm">${esc(st.t)}</span></span>${st.now ? `<span class="now">${st.now}</span>` : ''}</span></button>`; };

function vHome() {
  const mine = Object.keys(games).filter(k => !isLocal(k) && seatOf(games[k]) >= 0).sort((a, b) => (games[b].at || 0) - (games[a].at || 0));
  const loc = games[LOCAL];
  return `<header class="hero home"><img src="img/drums.jpg" alt=""><div class="bar"><span></span>${noise()}</div><h1>Going Solo</h1><p style="font-size:19px;max-width:22em">Four bandmates. Six nights. Only one of you comes out of it rich.</p></header>
  <div class="pad st" style="padding-top:16px">
    <button class="btn" data-a="new">Start a band with your mates</button>
    <button class="btn p" data-a="${loc ? 'open' : 'practice'}" data-v="${LOCAL}">${loc ? 'Back to your tour with the bots' : 'Play the bots now'}</button>
    ${net === 'off' ? '<p class="dim sm">We couldn\u2019t reach all of your bands. Check your signal and pull to refresh.</p>' : '<p class="dim sm">No account, no app. Send your mates a link and you\u2019re a band.</p>'}
  </div>
  ${(mine.length || app1) && !ls.get('bell') ? `<div class="pad" style="padding-top:18px">${bellCard('')}</div>` : ''}
  ${app1 && !mine.length ? `<section class="pad st gap"><h2>Already in a band?</h2><p class="dim">Paste the link here. A private link gets your own place back. An invitation gets you a new one.</p><div class="row"><input type="text" class="g" id="f-paste" autocomplete="off" aria-label="Link" placeholder="Paste a link"><button class="btn" style="width:auto" data-a="paste">Go</button></div></section>` : ''}
  ${mine.length ? `<section class="pad st gap"><h2>Your tours</h2><div>${mine.map(ticket).join('')}</div></section>` : ''}
  <section class="pad st gap"><h2>How it works</h2>
    <p><b>One visit a day.</b> Vote for who holds the purse, decide how you\u2019d split it, and choose how hard you play. Your answers are sealed until everyone is in. Then the night happens and the front page comes out.</p>
    <p><b>The band needs to survive.</b> Your album points are only worth something if there\u2019s Hype left at Download. If Hype hits zero, the tour is cancelled.</p>
    <p><b>You need to beat them.</b> The richest person at the end wins. From Glasgow onwards you can quit for a solo deal and leave the rest of them to it.</p>
    <p><b>Something stupid happens every other night.</b> Swans. Boiled eggs. A horse. Some of it changes the rules for the evening, so read the blue box.</p>
    <p><b>Everyone\u2019s up to something.</b> You each get a secret mission, for bonus money. Nobody finds out what the others were doing until the tour\u2019s over.</p>
    <p><b>Nobody forgets.</b> Go on tour again with the same people and last time\u2019s villains have a grudge match waiting. The winner gets the Golden Plunger, and has to defend it.</p>
    <p><b>Lies cost money.</b> Cheat someone and they get dirt on you. Any they still hold at the end costs you ${money(GS.DIRT)} each.</p>
  </section>`;
}
function vForm() {
  const f = form, g = f.join && game(f.join);
  return `<div class="pad st" style="padding-top:12px"><div class="row sp"><button class="lnk" data-a="home">Back</button>${noise()}</div>
  <h1 style="font-size:44px">${f.join ? 'Join ' + esc(g.band) : f.local ? 'Play the bots' : 'Start a band'}</h1>
  <label class="f">Your name<input type="text" id="f-name" maxlength="14" autocomplete="nickname" value="${esc(f.name)}"></label>
  ${f.join ? '' : `<label class="f">Band name<input type="text" id="f-band" maxlength="26" autocomplete="off" value="${esc(f.band)}"></label>`}
  <div class="deal">${INST.map((n, i) => `<i class="k${i}">${ic(n)}</i>`).join('')}<p><b>You don\u2019t pick what you play.</b> ${f.join ? 'You\u2019ll be dealt one of the spots that\u2019s left.' : 'The roles are dealt at random, so nobody can moan.'}</p></div>
  ${f.join || f.local ? '' : `<div><h2 style="font-size:26px;margin:22px 0 10px">How long for each turn?</h2>${[[12, '12 hours', 'Morning and night. Done in three days.'], [24, 'A day', 'The usual. Done in a week.'], [72, 'Three days', 'For bands with jobs and children.']].map(([h, a, b]) => opt('clock', h, f.clock === h, a, b)).join('')}<p class="dim sm" style="margin-top:8px">A turn ends as soon as everyone is in. When time runs out the van leaves, and a stand-in plays for anyone who\u2019s missing.</p></div>`}
  </div><div class="dock"><button class="btn" data-a="go" ${busy ? 'disabled' : ''}>${busy ? 'Saving\u2026' : 'Get your backstage pass'}</button></div>`;
}
const PROMPT = ['Give us your most unbearable rock star pout. Chin up. Maximum ego.', 'Hit your best guitar solo face. You\u2019re bending that string to death.', 'Give us your wildest mid drum solo face. Hit that snare like it owes you money.', 'Give us your dead-inside glare. You\u2019re surrounded by idiots.'];
const canSnap = () => true;
const fileBtn = (cls, icon, label, x, k) => `<label class="btn ${cls}"${busy ? ' aria-busy="true"' : ''}>${ic(icon)}${label}<input type="file" id="f-${k}" class="file" accept="image/*" ${x}></label>`;
let dealt = false;
function vPass(id) {
  const g = game(id), i = seatOf(g), s = tour(id), o = oldOf(id), mine = o ? o.match.filter(m => m.a === i || m.b === i) : [], q = s && GS.mission(s, s.p[i]), r = GS.roleOf(i, g.v), has = g.seats[i].p, fresh1 = isLocal(id) && !Object.keys(moves[id] || {}).length;
  return `<div class="passbg k${i}"><div class="strap"></div>${noise()}<article class="pass${dealt ? ' drop' : ''}"><div class="hole"></div>
  <div class="row sp"><h2>Backstage pass</h2><span class="aaa">All areas</span></div>
  <img src="${esc(face(id, i))}" alt="Your band photo">
  <h1>${ic(INST[i])}${r.role}</h1><p class="called">${esc(g.seats[i].n)}, ${esc(g.band)}</p>${canSnap(id) ? `<div class="brief"><span>${has ? 'You were told' : 'The photographer says'}</span><p>\u201C${PROMPT[i]}\u201D</p></div>` : ''}
  <dl><div><dt>${ic('zap')}Your edge</dt><dd>${r.perk}</dd></div><div><dt>${ic('wand-sparkles')}Your trick, once per tour</dt><dd><b>${r.trick}.</b> ${r.trickD}</dd></div>${g.v > 4 ? `<div><dt>${ic('lock')}Your secret mission</dt><dd>${q ? misBlurb(id, q) : 'It\u2019ll be slid under your door when the van leaves.'}${s?.over ? '' : ' Don\u2019t tell the others.'}</dd></div>` : ''}${o && o.champ === i ? `<div><dt>${ic('trophy')}Your title</dt><dd>You hold the Golden Plunger. Everyone wants it off you.</dd></div>` : ''}${mine.length ? `<div><dt>${ic('swords')}Your grudge match${mine.length > 1 ? 'es' : ''}</dt><dd>${mine.map(m => whyTxt(id, m) + ` <b>Finish richer than ${mark(id, m.a === i ? m.b : m.a)} and you take ${money(GS.STAKE)} off them. Finish poorer and you pay it.</b>`).join('<br><br>')}</dd></div>` : ''}</dl></article></div>
  <div class="pad st" style="padding-top:20px">${canSnap(id) && !busy ? `<div class="two">${has ? fileBtn('b', 'image', 'Swap it', '', 'snap') + '<button class="btn b" data-a="noface">Use the band art</button>' : '<button class="btn b" style="grid-column:1/-1" data-a="enter">Skip it and use the band art</button>'}</div><p class="dim">Your photo goes black and white, gets the full 2004 digital camera treatment and follows you all round the tour. ${isLocal(id) ? 'It stays on this phone.' : 'Your bandmates will see it. It\u2019s deleted with the band, 60 days after anyone last plays.'}</p>` : ''}
  ${isLocal(id) ? '' : `<button class="lnk" data-a="copykey">Copy your private link, to play on another device</button>`}
  ${fresh1 ? `<button class="lnk" data-a="redeal">Deal me a different role</button>` : ''}</div>
  <div class="dock">${busy ? '<button class="btn" disabled>Developing\u2026</button>' : canSnap(id) && !has ? fileBtn('', 'camera', 'Take your selfie', '', 'snap') : `<button class="btn" data-a="enter">${!g.start ? 'Meet the band' : fresh1 ? 'Get in the van' : 'Back to the tour'}</button>`}</div>`;
}
function vLobby(id) {
  const g = game(id), me = seatOf(g), seated = [0, 1, 2, 3].filter(i => g.seats?.[i]), n = seated.length, host = g.host, mine = me >= 0 && g.seats[me].rdy, yet = seated.filter(i => !g.seats[i].rdy);
  const note = n < 4 && !g.fill ? (host ? 'The tour starts when all four of you are ready. Not expecting anyone else? Let bots fill in.' : 'The tour starts when all four places are filled and everyone\u2019s ready.') : yet.length ? 'The tour starts the moment everyone\u2019s ready.' : 'Off we go\u2026';
  return `<header class="hero gig"><img src="img/table.jpg" alt=""><div class="bar"><button data-a="home">All tours</button>${noise()}</div><h1>${esc(g.band)}</h1><p>${g.old ? 'Tour ' + (g.old.tours + 1) + '. ' : ''}${n} of 4 in the band, ${n - yet.length} ready</p></header>
  <div class="pad st"><div>${ROLES.map((r, i) => { const s = g.seats?.[i]; return `<div class="seat">${fimg(id, i)}<span>${s ? chip(id, i) : '<b>Nobody yet</b>'}<br><span class="dim sm">${r.role}${i === me ? ', you' : ''}</span></span><span class="r ${s && s.rdy ? '' : 'dim'}">${s ? (s.rdy ? 'Ready' : 'Not ready') : g.fill ? 'Bot' : 'Empty'}</span></div>`; }).join('')}</div>
  <p class="dim">${g.old?.away.length ? `Not back yet: ${g.old.away.map(esc).join(', ')}. ` : ''}${note}</p>
  ${oldCard(id, g.old)}
  ${host && n < 4 ? `<button class="btn b" data-a="fill">${g.fill ? 'Wait for more mates after all' : 'That\u2019s everyone, fill in with bots'}</button>` : ''}
  ${me < 0 ? `<button class="btn" data-a="join" data-v="${esc(id)}">Join this band</button>` : `<button class="btn b" data-a="pass">${ic('ticket')}Your backstage pass</button>${mine ? pokeBtn(id) : ''}${bellCard(id)}${n < 4 ? `
  <h2 style="margin-top:26px">Get your mates in</h2><p>Send them the link. They tap it, type a name and they\u2019re in. Anyone with the link can take a space, so keep it in the group chat.</p><button class="btn b" data-a="copyinvite">${ic('users')}Send the invitation</button>` : ''}`}
  ${host ? `<button class="lnk" data-a="start">Start now without waiting</button><br><button class="lnk" data-a="scrap">${armed === 'scrap' ? 'Tap again to break up the band' : 'Break up the band'}</button>` : ''}</div>
  ${me >= 0 ? `<div class="dock"><button class="btn${mine ? ' b' : ''}" style="width:100%" data-a="ready" ${busy ? 'disabled' : ''}>${busy ? 'Saving\u2026' : mine ? 'You\u2019re ready. Tap if you\u2019re not' : 'I\u2019m ready'}</button></div>` : ''}`;
}

const people = (id, a) => a.map(i => nameOf(id, i)).join(a.length > 2 ? ', ' : ' and ');
const slow = id => { const g = games[id], s = tour(id), me = seatOf(g); return (s ? s.wait : [0, 1, 2, 3].filter(i => g.seats[i] && !g.seats[i].rdy)).filter(i => i !== me); };
const pokeable = id => slow(id).filter(i => games[id].seats[i]?.bell);
const pokeBtn = id => pokeable(id).length ? `<button class="btn b" data-a="poke">${ic('bell')}Poke ${esc(people(id, pokeable(id)))}</button>` : '';
function readyLine(id, s, me) {
  const hum = s.p.filter(p => !p.bot).map(p => p.i); if (hum.length < 2) return '';
  const yet = s.wait, mine = yet.includes(me), n = hum.length - yet.length;
  return `<div class="rdy"><span class="pips">${hum.map(i => `<i class="k${i}${yet.includes(i) ? '' : ' on'}"></i>`).join('')}</span><span><b>${n} of ${hum.length} ready.</b> ${mine && yet.length === 1 ? 'Everyone\u2019s waiting for you.' : mine ? 'The night starts the moment everyone is.' : 'The night starts as soon as ' + esc(people(id, yet)) + (yet.length > 1 ? ' are.' : ' is.')}</span></div>`;
}

/* ----- a night on tour ----- */
const head = (id, s, t, sub) => `<header class="hero gig"><img src="img/v${t}.jpg" alt=""><div class="bar"><button data-a="home">All tours</button><span>${noise()}<button data-a="rules">Rules</button></span></div><h1>${STOPS[t - 1].v}</h1><p>Night ${t} of 6, ${STOPS[t - 1].c}${sub ? '. ' + sub : ''}</p><div class="tour">${STOPS.map((_, i) => `<i class="${i + 1 < t ? 'd' : i + 1 === t ? 'n' : ''}"></i>`).join('')}</div></header>`;
function unread(id) { const me = seatOf(game(id)), seen = ls.get('chat:' + id, 0); return msgs(id).filter(m => m.f !== me && m.t > seen).length; }
const tabs = id => { const n = unread(id); return `<div class="tabs" role="tablist">${[['gig', 'Tonight'], ['van', 'The van'], ['band', 'The band']].map(([k, l]) => `<button role="tab" data-a="tab" data-v="${k}" aria-selected="${tab === k}">${l}${k === 'van' && n && tab !== 'van' ? `<span class="dot">${n}</span>` : ''}</button>`).join('')}</div>` + roleStrip(id); };
/* Your secret mission: how it's going, and the whole story */
const misState = q => q.done ? money(q.pay) + ' in the bag' : q.dead ? 'Too late' : q.need > 1 ? `${q.n} of ${q.need}` : 'Not done yet';
const misBlurb = (id, q) => `<b>${tell(id, q.d)}</b> ${q.done ? `Done. ${money(q.pay)} is yours when the tour ends.` : q.dead ? 'It can\u2019t be done now. They\u2019ve stopped answering the phone.' : `Worth ${money(q.pay)} when the tour ends.`} It\u2019s from ${tell(id, q.from)}.`;
/* Who you are and what you can do, on every screen of the tour. It stays at the top as the page scrolls */
let roleOpen = false;
function roleStrip(id) {
  const s = tour(id), me = seatOf(game(id)); if (!s || me < 0) return ''; const p = s.p[me], r = p.r, q = GS.mission(s, p), ml = q ? `<button class="ml" data-a="slip">${ic('lock')}<b>${q.t}</b><span>${misState(q)}</span></button>` : '';
  if (p.solo) return `<div class="role k${me}"><div class="rl">${ic(INST[me])}<b>Solo artist</b><span>Since night ${p.solo}</span></div>${ml}</div>`;
  const open = roleOpen, st = !p.trick ? 'Trick used' : s.t < 2 ? 'Trick from night 2' : r.trick;
  return `<div class="role k${me}"><button class="rl" data-a="role" aria-expanded="${open}">${ic(INST[me])}<b>${r.role}</b><span>${p.trick && s.t > 1 ? ic('wand-sparkles') : ''}${st}</span><i>${open ? '\u2212' : '+'}</i></button>${ml}${open ? `<div class="rd"><p>${r.perk}</p><p class="${p.trick ? '' : 'used'}"><b>${r.trick}.</b> ${r.trickD}${p.trick ? '' : ' You\u2019ve used it.'}</p><button class="lnk" data-a="pass">See your backstage pass</button></div>` : ''}</div>`;
}

const draft = (id, s) => { const k = 'draft:' + id + ':' + s.t, d = ls.get(k, {}); return { d, save() { ls.set(k, d); } }; };
/* Start tonight's envelope with last night's plan for the money, so it's one tap if nothing's changed */
function carry(id) {
  const s = tour(id), me = seatOf(game(id)); if (!s || s.over || me < 0 || !s.hist.length || s.p[me].solo || GS.active(s).length < 3) return;
  const x = draft(id, s), last = s.hist[s.hist.length - 1].mv[me].s; if (x.d.s || !last) return;
  if (last.k === 'mate' && (s.p[last.m].solo || GS.cosy(s, me, last.m))) return; x.d.s = { ...last }; x.save();
}
function stepsFor(s, me) {
  if (s.p[me].solo) return ['ex'];
  const a = ['vote', 'split', 'stage']; if (GS.active(s).length < 2) a.splice(0, 2); else if (GS.duel(s)) a.shift();
  if (s.t > 1) a.push('back'); if (s.t < 6 && GS.active(s).length > 1) a.push('pledge'); return a;
}
function stepReady(k, d, s, me) {
  const spl = d.s || {};
  return k === 'ex' ? !!d.so : k === 'vote' ? d.v !== undefined : k === 'split' ? !!spl.k && (spl.k !== 'mate' || spl.m !== undefined)
    : k === 'stage' ? !!d.st && (d.st !== 'sab' || d.tg !== undefined) : k === 'back' ? !!d.b && (!['tip', 'follow', 'tell'].includes(d.b) || d.bt !== undefined) && (!d.pw || !s.p[me].r.need || d.pt !== undefined)
    : !!d.pl && (d.pl.k !== 'mate' || d.pl.m !== undefined);
}
function vStep(id, s, me) {
  const { d } = draft(id, s), S = stepsFor(s, me); step = Math.min(step, S.length - 1);
  const k = S[step], p = s.p[me], act = GS.active(s), oth = act.filter(q => q.i !== me).map(q => q.i), ev = s.ev[s.t - 1], N = i => mark(id, i), est = GS.estimate(s), scout = ev.id === 'scout' ? 8 : 0;
  let h = '', b = ''; const q = GS.mission(s, p); quest = q && !q.done && !q.dead ? q : null;
  if (k === 'vote') { h = 'Who should hold the purse?'; b = `<p class="dim">Most votes gets tonight\u2019s takings to divide up. A tie goes to whoever ${s.v > 1 ? 'looks poorest on the leaderboard' : 'has the least cash'}.</p>` + oth.map(i => { const q = s.p[i], B = GS.board(s, me), at = B.findIndex(x => x.i === i), bits = [NTH[at] + ' on ' + money(B[at].w), pledgeTxt(id, q).replace(/^P/, 'p')]; if (q.liar) bits.push('caught lying ' + (q.liar > 1 ? q.liar + ' times' : 'once')); if (p.dirt[i]) bits.push('you hold ' + dirtN(p.dirt[i])); if (GS.rivals(s, me).includes(i)) bits.push('you have a grudge match'); return opt('vote', i, d.v === i, chip(id, i), bits.join(', '), { img: fimg(id, i) }); }).join(''); }
  const before = s.hist.length ? s.hist[s.hist.length - 1].mv[me].s : null;
  if (k === 'split' && GS.duel(s)) {
    const pr = p.pledge, o = N(oth[0]); h = 'Just the two of you now';
    b = `<p class="dim">No vote tonight. You and ${o} each choose in secret. There\u2019s ${money(est[0])} to ${money(est[1])} on the table, plus ${STOPS[s.t - 1].pts} album points${s.v > 2 ? ', which you\u2019ll share evenly' : ''}.${pr && pr.k === 'even' ? ' <b style="color:var(--ink)">You promised an even split.</b>' : ''}</p>`
      + opt('split', 'even', d.s?.k === 'even', 'Share it', 'If you both share, it\u2019s half each.', { i: 'handshake' })
      + opt('split', 'lot', d.s?.k === 'lot', 'Grab it', 'You get 70% if they share, and they get dirt on you. If you both grab, the promoter keeps half of it.', { i: 'hand-coins', bad: 1 });
  } else if (k === 'split') {
    const pr = p.pledge, sh = (x, m) => Math.round(GS.shares(x, me, m ?? oth[0], act)[me] * 100); h = 'If they pick you, what then?';
    b = `<p class="dim">Tonight should take ${money(est[0])} to ${money(est[1])}, plus ${STOPS[s.t - 1].pts} album points${s.v > 2 ? ', which are always shared evenly' : ''}.${pr && pr.k !== 'none' ? ` <b style="color:var(--ink)">You promised ${pr.k === 'even' ? 'an even split' : 'to look after ' + N(pr.m)}.</b>` : ''}${before && d.s && d.s.k === before.k && d.s.m === before.m ? ' Same plan as last night, unless you change it.' : ''}</p>`
      + opt('split', 'even', d.s?.k === 'even', 'Split it evenly', 'Everyone gets the same. Nobody gets dirt.', { i: 'scale' })
      + (act.length > 2 ? opt('split', 'mate', d.s?.k === 'mate', 'Look after a mate', `You and one other get ${sh('mate')}% each. The rest get dirt on you.${s.v > 1 ? ' Do it twice with the same mate and they get dirt on both of you, and Hype drops.' : ''}`, { i: 'handshake' }) + (d.s?.k === 'mate' ? `<div class="sub"><p>Who gets looked after?</p>${who(id, oth, 'splitm', d.s.m)}</div>` : '') : '')
      + opt('split', 'skim', d.s?.k === 'skim', 'Skim a quarter first', 'Then split the rest evenly. It looks fair unless somebody checks the books.', { i: 'piggy-bank', bad: 1 })
      + opt('split', 'lot', d.s?.k === 'lot', 'Take the lot', s.v > 2 ? (s.t === 6 ? 'Well, 70% of it, with the whole country watching. They each get two pieces of dirt on you tonight.' : 'Well, 70% of the cash, in front of everyone. They all get dirt on you.') : 'Well, 70% of it, in front of everyone. They all get dirt on you.', { i: 'hand-coins', bad: 1, fx: ['\u2212' + (ev.id === 'strike' ? 14 : 6) + ' Hype'] });
  }
  if (k === 'stage') {
    const can = GS.canSolo(s, p), deal = GS.dealFor(p, s.hype, s.v); h = 'How will you play tonight?';
    b = opt('stage', 'play', d.st === 'play', 'Play your heart out', `If ${act.length > 3 && ev.id !== 'pool' ? 'three of you' : 'all of you'} do it there\u2019s an encore: ${ev.id === 'celeb' || ev.id === 'dog' ? 10 : 5} more Hype, and 3 album points each.`, { i: 'music', fx: ['+6 Hype'] })
      + opt('stage', 'phone', d.st === 'phone', 'Phone it in', 'Save yourself for the solo deal.', { i: 'headphones', fx: ['+' + (14 + scout) + ' Heat', '\u22123 Hype'] })
      + (oth.length ? opt('stage', 'sab', d.st === 'sab', 'Sabotage someone', `They lose ${money(GS.sabCost(s))}, or double if you hold dirt on them. If they\u2019re guarding their gear, you\u2019re caught and you pay.`, { i: 'bomb', bad: 1, fx: ['+6 Heat', '\u22129 Hype'] }) + (d.st === 'sab' ? `<div class="sub"><p>Whose night are you ruining?</p>${who(id, oth, 'sabt', d.tg)}</div>` : '') : '')
      + opt('stage', 'solo', d.st === 'solo', 'Quit and go solo', can ? `A deal worth about ${money(deal)}, or half if someone else quits tonight too. You lose your ${p.pts} album points.` : s.t < 3 ? 'Possible from night 3, in Glasgow.' : s.t > 5 ? 'Too late. You\u2019re playing Download.' : `You need ${p.r.solo} Heat. You have ${p.heat}.`, { off: !can, i: can ? 'door-open' : 'lock', bad: 1, fx: can ? [money(deal), '\u221217 Hype'] : [] });
  }
  if (k === 'back') {
    h = 'And while nobody\u2019s looking?'; const x = p.r;
    const dl = GS.duel(s), tell = GS.canTell(s, p);
    b = [...(tell ? [['tell', 'Sell a tell-all', 'You\u2019re last, so a publisher wants your story. It reveals one true secret about a bandmate. One deal per tour, and it goes to whoever takes it first.', 0, 'pen-line', ['+' + money(GS.BOOK), 'Their Heat \u22126']]] : []), ['sign', 'Sign autographs', 'It\u2019s the least you can do.', 0, 'pen-line', [ev.id === 'signing' ? '+5 Hype' : '+2 Hype']], ['gear', 'Guard your gear', ev.id === 'swan' ? 'You\u2019d have to get past the swan.' : 'Anyone who sabotages you tonight is caught, named and pays the bill.', ev.id === 'swan', 'shield'], ['studio', 'Cut a demo in secret', p.cash < GS.demoCost(s) ? 'You can\u2019t afford it.' : 'Just you, a desk and a bad idea at 3am.', p.cash < GS.demoCost(s), 'disc-3', ['+10 Heat', '\u2212' + money(GS.demoCost(s))]], ['books', 'Check the books', dl ? 'There\u2019s no purse tonight, so nothing to check.' : ev.id === 'cash' ? 'Not tonight. There are no books, only carrier bags.' : 'If tonight\u2019s purse was skimmed, you all get it back and a fine. If it wasn\u2019t, you\u2019re out £20k.', dl || ev.id === 'cash', 'book-open-check'], ['follow', 'Follow someone', ev.id === 'horse' ? 'You\u2019d have to get past the horse.' : 'Find out everything they did tonight. Only you will know.', ev.id === 'horse', 'footprints'], ['tip', 'Ring the papers', 'Spread something about a bandmate. Nobody knows it was you.', 0, 'newspaper', ['Their Heat \u22128']]]
      .map(([v, t, e, off, i, fx]) => opt('back', v, d.b === v, t, e, { off, i, fx }) + (d.b === v && (v === 'follow' || v === 'tip' || v === 'tell') ? `<div class="sub"><p>Who?</p>${who(id, oth, 'backt', d.bt)}</div>` : '')).join('');;
    b = (p.trick && (oth.length || !x.need) ? `<h3 style="margin:4px 0 10px">Your trick, once per tour</h3>` + opt('trick', 1, d.pw, x.trick, x.trickD, { i: 'wand-sparkles' }) + (d.pw && x.need ? `<div class="sub"><p>On who?</p>${who(id, oth, 'trickt', d.pt)}</div>` : '') : '') + (p.trick ? '<h3 style="margin:22px 0 10px">Then pick one</h3>' : '') + b;  }
  if (k === 'pledge') { h = 'What will you promise them?'; b = `<p class="dim">They\u2019ll read this before tomorrow\u2019s vote. Keep it and the band gains Hype. Break it and everyone gets dirt on you.</p>` + opt('pledge', 'even', d.pl?.k === 'even', 'An even split', 'The crowd-pleaser.', { i: 'scale' }) + (oth.length > 1 ? opt('pledge', 'mate', d.pl?.k === 'mate', 'To look after someone', 'You both take the bigger share.', { i: 'handshake' }) + (d.pl?.k === 'mate' ? `<div class="sub"><p>Who?</p>${who(id, oth, 'pledgem', d.pl.m)}</div>` : '') : '') + opt('pledge', 'none', d.pl?.k === 'none', 'Nothing at all', 'Honest, at least.', { i: 'message-circle' }); }
  if (k === 'ex') { h = 'You\u2019re a solo artist now'; b = `<p class="dim">Your deal was worth ${money(p.deal)}. The band is playing ${STOPS[s.t - 1].v} without you. How will you spend the evening?</p>` + opt('ex', 'chat', d.so === 'chat', 'Do a chat show', 'No harm done.', { i: 'tv', fx: ['+' + money(GS.ex(s).chat)] }) + opt('ex', 'slag', d.so === 'slag', 'Sell your story', s.v > 2 ? 'Less money, but it hurts everyone still in the band.' : 'They had it coming.', { i: 'newspaper', bad: 1, fx: ['+' + money(GS.ex(s).slag), 'Their Hype \u22126'] }) + opt('ex', 'jam', d.so === 'jam', 'Turn up for the last song', s.v > 2 ? 'The best money, but it helps the people you walked out on.' : 'The points are worth more if the band reaches Download in good shape.', { i: 'guitar', fx: s.v > 2 ? ['+' + money(GS.ex(s).jam), 'Their Hype +' + GS.ex(s).jamHype] : ['+6 points', 'Their Hype +7'] }); }
  const bass = s.p[3], tip = k === 'stage' && me === 0 ? (s.v > 2 ? 'An encore earns you £30k and 4 Heat.' : 'An encore earns you 4 Heat.') : k === 'stage' && me === 2 && s.t >= 3 && s.t <= 5 ? 'If anyone else quits tonight, they pay you £50k.' : k === 'split' && me !== 3 && !bass.solo && !GS.duel(s) ? N(3) + ' plays bass, so they always find out about a skim.' : k === 'vote' && me === 3 ? 'You\u2019ll find out if whoever wins this skims it.' : k === 'pledge' && me === 1 ? 'Your album points pay 10% more, so you want plenty of Hype left at Download.' : '';
  if (tip) b = `<p class="tip k${me}">${ic(k === 'split' ? 'glasses' : INST[me])}<span>${tip}</span></p>` + b;
  const last = step === S.length - 1;
  return `<div class="steps" aria-label="Step ${step + 1} of ${S.length}">${S.map((_, i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div><h2 style="margin-bottom:12px">${h}</h2>${b}
  <div class="dock"><div class="row">${step ? '<button class="btn b" data-a="prev">Back</button>' : ''}<button class="btn" data-a="${last ? 'lock' : 'next'}" ${stepReady(k, d, s, me) && !busy ? '' : 'disabled'}>${busy ? 'Sealing\u2026' : last ? 'Seal it, I\u2019m ready' : 'Next'}</button></div></div>`;
}
/* Your secret mission, slid under the door */
function vSlip(id, s, me) {
  const q = GS.mission(s, s.p[me]), first = !ls.get('slip:' + id);
  return `<div class="pad under"><div class="note slip"><img src="img/m-${q.id}.jpg" alt=""><small>Slid under your door. For your eyes only</small><h1>${q.t}</h1><p>${misBlurb(id, q)}</p></div><p class="dim">${first ? 'Don\u2019t tell the others. It\u2019s under your role at the top of the screen if you forget, which you will.' : q.done || q.dead ? 'You can eat the note now.' : `So far: ${misState(q).toLowerCase()}. Don\u2019t tell the others.`}</p></div>
  <div class="dock"><button class="btn" data-a="unslip">${first ? 'Say nothing and get on stage' : 'Hide it again'}</button></div>`;
}
function vGig(id, s, me) {
  const p = s.p[me], ev = s.ev[s.t - 1], mineTurn = s.wait.includes(me);
  const evBox = `<div class="ev${ev.img ? ' pic' : ''}">${ev.img ? `<img src="img/${ev.img}.jpg" alt="">` : ''}<p><b>${ev.t}</b>${ev.d}</p></div>`;
  const place = `<button class="place" data-a="tab" data-v="band"><span>${gap(id, s, me)}</span><span>Standings</span></button>`;
  const cell = (v, icon, l, x = '') => `<div><b>${v}</b><span>${ic(icon)}${l}</span>${x}</div>`;
  const top = `<div class="pad"><div class="mine k${me}">${cell(s.hype, 'megaphone', 'Hype', `<i class="${s.hype <= 25 ? 'lo' : ''}" style="width:${s.hype}%"></i>`)}${cell(money(p.cash), 'coins', 'Cash')}${cell(p.pts, 'disc-3', 'Points')}${cell(p.solo ? 'Solo' : p.heat + '<small>/' + p.r.solo + '</small>', 'flame', p.solo ? 'Night ' + p.solo : 'Heat')}</div>${mineTurn ? '' : place}</div>`;
  let b;
  if (mineTurn) b = `<div class="pad turn">${step === 0 ? evBox : ''}${vStep(id, s, me)}${place}${step === 0 ? readyLine(id, s, me) : ''}</div>`;
  else {
    b = `<div class="pad st gap"><h2>You\u2019re ready</h2>${readyLine(id, s, me)}<div>${s.p.map(q => `<div class="seat">${fimg(id, q.i)}<span>${chip(id, q.i)}<br><span class="dim sm">${q.r.role}</span></span><span class="r ${s.wait.includes(q.i) ? '' : 'dim'}">${q.bot ? 'Bot' : s.wait.includes(q.i) ? 'Not ready' : 'Ready'}</span></div>`).join('')}</div>
    <p class="dim">${clockTxt(id)}. When time runs out, a stand-in plays for anyone who\u2019s missing.</p>
    ${isLocal(id) ? '' : pokeBtn(id)}<button class="btn b" data-a="nudge">Hurry them up in the group chat</button>${bellCard(id)}</div>`;
  }
  return head(id, s, s.t, !mineTurn ? '' : clockTxt(id)) + tabs(id) + top + b;
}
const LABEL = { pressure: 'Bigger venue, tougher crowd', playing: 'Playing hard', coasting: 'Phoning it in', sabotage: 'Sabotage', encore: 'Encore', stunts: 'Stunts', greed: 'Greed', cosy: 'A cosy little arrangement', scandal: 'Scandal', 'good faith': 'A promise kept', autographs: 'Autographs', 'ex-members': 'Ex-members', walkouts: 'Walkouts' };
const ORDER = ['title', 'grudge', 'end', 'solo', 'book', 'bust', 'caught', 'liar', 'tape', 'greed', 'sab', 'stunt', 'law', 'kept', 'vote', 'press', 'tip', 'ex', 'daft'];
const inkName = (id, i) => esc(nameOf(id, i));
function albumArt(id, i, n) { const a = album(jk(id), i, nameOf(id, i)); return `<figure class="album k${i}"><img src="${esc(mugOf(id, i, n))}" alt=""><b>${inkName(id, i)}</b><i>${esc(a.title)}</i><small>Includes \u201c${esc(a.hit)}\u201d</small><u>${esc(a.price)}</u></figure>`; }
const mugshot = (id, i, n, cap) => `<figure class="mug"><div><img src="${esc(mugOf(id, i, n))}" alt=""></div><figcaption><b>${inkName(id, i)}</b>${esc(cap)}<small>Night ${n}, ${STOPS[n - 1].c}</small></figcaption></figure>`;
function photoCall(id, s, H, me) {
  const q = shoot(s, H); if (!q) return ''; const has = shotOf(id, q.i, H.t), mine = q.i === me;
  const art = q.k === 'album' ? albumArt(id, q.i, H.t) : q.k === 'mug' ? mugshot(id, q.i, H.t, q.cap) : has ? `<figure class="snap"><img src="${esc(has)}" alt=""><figcaption>${inkName(id, q.i)}. ${esc(q.cap)}.</figcaption></figure>` : '';
  const ask = mine ? `<div class="ask k${me}"><small>${has ? 'You were told' : 'The photographer wants a word'}</small><p>\u201C${q.ask}\u201D</p>${fileBtn(has ? 'b' : '', 'camera', busy ? 'Developing\u2026' : has ? 'Take it again' : 'Take the selfie', `data-n="${H.t}"`, 'shot')}${has ? '' : `<span>It goes in the paper${isLocal(id) ? '' : ', where the whole band will see it'}. You can skip it.</span>`}</div>` : '';
  const gone = s.p.filter(p => p.solo && p.solo === H.t - 1).map(p => { const m = missing(jk(id), p.i); return `<figure class="poster"><b>Missing</b><img src="${esc(mugOf(id, p.i, p.solo))}" alt=""><strong>${inkName(id, p.i)}</strong><p>Last seen ${m.last}. Reward: ${m.reward}.</p></figure>`; }).join('');
  return ask + art + gone;
}
function backPage(id, H) {
  const P = paper(jk(id), H); return `<div class="rag"><section><h3>The review</h3><p>${P.stars}</p></section><section><h3>Letters</h3><p>\u201c${P.letter[0]}\u201d<br><b>${P.letter[1]}</b></p></section><section><h3>Your stars, drummers</h3><p>${P.scope}</p></section><section class="ads"><h3>Small ads</h3>${P.ads.map(a => `<p>${a}</p>`).join('')}</section><p class="foot">${P.foot}</p></div>`;
}
function vPress(id, s, n, me) {
  const H = s.hist[n - 1], st = STOPS[n - 1], act = s.p.filter(p => !p.solo || p.solo >= n), notes = me >= 0 ? H.notes[me] : [], last = n === s.hist.length;
  const crowd = act.length > 1 ? `${H.plays} of ${act.length} played hard${H.phones ? `, and ${H.phones} phoned it in` : ''}.` : '';
  return `<div class="mast"><div class="row sp"><span>Night ${n}, ${st.c}</span><span class="row">45p${noise()}</span></div><h2>Feedback</h2></div>
  <article class="sheet"><h1>${tell(id, H.head)}</h1><img class="big" src="img/${H.img}.jpg" alt=""><ul>${H.news.slice().sort((a, b) => ORDER.indexOf(a.k) - ORDER.indexOf(b.k)).map(x => `<li>${tell(id, x.x)}</li>`).join('')}${crowd ? `<li>${crowd}${H.encore ? ' There was an encore.' : ''}</li>` : ''}</ul>
  ${photoCall(id, s, H, me)}
  ${H.two ? `<h3>${{ share: 'They both shared', grab: mark(id, H.lead) + ' grabbed it', both: 'They both grabbed it' }[H.two]}</h3><p class="dim sm">With two of you left there\u2019s no vote. The takings came to ${money(H.gate)}${H.two === 'both' ? ' after the promoter helped themselves to half' : ''}.</p>` : act.length > 1 ? `<h3>${mark(id, H.lead)} held the purse</h3><p class="dim sm">${act.map(p => esc(nameOf(id, p.i)) + ' ' + H.votes[p.i]).join(', ')} in the vote${H.tie ? '. It was a tie, so it went to whoever had the least cash' : ''}. The takings were declared at ${money(H.gate)}. The promoter had expected ${money(H.est[0])} to ${money(H.est[1])}.</p>` : ''}
  <div class="pay" style="margin-top:10px">${act.map(p => `<span>${chip(id, p.i)}${p.i === me ? ' you' : ''}${H.mv[p.i].st === 'solo' ? '<span class="tag">Quit</span>' : ''}</span><b>${money(H.pay[p.i])}</b><b>${H.pt[p.i]} ${H.pt[p.i] === 1 ? 'point' : 'points'}</b>`).join('')}</div>
  <h3>If the tour ended tonight</h3>${standings(id, s, n, me)}
  <h3>Hype went from ${H.hype0} to ${H.hype}</h3><div class="dl">${Object.entries(H.parts).filter(x => x[1]).map(([k, v]) => `<span>${LABEL[k] || esc(k)}</span><b>${v > 0 ? '+' : '\u2212'}${Math.abs(v)}</b>`).join('')}</div>
  ${notes.length ? `<div class="note"><small>For your eyes only</small>${notes.map(x => `<p>${tell(id, x)}</p>`).join('')}</div>` : ''}${backPage(id, H)}</article>
  <div class="dock"><button class="btn" data-a="read" data-v="${n}">${!last ? 'Next front page' : s.over ? 'How it all ended' : 'On to ' + STOPS[n].c}</button></div>`;
}

/* ----- the van ----- */
function quips(id, s) {
  const out = []; if (!s) return out;
  s.hist.forEach(H => {
    const r = GS.rng(jk(id) + ':q' + H.t), at = turnStart(id, H.t + 1), bots = s.p.filter(p => p.bot && (!p.solo || p.solo > H.t)), lead = nameOf(id, H.lead), say = (i, x) => out.push({ f: i, to: -1, x, t: at + 1 + out.length });
    if (!bots.length) return; const q = bots[Math.floor(r() * bots.length)], o = a => a[Math.floor(r() * a.length)];
    const odd = bots[H.t % bots.length]; say(odd.i, quirk(jk(id), odd.i, H.t));
    const has = k => H.news.find(n => n.k === k);
    if (has('caught') && has('caught').who !== q.i) say(q.i, o(['Really, ' + nameOf(id, has('caught').who) + '? Really?', 'I\u2019m sleeping with my bass from now on.']));
    else if (has('liar') && H.lead !== q.i) say(q.i, o(['You looked me in the eye, ' + lead + '.', 'I\u2019m keeping a list, ' + lead + '.', lead + ', you can sit at the back.']));
    else if (H.busted && H.lead !== q.i) say(q.i, 'I knew those numbers were wrong.');
    else if (H.kind === 'lot' && H.lead !== q.i) say(q.i, o(['Enjoy the money, ' + lead + '. Enjoy walking home, too.', '70%? For what?']));
    else if (has('sab')) say(q.i, has('sab').who === q.i ? 'When I find out who did that, I\u2019m telling your mum.' : o(['Wasn\u2019t me.', 'Before anyone asks, I was at the bar.', 'Everyone in this van is acting very casual.', 'Why has someone got pliers in their washbag?', 'I\u2019m not saying who. I\u2019m just looking at them.']));
    else if (H.quit.length) say(q.i, o(['Good riddance.', 'More room in the van.', 'So who\u2019s doing the high bits now?']));
    else if (H.encore) say(q.i, o(['That was a proper gig.', 'Best one yet. Shame I hate you all.', 'See? We\u2019re good when we try.', 'I nearly smiled at one of you.', 'My ears are ringing and I\u2019m not answering.']));
    else if (H.plays < 2) say(q.i, o(['Did any of you plug in?', 'Embarrassing.', 'I saw a man doing a crossword. In the front row.', 'The bouncer asked for a refund.']));
    else say(q.i, o(['Who\u2019s got the good charger?', 'Is anyone going to talk about the takings?', 'Whose turn is it to drive?', 'Something in this van is off, and it might be the milk.', 'Can we stop? I\u2019ve needed a wee since Camden.']));
  });
  return out;
}
function msgs(id) {
  const g = game(id), me = seatOf(g), out = quips(id, tour(id));
  const said = isLocal(id) ? (chats[id]?.['s' + me]?.m || []).map(m => ({ ...m, f: me })) : g.chat || [], s = tour(id);
  said.forEach(m => {
    out.push(m); if (m.to !== -1 || !s) return;
    /* A bot usually answers. It never helps. */
    const bots = s.p.filter(p => p.bot && !p.solo), r = GS.rng(jk(id) + ':r' + m.t); if (!bots.length || r() > (isLocal(id) ? .85 : .3)) return;
    const b = bots[Math.floor(r() * bots.length)]; out.push({ f: b.i, to: -1, x: quirk(jk(id) + 'r', b.i, Math.floor(r() * 7)), t: m.t + 1 });
  });
  return out.sort((a, b) => a.t - b.t);
}
let to = -1;
const when = t => { const d = new Date(t), n = new Date(); return d.toDateString() === n.toDateString() ? d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' }); };
const msgList = id => { const me = seatOf(game(id)), m = msgs(id); return m.length ? m.map(x => `<div class="m k${x.f} ${x.f === me ? 'me' : ''} ${x.to >= 0 ? 'pv' : ''}"><b>${ic(INST[x.f])}${esc(nameOf(id, x.f))} <small>${x.to >= 0 ? 'to ' + (x.to === me ? 'you' : esc(nameOf(id, x.to))) + ' only, ' : ''}${esc(when(x.t))}</small></b>${esc(x.x)}</div>`).join('') : '<p class="dim">Nobody\u2019s said anything. Make a promise. Start a rumour.</p>'; };
function vVan(id, s, me) {
  const humans = s.p.filter(p => !p.bot && p.i !== me).map(p => p.i); if (to >= 0 && !humans.includes(to)) to = -1;
  return head(id, s, s.t) + tabs(id) + `<div class="pad" id="msgs">${msgList(id)}</div>
  <form class="dock" id="say">${humans.length ? `<div class="to">${[-1, ...humans].map(i => `<button type="button" data-a="to" data-v="${i}" aria-pressed="${to === i}">${i < 0 ? 'Everyone' : esc(nameOf(id, i)) + ' only'}</button>`).join('')}</div>` : ''}<div class="row"><input type="text" class="g" id="say-x" maxlength="240" autocomplete="off" aria-label="Message" placeholder="${humans.length ? 'Say something' : 'Talk to the bots. They won\u2019t help'}" value="${esc(ls.get('say:' + id, ''))}"><button class="btn" style="width:auto">Send</button></div></form>`;
}
function vBand(id, s, me) {
  const my = s.p[me], B = GS.board(s, me), top = Math.max(1, B[0].w);
  return head(id, s, s.t) + tabs(id) + `<div class="pad"><h2 style="margin:22px 0 6px">Who\u2019s winning</h2><p class="dim sm" style="margin-bottom:14px">What you\u2019d each be worth if the tour ended now. It only counts what\u2019s public. Skimmed money and secret spending don\u2019t show up.</p>${B.map((x, k) => {
    const p = s.p[x.i], mine = p.i === me, cash = mine ? p.cash : p.cash - p.off, pv = Math.round(p.pts * GS.ptValue(s.hype, p)), dn = GS.dirtOn(s, p.i);
    return `<div class="rank k${p.i}"><div class="row"><span class="pos">${k + 1}</span>${fimg(id, p.i)}<span class="g"><h3>${chip(id, p.i)}</h3><span class="dim sm">${p.r.role}${mine ? ', you' : p.bot ? ', a bot' : ''}${p.solo ? ', solo since night ' + p.solo : ''}</span></span><h3>${money(x.w)}</h3></div><div class="track"><b style="width:${Math.max(0, x.w) / top * 100}%"></b></div>
    <p class="sm" style="margin-top:7px">${money(cash)} cash, plus ${money(pv)} from ${p.pts} album ${p.pts === 1 ? 'point' : 'points'}${dn ? `, less ${money(dn * GS.DIRT)} for ${dirtN(dn)}` : ''}.${mine && p.off ? ` <b>The others think you\u2019re worth ${money(x.w - p.off)}.</b>` : ''}</p>
    <div class="facts">${s.old?.champ === p.i ? '<span>Holds the Golden Plunger</span><b></b>' : ''}${!mine && GS.rivals(s, me).includes(p.i) ? `<span>Your grudge match</span><b>${money(GS.STAKE)}</b>` : ''}${p.solo ? '' : `<span>Heat</span><b>${mine ? p.heat + ' of ' + p.r.solo : mood(p)}</b><span>${pledgeTxt(id, p)}</span><b></b>`}${p.trick && !p.solo ? `<span>Trick: ${p.r.trick.toLowerCase()}</span><b>Unused</b>` : ''}${p.liar ? `<span>Promises broken</span><b>${p.liar}</b>` : ''}${mine ? '' : `${my.dirt[p.i] ? `<span>Dirt you hold on them</span><b>${my.dirt[p.i]}</b>` : ''}${p.dirt[me] ? `<span>Dirt they hold on you</span><b>${p.dirt[me]}</b>` : ''}`}</div></div>`; }).join('')}
  ${oldCard(id, s.old)}
  ${s.hist.length ? `<h2 style="margin:20px 0 8px">Back issues</h2><div class="who">${s.hist.map(H => `<button data-a="issue" data-v="${H.t}" style="padding:0 14px">Night ${H.t}</button>`).join('')}</div>` : ''}
  <button class="btn b" style="margin-top:24px" data-a="pass">${ic('ticket')}Your backstage pass</button>${!isLocal(id) ? '' : `<button class="lnk" data-a="scrap">${armed === 'scrap' ? 'Tap again to scrap this tour' : 'Scrap this tour'}</button>`}</div>`;
}

/* ----- the end ----- */
function secrets(id, s, H) {
  const N = i => mark(id, i), out = [];
  H.mv.forEach((m, i) => {
    const p = s.p[i]; if (m.so || (p.solo && p.solo < H.t)) return; const x = [];
    if (m.st === 'sab') x.push('sabotaged ' + N(m.tg)); if (m.st === 'phone') x.push('phoned it in'); if (m.st === 'solo') x.push('quit');
    if (i === H.lead && H.skim) x.push('skimmed ' + money(H.skim) + (H.busted ? ' and got caught' : ' and got away with it'));
    if (m.b === 'studio') x.push('cut a secret demo'); if (m.b === 'tell') x.push('sold a tell-all about ' + N(m.bt)); if (H.two === 'both') x.push('tried to grab the money'); if (m.b === 'tip') x.push('rang the papers about ' + N(m.bt)); if (m.b === 'follow') x.push('followed ' + N(m.bt)); if (m.b === 'books' && i !== H.lead) x.push('checked the books');
    if (m.pw && p.r.id === 'engine') x.push('cut ' + N(m.pt) + '\u2019s click track'); if (m.pw && p.r.id === 'fixer') x.push('leaked the ' + N(m.pt) + ' tape');
    if (i !== H.lead && m.s && (m.s.k === 'lot' || m.s.k === 'skim') && H.votes.some(Boolean)) x.push(m.s.k === 'lot' ? 'would have taken the lot' : 'would have skimmed it');
    if (x.length) out.push(`<li>${N(i)} ${x.length > 1 ? x.slice(0, -1).join(', ') + ' and ' + x[x.length - 1] : x[0]}.</li>`);
  });
  return out.join('') || '<li>Nobody did anything wrong. Suspicious.</li>';
}
function vEnd(id, s, me) {
  const g = game(id), O = oldEnd(id, s, GS.table(s)[0].i), WH = where(jk(id), s, GS.table(s)), T = GS.table(s), w = T[0], wp = s.p[w.i], max = Math.max(1, w.w), N = i => chip(id, i);
  const img = s.collapsed ? 'amp' : wp.solo ? 'car' : 'drums', cnt = f => s.p.map(p => ({ i: p.i, n: f(p) })).sort((a, b) => b.n - a.n)[0];
  const aw = []; const snake = cnt(p => p.sabs + s.hist.filter(H => H.mv[p.i].pw && p.i > 1).length), liar = cnt(p => p.liar), skim = cnt(p => s.hist.reduce((n, H) => n + (H.lead === p.i && !H.busted ? H.skim : 0), 0)), grass = cnt(p => s.hist.filter(H => H.mv[p.i].b === 'tip').length), hard = cnt(p => s.hist.filter(H => H.mv[p.i].st === 'play').length);
  if (snake.n) aw.push(['The snake', N(snake.i), snake.n + (snake.n > 1 ? ' acts' : ' act') + ' of sabotage']); if (liar.n) aw.push(['The liar', N(liar.i), 'caught breaking ' + liar.n + (liar.n > 1 ? ' promises' : ' promise')]);
  if (skim.n) aw.push(['The accountant', N(skim.i), 'quietly skimmed ' + money(skim.n)]); if (grass.n) aw.push(['A source close to the band', N(grass.i), 'rang the papers ' + (grass.n > 1 ? grass.n + ' times' : 'once')]); if (hard.n) aw.push(['The professional', N(hard.i), 'played hard on ' + hard.n + (hard.n > 1 ? ' nights' : ' night')]);
  return `<header class="hero gig" style="min-height:360px"><img src="img/${img}.jpg" alt="" style="object-position:${img === 'amp' ? '33%' : '50%'} 100%"><div class="bar"><button data-a="home">All tours</button>${noise()}</div><p>${s.collapsed ? 'The tour died in ' + STOPS[s.collapsed - 1].c : s.empty ? 'The band ran out of members' : 'Download Festival, June 2004'}</p><h1 style="font-size:clamp(44px,14vw,76px)">${esc(nameOf(id, w.i))} wins</h1><p>${w.i === me ? 'That\u2019s you. ' : ''}${wp.solo ? 'Quit on night ' + wp.solo + ' and never looked back.' : s.collapsed ? 'The least broke person in a broken band.' : 'Stayed to the end and still came out on top.'}</p></header>
  <div class="pad">${regroup(id) ? `<div class="ev" style="margin:18px 0"><b>The band\u2019s getting back together</b>${isBack(id) ? 'You\u2019re in. Off you go.' : 'There\u2019s a place for you, if you\u2019re quick.'}</div>` : ''}${O.top}<div>${T.map((x, n) => { const p = s.p[x.i], dn = GS.dirtOn(s, x.i), pv = s.collapsed ? 0 : Math.round(p.pts * GS.ptValue(s.hype, p)); return `<div class="rank k${x.i}"><div class="row">${fimg(id, x.i)}<h3 class="g">${N(x.i)}</h3><h3>${money(x.w)}</h3></div><div class="track"><b style="width:${Math.max(0, x.w) / max * 100}%"></b></div><p class="dim sm" style="margin-top:6px">${money(p.cash)} cash${p.solo ? ', including a solo deal of ' + money(p.deal) : ''}${p.off > 0 ? ', including ' + money(p.off) + ' nobody knew about' : ''}${pv ? ', plus ' + money(pv) + ' from ' + p.pts + ' album points' : ''}${p.bonus ? ', plus ' + money(p.bonus) + ' for a secret mission' : ''}${p.bet ? (p.bet > 0 ? ', plus ' : ', less ') + money(Math.abs(p.bet)) + (p.bet > 0 ? ' won' : ' lost') + ' in grudge matches' : ''}${dn ? ', less ' + money(dn * GS.DIRT) + ' to hush up ' + dirtN(dn) : ''}.</p></div>`; }).join('')}</div>
  <h2 class="gap" style="margin-bottom:6px">Where are they now?</h2>${WH.map(x => `<div class="seat">${fimg(id, x.i)}<span>${N(x.i)}<br>${x.x[0].toUpperCase() + x.x.slice(1)}</span></div>`).join('')}
  ${s.p.some(p => p.solo) ? `<h2 class="gap" style="margin-bottom:12px">In the bargain bin</h2><div class="bin">${s.p.filter(p => p.solo).map(p => albumArt(id, p.i, p.solo)).join('')}</div>` : ''}
  ${O.done}
  ${wp.mis ? `<h2 class="gap" style="margin-bottom:6px">Secret missions</h2><p class="dim">Everyone had one. Nobody was supposed to mention it.</p>${s.p.map(p => { const q = GS.mission(s, p); return `<div class="mis"><img src="img/m-${q.id}.jpg" alt="" loading="lazy"><div class="seat">${fimg(id, p.i)}<span>${N(p.i)}<br><b>${q.t}.</b> ${tell(id, q.d)}<br><span class="dim sm">The note said it was from \u201C${tell(id, q.from)}\u201D.</span></span><span class="r ${q.done ? '' : 'dim'}">${q.done ? '+' + money(q.pay) : q.need > 1 ? q.n + ' of ' + q.need : 'Failed'}</span></div></div>`; }).join('')}` : ''}
  <h2 class="gap" style="margin-bottom:6px">For the record</h2>${aw.map(a => `<div class="seat"><span><b>${a[0]}</b><br><span class="dim sm">${a[2]}</span></span><span class="r">${a[1]}</span></div>`).join('')}
  <h2 class="gap" style="margin-bottom:6px">What really happened</h2><p class="dim" style="margin-bottom:12px">Every secret from the tour, unsealed.</p>${s.hist.map(H => `<details${H.t === s.hist.length ? ' open' : ''}><summary>Night ${H.t}, ${STOPS[H.t - 1].c}</summary><ul>${secrets(id, s, H)}</ul></details>`).join('')}
  ${O.next}
  <button class="btn b gap" data-a="copyend">Share the result</button></div>
  <div class="dock"><button class="btn" data-a="again">${busy ? 'Ringing round\u2026' : isLocal(id) ? 'Tour again' : isBack(id) ? 'To the new tour' : regroup(id) ? 'Get back in the van' : 'Get the band back together'}</button></div>`;
}
const vRules = (v, v2 = v > 1) => `<div class="pad st" style="padding-top:12px"><div class="row sp"><button class="lnk" data-a="unrules">Back to the tour</button>${noise()}</div><h1 style="font-size:44px">The rules</h1>
<h2>Winning</h2><p>The richest person wins. You\u2019re worth your cash, plus your album points, minus ${money(GS.DIRT)} for every piece of dirt your bandmates still hold on you.</p>
<h2>Hype</h2><p>Everyone shares it. It sets how much each gig takes and what album points are worth at the end. Every venue is a tougher crowd, so it falls unless people play hard. At zero the tour is cancelled, album points are worthless and everyone still in the band owes £60k.</p>
<h2>Heat</h2><p>How much the press wants you, and only you. With enough of it you can quit on nights 3, 4 or 5. If two of you quit on the same night, both deals are halved. You see your own number, but only a rough idea of everyone else\u2019s.</p>
<h2>The purse</h2><p>Everyone votes and everyone seals a plan for the money. Only the winner\u2019s plan happens.${v > 2 ? ' The plan covers the cash. Album points are always shared evenly. On the last night, taking the lot gives everyone two pieces of dirt on you instead of one.' : ''} </p>
<h2>The leaderboard</h2><p>It shows what everyone would be worth if the tour ended now, going by what\u2019s public. Skimmed money and secret spending stay hidden until the end, so first place might not be first. If the takings look low, ask yourself why.</p>
<h2>Dirt</h2><p>You get dirt on a bandmate who short-changes you, breaks a promise or gets caught. Use it to double a sabotage, or keep it and they pay at the end.</p>
${v2 ? `<h2>Pacts</h2><p>Cutting a mate in once is business. If the same two of you do it again, the others get dirt on both of you and Hype drops 4, then 8, then 12. Break a promise to do it and your mate gets dirt on them the first time too.</p><h2>Down to two</h2><p>If only two of you are left, there\u2019s no vote. You each secretly share or grab. Share and share is half each. Grab beats share, 70 to 30. If you both grab, the promoter keeps half.</p><h2>Last place</h2><p>From night 5, whoever\u2019s last on the leaderboard can sell a tell-all for ${money(GS.BOOK)}. It exposes a bandmate\u2019s hidden money or an old betrayal. There\u2019s one deal per tour.</p>` : ''}
${v > 3 ? '<h2>Daft nights</h2><p>Every other night, something ridiculous happens. Some of it changes the rules for that night only. The blue box at the top of your turn always says how.</p>' : ''}${v > 4 ? '<h2>Secret missions</h2><p>Everyone gets one, and nobody else can see yours. It\u2019s always under your role at the top of the screen, and the button that does it is marked. Finish it and the money\u2019s added when the tour ends, even if the tour\u2019s cancelled. Go solo first and you can\u2019t finish it. Everyone\u2019s mission comes out at the end, so expect a conversation.</p>' : ''}${v > 5 ? `<h2>Grudges</h2><p>When the same people tour again, the band remembers. Whoever did you the most harm last time is your grudge match. When the tour ends, the richer of the two takes ${money(GS.STAKE)} off the other, based on totals before any grudge matches are paid. Last time\u2019s winner brings the Golden Plunger and has to defend it. It\u2019s worth nothing, and everybody wants it.</p>` : ''}<h2>The four of you</h2>${ROLES.map((_, i) => GS.roleOf(i, v)).map((r, i) => `<div class="band row"><span class="face k${i}"><img src="img/p${i}.jpg" alt=""></span><span class="sm"><b style="font-size:17px">${r.role}</b><br>${r.perk}<br><b>${r.trick}:</b> ${r.trickD}</span></div>`).join('')}</div>`;

/* ---------- drawing ---------- */
let bells = false, slip = false, lastKey = '', issue = 0, rules = false, lastHTML = '';
function view() {
  if (bells) return ['bells', vBells()];
  if (page === 'form' && form && (!form.join || game(form.join))) return ['form' + (form.join || ''), vForm()];
  const g = (page === 'game' || page === 'pass') && game(gid);
  if (!g && page === 'game' && ID.test(gid || '')) return ['load', lost[gid] ? '<div class="pad st" style="padding-top:30vh"><h1>That band has split up</h1><p>Or the link\u2019s wrong. Musical differences, either way.</p><button class="btn" data-a="home">Back to the start</button></div>' : '<div class="pad" style="padding-top:40vh"><p>Finding the van\u2026</p></div>'];
  if (!g) return ['home', vHome()];
  if (page === 'pass' && seatOf(g) >= 0) return ['pass' + seatOf(g), vPass(gid)];
  if (!g.start) return ['lobby', vLobby(gid)];
  if (seatOf(g) < 0) return ['watch', `<header class="hero gig"><img src="img/bus.jpg" alt=""><div class="bar"><button data-a="home">All tours</button>${noise()}</div><h1>${esc(g.band)}</h1><p>They\u2019ve left without you</p></header><div class="pad st"><p>This tour is already under way and there\u2019s no room in the van. Start your own band. It\u2019ll show them.</p></div>`];
  const s = tour(gid), me = seatOf(g), seen = ls.get('seen:' + gid, 0);
  if (rules) return ['rules', vRules(tour(gid).v)];
  if (issue && issue <= s.hist.length) return ['issue' + issue, vPress(gid, s, issue, me)];
  if (me >= 0 && seen < s.hist.length) return ['press' + (seen + 1), vPress(gid, s, seen + 1, me)];
  if (s.over) return ['end', vEnd(gid, s, me)];
  /* On night 1 the mission note comes first, once. After that it's a tap away */
  if (me >= 0 && GS.mission(s, s.p[me]) && (slip || (s.t === 1 && s.wait.includes(me) && !ls.get('slip:' + gid)))) return ['slip', vSlip(gid, s, me)];
  if (tab === 'van') { ls.set('chat:' + gid, Date.now()); return ['van' + s.t, vVan(gid, s, me)]; }
  if (tab === 'band') return ['band', vBand(gid, s, me)];
  return ['gig' + s.t + ':' + (s.wait.includes(me) ? step : 'w'), vGig(gid, s, me)];
}
/* The tune for each screen. In the evening it depends on the night, and once you've played it's back to waiting in the van */
function tuneFor(k) {
  if (k === 'home' || k.startsWith('form')) return 'title';
  if (k === 'lobby' || k.startsWith('pass')) return 'van';
  if (/^(press|issue)/.test(k)) return 'press';
  if (!/^(end|slip|van|band|gig)/.test(k)) return '';
  const s = tour(gid), me = seatOf(game(gid));
  if (k === 'end') return GS.table(s)[0].i === me ? 'win' : 'flop';
  return !s.wait.includes(me) ? 'van' : s.t < 4 ? 'gig' : 'late';
}
function draw() {
  const [k0, html] = view(), key = page + gid + k0; music.suits(tuneFor(k0));
  if (html === lastHTML) return;
  const y = key === lastKey ? scrollY : 0, a = document.activeElement?.dataset, foc = a?.a ? `[data-a="${a.a}"][data-v="${a.v}"]` : '';
  lastHTML = html; app.innerHTML = html; document.body.style.background = '';
  if (k0.startsWith('van') && key !== lastKey) scrollTo(0, document.body.scrollHeight); else scrollTo(0, y);
  /* From the second question on, start at the question, not back at the venue */
  const q = key !== lastKey && /^gig\d+:[1-9]/.test(k0) && $('.steps'); if (q) scrollTo(0, q.getBoundingClientRect().top + scrollY - 14 - ($('.role')?.offsetHeight || 0));
  if (foc && key === lastKey) try { app.querySelector(foc)?.focus({ preventScroll: true }); } catch {}
  lastKey = key;
}
/* New data from other players. Never disturbs something being typed. */
function fresh() {
  const el = document.activeElement, typing = el?.matches?.('input[type=text]');
  if (page === 'form' && form) { if (typing || !form.join) return; }
  if (page === 'game' && tab === 'van' && $('#msgs')) {
    const s = game(gid)?.start && tour(gid);
    if (s && lastKey.endsWith('van' + s.t) && !(ls.get('seen:' + gid, 0) < s.hist.length)) { const h = msgList(gid); if ($('#msgs').innerHTML !== h) { $('#msgs').innerHTML = h; scrollTo(0, document.body.scrollHeight); } ls.set('chat:' + gid, Date.now()); return; }
    if (typing) return;
  }
  draw();
}
const go = (p, id) => {
  bells = slip = roleOpen = false;
  page = p; gid = id ?? gid; step = 0; issue = 0; rules = false; armed = ''; tab = 'gig';
  try { history.replaceState(null, '', p !== 'home' && !isLocal(gid) ? '#' + gid : location.pathname); } catch {}
  if (p === 'home') { hang(); refresh(); } else if (!isLocal(gid)) { if (!games[gid]) look(gid).then(draw, e => toast(e.say)); live(gid); }
  draw();
};

/* ---------- actions ---------- */
async function safely(f) { if (busy) return; busy = true; draw(); try { await f(); } catch (e) { console.warn(e); toast(e?.say || 'That didn\u2019t work. Try again.'); } finally { busy = false; draw(); } }
const newForm = x => ({ name: ls.get('name', ''), band: 'The Velvet Receipts', clock: 24, ...x });
/* Coming back through the invitation? Use the same key as last time, so the band knows who you are */
async function sameKey(n) { await Promise.allSettled(Object.keys(keys).filter(k => ID.test(k) && !games[k]).map(look)); const was = Object.keys(games).find(k => games[k]?.next === n); if (was) keys[n] = keys[was]; }
const makeId = () => Array.from({ length: 6 }, () => 'abcdefghjkmnpqrstuvwxyz'[Math.floor(Math.random() * 23)]).join('');
const copy = async (x, ok) => { try { await navigator.clipboard.writeText(x); toast(ok); } catch { toast('Your phone wouldn\u2019t let us copy that.'); } };
const linkTo = id => '\n' + LINK + (isLocal(id) ? '' : '#' + id);
/* The phone's own share sheet where there is one, otherwise the clipboard */
const share = async (x, ok) => { if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { return await navigator.share({ text: x }); } catch (e) { if (e?.name === 'AbortError') return; } } copy(x, ok); };
const A = {
  home() { form = null; go('home'); },
  music() { ls.set('music', !music.on); music.turn(!music.on); draw(); },
  open(v) { go('game', v); },
  new() { form = newForm({}); page = 'form'; draw(); },
  practice() { form = newForm({ local: true }); page = 'form'; draw(); },
  join(v) { form = newForm({ join: v }); page = 'form'; draw(); },
  clock(v) { form.clock = +v; keep(); draw(); },
  go() {
    keep(); const f = form; if (!f.name.trim()) return toast('What do they call you?'); 
    const name = f.name.trim().slice(0, 14), who = { u: uid, n: name }; ls.set('name', name);
    const deal = free => free[Math.floor(Math.random() * free.length)];
    if (f.local) { const seat = deal([0, 1, 2, 3]); games[LOCAL] = { band: f.band.trim() || 'The Velvet Receipts', host: uid, at: Date.now(), clock: 24, seed: makeId() + Date.now(), seats: { [seat]: who }, v: 6, past: f.past, start: Date.now() }; moves[LOCAL] = {}; chats[LOCAL] = {}; delete cache[LOCAL]; ls.set('seen:' + LOCAL, 0); ls.set('slip:' + LOCAL, 0); ls.set('chat:' + LOCAL, Date.now()); for (let t = 1; t < 7; t++) ls.set('draft:' + LOCAL + ':' + t, {}); saveLocal(); form = null; dealt = true; return go('pass', LOCAL); }
    safely(async () => {
      if (f.join) { await sameKey(f.join); const v = await api(f.join, 'join', { name }); keepKey(f.join); gid = f.join; take(gid, v); }
      else { const v = await api('', '', { name, band: f.band, clock: f.clock }); keys[v.id] = keys.new; delete keys.new; ls.set('keys', keys); gid = v.id; take(gid, v); }
      live(gid); quietly(); ls.set('chat:' + gid, Date.now());
      form = null; page = 'pass'; dealt = true;
      try { history.replaceState(null, '', '#' + gid); } catch {}
    });
  },
  pass() { dealt = false; page = 'pass'; draw(); }, enter() { page = 'game'; draw(); },
  redeal() { const g = game(gid), i = seatOf(g), o = [0, 1, 2, 3].filter(x => x !== i), n = o[Math.floor(Math.random() * 3)]; games[LOCAL] = { ...g, seats: { [n]: g.seats[i] } }; delete cache[LOCAL]; ls.set('draft:' + LOCAL + ':1', {}); saveLocal(); dealt = true; draw(); },
  noface() { const id = gid, me = seatOf(game(id)); if (isLocal(id)) { const x = { ...games[id].seats[me] }; delete x.p; games[id] = { ...games[id], seats: { [me]: x } }; saveLocal(); return draw(); } safely(() => send('noface')); },
  ready() { const g = game(gid); safely(() => send('ready', { on: !g.seats[g.me].rdy })); },
  fill() { safely(() => send('fill', { on: !game(gid).fill })); },
  start() { safely(() => send('start')); },
  scrap() { if (armed !== 'scrap') { armed = 'scrap'; return draw(); } armed = ''; if (isLocal(gid)) { delete games[LOCAL]; ls.set('local', null); return go('home'); } const id = gid; safely(async () => { await api(id, 'scrap'); forget(id); go('home'); }); },
  role() { roleOpen = !roleOpen; draw(); },
  slip() { roleOpen = false; slip = true; draw(); }, unslip() { slip = false; ls.set('slip:' + gid, 1); draw(); },
  tab(v) { roleOpen = false; tab = v; armed = ''; draw(); }, rules() { rules = true; draw(); }, unrules() { rules = false; draw(); }, issue(v) { issue = +v; draw(); },
  read(v) { if (issue) { issue = 0; return draw(); } ls.set('seen:' + gid, +v); step = 0; carry(gid); tab = 'gig'; draw(); },
  next() { roleOpen = false; step++; draw(); }, prev() { roleOpen = false; step--; draw(); },
  to(v) { to = +v; const x = $('#say-x').value; ls.set('say:' + gid, x); draw(); },
  lock() {
    const id = gid, s = tour(id), me = seatOf(game(id)), { d } = draft(id, s), t = s.t;
    if (!s.wait.includes(me)) return toast('This night has already happened.');
    const m = GS.tidy(s, me, d);
    if (isLocal(id)) { put(id, 'moves/t' + t + '-s' + me, { at: Date.now(), m }); step = 0; return draw(); }
    safely(async () => { await send('move', { t, m }); step = 0; });
  },
  bells() { bells = true; pack(); draw(); scrollTo(0, 0); }, unbells() { bells = false; draw(); },
  bellon() {
    const ask = Notification.requestPermission(); // must be asked for right on the tap
    safely(async () => { const r = await ask; if (r !== 'granted') throw { say: 'No notifications, then. You can change your mind here.' }; await enrol(true); if (!online().length) toast('They\u2019re on. Now go and join a band.'); else toast('You\u2019re on the list.'); });
  },
  belltest() { safely(async () => { if (!online().length) throw { say: 'Join a band first, then we\u2019ll have something to shout about.' }; await enrol(true); toast('Sent. Give it a few seconds.'); }); },
  belloff() { safely(async () => { const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (s) { const sub = subOf(s); await Promise.allSettled(online().map(id => api(id, 'bell', { sub, off: 1 }))); await s.unsubscribe(); } ls.set('bell', null); ls.set('belled', {}); }); },
  poke() { const n = people(gid, pokeable(gid)); safely(async () => { await send('poke'); toast(n + ' will have felt that.'); }); },
  paste() { const x = $('#f-paste').value, m = x.match(/#([a-z]{8})(\.[0-9a-f]{32})?/); if (!m) return toast('That doesn\u2019t look like one of our links.'); unpack(x); go('game', m[1]); quietly(); },
  nudge() { const s = tour(gid); share(`${s.wait.map(i => nameOf(gid, i)).join(' and ')}, the van\u2019s running. ${STOPS[s.t - 1].v} is waiting on you.${linkTo(gid)}`, 'Copied. Paste it in the group chat.'); },
  copykey() { copy(LINK + '#' + gid + '.' + keyFor(gid), 'Copied. Don\u2019t send it to anyone. Whoever has it is you.'); },
  copyinvite() { const g = game(gid); share(`Join my band. ${g.band} are playing six nights, from Camden to Download \u201904. One turn a day, and one of us is going to ruin it for everyone else. It\u2019s called Going Solo.${linkTo(gid)}`, 'Copied. Paste it in the group chat.'); },
  copyend() { const s = tour(gid), g = game(gid); share(`${g.band}: ${s.collapsed ? 'tour cancelled in ' + STOPS[s.collapsed - 1].c : 'the tour\u2019s over'}.\n${GS.table(s).map((x, n) => `${n + 1}. ${nameOf(gid, x.i)}${s.p[x.i].bot ? ' (bot)' : ''} ${money(x.w)}${s.p[x.i].solo ? ', went solo' : ''}`).join('\n')}${linkTo(gid)}`, 'Copied.'); },
  again() {
    const id = gid, g = game(id); if (isLocal(id)) { form = newForm({ local: true, band: g.band, past: GS.legacy(tour(id), g, g.past) }); page = 'form'; return draw(); }
    if (isBack(id)) return go('game', g.next);
    safely(async () => {
      take(id, await api(id, 'again')); const n = games[id].next; keys[n] = keys[id]; await look(n);
      if (!(seatOf(games[n]) >= 0)) try { take(n, await api(n, 'join', { name: g.seats[g.me].n })); } catch (e) { delete keys[n]; if (games[n] && !games[n].start) { form = newForm({ join: n }); page = 'form'; } throw e; }
      ls.set('keys', keys); ls.set('chat:' + n, Date.now()); go('pass', n); dealt = true; quietly();
    });
  }
};
/* Choices in tonight's envelope */
const D = {
  vote: (d, v) => d.v = +v, split: (d, v) => d.s = { k: v }, splitm: (d, v) => d.s = { k: 'mate', m: +v }, stage: (d, v) => { if (d.st !== v) delete d.tg; d.st = v; }, sabt: (d, v) => d.tg = +v,
  back: (d, v) => { if (d.b !== v) delete d.bt; d.b = v; }, backt: (d, v) => d.bt = +v, trick: d => { d.pw = d.pw ? 0 : 1; if (!d.pw) delete d.pt; }, trickt: (d, v) => d.pt = +v, pledge: (d, v) => d.pl = { k: v }, pledgem: (d, v) => d.pl = { k: 'mate', m: +v }, ex: (d, v) => d.so = v
};
function keep() { if (!form) return; const n = $('#f-name'), b = $('#f-band'); if (n) form.name = n.value; if (b) form.band = b.value; ls.set('form', form); }
app.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const { a, v } = b.dataset;
  if (D[a]) { const x = draft(gid, tour(gid)); D[a](x.d, v); x.save(); return draw(); }
  if (a !== 'scrap') armed = ''; A[a]?.(v);
});
app.addEventListener('input', e => { if (e.target.id === 'say-x') ls.set('say:' + gid, e.target.value); else if (form) keep(); });
app.addEventListener('submit', e => {
  e.preventDefault(); if (e.target.id !== 'say') return; const el = $('#say-x'), x = el.value.trim(); if (!x || busy) return;
  const id = gid, me = seatOf(game(id)), done = () => { if ($('#msgs')) { $('#msgs').innerHTML = msgList(id); scrollTo(0, document.body.scrollHeight); } ls.set('chat:' + id, Date.now() + 5); };
  el.value = ''; ls.set('say:' + id, '');
  if (isLocal(id)) { put(id, 'chat/s' + me, { m: [...(chats[id]?.['s' + me]?.m || []), { t: Date.now(), to: -1, x: x.slice(0, 240) }].slice(-60) }); return done(); }
  busy = true; send('say', { to, x }).then(done, er => { el.value = x; ls.set('say:' + id, x); toast(er.say || 'That didn\u2019t send.'); }).finally(() => { busy = false; });
});
app.addEventListener('change', e => { if (e.target.classList.contains('file') && e.target.files[0]) photo(e.target.files[0], e.target.dataset.n || 'face'); });
/* Selfies: cropped square and given the 2004 treatment before they leave the phone */
function photo(file, slot) {
  dealt = false; const id = gid, me = seatOf(game(id));
  safely(async () => {
    const url = URL.createObjectURL(file), im = new Image(); im.src = url;
    try { await im.decode(); } catch { throw { say: 'That picture wouldn\u2019t open. Try another.' }; }
    const c = await develop(im, dateFor(slot)); URL.revokeObjectURL(url);
    if (isLocal(id)) { const p = c.toDataURL('image/jpeg', .78); games[id] = slot === 'face' ? { ...games[id], seats: { ...games[id].seats, [me]: { ...games[id].seats[me], p } } } : { ...games[id], shots: { ...games[id].shots, [slot]: p } }; saveLocal(); return; }
    await send('photo/' + slot, null, await new Promise(r => c.toBlob(r, 'image/jpeg', .8))); toast('Lovely. Horrible, but lovely.');
  });
}
/* Links: #band opens a band, #band.key is your own seat on another device */
function arrive() {
  const [, id, key] = location.hash.match(/^#([a-z]{8})(?:\.([0-9a-f]{32}))?$/) || []; if (!id) return false;
  if (key && !(seatOf(games[id]) >= 0)) { keys[id] = key; ls.set('keys', keys); }
  if (id !== gid || key || page === 'home') go('game', id); return true;
}
addEventListener('hashchange', arrive);
music.turn(ls.get('music', true));
if (!arrive()) go('home');
quietly();
setInterval(() => { if (page === 'game' && tab === 'gig' && !document.hidden) fresh(); }, 60000);
}
