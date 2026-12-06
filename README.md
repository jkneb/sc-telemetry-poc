# SC Telemetry POC

Relays Star Citizen's gRPC telemetry to browsers as Server-Sent Events. The flow is one-way: nothing is ever sent back to the game.

```
Local game ──gRPC (127.0.0.1:2942)──────────┐
                                            ├──> Node (Express) ──SSE /events──> browsers
Friends    ──grpcurl | curl PUT /ingest/x ──┘
```

## Installation

```
npm install
```

The schema `proto/sc_game_telemetry_v1.proto` is included in the repo (only used if a game runs on the same machine).

## Running

```
npm run build   # builds the front end into web/dist
npm start
```

During development, run `npm run dev` (server, reloads on change) and `npm run dev:web` (Vite with hot reload, proxies `/events` and `/api` to the server) side by side, then open the URL Vite prints.

Without the game running, use `npm run dev:fixtures` instead of `npm run dev`: it disables the local gRPC client and replays every file in `fixtures/` as an anonymous player (Player 1, Player 2...), through the same pipeline as a live stream. Settings come from `.env.fixtures`. A fixture is raw grpcurl output, holding one or more frames; they are re-sent in a loop. File names mean nothing: who a player is and which seat they occupy must be read from the frames, as with a real stream.

## Structure

```
src/
  config.ts       settings (env vars)
  players.ts      in-memory registry of players and their latest snapshot
  telemetry.ts    gRPC client for the local game, auto-reconnect
  ingest.ts       PUT/POST /ingest/:player, streaming upload from friends
  json-stream.ts  splits grpcurl's concatenated JSON output
  events.ts       GET /events, SSE broadcast (throttled)
  fixtures.ts     offline dev: replays fixtures/ as players
  server.ts       Express app, wiring
web/              React + Vite front end (built to web/dist)
fixtures/         recorded grpcurl output, for offline dev
proto/
  sc_game_telemetry_v1.proto   telemetry schema
```

## Endpoints

- `GET /`: the web page
- `GET /events`: SSE stream (`event: snapshot`)
- `PUT /ingest/:player`: receives a friend's stream (header `Authorization: Bearer <INGEST_TOKEN>`)
- `GET /api/health`: player status
- `GET /api/telemetry`: latest full state as JSON

## Environment variables

| Variable | Default | Note |
|---|---|---|
| `PORT` | `8889` | provided automatically by most hosts |
| `HOST` | `0.0.0.0` | |
| `LOCAL_PLAYER` | `local` | set to `""` on a server with no game |
| `GAME_ADDRESS` | `127.0.0.1:2942` | |
| `PROTO_PATH` | `proto/sc_game_telemetry_v1.proto` | |
| `INGEST_TOKEN` | *(empty)* | set it as soon as the server is online |
| `BROADCAST_INTERVAL_MS` | `100` | |
| `FIXTURES_DIR` | *(empty)* | offline dev: folder of fixtures to replay, empty = disabled |
| `FIXTURE_INTERVAL_MS` | `500` | delay between replayed frames |
| `SILENCE_TIMEOUT_MS` | `10000` | a player with no frame for this long is shown as disconnected |

## Sending your stream (friend side, in cmd)

In the folder containing the `.proto`:

```
for /l %i in (0,0,1) do @(grpcurl -plaintext -import-path . -proto sc_game_telemetry_v1.proto 127.0.0.1:2942 sc.game.telemetry.v1.GameTelemetryService/TelemetryStream | curl.exe -sS -T - -H "Authorization: Bearer SECRET" https://your-app.example.com/ingest/nickname & timeout /t 5 /nobreak >nul)
```

The command loops forever: when the game is closed (or not started yet), grpcurl fails, and it tries again 5 seconds later, so the stream comes back by itself after a restart of the game. Ctrl+C to stop.

## Disconnections

- A player whose stream ends, or who sends nothing for `SILENCE_TIMEOUT_MS` (frozen game, dead connection), is shown as disconnected and their data is cleared.
- A friend's new upload replaces their previous one once it has gone silent, so a dead connection never blocks them (otherwise: 409 while their name is still streaming).
- Browsers drop the displayed data when they lose the server and reconnect on their own. The server sends an `event: ping` every 5 s, and the page reconnects after 12 s without any message: a proxy (Vite's dev proxy, the host's) can keep the browser side open after the Node server died.
