/* The silly bits. Nothing in here touches the money. */
import GS from './engine.js';
const shuffle = (a, seed) => { const r = GS.rng(seed); return a.map(x => [r(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]); };

const ADS = [
  'FOR SALE: drum kit, slightly chlorinated. Buyer collects. Bring a net.',
  'WANTED: bassist. Must own van. Bass optional.',
  'LOST: one sense of perspective, somewhere between Sheffield and Glasgow.',
  'FOR SALE: 380 boiled eggs. Also 1 window, as new, recently opened.',
  'GUITAR LESSONS. Learn the first half of any song. \u00a38.',
  'TO LET: rehearsal room above a dog groomer\u2019s. Some barking. No metal after nine, the poodles don\u2019t like it.',
  'FOR SALE: leather trousers. Worn once. Took two hours to get off. Scissors included.',
  'TRIBUTE ACT seeks fifth member. We have four Ringos.',
  'TATTOO REMOVAL. Names, faces, potatoes. No judgement. Some judgement.',
  'FOUND: swan. Answers to nobody.',
  'PSYCHIC ROADIE available. You know how to reach me.',
  'FOR SALE: smoke machine. Also, if anyone\u2019s seen it, our singer.',
  'HORSE seeks quiet hotel. No musicians.',
  'MANAGER with own briefcase seeks band with own money.',
  'FOR SALE: tour bus, 13ft 4in. Was 14ft 2in.',
  'LEARN THE TAMBOURINE in only six years.',
  'WANTED: anyone who remembers what the third verse was.',
  'FREE TO GOOD HOME: drummer. House-trained. Will only eat beige food.',
  'MAGICIAN available for weddings, gigs, elections.',
  'LOST: left shoe, size 9, mid-stage-dive. Reward if it\u2019s the other one\u2019s match.',
  'CARAVAN to swap for dignity. No timewasters.',
  'WANTED: triangle player. Must have references.',
  'FOR SALE: fog horn. Neighbours forcing sale.',
  'BANJO free to anyone who\u2019ll take it far away.',
  'VOCAL COACH. I can\u2019t promise anything. I\u2019ve heard you.',
  'CUSTARD wanted, large quantities. Don\u2019t ask.',
  'BADGER for hire. Previous stage experience.',
  'FOR SALE: 2,000 T-shirts with the band\u2019s name spelt wrong. \u00a31 each, or \u00a32 to make us stop talking about it.'
];
const LETTERS = [
  ['I paid \u00a318 to see this band and my wife enjoyed the car park more than the gig. The car park has a better drummer.', 'Clive, Nuneaton'],
  ['Why does nobody write songs about pensions any more?', 'Maureen, Crewe'],
  ['My son wants to be in a band. I\u2019ve shown him your paper and now he wants to be an accountant. Thank you.', 'Relieved, Hull'],
  ['I was at the gig in 1987 and it was better then. I was seven. It was a different band. I stand by it.', 'Gary, Corby'],
  ['Could whoever borrowed my ladder for the lighting rig please bring it back? The cat is still up there.', 'Jean, Camden'],
  ['Is it me, or is the singer wearing my old curtains?', 'Pat, Wolverhampton'],
  ['You gave them one star. I\u2019ve been following them for years and that\u2019s generous.', 'Their own merch man'],
  ['My husband went to your gig for a pint in 2002. If you see him, his tea\u2019s in the dog.', 'Linda, Mansfield'],
  ['I asked the drummer for an autograph and he counted me in first.', 'Tariq, Derby'],
  ['Please play something my budgie knows.', 'Doreen, Rhyl'],
  ['I\u2019ve listened to the album backwards and it\u2019s a recipe for flapjacks. They were dry.', 'Neil, Goole'],
  ['To whoever threw the bra on stage: that\u2019s my good one. It was on the line.', 'Mrs Patel, Oadby'],
  ['I\u2019m a roadie. I\u2019m still at the last venue. Hello?', 'Big Dave, a car park'],
  ['I\u2019m the swan\u2019s solicitor. Kindly stop printing its picture.', 'Name supplied']
];
const SCOPE = [
  'Today you will be asked to play quieter. You will not know how.',
  'Someone close to you is keeping a secret. It\u2019s the tempo.',
  'A tall stranger will ask you to move your car.',
  'Saturn is in your house. It has eaten your crisps.',
  'Romance is in the air. Unfortunately you\u2019re in the van.',
  'Lucky number: 4. Count to it. Keep going. Nobody\u2019s asked for more than that.',
  'You\u2019ll come into money today, then a bandmate will explain why you haven\u2019t.',
  'Mercury is in retrograde. So is your left foot.',
  'A new romance begins with the words \u201cIs that your kit blocking my drive?\u201d',
  'You\u2019ll be mistaken for the bassist. Stay calm. Breathe.',
  'Good news about the sticks. Bad news about where they are.',
  'Your ruling planet has asked for its money back.',
  'Avoid water, horses, and anyone who says \u201ctrust me\u201d.'
];
const STARS = {
  hot: ['Five stars. I cried. I also had something in my eye, but mostly I cried.', 'Four stars. I\u2019d have given five but the man next to me was sick in my hood.', 'Five stars. My ears have filed a complaint.', 'Four stars. I hugged a stranger. He\u2019s moved in.', 'Five stars. I\u2019ve named my baby after the bass solo.', 'Four stars. I lost a shoe and gained a purpose.'],
  ok: ['Three stars. I\u2019ve had better nights and I\u2019ve had worse soup.', 'Three stars. Everyone was definitely there.', 'Two and a half stars. The half is for the lighting, which was trying.', 'Three stars. Music happened.', 'Two stars, and a third for the chips outside.', 'Three stars. My nan liked it, but she likes everything.'],
  bad: ['One star. The fire exit got the biggest cheer of the night.', 'One star. At one point the crowd started playing the quiet game, and won.', 'No stars. I\u2019d like my bus fare back.', 'One star. The soundcheck was the highlight, and I missed the soundcheck.', 'One star. A moth landed on the mic, and things improved.', 'No stars. I\u2019ve seen more energy in a garden centre.']
};
const SHOP = ['Our astrologer writes for drummers only. Everyone else can read a watch.', 'This paper is 45p. You get what you pay for.', 'No swans were harmed. Several roadies were.'];

export function paper(seed, H) {
  const n = H.t - 1, ads = shuffle(ADS, seed + ':ads').slice(n * 3, n * 3 + 3), kind = H.encore ? 'hot' : H.plays >= 2 ? 'ok' : 'bad', stars = shuffle(STARS[kind], seed + ':st' + kind)[n % 6];
  return { ads, stars, letter: shuffle(LETTERS, seed + ':let')[n], scope: shuffle(SCOPE, seed + ':sc')[n], foot: SHOP[n % 3] };
}

/* One photo call a night. Only ever about things everybody can already see. */
const DAFT_ASK = {
  eggs: ['You have eaten forty boiled eggs. Show us the fortieth.', 'The morning after the eggs'],
  swan: ['Do your best swan. Full neck. Real menace.', 'Negotiating with the swan'],
  horse: ['You\u2019ve just opened your hotel door and there\u2019s a horse. Go.', 'Artist\u2019s reaction to horse'],
  magic: ['The magician has just found your vote behind your ear. React.', 'Is this your card?'],
  pool: ['You\u2019ve found the drum kit. It is underwater. Face, please.', 'Hearing the news about the kit'],
  dog: ['There are eleven people and a dog out there. Give us a stadium face anyway.', 'Playing to the dog'],
  signing: ['You\u2019ve been at this table for three hours. Nobody is coming. Smile.', 'Still smiling'],
  tattoo: ['Look exactly like your tattoo. You are a potato.', 'The likeness is uncanny']
};
const LBL = { caught: 'Caught red-handed', bust: 'Skimming the takings', liar: 'Telling porkies' };
const ASK = {
  caught: ['You\u2019ve been nicked. Face the front, chin down, no smiling.', 'The officer has asked what the pliers are for. Think fast.'],
  bust: ['You\u2019ve just been caught skimming. Look innocent.', 'They\u2019ve found the money. It was in your sock. Act surprised by your own sock.'],
  liar: ['You\u2019ve been caught lying to your own band. Look hurt that anyone noticed.', 'You promised. They all heard you. Point at somebody else.', 'Your mum\u2019s read the paper. Show us the face you\u2019re going home with.'],
  stunt: ['You\u2019re up a lighting rig and you\u2019ve just remembered about heights.', 'The fire brigade would like a word. Look magnificent anyway.'],
  greed: ['You\u2019ve got the money. Look like somebody who hasn\u2019t got the money.', 'Somebody\u2019s asked you to pay for the chips. Show us your shock.', 'You\u2019re rich and nobody likes you. Show us both.'],
  purse: ['You\u2019re holding the purse tonight. Look trustworthy. Try harder.', 'Do a passport photo, for a passport you\u2019re about to need.', 'You\u2019ve just been told it\u2019s your round.']
};
const askFor = (s, H, k) => ASK[k][s.hist.filter(h => h.t < H.t && h.news.some(n => n.k === k)).length % ASK[k].length];
export function shoot(s, H) {
  const f = k => H.news.find(n => n.k === k && n.who >= 0);
  if (H.quit.length) return { i: H.quit[0], k: 'album', ask: 'You\u2019ve gone solo. We need an album cover. Gaze past us, as if at a lake.', cap: 'Solo' };
  for (const k of ['caught', 'bust', 'liar']) if (f(k)) return { i: f(k).who, k: 'mug', cap: LBL[k], ask: askFor(s, H, k) };
  if (f('stunt')) return { i: f('stunt').who, k: 'pic', ask: askFor(s, H, 'stunt'), cap: 'Regrets nothing' };
  if (f('greed')) return { i: f('greed').who, k: 'pic', ask: askFor(s, H, 'greed'), cap: 'No comment' };
  const d = DAFT_ASK[H.ev.id], act = s.p.filter(p => !p.solo || p.solo > H.t); if (!act.length) return null;
  const who = H.ev.id === 'tattoo' ? f('daft')?.who : act[H.t % act.length].i;
  if (d && who >= 0) return { i: who, k: 'pic', ask: d[0], cap: d[1] };
  return { i: H.lead >= 0 ? H.lead : act[0].i, k: 'pic', ask: askFor(s, H, 'purse'), cap: 'Trustworthy' };
}
const ALBUMS = [n => 'It Was Always Me', n => 'Songs About My Own Face', n => 'Unplugged (From You Lot)', n => 'Sensitive, But Hard', n => n + ' Sings ' + n, n => 'Who Needs a Drummer?', n => 'Lake', n => 'I\u2019m Fine: The Album'];
const TRACKS = ['You\u2019re All Just Jealous', 'My Lawyer\u2019s Eyes', 'Ballad of the Service Station', 'I Carried That Band (Reprise)', 'Saxophone, Regrettably', 'Mum Says It\u2019s Good', 'Eleven Minutes of Wind'];
export const album = (seed, i, name) => ({ title: shuffle(ALBUMS, seed + ':alb')[i](name), hit: shuffle(TRACKS, seed + ':trk')[i], price: ['99p', '\u00a31.99', '50p', 'Free with petrol'][i] });
const LAST = ['at a service station on the M6, signing a napkin nobody had asked for', 'getting into a taxi with both of the good amps', 'telling a barmaid it was \u201cmore of a solo project really\u201d', 'walking out of the dressing room with the whole cheeseboard'];
const REWARD = ['\u00a34 and a Twix', 'the good seat in the van', 'half a pasty', 'we\u2019ll stop ringing'];
export const missing = (seed, i) => ({ last: shuffle(LAST, seed + ':last')[i], reward: shuffle(REWARD, seed + ':rew')[i] });

/* The bots. Each has exactly one thing going on. */
const QUIRK = [
  ['Denise would have loved tonight. Not that I\u2019m thinking about Denise.', 'This next one\u2019s about Denise. They\u2019re all about Denise.', 'Does anyone else think that lamppost looks like Denise?', 'I\u2019m over it. I drove past her house to check, and I\u2019m over it.', 'Denise\u2019s new bloke does kitchens. KITCHENS.', 'I texted Denise the setlist. She\u2019s put \u201cwho is this\u201d.', 'Denise said I never listen. Or something like that.'],
  ['Anyone want to buy a hot tub? It\u2019s in the van. You\u2019re sitting on it.', 'I can do you forty phone chargers for a tenner. Don\u2019t ask what phone.', 'Selling a canoe. Barely sunk.', 'Quick question. Does anybody need a stairlift?', 'I\u2019ve got a bloke who can get us cheese. Serious amounts of cheese.', 'Last chance on the hot tub.', 'I\u2019ve sold the spare tyre. Good price, too.'],
  ['Ranked every service station on this route. You don\u2019t want to know about Keele.', 'I\u2019ve been counting to four all day. You\u2019re welcome.', 'Did you know a drum is just a table that\u2019s angry?', 'My nan\u2019s coming tomorrow. Nobody swear. She\u2019ll be doing the swearing.', 'I can hear the snare when I close my eyes. I can hear it now. Is someone hitting my snare?', 'I\u2019ve eaten something from the glovebox.', 'I\u2019ve named the kick drum. I\u2019m not ready to talk about it.'],
  ['I made tea. I made one tea.', 'Somebody has used my mug. I know who. I\u2019ll wait.', 'I\u2019ve been keeping a diary of this tour. It\u2019s mostly your names, underlined.', 'You lot are loud for people with so much to hide.', 'I\u2019m not angry. I\u2019m a bassist. This is my face.', 'I read the contract. Nobody else read the contract, did they?', 'The anorak has eleven pockets. I know what\u2019s in nine of them.']
];
export const quirk = (seed, i, n) => shuffle(QUIRK[i], seed + ':qk' + i)[n % 7];

const WHERE = {
  win: ['bought a castle, and can\u2019t find the kitchen.', 'owns a racehorse. It won\u2019t look them in the eye.', 'lives in Surrey and describes this as \u201cthe country\u201d.', 'paid for a statue of themselves in Leicester. It\u2019s facing a bin.'],
  solo: ['released a second solo album. It is one long flute note.', 'played a cruise ship for eleven years. Nobody had told them it had docked.', 'does voiceovers for a chain of carpet shops, in tears.', 'has gone on a podcast to say there are no hard feelings. It\u2019s four hours long.'],
  liar: ['became an estate agent and has never been happier.', 'went into politics and was considered a bit much.', 'sells timeshares in a country that won\u2019t confirm it exists.'],
  rest: ['runs a falconry centre in Kettering. It has one falcon, and it\u2019s on holiday.', 'teaches recorder to forty children. It sounds like a hinge.', 'holds the county record for parallel parking.', 'opened a tribute pub to the band. It\u2019s a vape shop now.', 'married the swan\u2019s solicitor.', 'is still in the van.', 'judges marrows. Has received threats.', 'invented a type of sock. Ask them about the sock. Don\u2019t ask them about the sock.', 'is the voice of a lift in Derby.', 'sells boiled eggs, and won\u2019t say where they came from.']
};
export function where(seed, s, T) {
  const w = Object.fromEntries(Object.entries(WHERE).map(([k, a]) => [k, shuffle(a, seed + ':w' + k)]));
  return T.map((x, n) => { const p = s.p[x.i]; return { i: x.i, x: (n === 0 ? w.win : p.solo ? w.solo : p.liar && w.liar.length ? w.liar : w.rest).shift() }; });
}
