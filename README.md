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

## Structure

```
src/
  config.ts       settings (env vars)
  players.ts      in-memory registry of players and their latest snapshot
  telemetry.ts    gRPC client for the local game, auto-reconnect
  ingest.ts       PUT/POST /ingest/:player, streaming upload from friends
  json-stream.ts  splits grpcurl's concatenated JSON output
  events.ts       GET /events, SSE broadcast (throttled)
  server.ts       Express app, wiring
web/              React + Vite front end (built to web/dist)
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

## Sending your stream (friend side, in cmd)

In the folder containing the `.proto`:

```
grpcurl -plaintext -import-path . -proto sc_game_telemetry_v1.proto 127.0.0.1:2942 sc.game.telemetry.v1.GameTelemetryService/TelemetryStream | curl.exe -sS -T - -H "Authorization: Bearer SECRET" https://your-app.example.com/ingest/nickname
```

Ctrl+C to stop.
