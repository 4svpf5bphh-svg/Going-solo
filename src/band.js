import { DurableObject } from 'cloudflare:workers';
import GS from '../public/engine.js';
import { redact } from './redact.js';
import { push, goodSub } from './push.js';

/* One Durable Object per band. It holds the sealed envelopes, runs the nights and keeps the clock. */
const RULES = 6, HOUR = 36e5, KEEP = 60 * 24 * HOUR, MAX_PHOTO = 220_000, MAX_JSON = 4096;
const TOK = ['\uE000', '\uE001', '\uE002', '\uE003'];
const json = (o, status = 200) => Response.json(o, { status, headers: { 'cache-control': 'no-store' } });
const say = (x, status = 409) => { throw { say: x, status }; };
const clean = (x, n) => String(x ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ue000-\uf8ff]/g, '').trim().slice(0, n);
const hash = async x => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(x)))].map(b => b.toString(16).padStart(2, '0')).join('');
const random = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');
export const makeId = () => [...crypto.getRandomValues(new Uint8Array(8))].map(b => 'abcdefghjkmnpqrstuvwxyz'[b % 23]).join('');
const deal = a => a[crypto.getRandomValues(new Uint32Array(1))[0] % a.length];

export class Band extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql;
    this.live = this.sql.exec("SELECT 1 FROM sqlite_master WHERE name = 'band'").toArray().length > 0;
    if (this.live) this.bells();
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }
  setup() {
    this.sql.exec(`CREATE TABLE band (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL);
      CREATE TABLE moves (t INTEGER, seat INTEGER, data TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (t, seat));
      CREATE TABLE chat (n INTEGER PRIMARY KEY AUTOINCREMENT, f INTEGER, dest INTEGER, x TEXT, t INTEGER);
      CREATE TABLE photos (key TEXT PRIMARY KEY, seat INTEGER, slot TEXT, data BLOB, UNIQUE (seat, slot));`);
    this.live = true; this.bells();
  }
  bells() { this.sql.exec('CREATE TABLE IF NOT EXISTS subs (endpoint TEXT PRIMARY KEY, seat INTEGER, p256dh TEXT, auth TEXT)'); }
  get g() { if (!this.live) say('That band has split up.', 404); return JSON.parse(this.sql.exec('SELECT data FROM band').one().data); }
  save(g) { this.sql.exec('INSERT INTO band (id, data) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET data = excluded.data', JSON.stringify(g)); }
  seatOf(g, u) { return [0, 1, 2, 3].find(i => g.seats[i]?.u === u) ?? -1; }
  tour(g) {
    if (!g.start) return null;
    const m = {}; for (const r of this.sql.exec('SELECT t, seat, data FROM moves')) m[r.t + '-' + r.seat] = r.data === 'bot' ? 'bot' : JSON.parse(r.data);
    return GS.replay({ ...g, names: TOK }, (t, i) => m[t + '-' + i] || null);
  }
  /* What the band remembers, by seat. past holds players' keys, so only this version of it may be sent out */
  old(g) {
    if (!g.past) return null; const k = GS.keysOf(g).map((x, i) => g.seats[i] || g.fill || g.start ? x : '');
    return { ...GS.reunion(g.past, k), away: g.past.who.filter(w => !w.bot && !k.includes(w.k)).map(w => w.n) };
  }
  view(g, s, me) {
    const seats = {}, face = {}, shots = [], bell = new Set(this.sql.exec('SELECT DISTINCT seat FROM subs').toArray().map(r => r.seat));
    for (const p of this.sql.exec('SELECT key, seat, slot FROM photos')) p.slot === 'face' ? face[p.seat] = p.key : shots.push({ i: p.seat, n: +p.slot, key: p.key });
    for (let i = 0; i < 4; i++) if (g.seats[i]) seats[i] = { n: g.seats[i].n, rdy: g.seats[i].rdy ? 1 : 0, p: face[i] || '', bell: bell.has(i) ? 1 : 0 };
    const o = { id: g.id, band: g.band, clock: g.clock, fill: g.fill, v: g.v, start: g.start, me, host: me >= 0 && g.host === me, seats };
    if (g.past) o.called = GS.names(g);
    if (me >= 0) { if (g.past) o.old = this.old(g); if (g.next) o.next = g.next; }
    if (me < 0 || !s) return o;
    return { ...o, s: redact(s, me), dl: g.dl, ends: g.ends, shots, chat: this.sql.exec('SELECT f, dest, x, t FROM chat WHERE dest = -1 OR dest = ? OR f = ? ORDER BY n', me, me).toArray().map(c => ({ f: c.f, to: c.dest, x: c.x, t: c.t })) };
  }
  broadcast() {
    const all = this.ctx.getWebSockets(); if (!all.length) return; const g = this.g, s = this.tour(g), done = {};
    for (const ws of all) { const a = ws.deserializeAttachment(); if (!a) continue; const me = this.seatOf(g, a.u); try { ws.send(done[me] ||= JSON.stringify(this.view(g, s, me))); } catch {} }
  }
  /* Tell these seats something. Happens after the reply has gone, and never holds the game up. */
  ring(g, seats, title, body) {
    const note = { id: g.id, title, body }, to = this.sql.exec('SELECT * FROM subs').toArray().filter(r => seats.includes(r.seat)); if (!to.length) return Promise.resolve([]);
    const job = Promise.all(to.map(r => push(this.env, r, note, g.from || 'https://going-solo.fusionj88.workers.dev').then(st => { if ((st === 404 || st === 410) && this.live) this.sql.exec('DELETE FROM subs WHERE endpoint = ?', r.endpoint); if (st >= 300) console.warn('push', new URL(r.endpoint).hostname, st); return st; }, e => { console.warn('push failed', e?.message); return 0; })));
    this.ctx.waitUntil(job); return job;
  }
  people(g) { return [0, 1, 2, 3].filter(i => g.seats[i]); }
  /* What everyone else should hear about once a turn has landed */
  tidings(g, s, before, me) {
    const others = this.people(g).filter(i => i !== me), N = GS.names(g), say = x => x.replace(/[\uE000-\uE003]/g, c => N[c.charCodeAt(0) - 0xE000]);
    if (s.over) return void this.ring(g, others, 'The tour\u2019s over', `${N[GS.table(s)[0].i]} wins. Come and see what really happened.`);
    if (s.hist.length > before) { const H = s.hist[s.hist.length - 1]; return void this.ring(g, others, say(H.head), `Night ${H.t} has happened. Next up, ${GS.STOPS[s.t - 1].v}, and it\u2019s your turn.`); }
    if (s.wait.length === 1 && others.length) this.ring(g, s.wait.filter(i => i !== me), 'Everyone\u2019s waiting for you', `${g.band} can\u2019t start ${GS.STOPS[s.t - 1].v} without you.`);
  }
  /* When to wake up next: first to remind the stragglers, then to leave without them */
  due(g, s) { if (!s || s.over || !g.dl) return 0; const r = g.dl - Math.min(6, g.clock / 4) * HOUR; return g.told !== s.t && r > Date.now() ? r : g.dl; }
  /* After any move: note each night that has finished, and wind the clock for the next one */
  async tick(g, before, played = true) {
    const s = this.tour(g), now = Date.now();
    if (s && s.hist.length > before) { while (g.ends.length < s.hist.length) g.ends.push(now); g.dl = s.over ? 0 : now + g.clock * HOUR; }
    else if (s && !s.over && !g.dl) g.dl = now + g.clock * HOUR;
    if (played) g.last = now; this.save(g); await this.ctx.storage.setAlarm(this.due(g, s) || g.last + KEEP); return s;
  }
  async alarm() {
    if (!this.live) return; const g = this.g, s = this.tour(g), now = Date.now();
    if (s && !s.over && g.dl && now >= g.dl) {
      const gone = this.sql.exec('SELECT COUNT(*) AS c FROM moves WHERE t = ?', s.t).one().c;
      /* Nobody has been: the van waits, and the clock restarts when somebody turns up */
      if (!gone) { g.dl = 0; this.save(g); await this.ctx.storage.setAlarm(g.last + KEEP); return this.broadcast(); }
      for (const i of s.wait) this.sql.exec("INSERT OR IGNORE INTO moves (t, seat, data, at) VALUES (?, ?, 'bot', ?)", s.t, i, now);
      const z = await this.tick(g, s.hist.length, false); this.tidings(g, z, s.hist.length, -1); return this.broadcast();
    }
    if (now >= g.last + KEEP) return this.wipe();
    if (s && !s.over && g.dl && g.told !== s.t && now >= g.dl - Math.min(6, g.clock / 4) * HOUR) { g.told = s.t; this.save(g); const h = Math.max(1, Math.round((g.dl - now) / HOUR)); this.ring(g, s.wait, `${h} hour${h > 1 ? 's' : ''} left`, `${GS.STOPS[s.t - 1].v} is waiting on you. Miss it and a stand-in plays your part.`); }
    await this.ctx.storage.setAlarm(this.due(g, s) || g.last + KEEP);
  }
  /* The same people, another tour. It's a new band underneath, so this tour stays here for anyone who hasn't read the end yet */
  async reform(g, s, me) {
    if (g.next && await this.env.BAND.getByName(g.next).room(g.seats[me].u)) return;
    const id = makeId(), { u, n } = g.seats[me]; await this.env.BAND.getByName(id).reunite({ id, from: g.from, band: g.band, clock: g.clock, past: GS.legacy(s, g, g.past) }, { u, n });
    const now = this.g; now.next = id; this.save(now);
    this.ring(now, this.people(now).filter(i => i !== me), `${n} wants the band back together`, 'There\u2019s a trophy to fight over and nobody\u2019s forgiven anybody. Get back in the van.');
  }
  /* Is this band still going, and can this player get in, or are they in already? */
  room(u) { return this.live && (!this.g.start || this.seatOf(this.g, u) >= 0); }
  async reunite(x, who) { if (this.live) say('Try that again.'); const seat = deal([0, 1, 2, 3]); this.setup(); await this.tick({ ...x, v: RULES, seed: random(16), host: seat, seats: { [seat]: who }, fill: 0, start: 0, dl: 0, ends: [], last: 0 }, 0); }
  async wipe() { for (const ws of this.ctx.getWebSockets()) ws.close(4004, 'gone'); await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); this.live = false; }
  async begin(g, me) { const all = [0, 1, 2, 3].filter(i => g.seats[i]); if (!g.start && all.every(i => g.seats[i].rdy) && (all.length === 4 || g.fill)) { g.start = Date.now(); } const s = await this.tick(g, 0); if (g.start) this.off(g, me); else { const yet = all.filter(i => !g.seats[i].rdy); if (yet.length === 1 && all.length > 1 && (all.length === 4 || g.fill)) this.ring(g, yet.filter(i => i !== me), 'Everyone\u2019s ready but you', `${g.band} are sat in the van with the engine running.`); } return s; }
  off(g, me) { this.ring(g, this.people(g).filter(i => i !== me), 'And we\u2019re off', `${g.band} are on tour. Night 1 is Camden, and it\u2019s your turn.`); }

  async fetch(req) {
    const url = new URL(req.url), [, , id, act = '', extra = ''] = url.pathname.split('/').filter(Boolean);
    try {
      if (act === 'ws') {
        if (req.headers.get('upgrade') !== 'websocket') say('Expected a websocket.', 426); this.g;
        const [a, b] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(b); return new Response(null, { status: 101, webSocket: a });
      }
      if (act === 'photo' && req.method === 'GET') {
        const r = this.live && this.sql.exec('SELECT data FROM photos WHERE key = ?', extra).toArray()[0]; if (!r) say('No such photo.', 404);
        return new Response(r.data, { headers: { 'content-type': 'image/jpeg', 'x-content-type-options': 'nosniff', 'cache-control': 'private, max-age=31536000, immutable', 'content-security-policy': "default-src 'none'" } });
      }
      const token = (req.headers.get('authorization') || '').replace(/^Bearer /, ''); if (!/^[0-9a-f]{32}$/.test(token)) say('Your phone forgot who you are. Reload and try again.', 401);
      const u = await hash(token);
      if (act === '' && req.method === 'GET') { const g = this.g; return json(this.view(g, this.tour(g), this.seatOf(g, u))); }
      if (req.method !== 'POST') say('Nope.', 405);
      if (act === 'photo') return json(await this.photo(u, extra, req));
      const text = await req.text(); if (text.length > MAX_JSON) say('That\u2019s too much.', 413);
      let b; try { b = JSON.parse(text || '{}') || {}; } catch { say('That didn\u2019t make sense.', 400); }
      const wiped = await this.act(act, id, u, b, url.origin); if (wiped) return json({ gone: 1 });
      this.broadcast(); const g = this.g; return json(this.view(g, this.tour(g), this.seatOf(g, u)));
    } catch (e) { if (e?.say) return json({ say: e.say }, e.status); console.error(e); return json({ say: 'The van broke down. Try again.' }, 500); }
  }

  async act(act, id, u, b, from) {
    if (act === 'create') {
      if (this.live) say('Try that again.'); const n = clean(b.name, 14); if (!n) say('What do they call you?', 400);
      const seat = deal([0, 1, 2, 3]); this.setup();
      return void await this.tick({ id, from, v: RULES, band: clean(b.band, 26) || 'The Velvet Receipts', clock: [12, 24, 72].includes(b.clock) ? b.clock : 24, seed: random(16), host: seat, seats: { [seat]: { u, n } }, fill: 0, start: 0, dl: 0, ends: [], last: 0 }, 0);
    }
    const g = this.g, me = this.seatOf(g, u);
    if (act === 'join') {
      if (me >= 0) return; if (g.start) say('They\u2019ve already left for Camden.');
      const free = [0, 1, 2, 3].filter(i => !g.seats[i]), n = clean(b.name, 14); if (!n) say('What do they call you?', 400); if (!free.length) say('That band is full.');
      if (Object.values(g.seats).some(x => x.n.toLowerCase() === n.toLowerCase())) say('There\u2019s already a ' + n + ' in this band. Use another name.');
      const seat = deal(free); g.seats[seat] = { u, n }; await this.tick(g, 0); const all = this.people(g);
      return void this.ring(g, all.filter(i => i !== seat), `${n} has joined the band`, all.length === 4 ? 'That\u2019s all four of you. Ready up and the tour starts.' : `${all.length} of 4 in ${g.band}.`);
    }
    if (me < 0) say('You\u2019re not in this band.', 403);
    if (act === 'ready') { if (g.start) return; g.seats[me].rdy = b.on ? 1 : 0; return void await this.begin(g, me); }
    if (act === 'again') {
      const s = this.tour(g); if (!s?.over) say('Finish this tour first.');
      /* If two people ask at once, they get the same band */
      return void await (this.forming ||= this.reform(g, s, me).finally(() => { this.forming = null; }));
    }
    if (act === 'move') {
      const s = this.tour(g); if (!s || s.over) say('This tour is over.'); if (b.t !== s.t || !s.wait.includes(me)) say('This night has already happened.');
      this.sql.exec('INSERT INTO moves (t, seat, data, at) VALUES (?, ?, ?, ?)', s.t, me, JSON.stringify(GS.tidy(s, me, b.m)), Date.now());
      const z = await this.tick(g, s.hist.length); return void this.tidings(g, z, s.hist.length, me);
    }
    if (act === 'bell') {
      const q = b.sub || {}; if (!goodSub(q, this.env)) say('Your phone gave us an address we don\u2019t recognise.', 400);
      if (b.off) { this.sql.exec('DELETE FROM subs WHERE endpoint = ? AND seat = ?', q.endpoint, me); return; }
      this.sql.exec('INSERT INTO subs (endpoint, seat, p256dh, auth) VALUES (?, ?, ?, ?) ON CONFLICT (endpoint) DO UPDATE SET seat = excluded.seat, p256dh = excluded.p256dh, auth = excluded.auth', q.endpoint, me, q.p256dh, q.auth);
      this.sql.exec('DELETE FROM subs WHERE seat = ? AND rowid NOT IN (SELECT rowid FROM subs WHERE seat = ? ORDER BY rowid DESC LIMIT 4)', me, me);
      if (b.test) { const r = await this.ring(g, [me], 'You\u2019re on the list', 'We\u2019ll shout when it\u2019s your turn. Denise says hi.'); if (!r.some(x => x >= 200 && x < 300)) say('We saved it, but the test didn\u2019t get through. Try again in a minute.', 502); }
      return;
    }
    if (act === 'poke') {
      const s = this.tour(g), who = !s ? this.people(g).filter(i => !g.seats[i].rdy && i !== me) : s.over ? [] : s.wait.filter(i => i !== me), now = Date.now(); g.poked ||= {};
      const go = who.filter(i => !(g.poked[i] > now - HOUR)); if (!who.length) return; if (!go.length) say('They\u2019ve been poked. Give it an hour.', 429);
      go.forEach(i => g.poked[i] = now); this.save(g); return void this.ring(g, go, `${g.seats[me].n} is giving you a poke`, s ? `${GS.STOPS[s.t - 1].v} is waiting on you.` : `${g.band} want to get going. Ready up.`);
    }
    if (act === 'say') {
      const x = clean(b.x, 240), to = b.to === -1 || (g.seats[b.to] && b.to !== me) ? b.to : -1; if (!x) return;
      if (this.sql.exec('SELECT COUNT(*) AS c FROM chat WHERE f = ? AND t > ?', me, Date.now() - 6e4).one().c >= 20) say('Breathe. Try again in a minute.', 429);
      this.sql.exec('INSERT INTO chat (f, dest, x, t) VALUES (?, ?, ?, ?)', me, to, x, Date.now());
      if (to >= 0 && !((this.hush ||= {})[me + '-' + to] > Date.now() - 6e5)) { this.hush[me + '-' + to] = Date.now(); this.ring(g, [to], `${g.seats[me].n} has had a quiet word`, 'There\u2019s a private message in the van. Don\u2019t let the others see.'); }
      this.sql.exec('DELETE FROM chat WHERE n <= (SELECT MAX(n) FROM chat) - 400'); return;
    }
    if (act === 'noface') { this.sql.exec("DELETE FROM photos WHERE seat = ? AND slot = 'face'", me); return; }
    if (g.host !== me) say('Only whoever started the band can do that.', 403);
    if (act === 'fill') { if (!g.start) { g.fill = b.on ? 1 : 0; await this.begin(g, me); } return; }
    if (act === 'start') { if (!g.start) { g.start = Date.now(); await this.tick(g, 0); this.off(g, me); } return; }
    if (act === 'scrap') { await this.wipe(); return true; }
    say('Nope.', 404);
  }

  async photo(u, slot, req) {
    const g = this.g, me = this.seatOf(g, u); if (me < 0) say('You\u2019re not in this band.', 403);
    const s = this.tour(g); if (slot !== 'face' && !(/^[1-6]$/.test(slot) && s && +slot <= s.hist.length)) say('Nobody asked for that photo.', 400);
    if (+(req.headers.get('content-length') || 0) > MAX_PHOTO) say('That photo is too big.', 413);
    const d = new Uint8Array(await req.arrayBuffer()); if (d.length > MAX_PHOTO) say('That photo is too big.', 413);
    if (d[0] !== 0xff || d[1] !== 0xd8 || d[2] !== 0xff) say('That isn\u2019t a photo we can print.', 415);
    this.sql.exec('INSERT INTO photos (key, seat, slot, data) VALUES (?, ?, ?, ?) ON CONFLICT (seat, slot) DO UPDATE SET key = excluded.key, data = excluded.data', random(12), me, slot, d);
    this.broadcast(); return this.view(g, s, me);
  }

  async webSocketMessage(ws, m) {
    if (typeof m !== 'string' || !/^[0-9a-f]{32}$/.test(m) || ws.deserializeAttachment()) return;
    const u = await hash(m); if (!this.live) return ws.close(4004, 'gone'); ws.serializeAttachment({ u });
    const g = this.g; ws.send(JSON.stringify(this.view(g, this.tour(g), this.seatOf(g, u))));
  }
}
