# AGENTS.md

Context for coding agents working on this repo. Read it in full before making any change.

## Goal

Personal POC: relay Star Citizen's live telemetry to browsers (tablet, phone, another PC), for myself and a few friends.

**Read-only, no exceptions.** Nothing must ever be sent back to a player's game. The gRPC service exposes `TriggerGameAction` and `ListTriggerableActions`: never call or expose them, not even indirectly.

## Data source

- The game serves a gRPC stream locally only, on `127.0.0.1:2942`.
- Call: `TelemetryStream` on `sc.game.telemetry.v1.GameTelemetryService` (server streaming, empty request).
- Enabling it on the player's side: Windows environment variable `GRPC_CLIENT_SERVER_ENABLED=true` (then restart the RSI Launcher), or from 5.0 onward `server.game.telemetry.enabled = 1` in `user.cfg`.
- The server does not enable reflection: a schema is required.
- **Schema**: CIG does not publish a `.proto`. `proto/sc_game_telemetry_v1.proto` was written for this project from the community schema published in the GitHub repo `Sokren/sc-telemetry-streamdeck`, for 5.0.202.205 PTU (build 13238477). It must be re-checked after every game patch (fields may be renumbered).
- Human-readable field reference: GameGlass's "Star Citizen data reference" page (paths and types, without field numbers).

## Frame semantics (verified in game)

- **Each `TelemetryStreamResponse` is a full snapshot**, not a delta. The game only sends the blocks relevant at that moment.
  - Standing: `actor` only, sent continuously.
  - Seated in a ship: `actor`, `vehicle`, `weapons`.
- A missing block means the data no longer exists (proto3 does not send default values).
- **State is replaced on every frame, never merged.** Merging left stale blocks on screen (bug fixed).
- `events` (`{"events":{"events":[{"type":"GAME_EVENT_TYPE_ACTOR_DOWNED"}]}}`) only exists in a single frame, alongside `actor`, and is about the player who streams it. Senders skip frames (2 POSTs/s) and the server broadcasts only the latest state, so events are never read from the displayed snapshot:
  - **Sender**: collects event types from every frame, skipped ones included, and sends them with the next POST as `?events=ACTOR_DOWNED,...` (oldest first), immediately when there is one. The future Windows client must do the same.
  - **Server** (`PlayerHub.pushFrame`): uses `?events=` when present, else the frame's own `events` block, and derives a lasting `condition` (`alive` / `downed` / `dead`, `conditionSince`) plus `lastEvent`. SPAWN/RESPAWN -> alive, DOWNED -> downed, DEAD -> dead; ENTER/LEAVE_SEAT only update `lastEvent` (seat comes from `actor.state`). Reset to `alive` on disconnect.
  - Health fallback (Julien, 2026-12-11): downed/dead -> alive when `actor.vitals.health.current` goes above 0 after having been seen at 0 (a revive can be a partial heal). Needed because no "revived" event exists and in game DEAD/RESPAWN did not always arrive after DOWNED. No disconnect event either (see Disconnections).
  - Event shape not yet confirmed by a real capture: fixtures contain no event.

## Architecture

```
Players ──grpcurl | PowerShell, POST /lobby/:code/snapshot/:name 2/s──> Node (Express) ──SSE GET /lobby/:code/events──> browsers
```

- **No direct gRPC from the server, for now**: the server used to connect to a game on its own machine (`LOCAL_PLAYER`, `src/telemetry.ts`); removed 2026-12-07 because the pasted PowerShell block now sends every player's stream, the host included. The PowerShell block is a POC stopgap, not the long-term solution: the planned Windows client will read the game directly over gRPC again (same approach as the removed `src/telemetry.ts`, see `git log -- src/telemetry.ts`, with `keepCase: false` to match grpcurl's camelCase) and POST snapshots to `/lobby/<code>/snapshot/<nickname>`.

- **Lobby**: everything lives under `/lobby/:code` (page, SSE, snapshot upload, JSON). For now a single hard-coded lobby, a short code from `LOBBY_CODE` (e.g. 6 characters); any other code is a 404. Knowing the code is the only access check (no token). Long term: several lobbies (one `PlayerHub` per code) and a Windows client installed by players.

