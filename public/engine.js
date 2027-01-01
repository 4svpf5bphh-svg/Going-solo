/* Going Solo: rules engine. Pure functions: the same game record always gives the same tour on every phone. */
const GS = (() => {
  const ROLES = [
    { id: 'frontman', name: 'Liam', role: 'Frontman', inst: 'Vocals', perk: 'Starts with more Heat, and every encore adds 4 more.', trick: 'Stage a stunt', trickD: 'Gain 15 Heat. The band loses 6 Hype.', need: 0, solo: 50, heat: 20, cash: 40 },
    { id: 'shredder', name: 'Kit', role: 'Guitarist', inst: 'Lead guitar', perk: 'Your album points pay 10% more. You need 55 Heat to go solo, not 50.', trick: 'Claim you wrote it', trickD: 'Take 2 album points off every bandmate.', need: 0, solo: 55, heat: 10, cash: 40 },
    { id: 'engine', name: 'Josh', role: 'Drummer', inst: 'Drums', perk: 'You own the band name. Anyone who goes solo pays you £50k.', trick: 'Cut the click track', trickD: 'Wreck one bandmate\u2019s set. No Hype lost, and nobody can trace it.', need: 1, solo: 50, heat: 10, cash: 40 },
    { id: 'fixer', name: 'Ash', role: 'Bassist', inst: 'Bass', perk: 'You always find out if the purse was skimmed. You start with half the cash.', trick: 'Leak the tape', trickD: 'One bandmate loses 15 Heat and £100k in legal bills.', need: 1, solo: 50, heat: 14, cash: 20 }
  ];
  /* What changes about each role in version 3 */
  const ROLES3 = [
    { perk: 'You start with more Heat, and every encore earns you £30k and 4 Heat.' },
    { trickD: 'Take 1 album point off every bandmate.' },
    { perk: 'You own the band name, so anyone who goes solo pays you £50k. Your own solo deal pays 25% less.', trickD: 'Wreck one bandmate\u2019s set at no cost to Hype. It can\u2019t be traced, unless they\u2019re guarding their gear.' },
    { perk: 'You always find out if the purse was skimmed. Your own solo deal pays 10% less.', trick: 'Sell the tape', trickD: 'One bandmate pays you £40k and loses 12 Heat.' }
  ];
  const roleOf = (i, v) => v > 2 ? { ...ROLES[i], ...ROLES3[i] } : ROLES[i];
  const STOPS = [
    { v: 'Camden Underworld', c: 'London', base: 120, pts: 12, pres: 6 },
    { v: 'Rock City', c: 'Nottingham', base: 180, pts: 14, pres: 8 },
    { v: 'Barrowland Ballroom', c: 'Glasgow', base: 260, pts: 16, pres: 10 },
    { v: 'Whisky a Go Go', c: 'Los Angeles', base: 340, pts: 18, pres: 12 },
    { v: 'Nippon Budokan', c: 'Tokyo', base: 480, pts: 26, pres: 14 },
    { v: 'Download Festival', c: 'Donington Park', base: 400, pts: 34, pres: 15 }
  ];
  const EVENTS = [
    { id: 'scout', t: 'There\u2019s a label scout at the bar', d: 'Phoning it in earns 8 extra Heat tonight.' },
    { id: 'storm', t: 'The storm of the year', d: 'Pressure is 5 higher tonight.' },
    { id: 'cash', t: 'The promoter pays in carrier bags', d: 'Checking the books won\u2019t work tonight.', min: 2 },
    { id: 'cover', t: 'Cover shoot after the show', d: 'Whoever wins the purse also gains 12 Heat.' },
    { id: 'bus', t: 'The bus broke down', d: 'Tonight\u2019s takings are 20% lower.' },
    { id: 'fire', t: 'The sound desk is smoking', d: 'Sabotage costs its victim double tonight.' },
    { id: 'celeb', t: 'Someone very famous is on the guest list', d: 'An encore earns double Hype tonight.' },
    { id: 'merch', t: 'The T-shirts sold out by seven', d: 'Tonight\u2019s takings are 25% higher.' },
    { id: 'strike', t: 'The crew haven\u2019t been paid', d: 'Taking the lot costs the band 8 extra Hype tonight.' },
    { id: 'open', t: 'Somebody photographed the ballot', d: 'Tonight\u2019s votes will be printed for everyone to see.' }
  ];
  /* Version 4: half the nights get something stupid */
  const DAFT = [
    { id: 'eggs', img: 'eggs', t: 'Somebody ordered 400 boiled eggs', d: 'They\u2019re on the bill. Everyone in the band pays £10k.', n: 'The band has paid for 400 boiled eggs. Nobody will say who ordered them. They are all gone.' },
    { id: 'swan', img: 'swan', t: 'There\u2019s a swan in the car park', d: 'It has taken against the crew. Nobody can guard their gear tonight.', n: 'The swan remains in the car park. The swan now has a lanyard.' },
    { id: 'horse', img: 'horse', t: 'There\u2019s a horse in the hotel corridor', d: 'You can\u2019t get past it, so nobody can follow anyone tonight.', n: 'The horse checked out at eleven and left a better review than the band did.' },
    { id: 'magic', img: 'table', t: 'The support act is a magician', d: 'One vote for the purse will vanish tonight. He won\u2019t say whose.', n: 'A vote vanished during the support act. It was later found behind somebody\u2019s ear.' },
    { id: 'pool', img: 'pool', t: 'The drum kit is in the swimming pool', d: 'It takes everyone playing hard to get an encore tonight.', n: 'The drum kit has been dried out with hotel hand dryers. It now sounds like soup.' },
    { id: 'dog', img: 'dog', t: 'Eleven people and a dog have turned up', d: 'Takings are 40% lower. But the dog loves you: an encore earns double Hype.', n: 'The dog stayed for the whole set and bought a T-shirt.' },
    { id: 'signing', img: 'signing', t: 'Nobody came to the album signing', d: 'Signing autographs earns 5 Hype tonight instead of 2. Please. Anyone.', n: 'One album was signed at today\u2019s signing. It was for the lady who wanted directions.' },
    { id: 'tattoo', img: 'tattoo', t: 'A fan has had the band tattooed on his back', d: 'Whoever gets the fewest votes is the one who looks like a potato, and loses 8 Heat.', n: '' }
  ];
  /* Version 5: everyone is dealt one of these, and nobody else hears about it until the tour's over. pay is in £k.
     x is the name of the bandmate it's about, for the two that are about somebody. a and v say which button does it. */
  const MISSIONS = [
    { id: 'tip', a: 'back', v: 'tip', need: 3, pay: 60, t: 'Feed the tabloids', d: () => 'Ring the papers on 3 nights.', from: () => 'Barry at the Daily Scorcher, who pays by the fib' },
    { id: 'follow', a: 'back', v: 'follow', need: 3, pay: 65, t: 'Private eye', d: () => 'Follow a bandmate on 3 nights.', from: () => 'Denise. She won’t say why' },
    { id: 'gear', a: 'back', v: 'gear', need: 3, pay: 45, t: 'Health and safety', d: () => 'Guard your gear on 3 nights.', from: () => 'the insurers, who still bring up the custard' },
    { id: 'sign', a: 'back', v: 'sign', need: 3, pay: 60, t: 'Star of the bingo hall', d: () => 'Sign autographs on 3 nights.', from: () => 'your nan, who has promised one to everybody at bingo' },
    { id: 'books', a: 'back', v: 'books', need: 2, pay: 75, t: 'The auditor', d: () => 'Check the books on 2 nights when somebody else has the purse.', from: () => 'the taxman, who is on a day out' },
    { id: 'purse', vote: 1, need: 2, pay: 120, t: 'Hold this for me', d: () => 'Get voted the purse on 2 nights.', from: () => 'a man called Keith, who has a carrier bag and no surname' },
    { id: 'skim', vote: 1, a: 'split', v: 'skim', need: 1, pay: 90, t: 'Light fingers', d: () => 'Skim the purse once and get away with it.', from: () => 'your accountant, who now lives on a boat' },
    { id: 'fan', vote: 1, who: 1, a: 'vote', need: 3, pay: 55, t: 'Secret admirer', d: x => `Vote for ${x} on 3 nights.`, from: x => `${x}’s mum, who thinks you’re lovely` },
    { id: 'wreck', who: 1, a: 'stage', v: 'sab', need: 1, pay: 60, t: 'Nothing personal', d: x => `Sabotage ${x} on stage once and don’t get caught.`, from: () => 'the support act, who’d like a longer set' },
    { id: 'phone', a: 'stage', v: 'phone', need: 3, pay: 60, t: 'Half asleep', d: () => 'Phone it in on 3 nights.', from: () => 'a rival band, who’ve seen you when you try' },
    { id: 'play', a: 'stage', v: 'play', need: 5, pay: 50, t: 'Mum’s in the crowd', d: () => 'Play your heart out on 5 nights.', from: () => 'your mum, row three, with a flask' }
  ];
  /* How the paper words things. Only the words vary: the facts and the sums never do. a and b are names, m is money. */
  const WORDS = {
    tip: [a => `mimes`, a => `can’t play, and has been using a tape since 1999`, a => `cries at adverts for gravy`, a => `travels with a pillow called Graham`, a => `has never once helped carry an amp`, a => `thinks Wolverhampton is a type of cheese`, a => `signs their own autographs, then asks for them back`, a => `wears a wig, and it’s the good one`, a => `has a rider that’s just the word “ham”`, a => `claps when the plane lands`, a => `learned every song from a ringtone`, a => `is scared of tambourines`, a => `booed their own support act, then realised it was the soundcheck`, a => `once sacked a mirror`].map(f => a => `“A source close to the band” says ${a} ${f(a)}.`),
    sab: [(a, m) => `Somebody wrecked ${a}’s gear. The bill is ${m}`, (a, m) => `${a}’s amp was found in a skip, still on. Replacing it cost ${m}`, (a, m) => `Somebody filled ${a}’s flight case with custard. Cleaning it out cost ${m}`, (a, m) => `Every string on ${a}’s rig was cut and replaced with spaghetti. The bill is ${m}`, (a, m) => `${a}’s pedals have been superglued to a passing van. That’s ${m} gone`, (a, m) => `Somebody sold ${a}’s gear to a man in a lay-by. Buying it back cost ${m}`, (a, m) => `${a} plugged in and the whole stage went dark. The repairs cost ${m}`, (a, m) => `A badger has been let loose in ${a}’s equipment. It did ${m} of damage`],
    personal: ['and it looks personal', 'and whoever did it left a note with a smiley face', 'and somebody clearly enjoyed themselves', 'and it’s the kind of thing you only do to someone you know'],
    cut: [(a, m) => `${a}’s backing track cut out mid-song. It cost ${m} and nobody can say why.`, (a, m) => `${a}’s backing track was swapped for whale song. It cost ${m} and nobody can say why.`],
    lot: [a => `${a} got the purse and took 70% of it.`, a => `${a} took 70% of the money and called it “a processing fee”.`, a => `${a} left with 70% of the takings down one trouser leg.`, a => `${a} split the money 70/30, then asked what everyone was looking at.`],
    mate: [(a, b) => `${a} and ${b} split most of the money between them`, (a, b) => `${a} looked after ${b}, and the others can look after themselves`, (a, b) => `${a} and ${b} shared out most of the money in a locked toilet`, (a, b) => `Most of the money went to ${a} and ${b}, who are suddenly very close`],
    kept: [a => `${a} promised an even split and the statement says that’s what happened.`, a => `${a} promised an even split. According to the paperwork, everyone got one.`, a => `An even split was promised, and ${a} has a receipt that says so.`, a => `${a} promised to share the money evenly. The figures add up, or at least they’ve been typed neatly.`, a => `${a} kept a promise, going by the statement. Older readers may need to sit down.`, a => `${a} said it would be an even split, and on paper it was.`],
    mated: [(a, b) => `${a} promised to look after ${b} and did.`, (a, b) => `${a} said ${b} would be looked after, and ${b} isn’t complaining.`],
    lie: [(a, x) => `${a} promised ${x}. That was a lie, and everyone now has dirt.`, (a, x) => `${a} promised ${x}, with a hand on their heart. Nobody checked the other hand. Everyone now has dirt.`, (a, x) => `Remember when ${a} promised ${x}? So does everyone else, and they now have dirt.`, (a, x) => `${a} now says the promise of ${x} was “more of a mood”. Everyone has dirt.`],
    stunt: [a => `${a} climbed the lighting rig, sang one verse from up there and refused to come down.`, a => `${a} rode a mobility scooter into the crowd and was last seen near the exit.`, a => `${a} set fire to a hat. It wasn’t ${a}’s hat.`],
    caught: [(a, b, m) => `Caught in the act: ${a}, with pliers, next to ${b}’s amp. ${a} pays the ${m} bill.`, (a, b, m) => `${a} was found inside ${b}’s flight case, holding scissors. ${a} pays the ${m} bill.`, (a, b, m) => `Security stopped ${a} leaving with ${b}’s plugs. All of them. ${a} pays the ${m} bill.`],
    chat: [a => `${a} did a chat show and mentioned the band once.`, a => `${a} did a chat show and cooked a risotto. Nobody asked about the music.`, a => `${a} went on breakfast telly and was beaten in the ratings by a weather map.`],
    slag: [(a, m) => `${a} sold a story about the band for ${m}.`, (a, m) => `${a} got ${m} for a story called “My Tour Bus Hell”. It’s mostly about a yoghurt.`, (a, m) => `“They never let me choose the music in the van,” says ${a}, for ${m}.`],
    jam: [a => `${a} turned up for the last song. The place went up.`, a => `${a} came back for the last song, hugged everybody and took the applause personally.`, a => `${a} walked on for the last song as if nothing had happened. The crowd loved it.`]
  };
  const DIRT = 45, BOOK = 80;
  /* Rules version 2 (g.v = 2) adds: public-money tie-breaks and bots, two-person share or grab, cosy deals, tell-alls.
     Tours started before it replay exactly as they were played. */
  /* Version 3: album points always split evenly, and the numbers below. */
  const V3 = { lot: 1, lot6: 2, mate: 0, law: 1, tape: 40, drum: .75, tapeHeat: 12, encore: 30, demo: 25, chat: 50, slag: 20, jam: 80, jamHype: 6, fee: 50 };
  const T = { play: 6, phone: 3, phoneHeat: 14, sab: 9, enc: 5, encPts: 3, soloHype: 17 };
  const SOLO_FROM = 3, SOLO_TO = 5, NIGHTS = 6;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function rng(key) {
    let h = 2166136261;
    for (const c of String(key)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
    return () => { h |= 0; h = h + 0x6D2B79F5 | 0; let t = Math.imul(h ^ h >>> 15, 1 | h); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  const r5 = v => Math.round(v / 5) * 5;
  const pick = (r, a) => a[Math.floor(r() * a.length)];
  const money = k => { const n = Math.abs(Math.round(k)); return (k < 0 ? '-' : '') + (n >= 1000 ? '£' + (n / 1000).toFixed(2) + 'm' : '£' + n + 'k'); };

  function events(seed, v) {
    if (v > 3) {
      const r = rng(seed + ':ev4'), sh = a => a.map(e => [r(), e]).sort((x, y) => x[0] - y[0]).map(x => x[1]), D = sh(DAFT), E = sh(EVENTS.map(e => e.id === 'bus' ? { ...e, img: 'bridge', t: 'The bus is stuck under a bridge' } : e)), odd = r() < .5 ? 1 : 0;
      return [1, 2, 3, 4, 5, 6].map(t => t % 2 === odd ? D.pop() : E.splice(E.findIndex(e => !(e.min > t)), 1)[0]);
    }
    const r = rng(seed + ':ev'), pool = EVENTS.slice(), out = [];
    for (let t = 1; t <= NIGHTS; t++) {
      const ok = pool.filter(e => !(e.min > t)), e = pick(r, ok);
      pool.splice(pool.indexOf(e), 1); out.push(e);
    }
    return out;
  }
  /* A bot never shares a name with a player, or anything close to one. */
  const SPARE = ['Danny', 'Robbie', 'Mo', 'Lenny', 'Spud', 'Vince', 'Dougie', 'Baz'];
  function names(g) {
    if (g.called) return g.called; /* the server has already worked it out */
    const out = [], used = [0, 1, 2, 3].map(i => g.seats?.[i]?.n).filter(Boolean).map(n => n.toLowerCase().trim());
    const clash = n => { const x = n.toLowerCase(); return used.some(u => u.startsWith(x) || x.startsWith(u)); };
    /* Bots from the last tour come back too, in their old job if it's going, or a new one if it isn't */
    const back = {}, old = (g.past?.who || []).map((w, i) => ({ ...w, i })).filter(w => w.bot && !clash(w.n)), free = [0, 1, 2, 3].filter(i => !g.seats?.[i]), rest = old.filter(w => !free.includes(w.i));
    old.forEach(w => { if (free.includes(w.i)) back[w.i] = w.n; }); free.filter(i => !back[i]).forEach(i => { if (rest.length) back[i] = rest.shift().n; }); used.push(...Object.values(back).map(n => n.toLowerCase()));
    for (let i = 0; i < 4; i++) {
      if (back[i]) { out[i] = back[i]; continue; }
      if (g.seats?.[i]) { out[i] = g.seats[i].n; continue; }
      const n = [ROLES[i].name, ...SPARE.slice(i), ...SPARE].find(x => !clash(x)) || ROLES[i].role;
      used.push(n.toLowerCase()); out[i] = n;
    }
    return out;
  }
  function init(g) {
    const called = g.names || names(g), v3 = g.v > 2, mis = g.v > 4 ? missions(g.seed) : null;
    const s0 = {
      seed: g.seed, v: g.v || 1, t: 1, hype: 50, over: false, collapsed: 0, ev: events(g.seed, g.v), hist: [],
      p: ROLES.map((_, i) => {
        const r = roleOf(i, g.v);
        const s = (g.seats || {})[i];
        return { i, r, bot: !s, name: called[i], pic: s && s.p, cash: v3 ? 40 : r.cash, pts: 0, heat: r.heat, solo: 0, deal: 0, off: 0, after: 0, trick: true, dirt: [0, 0, 0, 0], pledge: null, liar: 0, kept: 0, sabs: 0, ...(mis && { mis: mis[i], bonus: 0 }) };
      })
    };
    /* Version 6: a band that has toured before starts with its old business */
    const old = g.v > 5 && reunion(g.past, keysOf(g)); if (old) { s0.old = old; s0.p.forEach(p => { p.bet = 0; }); }
    return s0;
  }
  const active = s => s.p.filter(p => !p.solo);

  /* Version 6: what a band remembers between tours. Everyone wronged last time gets a grudge match with whoever did it:
     when the tour ends, the richer of the two takes STAKE (in £k) off the other. w is how much it hurt. a is who was wronged, b is who did it, c is where. */
  const STAKE = 50;
  const GRUDGE = {
    sab: { w: 4, x: (a, b, c) => `${a} still hasn\u2019t forgiven ${b} for wrecking the gear in ${c}` },
    cut: { w: 4, x: (a, b, c) => `${a} has found out who cut the backing track in ${c}. It was ${b}` },
    tape: { w: 4, x: (a, b, c) => `${a} still can\u2019t look at a caterer, thanks to ${b} and that tape in ${c}` },
    lie: { w: 3, x: (a, b, c) => `${a} has written out the promise ${b} broke in ${c}, and had it laminated` },
    lot: { w: 3, x: (a, b, c) => `${a} would like a word with ${b} about where the money went in ${c}` },
    skim: { w: 3, x: (a, b, c) => `${a} has now seen the real figures for ${c}, and so has ${b}\u2019s mum` },
    tell: { w: 3, x: (a, b) => `${a} has read ${b}\u2019s book. Twice. With a highlighter` },
    nick: { w: 2, x: (a, b, c) => `${a} remembers finding ${b} next to the amps in ${c}, holding pliers` },
    law: { w: 2, x: (a, b, c) => `${a} wrote that song, whatever ${b}\u2019s lawyer said in ${c}` },
    mate: { w: 2, x: (a, b, c) => `${a} was left out of the money in ${c}, and ${b} is going to hear about it` },
    tip: { w: 2, x: (a, b, c) => `${a} knows it was ${b} who rang the papers in ${c}` },
    solo: { w: 2, x: (a, b, c) => `${a} hasn\u2019t forgotten ${b} walking out in ${c} without loading the van` },
    title: { w: 0, x: (a, b) => `${a} came second to ${b} last time, and has been fine about it, apart from the shouting` }
  };
  /* Once a tour's over: the one bandmate each player has most reason to be cross with, and the worst thing they did */
  function beefs(s) {
    const due = [0, 1, 2, 3].map(() => [0, 1, 2, 3].map(() => ({ n: 0, k: '', t: 0 })));
    s.hist.forEach(H => {
      const on = s.p.filter(p => !p.solo || p.solo >= H.t).map(p => p.i), mark = (i, j, k) => { if (i === j || !on.includes(i)) return; const d = due[i][j]; d.n += GRUDGE[k].w; if (!d.k || GRUDGE[k].w >= GRUDGE[d.k].w) { d.k = k; d.t = H.t; } };
      on.forEach(j => {
        const m = H.mv[j], all = k => on.forEach(i => mark(i, j, k));
        if (m.st === 'sab') mark(m.tg, j, H.mv[m.tg].b === 'gear' ? 'nick' : 'sab');
        if (m.pw && j === 1) all('law'); if (m.pw && j === 2) mark(m.pt, j, 'cut'); if (m.pw && j === 3) mark(m.pt, j, 'tape');
        if (m.b === 'tip') mark(m.bt, j, 'tip'); if (m.b === 'tell') mark(m.bt, j, 'tell');
        if (j === H.lead) { if (H.kind === 'lot') all('lot'); if (H.skim) all('skim'); if (H.kind === 'mate') on.forEach(i => { if (i !== H.mate) mark(i, j, 'mate'); }); }
        if (H.news.some(n => n.k === 'liar' && n.who === j)) all('lie');
        if (H.quit.includes(j)) on.forEach(i => { if (!H.quit.includes(i)) mark(i, j, 'solo'); });
      });
    });
    const rich = table(s).map(x => x.i); /* if it's a draw, it's the richer one */
    return due.map(d => { const j = [0, 1, 2, 3].sort((a, b) => d[b].n - d[a].n || rich.indexOf(a) - rich.indexOf(b))[0]; return d[j].n ? { to: j, k: d[j].k, t: d[j].t } : null; });
  }
  /* Who is who from one tour to the next. Roles are dealt again each time, so a seat number means nothing. Bots go by their names. */
  const keysOf = g => { const n = names(g); return [0, 1, 2, 3].map(i => g.seats?.[i]?.u || 'bot:' + n[i]); };
  /* What's left of a finished tour. was is what the band already remembered when it began. Holds players' keys, so it never leaves the server as it is. */
  function legacy(s, g, was) {
    const k = keysOf(g), n = names(g), champ = k[table(s)[0].i], won = { ...was?.won }; won[champ] = (won[champ] || 0) + 1;
    return { tours: (was?.tours || 0) + 1, champ, next: k[table(s)[1].i], run: was?.champ === champ ? was.run + 1 : 1, won, who: k.map((x, i) => ({ k: x, n: n[i], bot: !g.seats?.[i] })), beef: beefs(s).map((b, i) => b && { f: k[i], to: k[b.to], k: b.k, t: b.t }).filter(Boolean) };
  }
  /* The same, for whoever has come back, by this tour's seats. Nothing in it is secret. */
  function reunion(past, keys) {
    if (!past) return null; const at = k => keys.indexOf(k), champ = at(past.champ), next = past.next ? at(past.next) : -1, match = [];
    const add = (i, j, k, t) => { if (i < 0 || j < 0) return; const m = match.find(x => x.a === j && x.b === i); m ? m.why.push({ i, to: j, k, t }) : match.push({ a: i, b: j, why: [{ i, to: j, k, t }] }); };
    past.beef.forEach(b => add(at(b.f), at(b.to), b.k, b.t));
    /* There's always somebody after the title */
    if (!match.some(m => m.a === champ || m.b === champ)) add(next, champ, 'title', 6);
    return { tours: past.tours, champ, run: past.run, name: past.who.find(w => w.k === past.champ)?.n || '', won: keys.map(k => past.won[k] || 0), match };
  }
  /* Why two people have a grudge match, in words. n gives a seat's name. */
  const why = (m, n) => m.why.map(w => GRUDGE[w.k].x(n(w.i), n(w.to), STOPS[w.t - 1].c) + '.').join(' ');
  const rivals = (s, i) => (s.old?.match || []).filter(m => m.a === i || m.b === i).map(m => m.a === i ? m.b : m.a);
  /* Four different missions, one each. tg is the seat it's about, n is how far they've got. */
  function missions(seed) {
    const r = rng(seed + ':mis'), pool = MISSIONS.slice();
    return [0, 1, 2, 3].map(i => { const M = pool.splice(Math.floor(r() * pool.length), 1)[0], tg = (i + 1 + Math.floor(r() * 3)) % 4; return { id: M.id, n: 0, ...(M.who && { tg }) }; });
  }
  /* One player's mission, in words, and whether it can still be done. Only needs what that player is allowed to see. */
  function mission(s, p) {
    if (!p.mis) return null;
    const M = MISSIONS.find(m => m.id === p.mis.id), x = M.who ? s.p[p.mis.tg].name : '', n = p.mis.n, done = n >= M.need, left = s.over ? 0 : NIGHTS - s.t + 1, here = active(s).length;
    const gone = M.who && s.p[p.mis.tg].solo, few = here < (M.vote || M.id === 'books' ? 3 : ['tip', 'follow'].includes(M.id) ? 2 : 1);
    return { id: M.id, t: M.t, d: M.d(x), from: M.from(x), a: M.a, v: M.id === 'fan' ? p.mis.tg : M.v, need: M.need, pay: M.pay, n: Math.min(n, M.need), done, dead: !done && !!(p.solo || gone || few || M.need - n > left) };
  }
  function estimate(s) {
    const st = STOPS[s.t - 1], ev = s.ev[s.t - 1].id;
    const m = st.base * (0.55 + s.hype / 110) * (ev === 'bus' ? .8 : ev === 'merch' ? 1.25 : ev === 'dog' ? .6 : 1);
    return [r5(m * .85), r5(m * 1.15), m];
  }
  const sabCost = (s) => (30 + 20 * s.t) * (s.ev[s.t - 1].id === 'fire' ? 2 : 1);
  function dealFor(p, hype, v) {
    const raw = p.heat * 4.6 + hype * 3.5;
    return Math.round(raw * (p.r.id === 'fixer' ? .9 : p.r.id === 'engine' && v > 2 ? V3.drum : 1)) - (p.r.id === 'engine' ? 0 : v > 2 ? V3.fee : 50);
  }
  const canSolo = (s, p) => !p.solo && s.t >= SOLO_FROM && s.t <= SOLO_TO && p.heat >= p.r.solo;
  const ptValue = (hype, p) => hype * .18 * (p.r.id === 'shredder' ? 1.1 : 1);
  const dirtOn = (s, i) => s.dirtTotals ? s.dirtTotals[i] : s.p.reduce((n, q) => n + (q.i === i ? 0 : q.dirt[i]), 0);
  /* Final score: cash, plus album points at the band's Hype, minus what any dirt still held on you costs to hush up. */
  const worth = (s, p) => Math.round(p.cash + (s.collapsed ? 0 : p.pts * ptValue(s.hype, p)) - DIRT * dirtOn(s, p.i)) + (p.bonus || 0) + (p.bet || 0);

  /* What the others can work out: no hidden cash, no mission money, no winnings from grudge matches */
  const paper = (s, p) => worth(s, p) - p.off - (p.bonus || 0) - (p.bet || 0);
  const demoCost = s => s.v > 2 ? V3.demo : 40;
  const ex = s => s.v > 2 ? V3 : { chat: 40, slag: 60, jam: 0 };
  const duel = s => s.v > 1 && active(s).length === 2;
  /* How often these two have already cut each other in */
  const cosy = (s, a, b) => s.v < 2 ? 0 : s.hist.filter(H => H.kind === 'mate' && ((H.lead === a && H.mate === b) || (H.lead === b && H.mate === a))).length;
  /* Last place on the public leaderboard may sell a tell-all from night 5. One per tour: the first one out gets the deal */
  const canTell = (s, p) => s.v > 1 && s.t >= 5 && !p.solo && !s.p.some(q => q.told) && active(s).length > 1 && s.p.every(q => q === p || paper(s, q) >= paper(s, p));

  /* What share each member gets. Returns fractions by seat. */
  function shares(k, lead, mate, act) {
    const n = act.length, f = {};
    act.forEach(p => f[p.i] = 1 / n);
    if (n < 2) return f;
    if (k === 'lot') act.forEach(p => f[p.i] = p.i === lead ? .7 : .3 / (n - 1));
    if (k === 'mate' && n > 2) { const big = n === 4 ? .35 : .4; act.forEach(p => f[p.i] = p.i === lead || p.i === mate ? big : (1 - 2 * big) / (n - 2)); }
    return f;
  }

  function botMove(s, i) {
    const me = s.p[i], r = rng(s.seed + ':bot:' + s.t + ':' + i), act = active(s), others = act.filter(p => p.i !== i), id = me.r.id;
    if (me.solo && s.v > 2) { const o = s.p.filter(p => p.i !== i).sort((a, b) => paper(s, b) - paper(s, a))[0]; return { so: o.solo ? 'jam' : r() < .25 ? 'chat' : V3.slag + .18 * 6 * o.pts * (r() + .5) > V3.chat ? 'slag' : r() < .5 ? 'jam' : 'chat' }; }
    if (me.solo) return { so: s.hype < 25 && r() < .5 ? 'jam' : r() < .55 ? 'slag' : 'chat' };
    const rate = p => (s.v > 1 ? paper(s, p) : worth(s, p)) / 150;
    const trust = p => -3 * me.dirt[p.i] - 1.5 * p.liar + p.kept - rate(p) * .5 + r() * 2.5 + (p.pledge ? (p.pledge.k === 'even' ? 1.5 : p.pledge.k === 'mate' ? (p.pledge.m === i ? 4 : -2) : 0) : 0);
    const ranked = others.map(p => [trust(p), p]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
    const m = { v: ranked[0] ? ranked[0].i : i };
    const nice = { frontman: .3, shredder: .55, engine: .45, fixer: .35 }[id];
    const x = r();
    m.s = me.pledge && me.pledge.k !== 'none' && r() < .65 ? { k: me.pledge.k, m: me.pledge.m } : x < nice ? { k: 'even' } : x < nice + .2 ? { k: 'mate', m: m.v } : x < nice + .45 ? { k: 'skim' } : { k: 'lot' };
    if (m.s.k === 'mate' && !others.some(p => p.i === m.s.m)) m.s = { k: 'even' };
    if (s.v > 1 && m.s.k === 'mate' && cosy(s, i, m.s.m) && r() < .8) m.s = { k: 'even' };
    if (duel(s)) m.s = { k: r() < (s.t === 6 ? .5 : .35) + (me.dirt[others[0].i] ? .2 : 0) - (me.pledge && me.pledge.k === 'even' ? .15 : 0) ? 'lot' : 'even' };
    const foe = others.slice().sort((a, b) => (me.dirt[b.i] * 3 + rate(b)) - (me.dirt[a.i] * 3 + rate(a)))[0];
    const wantSolo = { frontman: .75, shredder: .35, engine: .4, fixer: .55 }[id];
    const plans = rng(s.seed + ':plan:' + i)() < wantSolo;
    if (canSolo(s, me) && plans && r() < (s.t === 3 ? .25 : s.t === 4 ? .45 : .75)) m.st = 'solo';
    else if (foe && me.dirt[foe.i] && s.hype > 25 && r() < .5) { m.st = 'sab'; m.tg = foe.i; }
    else if (foe && s.hype > 45 && s.t > 1 && r() < .1) { m.st = 'sab'; m.tg = foe.i; }
    else if (s.hype > 28 && s.t < 6 && r() < (plans ? .55 : .2)) m.st = 'phone';
    else m.st = 'play';
    if (s.t > 1) {
      const y = r(), hot = others.slice().sort((a, b) => b.heat - a.heat)[0];
      if (hot && hot.heat >= 42 && s.t < 6 && r() < .5) { m.b = 'tip'; m.bt = hot.i; }
      else if (plans && me.cash > (s.v > 2 ? 55 : 70) && me.heat < 75 && s.t < 6 && y < .45) m.b = 'studio';
      else if (me.dirt.some(Boolean) === false && y < .3) m.b = 'gear';
      else if (y < .5 && s.t > 2) m.b = 'books';
      else if (y < .62 && foe) { m.b = 'tip'; m.bt = foe.i; }
      else if (y < .75 && foe) { m.b = 'follow'; m.bt = foe.i; }
      else m.b = 'sign';
      if (me.trick && foe && r() < (s.t >= 5 ? .6 : .2)) { m.pw = 1; m.pt = hot && hot.heat >= 42 ? hot.i : foe.i; }
    }
    if (canTell(s, me) && ranked.length) { m.b = 'tell'; m.bt = others.slice().sort((a, b) => paper(s, b) - paper(s, a))[0].i; }
    m.pl = r() < .65 ? { k: 'even' } : r() < .5 && others.length > 2 ? { k: 'mate', m: m.v } : { k: 'none' };
    return m;
  }
  /* Version 5: bots, and stand-ins, usually have a go at their mission */
  function botQuest(s, i, m) {
    const me = s.p[i], q = mission(s, me); if (!q || q.done || q.dead || me.solo) return m;
    const r = rng(s.seed + ':quest:' + s.t + ':' + i), x = r();
    if (q.a === 'vote') { if (x < .85) m.v = q.v; }
    else if (q.a === 'split') { if (x < .7 && !duel(s)) m.s = { k: q.v }; }
    else if (q.a === 'stage' && m.st !== 'solo') {
      if (q.v === 'play' && x < .95) m.st = 'play';
      if (q.v === 'phone' && x < .7 && s.hype > 22) m.st = 'phone';
      if (q.v === 'sab' && x < .45 && s.hype > 22) { m.st = 'sab'; m.tg = me.mis.tg; }
    } else if (q.a === 'back' && s.t > 1 && m.b !== 'tell' && x < .75) {
      m.b = q.v; if (q.v === 'tip' || q.v === 'follow') { const o = active(s).filter(p => p.i !== i); if (!o.some(p => p.i === m.bt)) m.bt = pick(r, o).i; }
    }
    return m;
  }
  /* Repairs anything illegal, so a stale or tampered move can't break a tour. */
  function tidy(s, i, m) {
    m = m && typeof m === 'object' ? { ...m } : {};
    const me = s.p[i], others = active(s).filter(p => p.i !== i).map(p => p.i), ok = x => others.includes(x), first = others[0];
    if (me.solo) return { so: ['chat', 'slag', 'jam'].includes(m.so) ? m.so : 'chat' };
    const o = { v: ok(m.v) ? m.v : first === undefined ? i : first };
    const sp = m.s || {};
    o.s = ['even', 'mate', 'skim', 'lot'].includes(sp.k) ? { k: sp.k } : { k: 'even' };
    if (o.s.k === 'mate') { if (ok(sp.m)) o.s.m = sp.m; else o.s = { k: 'even' }; }
    if (duel(s)) o.s = { k: o.s.k === 'lot' ? 'lot' : 'even' };
    o.st = ['play', 'phone', 'sab', 'solo'].includes(m.st) ? m.st : 'play';
    if (o.st === 'solo' && !canSolo(s, me)) o.st = 'play';
    if (o.st === 'sab') { if (ok(m.tg)) o.tg = m.tg; else o.st = 'play'; }
    if (s.t > 1) {
      o.b = ['sign', 'gear', 'studio', 'books', 'tip', 'follow', 'tell'].includes(m.b) ? m.b : 'sign';
      if (o.b === 'tell' && !canTell(s, me)) o.b = 'sign';
      if (o.b === 'books' && duel(s)) o.b = 'sign';
      if (o.b === 'gear' && s.ev[s.t - 1].id === 'swan') o.b = 'sign';
      if (o.b === 'follow' && s.ev[s.t - 1].id === 'horse') o.b = 'sign';
      if (o.b === 'studio' && me.cash < demoCost(s)) o.b = 'sign';
      if (o.b === 'books' && s.ev[s.t - 1].id === 'cash') o.b = 'sign';
      if (o.b === 'tip' || o.b === 'follow' || o.b === 'tell') { if (ok(m.bt)) o.bt = m.bt; else o.b = 'sign'; }
      if (m.pw && me.trick && (!me.r.need || ok(m.pt))) { o.pw = 1; if (me.r.need) o.pt = m.pt; }
    }
    if (s.t < NIGHTS) {
      const pl = m.pl || {};
      o.pl = pl.k === 'even' ? { k: 'even' } : pl.k === 'mate' && ok(pl.m) ? { k: 'mate', m: pl.m } : { k: 'none' };
    }
    return o;
  }

  const botTurn = (s, i) => s.v > 4 ? botQuest(s, i, botMove(s, i)) : botMove(s, i);
  function resolve(s0, moves) {
    const s = { ...s0, hist: s0.hist.slice(), p: s0.p.map(p => ({ ...p, dirt: p.dirt.slice() })) };
    const t = s.t, stop = STOPS[t - 1], ev = s.ev[t - 1], act = active(s), solos = s.p.filter(p => p.solo), r = rng(s.seed + ':n:' + t);
    const mv = s.p.map((p, i) => tidy(s0, i, moves[i]));
    const H = { t, ev, hype0: s.hype, news: [], notes: [[], [], [], []], mv, before: s.p.map(p => ({ cash: p.cash, pts: p.pts, heat: p.heat })) };
    const news = (k, x, who) => H.news.push({ k, x, who });
    const heat = (p, d) => { p.heat = clamp(p.heat + d, 0, 100); };
    const N = i => s.p[i].name;
    /* Works through a shuffled list, so a line only comes round again once the rest are used up */
    const said = s.said = { ...s0.said }, word = (k, ...a) => { const n = said[k] = (said[k] || 0) + 1, r = rng(s.seed + ':w:' + k), W = WORDS[k].map(x => [r(), x]).sort((x, y) => x[0] - y[0])[(n - 1) % WORDS[k].length][1]; return typeof W === 'function' ? W(...a) : W; };
    let dh = -stop.pres - (ev.id === 'storm' ? 5 : 0);
    const parts = { pressure: dh };
    const add = (k, d) => { parts[k] = (parts[k] || 0) + d; dh += d; };

    if (t === 1 && s.old) {
      const o = s.old;
      if (o.champ >= 0) news('title', N(o.champ) + ' has brought the Golden Plunger on tour' + (o.run > 1 ? ', having won it ' + o.run + ' times in a row.' : ', and has mentioned it nine times.'), o.champ);
      else news('title', 'The Golden Plunger is up for grabs. ' + o.name + ' won it last time and hasn\u2019t come back.');
      o.match.forEach(m => news('grudge', 'Grudge match: ' + N(m.a) + ' and ' + N(m.b) + ', for ' + money(STAKE) + '. ' + why(m, N)));
    }

    /* 1. The vote for the purse */
    const votes = [0, 0, 0, 0]; const two = duel(s0), voting = act.length > 1 && !two, grab = two ? act.filter(p => mv[p.i].s.k === 'lot') : [];
    act.forEach(p => { if (voting) votes[mv[p.i].v]++; });
    if (ev.id === 'magic' && voting) { const gone = pick(rng(s.seed + ':magic:' + t), act); votes[mv[gone.i].v]--; }
    const top = Math.max(...act.map(p => votes[p.i]));
    const tied = act.filter(p => votes[p.i] === top).sort((a, b) => (s.v > 1 ? (a.cash - a.off) - (b.cash - b.off) : a.cash - b.cash) || a.i - b.i);
    const lead = grab.length === 1 ? grab[0] : tied[0]; H.two = two ? ['share', 'grab', 'both'][grab.length] : ''; H.lead = lead.i; H.votes = votes; H.tie = voting && tied.length > 1;
    if (ev.id === 'open' && voting) news('vote', 'The ballot in full: ' + act.map(p => N(p.i) + ' voted for ' + N(mv[p.i].v)).join('; ') + '.');
    if (ev.id === 'eggs') act.forEach(p => { p.cash -= 10; });
    if (ev.id === 'tattoo') { const low = act.slice().sort((a, b) => votes[a.i] - votes[b.i] || b.heat - a.heat)[0]; heat(low, -8); news('daft', 'A fan has had the band tattooed on his back. ' + low.name + ' looks like a potato.', low.i); }
    else if (ev.n) news('daft', ev.n);
    if (ev.id === 'cover' && (!two || grab.length === 1)) { heat(lead, 12); news('press', lead.name + ' got the cover. Everyone else got cropped.', lead.i); }

    /* 2. Tricks */
    act.forEach(p => {
      const m = mv[p.i]; if (!m.pw) return; p.trick = false;
      if (p.r.id === 'frontman') { heat(p, 15); add('stunts', -6); news('stunt', word('stunt', p.name), p.i); }
      if (p.r.id === 'shredder') { let got = 0; act.forEach(q => { if (q !== p) { const x = Math.min(s.v > 2 ? V3.law : 2, q.pts); q.pts -= x; got += x; } }); p.pts += got; news('law', p.name + '\u2019s lawyer says ' + p.name + ' wrote everything. ' + got + ' album points have moved.', p.i); }
      if (p.r.id === 'engine' && s.v > 2 && mv[m.pt].b === 'gear') { const q = s.p[m.pt], c = sabCost(s0); p.cash -= c; heat(p, -8); q.dirt[p.i]++; news('caught', p.name + ' was caught with a hand on ' + q.name + '\u2019s laptop, mid-song. ' + p.name + ' pays the ' + money(c) + ' bill.', p.i); }
      else if (p.r.id === 'engine') { const q = s.p[m.pt], c = sabCost(s0); q.cash -= c; heat(q, -6); news('sab', word('cut', q.name, money(c)), q.i); }
      if (p.r.id === 'fixer') { const q = s.p[m.pt]; if (s.v > 2) { q.cash -= V3.tape; p.cash += V3.tape; heat(q, -V3.tapeHeat); news('tape', 'There\u2019s a tape of ' + q.name + ' shouting at a caterer. ' + q.name + ' paid ' + p.name + ' ' + money(V3.tape) + ' to stop it getting out. It got out.', q.i); } else { q.cash -= 100; heat(q, -15); news('tape', 'A tape of ' + q.name + ' shouting at a caterer has leaked. £100k in legal bills.', q.i); } }
    });

    /* 3. On stage */
    let plays = 0, phones = 0;
    act.forEach(p => {
      const m = mv[p.i];
      if (m.st === 'play') { plays++; add('playing', T.play); }
      if (m.st === 'phone') { phones++; add('coasting', -T.phone); heat(p, T.phoneHeat + (ev.id === 'scout' ? 8 : 0)); }
    });
    act.forEach(p => {
      const m = mv[p.i]; if (m.st !== 'sab') return;
      const q = s.p[m.tg], had = p.dirt[q.i] > 0, cost = sabCost(s0) * (had ? 2 : 1);
      p.sabs++;
      if (mv[q.i].b === 'gear') {
        p.cash -= cost; heat(p, -8); q.dirt[p.i]++; add('sabotage', -3);
        news('caught', word('caught', p.name, q.name, money(cost)), p.i);
      } else {
        if (had) p.dirt[q.i]--;
        q.cash -= cost; heat(q, -6); heat(p, 6); add('sabotage', -T.sab);
        news('sab', word('sab', q.name, money(cost)) + (had ? ', ' + word('personal') + '.' : '.'), q.i);
        H.notes[q.i].push('Someone in this band did that to you. Follow a bandmate to find out who, or guard your gear.');
      }
    });
    const encore = (plays >= 3 && ev.id !== 'pool') || plays === act.length || (act.length < 4 && plays === act.length);
    if (encore) {
      add('encore', T.enc * (ev.id === 'celeb' || ev.id === 'dog' ? 2 : 1));
      act.forEach(p => { if (mv[p.i].st === 'play') p.pts += T.encPts; if (p.r.id === 'frontman') { heat(p, 4); if (s.v > 2) p.cash += V3.encore; } });
    }
    H.encore = encore; H.plays = plays; H.phones = phones;

    /* 4. The money */
    const est = estimate(s0); H.est = [est[0], est[1]];
    const gate = r5(est[2] * (.88 + r() * .24)), sp = mv[lead.i].s, lone = act.length < 2;
    let kind = lone ? 'even' : two ? (grab.length === 1 ? 'lot' : 'even') : sp.k; if (kind === 'mate' && act.length < 3) kind = 'even';
    const skim = kind === 'skim' ? r5(gate * .25) : 0, decl = grab.length === 2 ? Math.round(gate / 2) : gate - skim;
    const f = shares(kind, lead.i, sp.m, act), pay = [0, 0, 0, 0], pt = [0, 0, 0, 0];
    let left = stop.pts;
    act.forEach(p => { pay[p.i] = Math.round(decl * f[p.i]); if (p !== lead) { pt[p.i] = Math.floor(stop.pts * (s.v > 2 ? 1 / act.length : f[p.i])); left -= pt[p.i]; } });
    pt[lead.i] = left;
    act.forEach(p => { p.cash += pay[p.i]; p.pts += pt[p.i]; });
    lead.cash += skim; lead.off += skim; /* off: money the rest of the band can't see */
    H.gate = decl; H.real = gate; H.skim = skim; H.kind = kind; H.mate = kind === 'mate' ? sp.m : null; H.pay = pay; H.pt = pt;
    const shorted = kind === 'lot' ? act.filter(p => p !== lead) : kind === 'mate' ? act.filter(p => p !== lead && p.i !== sp.m) : [];
    shorted.forEach(p => { p.dirt[lead.i] += s.v > 2 && kind === 'lot' ? (t === NIGHTS ? V3.lot6 : V3.lot) : 1; if (s.v > 2 && kind === 'mate' && V3.mate) p.dirt[sp.m]++; });
    if (kind === 'lot') { add('greed', -6 - (ev.id === 'strike' ? 8 : 0)); news('greed', two ? lead.name + ' grabbed 70% of the takings while ' + act.find(p => p !== lead).name + ' offered to share.' : word('lot', lead.name), lead.i); }
    if (grab.length === 2) { add('greed', -4); news('greed', act.map(p => p.name).join(' and ') + ' both tried to grab the takings. The promoter kept half.', lead.i); }
    if (two && !grab.length) news('kept', act.map(p => p.name).join(' and ') + ' shared the takings like adults.', lead.i);
    const again = kind === 'mate' ? cosy(s0, lead.i, sp.m) : 0;
    if (kind === 'mate') news('greed', word('mate', lead.name, N(sp.m)) + (again ? ', again. Everyone now has dirt on both.' : '.'), lead.i);
    if (again) { add('cosy', -4 * again); if (s.v < 3 || !V3.mate) shorted.forEach(p => { p.dirt[sp.m]++; }); }

    /* 5. Checking the books */
    const checkers = act.filter(p => mv[p.i].b === 'books' && p !== lead);
    act.filter(p => mv[p.i].b === 'books' && p === lead).forEach(p => H.notes[p.i].push('You were holding the purse, so the only books to check were your own.'));
    let busted = false;
    if (checkers.length && skim) {
      busted = true; const fine = skim + 40, o = act.filter(p => p !== lead);
      lead.cash -= fine; lead.off -= skim; o.forEach(p => { p.cash += Math.round(fine / o.length); p.dirt[lead.i]++; }); heat(lead, -10); add('scandal', -4);
      news('bust', lead.name + ' skimmed ' + money(skim) + ' and got caught. The band took it back, plus a £40k fine.', lead.i);
    } else checkers.forEach(p => { p.cash -= 20; p.off -= 20; H.notes[p.i].push('You checked the books. ' + lead.name + ' was clean. The accountant cost you £20k.'); });
    H.busted = busted;
    act.forEach(p => { if (p.r.id === 'fixer' && p !== lead && !busted && !two) H.notes[p.i].push(skim ? 'You\u2019ve seen the real figures. ' + lead.name + ' skimmed ' + money(skim) + '. Nobody else knows.' : 'You\u2019ve seen the real figures. ' + lead.name + ' didn\u2019t skim.'); });

    /* 6. Promises */
    const pl = lead.pledge;
    if (two) act.forEach(p => {
      if (!p.pledge || p.pledge.k !== 'even') return; const o = act.find(q => q !== p);
      if (!grab.includes(p)) { p.kept++; add('good faith', 3); heat(p, 3); }
      else { p.liar++; heat(p, -8); o.dirt[p.i]++; news('liar', p.name + ' promised an even split, then grabbed the money anyway.', p.i); }
    });
    else if (pl && pl.k !== 'none' && !lone) {
      const kept = pl.k === 'even' ? (kind === 'even' || (kind === 'skim' && !busted)) : kind === 'mate' && sp.m === pl.m;
      const could = pl.k !== 'mate' || (act.length > 2 && act.some(p => p.i === pl.m));
      if (kept) { lead.kept++; add('good faith', 3); heat(lead, 3); news('kept', pl.k === 'even' ? word('kept', lead.name) : word('mated', lead.name, N(pl.m)), lead.i); }
      else if (could) { lead.liar++; heat(lead, -8); act.forEach(p => { if (p !== lead && !(busted)) p.dirt[lead.i]++; });
        if (s.v > 1 && kind === 'mate' && !again && (s.v < 3 || !V3.mate)) shorted.forEach(p => { p.dirt[sp.m]++; }); /* the mate was in on it */
        news('liar', pl.k === 'even' ? word('lie', lead.name, 'an even split') : lead.name + ' promised to look after ' + N(pl.m) + '. That was a lie, and everyone now has dirt.', lead.i); }
    }

    /* 7. Backstage */
    act.forEach(p => {
      const m = mv[p.i];
      if (m.b === 'sign') add('autographs', ev.id === 'signing' ? 5 : 2);
      if (m.b === 'studio') { p.cash -= demoCost(s); p.off -= demoCost(s); heat(p, 10); H.notes[p.i].push('You cut a demo in secret. 10 more Heat.'); }
      if (m.b === 'tell') {
        const q = s.p[m.bt], V = s.hist.slice().reverse().find(h => h.mv[q.i].st === 'sab' && !h.news.some(n => n.k === 'caught' && n.who === q.i)), T = s.hist.slice().reverse().find(h => h.mv[q.i].b === 'tip');
        p.cash += BOOK; p.told = 1; heat(q, -6); let x = ' has nothing to hide. It\u2019s a very short book.';
        if (q.off > 0) { x = ' has been sitting on ' + money(q.off) + ' that nobody knew about.'; q.off = 0; act.forEach(z => { if (z !== q) z.dirt[q.i]++; }); }
        else if (V) { const z = s.p[V.mv[q.i].tg]; x = ' was the one who wrecked ' + (z === p ? 'the author' : z.name) + '\u2019s gear on night ' + V.t + '.'; z.dirt[q.i]++; }
        else if (T) { const z = s.p[T.mv[q.i].bt]; x = ' was the \u201Csource close to the band\u201D who sold out ' + z.name + ' on night ' + T.t + '.'; z.dirt[q.i]++; }
        news('book', p.name + '\u2019s tell-all is out, and it earned ' + money(BOOK) + '. The big revelation: ' + q.name + x, p.i);
      }
      if (m.b === 'tip') { heat(s.p[m.bt], -8); news('tip', word('tip', N(m.bt)), m.bt); }
      if (m.b === 'gear') { const hit = act.some(q => (mv[q.i].st === 'sab' && mv[q.i].tg === p.i) || (s.v > 2 && mv[q.i].pw && q.r.id === 'engine' && mv[q.i].pt === p.i)); if (!hit) H.notes[p.i].push('You guarded your gear all night. Nobody came near it.'); }
      if (m.b === 'follow') { const q = mv[m.bt], ks = { even: 'split it evenly', mate: 'split it with ' + (q.s.k === 'mate' ? N(q.s.m) : ''), skim: 'skim it', lot: 'take the lot' }; H.notes[p.i].push('You followed ' + N(m.bt) + '. On stage: ' + ({ play: 'played hard', phone: 'phoned it in', sab: 'sabotaged ' + (q.tg === undefined ? '' : N(q.tg)), solo: 'quit' })[q.st] + '. Voted for ' + N(q.v) + '. With the purse, they planned to ' + ks[q.s.k] + '.' + (q.pw ? ' They also used their trick.' : '')); }
    });

    /* Secret missions. Only ever mentioned to the player whose mission it is */
    if (s.v > 4) act.forEach(p => {
      const m = mv[p.i], q = mission(s0, s0.p[p.i]); if (q.done) return;
      const hit = { purse: voting && p === lead, skim: p === lead && skim > 0 && !busted, fan: voting && m.v === p.mis.tg, wreck: m.st === 'sab' && m.tg === p.mis.tg && mv[m.tg].b !== 'gear', books: m.b === 'books' && p !== lead }[q.id] ?? (m.st === q.id || m.b === q.id);
      if (!hit) return; p.mis = { ...p.mis, n: p.mis.n + 1 };
      if (p.mis.n >= q.need) H.notes[p.i].push('Secret mission complete. ' + money(q.pay) + ' is yours when the tour ends. Say nothing. Act normal. More normal than that.');
    });

    /* 8. Ex-members */
    solos.forEach(p => {
      const k = mv[p.i].so;
      if (k === 'chat') { p.cash += ex(s).chat; p.after += ex(s).chat; news('ex', word('chat', p.name), p.i); }
      if (k === 'slag') { p.cash += ex(s).slag; p.after += ex(s).slag; add('ex-members', -6); news('ex', word('slag', p.name, money(ex(s).slag)), p.i); }
      if (k === 'jam') { if (s.v > 2) { p.cash += V3.jam; p.after += V3.jam; } else p.pts += 6; add('ex-members', s.v > 2 ? V3.jamHype : 7); news('ex', word('jam', p.name), p.i); }
    });

    /* 9. Going solo */
    const quit = act.filter(p => mv[p.i].st === 'solo'); H.quit = quit.map(p => p.i);
    quit.forEach(p => {
      const b = { ...p, heat: H.before[p.i].heat }; let d = dealFor(b, s0.hype, s.v); if (quit.length > 1) d = Math.round(d / 2);
      p.solo = t; p.deal = d;  p.cash += d; p.pts = 0;
      if (p.r.id !== 'engine') s.p[2].cash += s.v > 2 ? V3.fee : 50;
      add('walkouts', -T.soloHype);
      news('solo', p.name + ' has gone solo. The deal is worth ' + money(d) + (quit.length > 1 ? ', half what it should be, because two people quit on the same night.' : '.'), p.i);
    });

    /* 10. Hype and what's next */
    act.forEach(p => { p.pledge = p.solo ? null : mv[p.i].pl || null; });
    s.hype = clamp(s.hype + dh, 0, 100); H.hype = s.hype; H.parts = parts;
    const rem = active(s);
    if (s.hype <= 0 && rem.length) {
      s.collapsed = t; s.over = true; rem.forEach(p => { p.cash -= 60; });
      news('end', 'The tour is cancelled. Album points are worth nothing, and everyone still in the band owes £60k.');
    }
    if (!rem.length) { s.over = true; s.empty = t; news('end', 'There is no band left. The tour is over.'); }
    if (t >= NIGHTS) s.over = true;
    if (s.over && s.v > 4) s.p.forEach(p => { const q = mission(s, p); if (q.done) p.bonus = q.pay; });
    /* Grudge matches are settled last, all at once, on what everyone's worth before any of them pay out */
    if (s.over && s.old) { const w = s.p.map(p => worth(s, p)); s.old.match.forEach(({ a, b }) => { if (w[a] === w[b]) return; const up = w[a] > w[b] ? a : b; s.p[up].bet += STAKE; s.p[a + b - up].bet -= STAKE; }); }
    H.after = s.p.map(p => ({ cash: p.cash, pts: p.pts, heat: p.heat }));
    H.board = s.p.map(p => ({ real: worth(s, p), paper: paper(s, p) }));
    H.head = headline(s, H, r); H.img = image(H, s); if (ev.img && H.img !== 'amp' && H.img !== 'car') H.img = ev.img;
    s.hist.push(H); if (!s.over) s.t = t + 1;
    return s;
  }
  function headline(s, H, r) {
    const N = i => s.p[i].name, has = k => H.news.find(n => n.k === k), v = STOPS[H.t - 1], w = k => N(has(k).who);
    if (s.collapsed) return 'It\u2019s over: tour dies in ' + v.c;
    if (H.quit.length > 1) return H.quit.map(N).join(' and ') + ' quit on the same night';
    if (H.quit.length) return pick(r, [N(H.quit[0]) + ' walks out', N(H.quit[0]) + ' goes solo', 'So long, ' + N(H.quit[0])]);
    if (H.busted) return pick(r, [N(H.lead) + ' caught with a hand in the till', 'We did the sums on ' + N(H.lead)]);
    if (has('book')) return pick(r, [w('book') + ' tells all', w('book') + ' has written a book', 'Chapter one: how ' + w('book') + ' suffered']);
    if (has('caught')) return pick(r, [w('caught') + ' caught sabotaging the band', 'It was ' + w('caught') + ' all along']);
    if (has('liar')) return pick(r, [N(H.lead) + ' lied to everyone', 'Never trust ' + N(H.lead), N(H.lead) + '\u2019s nose just got longer', 'Promises, promises, ' + N(H.lead)]);
    if (has('tape')) return pick(r, ['The ' + w('tape') + ' tape: we\u2019ve heard it', 'What ' + w('tape') + ' said to the caterer', w('tape') + ' sorry for \u201csandwich incident\u201d']);
    if (H.kind === 'lot') return pick(r, [N(H.lead) + ' takes the lot', 'Drinks are on ' + N(H.lead), N(H.lead) + ' buys a boat']);
    if (has('sab')) return pick(r, ['Who did this to ' + w('sab') + '?', 'Sabotage in ' + v.c, 'There\u2019s a snake in this band', 'One of you did this', 'Hide your amps']);
    if (has('stunt')) return pick(r, [w('stunt') + ' is at it again', 'Somebody fetch ' + w('stunt')]);
    if (H.encore) return pick(r, [v.c + ' didn\u2019t want them to leave', 'Best band in Britain, for one night', 'Encore in ' + v.c, 'They\u2019re actually good now', v.c + ' loses its voice']);
    if (H.plays <= 1) return pick(r, ['Was anyone trying?', v.c + ' wants its money back', v.c + ' has seen better buskers', 'The crowd left first']);
    return pick(r, ['An odd night in ' + v.c, 'Something\u2019s wrong with this band', 'Half a great gig', 'It was fine, says ' + v.c, 'Nobody died in ' + v.c]);
  }
  function image(H, s) {
    const has = k => H.news.some(n => n.k === k);
    if (s.collapsed) return 'amp'; if (H.quit.length) return 'car';
    if (H.busted || has('greed')) return 'money'; if (has('caught') || has('sab')) return 'mic';
    if (has('liar') || has('tip') || has('book')) return 'bus'; if (has('stunt') || has('tape')) return 'hotel';
    if (H.encore) return H.t === 6 ? 'drums' : 'v' + H.t; return H.plays <= 1 ? 'studio' : 'table';
  }
  /* Rebuild a whole tour. getMove(t, seat) returns a move, or null while that player still hasn't been. */
  function replay(g, getMove) {
    let s = init(g);
    while (!s.over) {
      const wait = [], ms = [];
      for (let i = 0; i < 4; i++) { let m = getMove(s.t, i); if (m === 'bot' || s.p[i].bot) m = botTurn(s, i); if (m) ms[i] = m; else wait.push(i); }
      if (wait.length) { s.wait = wait; return s; }
      s = resolve(s, ms);
    }
    s.wait = []; return s;
  }
  /* The leaderboard one player sees: their own true worth, and everyone else's as far as the public record goes. */
  const board = (s, me, was) => (was || s.p.map(p => ({ real: worth(s, p), paper: paper(s, p) }))).map((x, i) => ({ i, w: i === me ? x.real : x.paper })).sort((a, b) => b.w - a.w || a.i - b.i);
  const table = s => s.p.map(p => ({ i: p.i, w: worth(s, p) })).sort((a, b) => b.w - a.w);
  return { STAKE, GRUDGE, beefs, keysOf, legacy, reunion, why, rivals, MISSIONS, mission, botTurn, DAFT, roleOf, V3, demoCost, ex, BOOK, paper, duel, cosy, canTell, board, names, DIRT, dirtOn, ROLES, STOPS, EVENTS, NIGHTS, T, init, active, estimate, sabCost, dealFor, canSolo, ptValue, worth, shares, botMove, tidy, resolve, replay, table, money, rng };
})();
export default GS;
