/* Two tours that differ only in somebody else's secrets must look the same to you. */
import GS from '../public/engine.js';
import { redact } from '../src/redact.js';
import assert from 'node:assert';
let skims = 0;
for (let n = 0; n < 4000; n++) {
  let s = GS.init({ seed: 'r' + n, v: 4, seats: { 0: { n: 'A' } } }); const until = 1 + n % 5;
  while (!s.over && s.t <= until) s = GS.resolve(s, [0, 1, 2, 3].map(j => GS.botMove(s, j)));
  if (s.over) continue; s.wait = [0]; const v = redact(s, 0), x = JSON.stringify(v);
  assert(!x.includes('r' + n + '"'), 'seed leaked'); assert.equal(v.ev.length, s.t);
  for (const H of v.hist) { const T = s.hist[H.t - 1]; for (const k of ['skim', 'real', 'before', 'after']) assert(!(k in H), k); if (T.skim && !T.busted) { skims++; assert.notEqual(H.kind, 'skim'); } assert(H.notes.slice(1).every(a => !a.length)); H.mv.slice(1).forEach(m => assert(Object.keys(m).length <= 1)); }
  for (const p of v.p.slice(1)) { const t = s.p[p.i]; assert.equal(p.off, 0); assert.equal(p.cash, t.cash - t.off); assert(!('sabs' in p)); assert([0, 25, 40, 50, 55].includes(p.heat)); }
  /* and the public leaderboard still agrees with the real one */
  assert.deepEqual(GS.board(v, 0).map(b => b.w), GS.board(s, 0).map(b => b.w)); assert.equal(GS.canTell(v, v.p[0]), GS.canTell(s, s.p[0]));
}
assert(skims > 100); console.log('redaction ok,', skims, 'skims hidden');
