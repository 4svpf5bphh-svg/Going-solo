/* How fair is the money? Plays bot-only tours and prints who wins. Each role, and each mission, should win about a quarter.
   Run it with: npm run balance, or: node test/balance.mjs 5 20000 */
import GS from '../public/engine.js';
const v = +process.argv[2] || 6, N = +process.argv[3] || 20000, pc = (a, b) => (100 * a / b).toFixed(1).padStart(5) + '%';
const role = [0, 0, 0, 0], mis = {}; let dead = 0, hype = 0; const top = [];
/* Version 6 only differs from 5 for a band that's toured before, so each tour here follows one with the same four people. */
let champs = 0, swung = 0;
/* lazy: one seat ignores its mission, to see what doing it is worth. It sits in the same seats and tours, so compare the two lines. */
const again = n => { if (v < 6) return {}; const k = ['a', 'b', 'c', 'd'], r = GS.rng('deal' + n), sit = a => ({ seats: Object.fromEntries(a.map((u, i) => [i, { u, n: u }])) }), g = sit(k); return { past: GS.legacy(GS.replay({ ...g, seed: 'a' + n, v }, () => 'bot'), g), ...sit(k.map(a => [r(), a]).sort((a, b) => a[0] - b[0]).map(x => x[1])) }; };
const play = (n, lazy) => { let s = GS.init({ ...again(n), seed: 'b' + n, v }); while (!s.over) s = GS.resolve(s, [0, 1, 2, 3].map(i => (i === lazy ? GS.botMove : GS.botTurn)(s, i))); return s; };
let busy = 0, idle = 0;
for (let n = 0; n < N; n++) {
  const s = play(n), T = GS.table(s), w = T[0].i; role[w]++; dead += !!s.collapsed; hype += s.hype; top.push(T[0].w); if (s.old) { champs += w === s.old.champ; const q = s.p.map(p => GS.worth(s, p) - p.bet); swung += q[w] < Math.max(...q); }
  if (v > 4) { for (const p of s.p) { const m = mis[p.mis.id] ||= { n: 0, won: 0, done: 0, lazy: 0, paid: 0 }, q = GS.mission(s, p); m.n++; m.done += q.done; m.won += p.i === w; }
    const i = n % 4; busy += w === i; const z = GS.table(play(n, i))[0].i === i; idle += z; const m = mis[s.p[i].mis.id]; m.ln = (m.ln || 0) + 1; m.lazy += z; m.busy = (m.busy || 0) + (w === i); }
}
console.log(`Version ${v}, ${N} tours. Cancelled ${pc(dead, N)}, average Hype at the end ${(hype / N).toFixed(1)}, median winner ${GS.money(top.sort((a, b) => a - b)[N >> 1])}`);
GS.ROLES.forEach((r, i) => console.log(r.role.padEnd(10), 'wins', pc(role[i], N)));
if (v > 5) console.log(`Last time's winner wins again ${pc(champs, N)}. Grudge matches change who wins ${pc(swung, N)}`);
if (v > 4) { console.log(`One player has a go at their mission: wins ${pc(busy, N)}. Same player ignores it: ${pc(idle, N)}`);
  for (const M of GS.MISSIONS) { const m = mis[M.id]; console.log(M.id.padEnd(7), 'pays', String(M.pay).padStart(3), ' done', pc(m.done, m.n), ' wins', pc(m.won, m.n), ' trying', pc(m.busy, m.ln), ' ignoring', pc(m.lazy, m.ln)); } }
