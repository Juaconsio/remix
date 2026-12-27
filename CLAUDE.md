# CLAUDE.md

Remix is a multiplayer music party game: players join a room from their phones and play
`classic` (place songs on a timeline by year) or `rosco` (Pasapalabra-style letters).

## Architecture

pnpm workspace, **Vite + Express**, NOT Next.js.

- `frontend/` — React + Vite + TypeScript, Socket.io client, Zustand stores. Dev on :3000.
- `backend/` — Express + Socket.io + TypeScript. Dev on :4000. Socket handlers live in
  `src/index.ts`; game logic in `src/rooms/`.
- Production is a single service: the backend serves the built frontend and Socket.io on
  the same origin. Deploy (Dockerfile, `render.yaml`, env vars) is documented in `README.md`.

Sources of truth — read them instead of keeping a copy here:

- Socket events: `ClientToServerEvents` / `ServerToClientEvents` in `frontend/src/types/socket.ts`.
- REST routes: `backend/src/index.ts`.
- Backend env vars: `backend/.env.example` (copy it to `backend/.env` before the first run).

## Commands

```bash
pnpm check        # typecheck + lint + test; CI runs these plus `pnpm build` on every push
pnpm build
pnpm dev          # Docker: backend, frontend and a cloudflared tunnel
pnpm dev:build    # first run or after Dockerfile changes
pnpm down
```

Without Docker: `pnpm -C backend dev` (loads `backend/.env`), `pnpm -C frontend dev` and
`pnpm tunnel`.

- `pnpm tunnel` publishes :3000 (`TUNNEL_PORT` to change it) on a temporary
  `trycloudflare.com` URL and prints its QR once it is reachable — the way to try the game
  on phones without deploying. Needs `cloudflared` on the PATH. The Docker `cloudflared`
  service does the same, with the URL only in its logs.
- Vite has no `strictPort`: if :3000 is taken it silently moves to the next free port.
- Vite proxies `/api` and `/socket.io` to `BACKEND_ORIGIN` (default `http://localhost:4000`;
  Docker sets `http://backend:4000`). The Socket.io client connects to `VITE_BACKEND_URL`,
  or to the page origin when it is unset.
- Without `YOUTUBE_API_KEY` the `/api/youtube/*` routes answer 500.
- Tests are Vitest, `*.test.ts` next to the code: `rosco.test.ts` and `roomManager.test.ts`
  (classic mode, with `fs` mocked so it never writes `dev-rooms.json`).
- `backend/src/index.e2e.test.ts` boots the real backend on a free port and plays a full
  classic game (3 players) and a full rosco with `socket.io-client`. It runs inside
  `pnpm test`; any change to socket handlers or game rules must keep it green before review.
  It covers the protocol, not the UI.
- The backend builds with `tsconfig.build.json`, which leaves the tests out: the Docker
  stage installs only the backend's deps, without `vitest`. The image installs each package
  from its own `backend/pnpm-lock.yaml` / `frontend/pnpm-lock.yaml`, so a dependency change
  must also update that lockfile (`pnpm install --lockfile-only --ignore-workspace`).
- In dev, rooms persist to `backend/dev-rooms.json` (survives hot reload). With
  `NODE_ENV=production` they live only in memory.

## Game modes

`config.mode` picks the game. The lobby is shared; `game:start` branches and the client
routes to `/game/:code` or `/rosco/:code`.

### Classic

Status: `lobby` → `setup` → `round_active` → `validating` → (next turn or) `finished`.

`game:start` deals every player 3 revealed `startingOptions` and opens the pregame (below).
Each player picks one with `game:pregame:ready { songId }`: it starts their timeline without
scoring and the other two go back into the deck. Whoever has not picked when the pregame
ends gets one of their options at random.

Each turn the active player emits `game:flip` (draws a card) → `game:select` (picks a
timeline position) → `game:place` (confirms). The reveal stays on screen until the host emits
`game:next`: the result is when the table reacts, and only the host knows whether the player
earned the token (`game:token:award`).
`game:skip` discards the current card. A correct placement scores 1; the game ends when a
player reaches 7 or the deck runs out.

After `game:place` the room goes through `stealing`: everyone else with tokens answers whether
they believe the placement. Believing emits `game:steal:pass`; doubting is client-only until
the player picks a place, and only `game:steal` spends the token. `game:steal:doubt` just makes
sure the doubter has 10 s left to pick, once per player. The window is
`room.stealWindowMs`: 10 s, or 20 s while someone deciding has never faced a steal
(`player.knowsSteal`).

