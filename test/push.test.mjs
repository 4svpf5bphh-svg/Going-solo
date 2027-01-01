/* Checks every notification against a pretend push service, which unlocks them the way a phone would.
   Needs http_ece (npm i --no-save http_ece) and: npx wrangler dev --port 8799 --var PUSH_TEST:http://127.0.0.1:8798 */
import http from 'node:http'; import crypto from 'node:crypto'; import assert from 'node:assert'; import * as ece from 'http_ece';
const B = 'http://127.0.0.1:8799', got = [], phones = {}; let pub; let gone = '';
http.createServer((q, r) => { const c = []; q.on('data', d => c.push(d)); q.on('end', () => {
  const who = q.url.slice(1), p = phones[who]; const [, t, k] = q.headers.authorization.match(/^vapid t=(.+), k=(.+)$/); assert.equal(k, pub);
  const [h, b, s] = t.split('.'), raw = Buffer.from(k, 'base64url'), key = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: raw.subarray(1, 33).toString('base64url'), y: raw.subarray(33).toString('base64url') }, format: 'jwk' });
  assert(crypto.verify('sha256', Buffer.from(h + '.' + b), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(s, 'base64url')), 'signature'); const j = JSON.parse(Buffer.from(b, 'base64url')); assert.equal(j.aud, 'http://127.0.0.1:8798'); assert(j.exp * 1000 < Date.now() + 864e5); assert.match(j.sub, /^https?:/);
  got.push({ who, ...JSON.parse(ece.decrypt(Buffer.concat(c), { version: 'aes128gcm', privateKey: p.ec, authSecret: p.auth })) }); r.statusCode = who === gone ? 410 : 201; r.end(); }); }).listen(8798);
const key = () => crypto.randomBytes(16).toString('hex'), wait = ms => new Promise(r => setTimeout(r, ms));
const call = async (k, path, body, method = 'POST') => { const r = await fetch(B + '/api/band' + path, { method, headers: { authorization: 'Bearer ' + k }, ...(method === 'POST' ? { body: JSON.stringify(body || {}) } : {}) }); return { http: r.status, ...(await r.json()) }; };
const phone = n => { const ec = crypto.createECDH('prime256v1'), auth = crypto.randomBytes(16); phones[n] = { ec, auth }; return { endpoint: 'http://127.0.0.1:8798/' + n, p256dh: ec.generateKeys('base64url'), auth: auth.toString('base64url') }; };
const heard = async () => { await wait(350); return got.splice(0).map(x => x.who + ': ' + x.title + ' | ' + x.body); };
pub = (await (await fetch(B + '/api/key')).json()).key; assert.equal(pub, (await (await fetch(B + '/api/key')).json()).key);
const K = [key(), key(), key()], a = await call(K[0], '', { name: 'Ann', band: 'Pushy', clock: 24 }), id = '/' + a.id;
for (const endpoint of ['https://evil.example/x', 'http://127.0.0.1:80/', 'https://push.apple.com.evil.example/x', 'https://web.push.apple.com:8443/x']) assert.equal((await call(K[0], id + '/bell', { sub: { ...phone('x'), endpoint } })).http, 400, endpoint);
assert.equal((await call(K[1], id + '/bell', { sub: phone('x') })).http, 403);
const sa = phone('ann'); assert.equal((await call(K[0], id + '/bell', { sub: sa, test: true })).http, 200); console.log(await heard());
await call(K[1], id + '/join', { name: 'Bob' }); let h = await heard(); console.log(h); assert.equal(h.length, 1);
await call(K[1], id + '/bell', { sub: phone('bob') }); await call(K[2], id + '/join', { name: 'Cat' }); h = await heard(); assert.equal(h.length, 2);
await call(K[2], id + '/bell', { sub: phone('cat') }); await call(K[0], id + '/fill', { on: 1 }); await call(K[0], id + '/ready', { on: 1 }); await heard(); await call(K[1], id + '/ready', { on: 1 }); h = await heard(); console.log(h); assert.equal(h.length, 1); assert(h[0].startsWith('cat'));
await call(K[2], id + '/ready', { on: 1 }); h = await heard(); console.log(h); assert.deepEqual(h.map(x => x.slice(0, 3)).sort(), ['ann', 'bob']);
const go = async k => { const v = await call(k, id, null, 'GET'); return call(k, id + '/move', { t: v.s.t, m: { v: (v.me + 1) % 4, s: { k: 'skim' }, st: 'play', b: 'sign', pl: { k: 'none' }, so: 'chat' } }); };
await go(K[0]); h = await heard(); assert.equal(h.length, 0); await go(K[1]); h = await heard(); console.log(h); assert.equal(h.length, 1); assert(h[0].startsWith('cat'));
await call(K[0], id + '/poke'); h = await heard(); console.log(h); assert(h[0].includes('poke')); assert.equal((await call(K[1], id + '/poke')).http, 429);
const cat = (await call(K[2], id, null, 'GET')).me; await call(K[0], id + '/say', { to: cat, x: 'trust nobody' }); await call(K[0], id + '/say', { to: cat, x: 'really' }); h = await heard(); console.log(h); assert.equal(h.length, 1); assert(!h[0].includes('trust nobody'));
await go(K[2]); h = await heard(); console.log(h); assert.equal(h.length, 2); assert(!/[\uE000-\uE003]/.test(h.join()));
gone = 'bob'; await call(K[0], id + '/say', { to: (await call(K[1], id, null, 'GET')).me, x: 'x' }); await heard(); assert.equal((await call(K[0], id, null, 'GET')).seats[(await call(K[1], id, null, 'GET')).me].bell, 0, 'dead phones are forgotten');
for (let i = 0; i < 20; i++) { const v = await call(K[0], id, null, 'GET'); if (v.s.over) break; for (const k of K) await go(k); } h = await heard(); console.log(h.at(-1)); assert(h.some(x => x.includes('tour’s over')));
await call(K[0], id + '/bell', { sub: sa, off: 1 }); assert.equal((await call(K[0], id, null, 'GET')).seats[(await call(K[0], id, null, 'GET')).me].bell, 0);
console.log('notifications ok'); process.exit();
