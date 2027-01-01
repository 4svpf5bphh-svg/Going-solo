# Grudges (rules version 6)

Everything in versions 3 to 5 still applies. A band on its first tour plays exactly like version 5.

When a tour ends, anyone in it can get the band back together. That makes a new band underneath, so the finished tour stays put for anyone who hasn't read it. Everyone else gets a notification, and one tap puts them back in. Roles are dealt again. Players are recognised by the same secret key, and bots by name.

- **Grudge matches.** Each player's grudge is with whoever did them the most harm last time, judged on everything that came out at the end. When the tour ends, the richer of the two takes £50k off the other. All matches are settled at once, on totals before any of them pay out. Two people with a grudge against each other have one match.
- **The Golden Plunger.** Last time's winner holds it. It's worth nothing. If nobody has a grudge match with the holder, last time's runner-up gets one.
- If somebody doesn't come back, their grudges go with them.
- Nothing changes before the end: no money, votes, Hype or Heat. The matches are public, and so are the reasons, because last tour's secrets are already out.

`GRUDGE` in `engine.js` has the offences, how much each one hurts, and the wording. `legacy` packs up a finished tour and `reunion` works out who has come back. What `legacy` returns holds players' keys, so it must never be sent to a phone.

## Balance

Bots only, 8,000 second tours (`npm run balance -- 6 8000`). Bots don't go after their rivals, so real people may change this.

| | Version 6 |
|---|---|
| Frontman / guitarist / drummer / bassist wins | 24 / 28 / 24 / 25% |
| Last time's winner wins again | 24.5% |
| Grudge matches change who wins | 3.1% |
| Tours cancelled | 9.9% |

Starting with a piece of dirt on your rival was tried first. Anyone with two grudges against them won only 12% of tours, and Hype fell by 10, so it was dropped.
