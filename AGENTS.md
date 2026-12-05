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
  grpcurl prints indented JSON objects one after another; `json-stream.ts` splits them by counting braces.
- **Both sources go through `PlayerHub.pushFrame`**: any fix to the state belongs there.
- The local gRPC client uses `keepCase: false` to get the same field names (camelCase) as grpcurl's output.
- In-memory state only, no database.

## Structure

```
src/
  config.ts       settings, env vars
  players.ts      PlayerHub: players and their latest snapshot
  telemetry.ts    gRPC client for the local game, auto-reconnect
  ingest.ts       PUT/POST /ingest/:player, streaming upload, token check
  json-stream.ts  splits grpcurl's concatenated JSON output
  events.ts       GET /events, throttled SSE broadcast + heartbeat
  server.ts       Express app, wiring
public/
  index.html, style.css, app.js   one section per player, one panel per block
proto/
  sc_game_telemetry_v1.proto      telemetry schema, see above
```

The front end removes panels whose block is no longer in the snapshot (`renderBlocks`).

## Hosting

- It needs a **persistent Node process**: Render, Railway, Fly.io or Koyeb, with automatic deployment from GitHub.
- **Not Vercel or Netlify**: serverless model, limited execution time, no shared in-memory state.
- **Not Heroku**: paid, and in maintenance-only mode since February 2026.
- No port opening on the owner's home router.
- Variables to set online: `LOCAL_PLAYER=""` (no game on the server) and `INGEST_TOKEN=<secret>`. `PORT` is provided by the host. Command: `npm start`.
- `server.requestTimeout = 0` is required: friends' uploads and SSE streams last a whole session.

## Conventions

- TypeScript, run with `tsx`; `npm run typecheck` must pass.
- **Code comments in English only.**
- Keep the POC simple: no front-end framework, no feature that wasn't asked for.
- For a question or a diagnosis, answer and propose a fix without implementing it until asked.

## To do

- Pick a host and deploy.
- Test the real `grpcurl | curl.exe` chain on Windows against the chosen host (some proxies buffer or cut long uploads).
- Possibly replace the JSON panels with real gauges (speed, health, shields).
