/* Every tour must replay identically, add up, and survive nonsense moves, under every version of the rules. */
import GS from '../public/engine.js';
import assert from 'node:assert';
for (const v of [1, 2, 3, 4]) for (let n = 0; n < 1500; n++) {
  const r = GS.rng(v + 'q' + n), R = k => Math.floor(r() * k), M = {};
  const junk = () => r() < .1 ? { v: 9, s: { k: 'x' }, st: 'solo', b: 'tip', bt: 7 } : { v: R(4), s: { k: ['even', 'mate', 'skim', 'lot'][R(4)], m: R(4) }, st: ['play', 'phone', 'sab', 'solo'][R(4)], tg: R(4), b: ['sign', 'gear', 'studio', 'books', 'tip', 'follow', 'tell'][R(7)], bt: R(4), pw: r() < .3, pt: R(4), pl: { k: ['even', 'mate', 'none'][R(3)], m: R(4) }, so: ['chat', 'slag', 'jam'][R(3)] };
  const get = (t, i) => M[t + '-' + i] ||= junk(), g = { seed: 'z' + n, v, seats: { 0: { n: 'A' }, 1: { n: 'B' }, 2: { n: 'C' }, 3: { n: 'D' } } };
  const a = GS.replay(g, get); assert.deepStrictEqual(JSON.stringify(a), JSON.stringify(GS.replay(g, get)));
  for (const H of a.hist) { assert(Math.abs(H.pay.reduce((x, y) => x + y) - H.gate) <= 3); assert.equal(H.pt.reduce((x, y) => x + y), GS.STOPS[H.t - 1].pts); for (const x of [H.head, ...H.news.map(q => q.x), ...H.notes.flat()]) assert(!/undefined|NaN/.test(x), x); }
  for (const p of a.p) assert(Number.isFinite(GS.worth(a, p)));
}
console.log('engine ok');
