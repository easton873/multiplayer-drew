# Multiplayer Drew

A real-time multiplayer strategy / tower defense game.

## Playing

There are two ways to run it.

**1. In the browser (GitHub Pages, no server).** Open the site, join, and the waiting screen shows an
invite link. Send it to friends: opening it takes them to the join screen of *your* game (up to 7 friends).
The game engine runs in a Web Worker in the host's tab, so the host must keep that tab open.
Friends connect over PeerJS (WebRTC): the public PeerJS server only introduces browsers to each other, and
game traffic goes directly between tabs. The host id is random and changes on every page load.

**2. As a server (LAN / everyone joins the same machine).** Run `npm start`. It builds the game and starts the
Node server, then opens `http://localhost:3000/?server`. Friends on the network open
`http://<your-ip>:3000/?server` (printed in the console). Same game, but it runs in Node over Socket.IO.

| URL | Mode |
| --- | --- |
| `/` | host: engine runs in this tab, invite link on the waiting screen |
| `/?join=<id>` | guest: join a friend's browser game |
| `/?server` | talk to the Node server (`npm start`) |

The Node server redirects `/` to `/?server`, so people who use it never land in browser-host mode.

## Deploying to GitHub Pages

`.github/workflows/pages.yml` runs the tests, builds with Vite and publishes `dist/` on every push to `main`.
One-time setup in the repo: **Settings → Pages → Source: GitHub Actions**, then set the custom domain
`multiplayerdrew.eastongibson.com` there and add a DNS `CNAME` record for `multiplayerdrew` pointing to
`<github-user>.github.io`.

## Development

- `npm run dev` - Vite dev server (browser-host mode; add `?server` with `npm start` running for server mode)
- `npm test` - Mocha tests
- `npm run build` - build to `dist/`

## How it fits together

The engine in `src/server/game/` only talks to the small `GameSocket` / `GameIO` interfaces in
`src/shared/transport.ts`, so the same code runs behind Socket.IO in Node (`src/server/server.ts`) or in a
browser worker (`src/client/net/engine.worker.ts`). Browser networking lives in `src/client/net/`:
`host.ts` / `guest.ts` (PeerJS), `connection.ts` (picks the mode from the URL), `invite.ts` (invite UI).
Everything a guest sends is size-checked, rate-limited and limited to known event names before the engine sees it.
PeerJS 1.5.4 is loaded on demand from jsDelivr with an integrity hash, so nothing extra is bundled.
