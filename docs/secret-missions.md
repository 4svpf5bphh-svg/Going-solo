# Secret missions (rules version 5)

Everything in `rules-v3.md` and the daft nights still applies. Version 5 adds one thing.

Each player is dealt one of 11 missions when the tour starts. All four are different. Nobody else can see yours until the tour is over.

- The money is added when the tour ends, never before, so the leaderboard can't give it away. It's paid even if the tour is cancelled.
- If you go solo with it unfinished, it stays unfinished. If you finished it first, you keep the money.
- A mission about a bandmate can't be finished once that bandmate has left.
- Missions that need a vote for the purse can't progress when only two of you are left.
- Bots and stand-ins usually have a go at theirs.

| Mission | What you do | Pays | Bots finish it | Dealt it, wins |
|---|---|---|---|---|
| Feed the tabloids | Ring the papers on 3 nights | £60k | 87% | 26% |
| Private eye | Follow a bandmate on 3 nights | £65k | 76% | 26% |
| Health and safety | Guard your gear on 3 nights | £45k | 78% | 28% |
| Star of the bingo hall | Sign autographs on 3 nights | £60k | 87% | 27% |
| The auditor | Check the books on 2 nights when somebody else has the purse | £75k | 73% | 24% |
| Hold this for me | Get voted the purse on 2 nights | £120k | 40% | 23% |
| Light fingers | Skim the purse once and get away with it | £90k | 47% | 24% |
| Secret admirer | Vote for a named bandmate on 3 nights | £55k | 98% | 24% |
| Nothing personal | Sabotage a named bandmate on stage once, without getting caught | £60k | 93% | 24% |
| Half asleep | Phone it in on 3 nights | £60k | 86% | 25% |
| Mum's in the crowd | Play your heart out on 5 nights | £50k | 96% | 24% |

The drummer's trick doesn't count as sabotage for "Nothing personal". That has to be done on stage.

## Balance

From 20,000 bot-only tours (`npm run balance`). These are bots, so treat them as a guide until real people have played.

| | Version 4 | Version 5 |
|---|---|---|
| Frontman / guitarist / drummer / bassist wins | 22 / 27 / 26 / 25% | 24 / 28 / 24 / 25% |
| Tours cancelled | 11.5% | 10.3% |
| Median winning total | £718k | £766k |

A player who has a go at their mission wins 25% of tours. The same player ignoring it, while the others do theirs, wins 17%.
