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
- `events` (e.g. `EVENT_TYPE_ACTOR_ENTER_SEAT`) only exists in a single frame, alongside `actor`. With the 100 ms throttle, it almost never reaches the browser. This is **accepted and intended**: no history, no timestamps, no priority sending.

## Architecture

```
Local game ──gRPC 127.0.0.1:2942──────────────┐
                                              ├──> Node (Express) ──SSE GET /events──> browsers
Friends    ──grpcurl | curl PUT /ingest/:name─┘
```

- **Output over SSE, not WebSocket**: the flow is one-way, SSE is simpler and stays plain HTTP. Do not reintroduce WebSocket.
- **Friends' input**: each friend runs one command in `cmd`, nothing is installed on their side except grpcurl. No `.bat` script, no executable, no agent to install.
  ```
  grpcurl -plaintext -import-path . -proto sc_game_telemetry_v1.proto 127.0.0.1:2942 sc.game.telemetry.v1.GameTelemetryService/TelemetryStream | curl.exe -sS -T - -H "Authorization: Bearer <TOKEN>" https://<app>/ingest/<nickname>
  ```
  The real command wraps it in `for /l %i in (0,0,1) do @(... & timeout /t 5 /nobreak >nul)` so it retries after the game is closed and restarted (see README).
  grpcurl prints indented JSON objects one after another; `json-stream.ts` splits them by counting braces.
- **Both sources go through `PlayerHub.pushFrame`**: any fix to the state belongs there.
- The local gRPC client uses `keepCase: false` to get the same field names (camelCase) as grpcurl's output.
- In-memory state only, no database.
- **Disconnections**: a player is connected from their first frame until their stream ends or stays silent for `SILENCE_TIMEOUT_MS` (`PlayerHub.expireSilent`); then their state is cleared. A friend's new upload replaces a silent previous one with the same name.
- **Browser side**: `useTelemetry` clears the data when the server is lost and recreates the `EventSource` itself: the browser stops retrying after an error response (500 from the Vite proxy, 502 from a host), and a proxy can keep the stream open after Node died. The server sends `event: ping` every 5 s (a real event, `: comments` are invisible to JS), the page reconnects after 12 s of silence.

## Structure

```
src/
  config.ts       settings, env vars
  players.ts      PlayerHub: players and their latest snapshot
  telemetry.ts    gRPC client for the local game, auto-reconnect
  ingest.ts       PUT/POST /ingest/:player, streaming upload, token check
  json-stream.ts  splits grpcurl's concatenated JSON output
  events.ts       GET /events, throttled SSE broadcast + heartbeat
  fixtures.ts     offline dev: replays fixtures/*.txt as "Player 1", "Player 2"... through PlayerHub.pushFrame (source "fixture"). Never derive a name or role from file names: identity and seat must be inferred from stream data only
  server.ts       Express app, wiring
web/                React + Vite front end, built to web/dist (served by Express)
  index.html
  src/App.tsx       one section per player, one panel per block (raw JSON for now)
  src/useTelemetry.ts  EventSource on /events, snapshot replaced on every message
  src/types.ts      mirrors PlayerHub.snapshot()
vite.config.ts      root web/, dev proxy for /events and /api to the Node server
proto/
  sc_game_telemetry_v1.proto      telemetry schema, see above
fixtures/           recorded grpcurl output (M80 pilot, Ironclad Assault pilot, its ventral turret gunner)
.env.fixtures       env for `npm run dev:fixtures` (LOCAL_PLAYER="", FIXTURES_DIR=fixtures)
```

Offline dev: `npm run dev:fixtures` + `npm run dev:web`, no game needed. Fixture mode is opt-in and off in production (`FIXTURES_DIR` unset).

The front end renders straight from the latest snapshot, so a block missing from it disappears.

## Hosting

- It needs a **persistent Node process**: Render, Railway, Fly.io or Koyeb, with automatic deployment from GitHub.
- **Not Vercel or Netlify**: serverless model, limited execution time, no shared in-memory state.
- **Not Heroku**: paid, and in maintenance-only mode since February 2026.
- No port opening on the owner's home router.
- Variables to set online: `LOCAL_PLAYER=""` (no game on the server) and `INGEST_TOKEN=<secret>`. `PORT` is provided by the host. Build command: `npm install && npm run build`. Start command: `npm start`.
- `server.requestTimeout = 0` is required: friends' uploads and SSE streams last a whole session.

## Conventions

- TypeScript, run with `tsx`; `npm run typecheck` (server + web) must pass.
- **Code comments in English only.**
- Front end: React + Vite, no other UI library unless asked.
- Keep the POC simple: no feature that wasn't asked for.
- For a question or a diagnosis, answer and propose a fix without implementing it until asked.

## To do

- Pick a host and deploy.
- Test the real `grpcurl | curl.exe` chain on Windows against the chosen host (some proxies buffer or cut long uploads).
- Replace the raw JSON panels with real React components (speed, health, shields).
