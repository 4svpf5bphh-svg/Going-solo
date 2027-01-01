import { DurableObject } from 'cloudflare:workers';
import GS from '../public/engine.js';
import { redact } from './redact.js';

/* One Durable Object per band. It holds the sealed envelopes, runs the nights and keeps the clock. */
const RULES = 4, HOUR = 36e5, KEEP = 60 * 24 * HOUR, MAX_PHOTO = 220_000, MAX_JSON = 4096;
const TOK = ['\uE000', '\uE001', '\uE002', '\uE003'];
const json = (o, status = 200) => Response.json(o, { status, headers: { 'cache-control': 'no-store' } });
const say = (x, status = 409) => { throw { say: x, status }; };
const clean = (x, n) => String(x ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ue000-\uf8ff]/g, '').trim().slice(0, n);
const hash = async x => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(x)))].map(b => b.toString(16).padStart(2, '0')).join('');
const random = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');
const deal = a => a[crypto.getRandomValues(new Uint32Array(1))[0] % a.length];

export class Band extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql;
    this.live = this.sql.exec("SELECT 1 FROM sqlite_master WHERE name = 'band'").toArray().length > 0;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }
  setup() {
    this.sql.exec(`CREATE TABLE band (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL);
      CREATE TABLE moves (t INTEGER, seat INTEGER, data TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (t, seat));
      CREATE TABLE chat (n INTEGER PRIMARY KEY AUTOINCREMENT, f INTEGER, dest INTEGER, x TEXT, t INTEGER);
      CREATE TABLE photos (key TEXT PRIMARY KEY, seat INTEGER, slot TEXT, data BLOB, UNIQUE (seat, slot));`);
    this.live = true;
  }
  get g() { if (!this.live) say('That band has split up.', 404); return JSON.parse(this.sql.exec('SELECT data FROM band').one().data); }
  save(g) { this.sql.exec('INSERT INTO band (id, data) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET data = excluded.data', JSON.stringify(g)); }
  seatOf(g, u) { return [0, 1, 2, 3].find(i => g.seats[i]?.u === u) ?? -1; }
  tour(g) {
    if (!g.start) return null;
    const m = {}; for (const r of this.sql.exec('SELECT t, seat, data FROM moves')) m[r.t + '-' + r.seat] = r.data === 'bot' ? 'bot' : JSON.parse(r.data);
    return GS.replay({ ...g, names: TOK }, (t, i) => m[t + '-' + i] || null);
  }
  view(g, s, me) {
    const seats = {}, face = {}, shots = [];
    for (const p of this.sql.exec('SELECT key, seat, slot FROM photos')) p.slot === 'face' ? face[p.seat] = p.key : shots.push({ i: p.seat, n: +p.slot, key: p.key });
    for (let i = 0; i < 4; i++) if (g.seats[i]) seats[i] = { n: g.seats[i].n, rdy: g.seats[i].rdy ? 1 : 0, p: face[i] || '' };
    const o = { id: g.id, band: g.band, clock: g.clock, fill: g.fill, v: g.v, start: g.start, me, host: me >= 0 && g.host === me, seats };
    if (me < 0 || !s) return o;
    return { ...o, s: redact(s, me), dl: g.dl, ends: g.ends, shots, chat: this.sql.exec('SELECT f, dest, x, t FROM chat WHERE dest = -1 OR dest = ? OR f = ? ORDER BY n', me, me).toArray().map(c => ({ f: c.f, to: c.dest, x: c.x, t: c.t })) };
  }
  broadcast() {
    const all = this.ctx.getWebSockets(); if (!all.length) return; const g = this.g, s = this.tour(g), done = {};
    for (const ws of all) { const a = ws.deserializeAttachment(); if (!a) continue; const me = this.seatOf(g, a.u); try { ws.send(done[me] ||= JSON.stringify(this.view(g, s, me))); } catch {} }
  }
  /* After any move: note each night that has finished, and wind the clock for the next one */
  async tick(g, before, played = true) {
    const s = this.tour(g), now = Date.now();
    if (s && s.hist.length > before) { while (g.ends.length < s.hist.length) g.ends.push(now); g.dl = s.over ? 0 : now + g.clock * HOUR; }
    else if (s && !s.over && !g.dl) g.dl = now + g.clock * HOUR;
    if (played) g.last = now; this.save(g); await this.ctx.storage.setAlarm(s && !s.over && g.dl ? g.dl : g.last + KEEP); return s;
  }
  async alarm() {
    if (!this.live) return; const g = this.g, s = this.tour(g), now = Date.now();
    if (s && !s.over && g.dl && now >= g.dl) {
      const gone = this.sql.exec('SELECT COUNT(*) AS c FROM moves WHERE t = ?', s.t).one().c;
      /* Nobody has been: the van waits, and the clock restarts when somebody turns up */
      if (!gone) { g.dl = 0; this.save(g); await this.ctx.storage.setAlarm(g.last + KEEP); return this.broadcast(); }
      for (const i of s.wait) this.sql.exec("INSERT OR IGNORE INTO moves (t, seat, data, at) VALUES (?, ?, 'bot', ?)", s.t, i, now);
      await this.tick(g, s.hist.length, false); return this.broadcast();
    }
    if (now >= g.last + KEEP) return this.wipe();
    await this.ctx.storage.setAlarm(s && !s.over && g.dl ? g.dl : g.last + KEEP);
  }
  async wipe() { for (const ws of this.ctx.getWebSockets()) ws.close(4004, 'gone'); await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); this.live = false; }
  async begin(g) { const all = [0, 1, 2, 3].filter(i => g.seats[i]); if (!g.start && all.every(i => g.seats[i].rdy) && (all.length === 4 || g.fill)) { g.start = Date.now(); } return this.tick(g, 0); }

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
      const wiped = await this.act(act, id, u, b); if (wiped) return json({ gone: 1 });
      this.broadcast(); const g = this.g; return json(this.view(g, this.tour(g), this.seatOf(g, u)));
    } catch (e) { if (e?.say) return json({ say: e.say }, e.status); console.error(e); return json({ say: 'The van broke down. Try again.' }, 500); }
  }

  async act(act, id, u, b) {
    if (act === 'create') {
      if (this.live) say('Try that again.'); const n = clean(b.name, 14); if (!n) say('What do they call you?', 400);
      const seat = deal([0, 1, 2, 3]); this.setup();
      return void await this.tick({ id, v: RULES, band: clean(b.band, 26) || 'The Velvet Receipts', clock: [12, 24, 72].includes(b.clock) ? b.clock : 24, seed: random(16), host: seat, seats: { [seat]: { u, n } }, fill: 0, start: 0, dl: 0, ends: [], last: 0 }, 0);
    }
    const g = this.g, me = this.seatOf(g, u);
    if (act === 'join') {
      if (me >= 0) return; if (g.start) say('They\u2019ve already left for Camden.');
      const free = [0, 1, 2, 3].filter(i => !g.seats[i]), n = clean(b.name, 14); if (!n) say('What do they call you?', 400); if (!free.length) say('That band is full.');
      if (Object.values(g.seats).some(x => x.n.toLowerCase() === n.toLowerCase())) say('There\u2019s already a ' + n + ' in this band. Use another name.');
      g.seats[deal(free)] = { u, n }; return void await this.tick(g, 0);
    }
    if (me < 0) say('You\u2019re not in this band.', 403);
    if (act === 'ready') { if (g.start) return; g.seats[me].rdy = b.on ? 1 : 0; return void await this.begin(g); }
    if (act === 'move') {
      const s = this.tour(g); if (!s || s.over) say('This tour is over.'); if (b.t !== s.t || !s.wait.includes(me)) say('This night has already happened.');
      this.sql.exec('INSERT INTO moves (t, seat, data, at) VALUES (?, ?, ?, ?)', s.t, me, JSON.stringify(GS.tidy(s, me, b.m)), Date.now());
      return void await this.tick(g, s.hist.length);
    }
    if (act === 'say') {
      const x = clean(b.x, 240), to = b.to === -1 || (g.seats[b.to] && b.to !== me) ? b.to : -1; if (!x) return;
      if (this.sql.exec('SELECT COUNT(*) AS c FROM chat WHERE f = ? AND t > ?', me, Date.now() - 6e4).one().c >= 20) say('Breathe. Try again in a minute.', 429);
      this.sql.exec('INSERT INTO chat (f, dest, x, t) VALUES (?, ?, ?, ?)', me, to, x, Date.now());
      this.sql.exec('DELETE FROM chat WHERE n <= (SELECT MAX(n) FROM chat) - 400'); return;
    }
    if (act === 'noface') { this.sql.exec("DELETE FROM photos WHERE seat = ? AND slot = 'face'", me); return; }
    if (g.host !== me) say('Only whoever started the band can do that.', 403);
    if (act === 'fill') { if (!g.start) { g.fill = b.on ? 1 : 0; await this.begin(g); } return; }
    if (act === 'start') { if (!g.start) { g.start = Date.now(); await this.tick(g, 0); } return; }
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
