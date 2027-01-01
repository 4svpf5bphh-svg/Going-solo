/* Every tour must replay identically, add up, and survive nonsense moves, under every version of the rules. */
import GS from '../public/engine.js';
import assert from 'node:assert';
for (const v of [1, 2, 3, 4, 5, 6]) for (let n = 0; n < 1500; n++) {
  const r = GS.rng(v + 'q' + n), R = k => Math.floor(r() * k), M = {};
  const junk = () => r() < .1 ? { v: 9, s: { k: 'x' }, st: 'solo', b: 'tip', bt: 7 } : { v: R(4), s: { k: ['even', 'mate', 'skim', 'lot'][R(4)], m: R(4) }, st: ['play', 'phone', 'sab', 'solo'][R(4)], tg: R(4), b: ['sign', 'gear', 'studio', 'books', 'tip', 'follow', 'tell'][R(7)], bt: R(4), pw: r() < .3, pt: R(4), pl: { k: ['even', 'mate', 'none'][R(3)], m: R(4) }, so: ['chat', 'slag', 'jam'][R(3)] };
  const get = (t, i) => M[t + '-' + i] ||= junk(), g = { seed: 'z' + n, v, seats: { 0: { n: 'A' }, 1: { n: 'B' }, 2: { n: 'C' }, 3: { n: 'D' } } };
  const a = GS.replay(g, get); assert.deepStrictEqual(JSON.stringify(a), JSON.stringify(GS.replay(g, get)));
  for (const H of a.hist) { assert(Math.abs(H.pay.reduce((x, y) => x + y) - H.gate) <= 3); assert.equal(H.pt.reduce((x, y) => x + y), GS.STOPS[H.t - 1].pts); for (const x of [H.head, ...H.news.map(q => q.x), ...H.notes.flat()]) assert(!/undefined|NaN/.test(x), x); }
  for (const p of a.p) assert(Number.isFinite(GS.worth(a, p)));
}
/* Old versions must never change how they play. If this fails, you've altered a tour somebody is in the middle of */
const SUMS = { 1: -1279239874, 2: -72809596, 3: 2036726293, 4: -234660516, 5: -1134577969 };
for (const v of [1, 2, 3, 4, 5]) { let h = 0; for (let n = 0; n < 500; n++) { const s = GS.replay({ seed: 'old' + n, v, seats: {} }, () => 'bot'); for (const c of JSON.stringify([s.hype, s.collapsed, s.p.map(p => [p.cash, p.off, p.pts, p.heat, p.solo, p.dirt])])) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; } assert.equal(h, SUMS[v], 'version ' + v + ' plays differently'); }
/* Missions: four different ones, never about yourself, paid at the end and only if done */
const paid = new Set();
for (let n = 0; n < 1500; n++) {
  let s = GS.init({ seed: 'm' + n, v: 5, seats: {} }); assert.equal(new Set(s.p.map(p => p.mis.id)).size, 4); s.p.forEach(p => assert.notEqual(p.mis.tg, p.i));
  while (!s.over) { const was = s.p.map(p => GS.mission(s, p)); s = GS.resolve(s, [0, 1, 2, 3].map(i => GS.botTurn(s, i))); s.p.forEach((p, i) => { const q = GS.mission(s, p); assert(q.n >= was[i].n && q.n <= was[i].n + 1); if (was[i].dead) assert(!q.done, 'said it was too late'); if (!s.over) assert.equal(p.bonus, 0, 'paid early'); }); }
  s.p.forEach(p => { const q = GS.mission(s, p); assert.equal(p.bonus, q.done ? q.pay : 0); if (p.bonus) paid.add(q.id); });
}
assert.equal(paid.size, GS.MISSIONS.length);
/* Grudges: the same people, several tours running, with the seats dealt again each time */
const kinds = new Set();
for (let n = 0; n < 400; n++) {
  let past = null; const r = GS.rng('g' + n);
  for (let y = 0; y < 4; y++) {
    const who = ['a', 'b', 'c', 'd'].map(a => [r(), a]).sort((a, b) => a[0] - b[0]).map(x => x[1]); if (n % 3 === 0 && y === 2) who[1] = 'new';
    const g = { seed: 'g' + n + y, v: 6, past, seats: Object.fromEntries(who.map((u, i) => [i, { u, n: u.toUpperCase() }])) }, s = GS.replay(g, () => 'bot'), same = GS.replay({ ...g, v: 5 }, () => 'bot');
    assert.deepEqual(s.p.map(p => [p.cash, p.pts, p.dirt]), same.p.map(p => [p.cash, p.pts, p.dirt]), 'a grudge changed something before the end');
    if (!past) assert(!s.old && s.p.every(p => !p.bet));
    else {
      assert.equal(s.p.reduce((a, p) => a + p.bet, 0), 0); const was = s.p.map(p => GS.worth(s, p) - p.bet), due = [0, 0, 0, 0], pairs = new Set();
      for (const m of s.old.match) { assert.notEqual(m.a, m.b); const k = [m.a, m.b].sort().join(); assert(!pairs.has(k), 'the same match twice'); pairs.add(k); m.why.forEach(w => kinds.add(w.k)); const d = Math.sign(was[m.a] - was[m.b]); due[m.a] += d * GS.STAKE; due[m.b] -= d * GS.STAKE; assert(!/undefined|NaN/.test(GS.why(m, i => who[i]))); }
      assert.deepEqual(s.p.map(p => p.bet), due); assert.equal(s.old.champ, who.indexOf(past.champ)); if (s.old.champ >= 0 && who.includes(past.next)) assert(GS.rivals(s, s.old.champ).length, 'nobody is after the title');
      s.p.forEach((p, i) => assert.equal(s.hist.at(-1).board[i].paper, was[i] - p.off - p.bonus));
    }
    const top = who[GS.table(s)[0].i], next = GS.legacy(s, g, past); assert.equal(next.champ, top); assert.equal(next.run, past?.champ === top ? past.run + 1 : 1); assert.equal(next.tours, y + 1); past = next;
  }
}
/* Bots remember too, whatever seat you're dealt, and never end up sharing a name */
for (let n = 0; n < 300; n++) {
  const g = { seed: 'h' + n, v: 6, seats: { [n % 4]: { u: 'me', n: 'Jo' } } }, past = GS.legacy(GS.replay(g, () => 'bot'), g), h = { seed: 'i' + n, v: 6, past, seats: { [(n >> 2) % 4]: { u: 'me', n: 'Jo' }, ...(n % 5 === 0 && { [((n >> 2) + 1) % 4]: { u: 'x', n: 'Ash' } }) } };
  const a = GS.names(g), b = GS.names(h); assert.equal(new Set(b).size, 4); if (n % 5) { assert.deepEqual([...a].sort(), [...b].sort()); const s = GS.replay(h, () => 'bot'); assert(s.old.champ >= 0); assert(s.old.match.length); }
}
assert.deepEqual([...kinds].sort(), Object.keys(GS.GRUDGE).sort(), 'every kind of grudge comes up');
console.log('engine ok');
/* Every mission and daft night has its picture */
import { existsSync } from 'node:fs';
for (const n of [...GS.MISSIONS.map(m => 'm-' + m.id), ...GS.DAFT.map(d => d.img), 'plunger']) assert(existsSync(new URL('../public/img/' + n + '.jpg', import.meta.url)), n + '.jpg is missing');
