# Going Solo: full rules spec (rules version 3)

An asynchronous multiplayer game for four. Six nights, one sealed visit per player per night. A night resolves when everyone is in, or when someone leaves without the stragglers after the deadline (12, 24 or 72 hours). Bots fill empty seats.

**Win condition:** highest final worth = cash + (album points × point value) − £45k for each piece of dirt others still hold on you. In bot-only tours the winner's median is about £720k, so one piece of dirt is worth about 6% of a winning score.

## Shared and personal numbers

| Name | What it does |
|---|---|
| Hype (0 to 100, starts at 50) | Shared. Sets the takings and the value of album points. At 0 the tour is cancelled: points are worthless and everyone still in the band loses £60k. |
| Cash | Personal. Can go negative. |
| Album points | Personal. Each is worth £0.18k × Hype at the end. Lost if you go solo. |
| Heat (0 to 100) | Personal. Needed to go solo, and sets the size of the deal. Others see only a rough level. |
| Dirt | Held by one player on another. Spend it to double a sabotage, or keep it and it costs them £45k at the end. |

## Venues

| Night | Venue | Base takings | Album points | Pressure (Hype lost) |
|---|---|---|---|---|
| 1 | Camden Underworld | £120k | 12 | 6 |
| 2 | Rock City | £180k | 14 | 8 |
| 3 | Barrowland | £260k | 16 | 10 |
| 4 | Whisky a Go Go | £340k | 18 | 12 |
| 5 | Budokan | £480k | 26 | 14 |
| 6 | Download | £400k | 34 | 15 |

Takings = base × (0.55 + Hype ÷ 110) × a random 0.88 to 1.12. One random event changes each night (for example takings up 25%, sabotage costs double, or votes made public).

## Roles (dealt at random)

Everyone starts with £40k.

| Role | Heat | Edge | Trick, once per tour |
|---|---|---|---|
| Frontman | 20 | Every encore earns £30k and 4 Heat | +15 Heat, −6 Hype |
| Guitarist | 10 | Points pay 10% more, but needs 55 Heat to go solo | Takes 1 point from each bandmate |
| Drummer | 10 | Gets £50k from anyone who goes solo. Own solo deal pays 25% less | Sabotage at no cost to Hype. Untraceable, unless the target guarded their gear, in which case the drummer is named and pays. Dirt never doubles it |
| Bassist | 14 | Always learns if the purse was skimmed. Own solo deal pays 10% less | Takes £40k and 12 Heat from one bandmate |

## The sealed visit

**1. Vote for the purse.** No voting for yourself. A tie goes to whoever has the least public cash.

**2. Your plan for the money, used only if you win.** Four presets, pre-filled with last night's choice. **The plan covers the cash only. Album points always split evenly**, with any left over going to whoever holds the purse.

- Even: equal shares.
- Look after a mate: you two get 35% each (40% each with three in the band). The others get dirt on you.
- Skim: you secretly take 25%, then split the rest evenly.
- Take the lot: 70% to you, −6 Hype, and everyone gets one piece of dirt on you, **or two each on night 6**.

**3. On stage.**

- Play hard: +6 Hype. Three or more playing hard (or everyone, in a smaller band) is an encore: +5 Hype, and 3 points each for those who played hard.
- Phone it in: +14 Heat, −3 Hype.
- Sabotage: the target loses £30k + £20k × night number, doubled if you spend dirt. You gain 6 Heat, they lose 6, and the band loses 9 Hype. It's anonymous unless they guarded their gear, in which case you're named and pay the bill.
- Go solo (nights 3 to 5, 50 Heat): see below.

**4. Backstage, from night 2. Pick one.**

- Sign autographs: +2 Hype.
- Guard your gear.
- Cut a secret demo: £25k for +10 Heat.
- Check the books: catches a skim. The money goes back with a £40k fine, and everyone gets dirt. It costs you £20k if the purse was clean.
- Follow someone: privately learn everything they did.
- Ring the papers: −8 Heat to someone, anonymously.

