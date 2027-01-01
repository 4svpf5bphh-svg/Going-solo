/* Plays real tours against a running server. Start it with: npx wrangler dev --port 8799 */
import assert from 'node:assert';
import GS from '../public/engine.js';
const B = process.env.BASE || 'http://127.0.0.1:8799';
const key = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
const call = async (k, path, body, method = 'POST') => { const r = await fetch(B + '/api/band' + path, { method, headers: { authorization: 'Bearer ' + k }, ...(method === 'POST' ? { body: body instanceof Uint8Array ? body : JSON.stringify(body || {}) } : {}) }); return { s: r.status, ...(await r.json().catch(() => ({}))) }; };
const K = [key(), key(), key(), key()], N = ['Ann', 'Bob', 'Cat', 'Dan'];
let v = await call(K[0], '', { name: '<b>Ann</b>', band: 'The \uE000 Tests', clock: 24 }); assert.equal(v.s, 200); const id = v.id; assert.match(id, /^[a-z]{8}$/); assert(!v.band.includes('\uE000'));
assert.equal((await call(K[1], '/' + id, null, 'GET')).me, -1);
assert.equal((await call(K[1], '/' + id + '/say', { to: -1, x: 'hi' })).s, 403);
/* three join at once: three different seats */
const js = await Promise.all([1, 2, 3].map(i => call(K[i], '/' + id + '/join', { name: N[i] }))); assert.equal(new Set(js.map(j => j.me)).size, 3);
assert.equal((await call(key(), '/' + id + '/join', { name: 'Eve' })).s, 409);
assert.equal((await call(K[1], '/' + id + '/fill', { on: 1 })).s, 403);
assert.equal((await call(K[1], '/' + id + '/scrap')).s, 403);
/* a live line that never identifies itself hears nothing */
const heard = []; const spy = new WebSocket(B.replace('http', 'ws') + '/api/band/' + id + '/ws'); spy.onmessage = e => heard.push(e.data);
const mine = []; const ws = new WebSocket(B.replace('http', 'ws') + '/api/band/' + id + '/ws'); ws.onopen = () => ws.send(K[0]); ws.onmessage = e => mine.push(JSON.parse(e.data)); await new Promise(r => setTimeout(r, 400));
await Promise.all(K.map(k => call(k, '/' + id + '/ready', { on: 1 }))); v = await call(K[0], '/' + id, null, 'GET'); assert(v.start, 'starts itself'); assert(v.dl > Date.now());
const photo = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
assert.equal((await call(K[0], '/' + id + '/photo/face', new TextEncoder().encode('<svg onload=1>'))).s, 415);
v = await call(K[0], '/' + id + '/photo/face', photo); assert(v.seats[v.me].p); const pr = await fetch(B + '/api/band/' + id + '/photo/' + v.seats[v.me].p); assert.equal(pr.headers.get('content-type'), 'image/jpeg'); assert.equal((await pr.arrayBuffer()).byteLength, 7);
assert.equal((await call(K[0], '/' + id + '/photo/3', photo)).s, 400);
/* whispers */
await call(K[0], '/' + id + '/say', { to: js[0].me, x: 'psst' }); assert((await call(K[1], '/' + id, null, 'GET')).chat.some(c => c.x === 'psst')); assert(!(await call(K[2], '/' + id, null, 'GET')).chat.some(c => c.x === 'psst'));
let n = 0;
for (;;) {
  v = await call(K[0], '/' + id, null, 'GET'); if (v.s.over === true) break; const t = v.s.t; n++;
  for (const k of K) {
    const w = await call(k, '/' + id, null, 'GET'); if (w.s.t !== t || w.s.over) break; if (!w.s.wait.includes(w.me)) continue;
    const raw = JSON.stringify(w); assert(!raw.includes('"u":') && !raw.includes('"seed":"' + 'z'), 'no keys'); assert.equal(raw.split('"mis":').length, 2, 'only your own mission'); assert(w.s.p[w.me].mis);
    const m = { v: (w.me + 1) % 4, s: { k: ['even', 'skim'][t % 2] }, st: 'play', b: 'sign', pl: { k: 'none' }, so: 'chat' };
    const two = await Promise.all([call(k, '/' + id + '/move', { t, m }), call(k, '/' + id + '/move', { t, m })]); assert.deepEqual(two.map(x => typeof x.s === 'object' ? 200 : x.s).sort(), [200, 409], 'a move counts once');
  }
  assert(n < 9);
}
assert.equal(v.s.hist.length, 6); assert(v.s.hist.some(H => 'skim' in H), 'secrets come out at the end'); assert(v.s.p.every(p => p.mis), 'missions come out at the end'); assert.equal(v.ends.length, 6);
assert.equal(heard.length, 0); assert(mine.length > 10); spy.close(); ws.close();
assert.equal((await fetch(B + '/api/band/' + id + '/say', { method: 'POST', headers: { origin: 'https://evil.example', authorization: 'Bearer ' + K[0] }, body: '{}' })).status, 403);
/* the same people again: two ask at once and get one band, and it remembers them */
const old = v, [r1, r2] = await Promise.all([call(K[0], '/' + id + '/again'), call(K[1], '/' + id + '/again')]); assert.match(r1.next, /^[a-z]{8}$/); assert.equal(r1.next, r2.next); const nx = '/' + r1.next;
assert.equal((await call(key(), '/' + id + '/again')).s, 403); assert(!('next' in await call(key(), '/' + id, null, 'GET')));
const first = await call(K[0], nx, null, 'GET'); if (first.me < 0) await call(K[0], nx + '/join', { name: 'Ann' });
await Promise.all([1, 2].map(i => call(K[i], nx + '/join', { name: N[i] }))); let w = await call(K[0], nx, null, 'GET'); assert.equal(w.start, 0); assert.deepEqual(w.old.away, ['Dan']); assert.equal(w.old.tours, 1);
assert(!('old' in await call(key(), nx, null, 'GET'))); await call(K[3], nx + '/join', { name: 'Dan' });
await Promise.all(K.map(k => call(k, nx + '/ready', { on: 1 })));
const all = await Promise.all(K.map(k => call(k, nx, null, 'GET'))), prev = await Promise.all(K.map(k => call(k, '/' + id, null, 'GET'))); w = all[0]; assert(w.start); assert.equal(w.v, 6);
const champ = prev.findIndex(x => x.me === GS.table(old.s)[0].i); assert.equal(w.s.old.champ, all[champ].me, 'the right person has the trophy'); assert(w.s.old.match.length);
assert(!/[0-9a-f]{64}/.test(JSON.stringify(all)), 'no keys'); assert.equal(prev[0].s.hist.length, 6, 'the last tour is still there to read');
assert.equal((await call(K[0], nx + '/again')).s, 409);
const host = (await Promise.all(K.map(k => call(k, '/' + id, null, 'GET')))).findIndex(x => x.host); assert.equal((await call(K[host], '/' + id + '/scrap')).gone, 1); assert.equal((await call(K[0], '/' + id, null, 'GET')).s, 404);
console.log('server ok');