Rules are taught by one-time tips (`Tip`, `helpStore.seenTips`); the full text per mode is
`HELP` in `frontend/src/utils/rules.ts`, which also mirrors the backend's rule constants.

Drawing and listening are one tap: the client emits `game:flip` and starts `room.deck[0]` in
the same handler, so playback stays inside the user gesture. Hiding the deck from clients
would break this; the server would have to send the next card's track first.

`config.audioOutput` picks where the track plays when the active player taps play:
`everyone` relays `game:audio:started` as `game:audio:play` to the rest of the table, `turn`
relays nothing, and `host` plays nothing on the active player's phone and relays only to the
host (when the host has the turn, it plays locally and nothing is relayed). Rooms saved in
`dev-rooms.json` with the old `syncAudio` flag are migrated on load.

### Rosco

`game:start` draws `room.rosco.boards` with `dealBoards()` (`roscoPacks.ts`): one shared board
in `paralelo`, one per player in `turnos`. Boards share the letters and never a song, so a
letter without a song for everyone is left out. `room.roscoPlayed` keeps what the table already
heard and the rematch prefers the rest. The room stays in `round_active` until every board is done.

The host both plays and judges: only they emit `rosco:*`, and only they receive the answers.
`publicRoom.ts` sets `song` to `null` on every unresolved cell for everyone else.
Audio plays only on the host's device: `audioOutput` does not apply, because relaying the
track (or the pack's `/api/youtube/playlist-map`) would hand the answer to everyone else.

`room.rosco.last` is the letter just judged, shown to everyone with its answer; a passed letter
carries no song because it comes back.

In `turnos`, a hit keeps the turn (up to `MAX_STREAK`, mirrored in `rules.ts`) and a miss or *pasapalabra* passes it; passed letters come
back on the next lap. Disconnected players are skipped and their board no longer blocks the
end of the game.

The host can add players without a phone from the lobby (`room:player:add`, `RoomPlayer.isLocal`):
rosco only, since classic needs a device per player. A local player is never host and does not keep
a room alive. When the last device drops, `holdForLastDevice()` freezes the room for 5 minutes so
a locked screen does not end the game.

### Pregame

`game:start` opens the pregame in classic only: `pregameReadyIds` collects whoever emits
`game:pregame:ready`, and `game:flip` and `game:audio:started` are refused until every
connected player is in it or the host emits `game:pregame:skip`. That tap is also the user
gesture mobile browsers require before playing sound on a device that never touches the play
button.

### Host controls in game

The settings panel adds a host-only section during a game: pause, `audioOutput`, back to lobby
and end game. `room:config` only accepts `audioOutput` outside the lobby: the deck and the
boards are built in `game:start`.

`game:pause` only works where nothing is running: in classic during `setup` (after the pregame)
and `validating`, in rosco on any letter. `canPause` lives in `roomManager.ts` and is mirrored
in `frontend/src/utils/pause.ts`. While `room.paused` is set, drawing, advancing, awarding
tokens and `rosco:*` are refused until the host emits `game:resume`.

`game:lobby` keeps the connected players and wipes the game; it is also how the host starts
another game from the results screen.

## Audio providers

`deezer` and `spotify` play 30 s previews through `useAudio` (Howler.js) and
`/api/preview/*`; `youtube` uses the IFrame API through `useYouTubePlayer`. The provider is
part of the room config; `useProviderStore` persists the active one in localStorage.

YouTube is the MVP provider until there are licenses. Its known limits — Data API quota,
iOS autoplay, Terms of Service — live in [`docs/youtube.md`](docs/youtube.md); read it
before touching the YouTube provider or opening the game to more users.

**YouTube IFrame gotcha:** the player container must stay rendered — `display:none` breaks
the IFrame API. `Game.tsx` and `Rosco.tsx` keep it at 200×200 with `opacity-0`, moved
off-screen.

## Rules

- Do not install new libraries without a clear need.
- Never emit a rosco room with `io.to(code)`: go through `broadcastRoom()`, which redacts per
  socket, or the answers leak.
- Types are mirrored by hand, there is no shared package: `backend/src/types.ts` ↔
  `frontend/src/types/game.ts` (`Song`) and `backend/src/rooms/types.ts` ↔
  `frontend/src/types/socket.ts` (`Room`, `RoomPlayer`, `RoomConfig`). Change both sides
  together.
