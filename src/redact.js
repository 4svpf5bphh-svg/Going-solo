/* What one player is allowed to know. Everything else stays on the server until the tour is over. */
import GS from '../public/engine.js';

export function redact(s, me) {
  if (s.over) return { ...s, seed: 'done' };
  const level = p => p.heat >= p.r.solo ? p.r.solo : p.heat >= 40 ? 40 : p.heat >= 25 ? 25 : 0;
  return {
    v: s.v, t: s.t, hype: s.hype, over: false, collapsed: 0, wait: s.wait, seed: 'sealed',
    ev: s.ev.slice(0, s.t),
    ...(s.old && { old: s.old }), /* last tour's over, so none of it's a secret */
    dirtTotals: s.p.map(p => GS.dirtOn(s, p.i)),
    p: s.p.map(p => {
      const mine = p.i === me;
      const o = { i: p.i, r: p.r, bot: p.bot, name: p.name, pts: p.pts, solo: p.solo, deal: p.deal, told: p.told, pledge: p.pledge, liar: p.liar, kept: p.kept };
      if (mine) return { ...o, cash: p.cash, off: p.off, heat: p.heat, trick: p.trick, dirt: p.dirt, ...(p.mis && { mis: p.mis }) };
      /* The drummer's trick is untraceable, so whether it's gone is never shown */
      return { ...o, cash: p.cash - p.off, off: 0, heat: level(p), trick: p.r.id === 'engine' ? null : p.trick, dirt: p.dirt.map((d, j) => j === me ? d : 0) };
    }),
    hist: s.hist.map(H => ({
      t: H.t, ev: H.ev, hype0: H.hype0, hype: H.hype, news: H.news, lead: H.lead, votes: H.votes, tie: H.tie, two: H.two,
      encore: H.encore, plays: H.plays, phones: H.phones, est: H.est, gate: H.gate, mate: H.mate, pay: H.pay, pt: H.pt,
      kind: H.kind === 'skim' && !H.busted ? 'even' : H.kind, busted: H.busted, quit: H.quit, parts: H.parts, head: H.head, img: H.img,
      board: H.board.map((b, i) => i === me ? b : { real: b.paper, paper: b.paper }),
      notes: H.notes.map((n, i) => i === me ? n : []),
      mv: H.mv.map((m, i) => i === me ? m : m.st === 'solo' ? { st: 'solo' } : {})
    }))
  };
}
