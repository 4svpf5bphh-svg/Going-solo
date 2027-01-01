# Going Solo

Four bandmates. Six nights. Only one of you comes out of it rich.

An asynchronous multiplayer game about a rock band falling apart on the way to Download Festival 2004. One turn a day, no accounts: start a band, send your mates the link.

## How it fits together

- `public/` is the game people see. `engine.js` holds the rules, `daft.js` the jokes, `app.js` the screens.
- `src/band.js` is the server: one Cloudflare Durable Object per band. It keeps everyone's sealed turns, runs each night, and lets a stand-in play when time runs out.
- `src/redact.js` decides what each player is allowed to know. Nobody else's secrets leave the server until the tour is over.
- `src/push.js` and `public/sw.js` send and show notifications. The signing key is made on Cloudflare the first time it's needed and stays there, so there's nothing to set up and nothing secret in this repo.
- `public/music.js` plays the tunes in `public/music/`, which Josh made with Google Flow. Each one has loop points in `TUNES`; a new file needs new ones.
- `docs/rules-v3.md` is the full rules. Version 4 adds the daft nights, listed as `DAFT` in `engine.js`. Version 5 adds secret missions: see `docs/secret-missions.md`. Version 6 adds grudges between tours: see `docs/grudges.md`.

Each band remembers which version of the rules it started with. Never change how an old version plays: add a new one.

## Running it

    npm install
    npm run dev          # play it on your own machine
    npm test             # rules and secrecy checks
    npm run balance      # who wins, over 20,000 bot tours
    npm run deploy       # put it live on Cloudflare

`npm run test:server` plays whole tours against a server running on port 8799 (`npx wrangler dev --port 8799`).

`test/push.test.mjs` checks notifications. Its first lines say how to run it.

A band, its chat and its photos are deleted 60 days after anyone last plays.

Icons from [Lucide](https://lucide.dev) (ISC licence).