- **Output over SSE, not WebSocket**: the flow is one-way, SSE is simpler and stays plain HTTP. Do not reintroduce WebSocket.
- **Friends' input**: nothing is installed on their side except grpcurl. Each friend pastes a PowerShell block (in README; PowerShell ships with Windows): grpcurl's output is split into JSON objects (each ends with a `}` line) and the latest snapshot is POSTed to `/lobby/<code>/snapshot/<nickname>` at most every 500 ms (2 req/s, Julien's choice). It loops to retry 5 s after the game closes. No `.bat`, no executable, no agent to install (an installed Windows client is planned later, it will use the same route).
- **No endless upload**: the former `grpcurl | curl -T -` PUT never reached Node on Render, whose proxy buffers a request body until it ends (verified 2026-12-07; Fly.io also buffers ~10 MB). Keep player uploads as short, complete requests.
- `json-stream.ts` (splits grpcurl's concatenated output by counting braces) is still used to read fixtures.
- **Remote players and fixtures both go through `PlayerHub.pushFrame`**: any fix to the state belongs there.
- In-memory state only, no database.
- **Disconnections**: a player is connected from their first snapshot until they stay silent for `SILENCE_TIMEOUT_MS` (`PlayerHub.expireSilent`), the only disconnect signal for remote players; then their state is cleared.
- **Known gap**: two players with the same nickname overwrite each other. A system to prevent it is wanted later.
- **Browser side**: `useTelemetry` clears the data when the server is lost and recreates the `EventSource` itself: the browser stops retrying after an error response (500 from the Vite proxy, 502 from a host), and a proxy can keep the stream open after Node died. The server sends `event: ping` every 5 s (a real event, `: comments` are invisible to JS), the page reconnects after 12 s of silence.

## Structure

```
src/
  config.ts       settings, env vars
  players.ts      PlayerHub: players, their latest snapshot, condition derived from game events
  lobby.ts        /lobby/:code router: code check, page, mounts snapshot + events, JSON state
  snapshot.ts     POST /lobby/:code/snapshot/:player[?events=...], one full snapshot per request + collected events
  json-stream.ts  splits grpcurl's concatenated JSON output
  events.ts       GET /lobby/:code/events, throttled SSE broadcast + heartbeat
  fixtures.ts     offline dev: replays fixtures/*.txt as Jed42, Menos, Abreuvoir, JamesFractal (assigned by sorted order), then "Player N" through PlayerHub.pushFrame (source "fixture"). Never derive a name or role from file names: identity and seat must be inferred from stream data only
  server.ts       Express app, wiring
web/                React + Vite front end, built to web/dist (served by Express)
  index.html
  src/App.tsx       reads the lobby code from the URL, one section per player, one panel per block (raw JSON for now)
  src/useTelemetry.ts  EventSource on /lobby/<code>/events, snapshot replaced on every message
  src/types.ts      mirrors PlayerHub.snapshot()
vite.config.ts      root web/, dev proxy for /lobby/<code>/{events,snapshot,api} and /api to the Node server
proto/
  sc_game_telemetry_v1.proto      telemetry schema for players' grpcurl, see above
fixtures/           recorded grpcurl output (M80 pilot, Ironclad Assault pilot, its ventral turret gunner)
.env.fixtures       env for `npm run dev:fixtures` (FIXTURES_DIR=fixtures)
```

Offline dev: `npm run dev:fixtures` + `npm run dev:web`, no game needed. Fixture mode is opt-in and off in production (`FIXTURES_DIR` unset).

The front end renders straight from the latest snapshot, so a block missing from it disappears.

## Hosting

- It needs a **persistent Node process**: Render, Railway, Fly.io or Koyeb, with automatic deployment from GitHub.
- **Not Vercel or Netlify**: serverless model, limited execution time, no shared in-memory state.
- **Not Heroku**: paid, and in maintenance-only mode since February 2026.
- No port opening on the owner's home router.
- Variable to set online: `LOBBY_CODE=<code>` (the default `123456` is in the public code). `PORT` is provided by the host. Build command: `npm ci --include=dev && npm run build`. Start command: `npm start`.
- `server.requestTimeout = 0` is required: SSE streams last a whole session.
- Deployed on Render Free (Frankfurt). Build: `npm ci --include=dev && npm run build` (tsx and vite are devDependencies), env `NODE_VERSION=22`.

## Conventions

- TypeScript, run with `tsx`; `npm run typecheck` (server + web) must pass.
- **Code comments in English only.**
- Front end: React + Vite, no other UI library unless asked.
- Keep the POC simple: no feature that wasn't asked for.
- For a question or a diagnosis, answer and propose a fix without implementing it until asked.

## To do

- ~~Test the real `grpcurl | PowerShell` chain on Windows against Render.~~
- Prevent two players from using the same nickname in a lobby.
- Windows client for players, replacing the PowerShell block: reads the game directly over gRPC (bring back the approach of the removed `src/telemetry.ts`, see `git log -- src/telemetry.ts`) and POSTs snapshots to the lobby.
- Replace the raw JSON panels with real React components (speed, health, shields).
