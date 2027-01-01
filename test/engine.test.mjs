/* Every tour must replay identically, add up, and survive nonsense moves, under every version of the rules. */
import GS from '../public/engine.js';
import assert from 'node:assert';
for (const v of [1, 2, 3, 4, 5]) for (let n = 0; n < 1500; n++) {
  const r = GS.rng(v + 'q' + n), R = k => Math.floor(r() * k), M = {};
  const junk = () => r() < .1 ? { v: 9, s: { k: 'x' }, st: 'solo', b: 'tip', bt: 7 } : { v: R(4), s: { k: ['even', 'mate', 'skim', 'lot'][R(4)], m: R(4) }, st: ['play', 'phone', 'sab', 'solo'][R(4)], tg: R(4), b: ['sign', 'gear', 'studio', 'books', 'tip', 'follow', 'tell'][R(7)], bt: R(4), pw: r() < .3, pt: R(4), pl: { k: ['even', 'mate', 'none'][R(3)], m: R(4) }, so: ['chat', 'slag', 'jam'][R(3)] };
  const get = (t, i) => M[t + '-' + i] ||= junk(), g = { seed: 'z' + n, v, seats: { 0: { n: 'A' }, 1: { n: 'B' }, 2: { n: 'C' }, 3: { n: 'D' } } };
  const a = GS.replay(g, get); assert.deepStrictEqual(JSON.stringify(a), JSON.stringify(GS.replay(g, get)));
  for (const H of a.hist) { assert(Math.abs(H.pay.reduce((x, y) => x + y) - H.gate) <= 3); assert.equal(H.pt.reduce((x, y) => x + y), GS.STOPS[H.t - 1].pts); for (const x of [H.head, ...H.news.map(q => q.x), ...H.notes.flat()]) assert(!/undefined|NaN/.test(x), x); }
  for (const p of a.p) assert(Number.isFinite(GS.worth(a, p)));
}
/* Old versions must never change how they play. If this fails, you've altered a tour somebody is in the middle of */
const SUMS = { 1: -1279239874, 2: -72809596, 3: 2036726293, 4: -234660516 };
for (const v of [1, 2, 3, 4]) { let h = 0; for (let n = 0; n < 500; n++) { const s = GS.replay({ seed: 'old' + n, v, seats: {} }, () => 'bot'); for (const c of JSON.stringify([s.hype, s.collapsed, s.p.map(p => [p.cash, p.off, p.pts, p.heat, p.solo, p.dirt])])) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; } assert.equal(h, SUMS[v], 'version ' + v + ' plays differently'); }
/* Missions: four different ones, never about yourself, paid at the end and only if done */
const paid = new Set();
for (let n = 0; n < 1500; n++) {
  let s = GS.init({ seed: 'm' + n, v: 5, seats: {} }); assert.equal(new Set(s.p.map(p => p.mis.id)).size, 4); s.p.forEach(p => assert.notEqual(p.mis.tg, p.i));
  while (!s.over) { const was = s.p.map(p => GS.mission(s, p)); s = GS.resolve(s, [0, 1, 2, 3].map(i => GS.botTurn(s, i))); s.p.forEach((p, i) => { const q = GS.mission(s, p); assert(q.n >= was[i].n && q.n <= was[i].n + 1); if (was[i].dead) assert(!q.done, 'said it was too late'); if (!s.over) assert.equal(p.bonus, 0, 'paid early'); }); }
  s.p.forEach(p => { const q = GS.mission(s, p); assert.equal(p.bonus, q.done ? q.pay : 0); if (p.bonus) paid.add(q.id); });
}
assert.equal(paid.size, GS.MISSIONS.length);
console.log('engine ok');
/* Every mission and daft night has its picture */
import { existsSync } from 'node:fs';
for (const n of [...GS.MISSIONS.map(m => 'm-' + m.id), ...GS.DAFT.map(d => d.img)]) assert(existsSync(new URL('../public/img/' + n + '.jpg', import.meta.url)), n + '.jpg is missing');