**5. A public promise for tomorrow's purse.** An even split, looking after someone, or nothing. Keeping it gives +3 Hype and +3 Heat. Breaking it costs 8 Heat and gives everyone dirt on you. An undetected skim counts as keeping an even-split promise.

## How dirt is earned

- Being short-changed by an unequal split.
- A broken promise.
- A skim that's caught.
- Catching someone sabotaging you.
- A tell-all that exposes someone.

## Going solo

Deal = Heat × 4.6 + Hype × 3.5 (in £k), less the drummer's £50k. Each walkout costs the band 17 Hype. **If two people quit on the same night, both deals are halved.** You keep your cash and lose your points.

Ex-members still get a turn each night: a chat show (+£50k), selling a story (+£20k, −6 band Hype) or guesting (+£80k, +6 band Hype).

## Guardrails

- **Pacts:** the second time the same two players cut each other in, the others get dirt on both and Hype drops 4, then 8, then 12. If the first deal breaks a promise, the mate gets dirt on them too.
- **Down to two:** no vote. Each secretly shares or grabs. Share/share is half each, grab beats share 70 to 30, and if both grab the promoter keeps half.
- **Last place:** from night 5, whoever is last on the public leaderboard can sell a tell-all for £80k. It reveals one true secret about a bandmate. One deal per tour.
- **Public leaderboard:** shows worth from public information only. Skimmed money and secret spending stay hidden. Bots use the same public figures. A player with hidden money can therefore look last and take the tell-all. That happens in about 9% of tell-alls and is intended.

## Simulation results

All figures are from bots and scripted strategies.

**The last-night purse.** How often the holder goes on to win, by plan:

| Plan on night 6 | Version 2 | Version 3 |
|---|---|---|
| Even | 27% | 29% |
| Look after a mate | 33% | 26% |
| Skim | 20% | 21% |
| Take the lot | **59%** | **24%** |

**Two players working together.** They'd win 50% between them by chance:

| Strategy | Version 2 | Version 3 |
|---|---|---|
| Both honest, both always play hard | 65% | 71% |
| Honest, vote for each other, never attack each other | 71% | 79% |
| Honest all week, then one late deal | **79%** | **72%** |
| Full pact all week | 39% | 25% |
| "Skim swap": vote for each other and always skim | 70% | 73% |

**Roles.** Share of bot-only tours won (frontman / guitarist / drummer / bassist): 20/29/32/19 in version 2, **23/26/26/26** in version 3. With mixed play styles, version 3 gives 26/23/24/26.

**One player rushing a solo deal** (25% is par):

| Quits on | Frontman | Guitarist | Drummer | Bassist |
|---|---|---|---|---|
| Night 3 | 32% | 28% | 30% | 23% |
| Night 4 | 36% | 28% | 32% | 29% |
| Night 5 | 31% | 23% | 39% | 31% |

**Ex-member choices.** Win rate when the band is healthy: chat show 28%, sell a story 30%, guest 27%.

## What was changed from the version 2 review, and why

- **Adopted:** two pieces of dirt each on night 6, points always split evenly, drummer's trick caught by guarded gear, guitarist takes 1 point, bassist starts level and gets paid by the tape, cheaper demo, encore money for the frontman.
- **Not adopted, dirt on the accomplice for a first deal:** splitting points evenly already brings the late deal down to 72%. Adding this too cuts the pact to 10% and makes the option close to pointless.
- **Changed, ex-member payouts:** the suggested £55k / £30k plus dirt / £70k made selling a story the clear worst pick (22%, against 30% and 25%). £50k / £20k / £80k levels them.
- **Correction:** the drummer's trick was never doubled by dirt, so it was worth up to £150k, not £300k. The "sound desk is smoking" event is the only thing that doubles it.

## Open questions

1. Being loyal to one bandmate (79%) is the strongest pair strategy. Against bots that may be fine. Will two real mates make it dull for the other two?
2. Going solo still beats par for most roles. Will humans spot it coming and bring down that player's Heat?
3. Does the bassist's knowledge turn into blackmail once real people are talking?
