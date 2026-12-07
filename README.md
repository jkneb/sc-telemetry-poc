# SC Telemetry POC

Relays Star Citizen's gRPC telemetry to browsers as Server-Sent Events. The flow is one-way: nothing is ever sent back to the game.

```
Local game ──gRPC (127.0.0.1:2942)───────────────────────────────────┐
                                                                     ├──> Node (Express) ──SSE /lobby/<code>/events──> browsers
Friends    ──grpcurl | PowerShell, POST /lobby/<code>/snapshot/x 2/s ─┘
```

Everything happens in a lobby, identified by a short code (e.g. 6 characters). There is a single hard-coded lobby for now (`LOBBY_CODE`); knowing the code is the only access check.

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

During development, run `npm run dev` (server, reloads on change) and `npm run dev:web` (Vite with hot reload, proxies the lobby's data routes and `/api` to the server) side by side, then open `/lobby/<code>` on the URL Vite prints (code `123456` by default).

Without the game running, use `npm run dev:fixtures` instead of `npm run dev`: it disables the local gRPC client and replays every file in `fixtures/` as an anonymous player (Player 1, Player 2...), through the same pipeline as a live stream. Settings come from `.env.fixtures`. A fixture is raw grpcurl output, holding one or more frames; they are re-sent in a loop. File names mean nothing: who a player is and which seat they occupy must be read from the frames, as with a real stream.

## Structure

```
src/
  config.ts       settings (env vars)
  players.ts      in-memory registry of players and their latest snapshot
  telemetry.ts    gRPC client for the local game, auto-reconnect
  lobby.ts        /lobby/:code routes, checks the lobby code
  snapshot.ts     POST /lobby/:code/snapshot/:player, one snapshot per request from friends
  json-stream.ts  splits grpcurl's concatenated JSON output
  events.ts       GET /lobby/:code/events, SSE broadcast (throttled)
  fixtures.ts     offline dev: replays fixtures/ as players
  server.ts       Express app, wiring
web/              React + Vite front end (built to web/dist)
fixtures/         recorded grpcurl output, for offline dev
proto/
  sc_game_telemetry_v1.proto   telemetry schema
```

## Endpoints

- `GET /`: the web page
- `GET /lobby/:code`: the lobby's web page
- `GET /lobby/:code/events`: SSE stream (`event: snapshot`)
- `POST /lobby/:code/snapshot/:player`: receives one full snapshot (JSON object) from a friend, answers 204
- `GET /lobby/:code/api/telemetry`: latest full state as JSON
- `GET /api/health`: `{ ok: true }`, for the host's health check

A wrong lobby code returns 404.

## Environment variables

| Variable | Default | Note |
|---|---|---|
| `PORT` | `8889` | provided automatically by most hosts |
| `HOST` | `0.0.0.0` | |
| `LOCAL_PLAYER` | `local` | set to `""` on a server with no game |
| `GAME_ADDRESS` | `127.0.0.1:2942` | |
| `PROTO_PATH` | `proto/sc_game_telemetry_v1.proto` | |
| `LOBBY_CODE` | `123456` | the single lobby's code, set your own online |
| `BROADCAST_INTERVAL_MS` | `100` | |
| `FIXTURES_DIR` | *(empty)* | offline dev: folder of fixtures to replay, empty = disabled |
| `FIXTURE_INTERVAL_MS` | `500` | delay between replayed frames |
| `SILENCE_TIMEOUT_MS` | `3000` | a player with no snapshot for this long is shown as disconnected (players send 2 per second) |

## Sending your stream (friend side, in PowerShell)

Needs only `grpcurl` in the PATH; PowerShell ships with Windows. Open PowerShell in the folder containing the `.proto`, set the URL on the first line (lobby code and nickname), then paste the whole block:

```powershell
$url = "https://your-app.example.com/lobby/123456/snapshot/nickname"
$intervalMs = 500  # 2 snapshots per second
[Console]::OutputEncoding = [Text.Encoding]::UTF8
[Net.ServicePointManager]::Expect100Continue = $false
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
while ($true) {
  $lines = @(); $sent = [DateTime]::MinValue
  grpcurl -plaintext -import-path . -proto sc_game_telemetry_v1.proto 127.0.0.1:2942 sc.game.telemetry.v1.GameTelemetryService/TelemetryStream | ForEach-Object {
    $lines += $_
    if ($_ -ne "}") { return }
    $frame = $lines -join "`n"; $lines = @()
    if (([DateTime]::Now - $sent).TotalMilliseconds -lt $intervalMs) { return }
    $sent = [DateTime]::Now
    try { Invoke-RestMethod -Method Post -Uri $url -ContentType "application/json" -Body ([Text.Encoding]::UTF8.GetBytes($frame)) -TimeoutSec 5 | Out-Null }
    catch { Write-Warning $_.Exception.Message }
  }
  Write-Host "grpcurl stopped (game closed or not started), retrying in 5 s"
  Start-Sleep 5
}
```

grpcurl reads the game; the block rebuilds each JSON object (grpcurl ends each one with a `}` line) and POSTs at most one snapshot every 500 ms, so 2 short requests per second. Short requests are required: hosts like Render buffer a request body until it ends, so an endless `curl -T -` upload never reached the server. The block loops forever: when the game is closed (or not started yet), grpcurl fails and it tries again 5 seconds later. Ctrl+C to stop.

Test without Windows or the game (macOS/Linux), replaying a fixture:

```
while true; do curl -sS --data-binary @fixtures/grpc-logs-m80-pilot.txt https://your-app.example.com/lobby/123456/snapshot/test; sleep 0.5; done
```

## Disconnections

- A player who sends nothing for `SILENCE_TIMEOUT_MS` (game closed or frozen, PowerShell stopped, dead connection) is shown as disconnected and their data is cleared. There is no "end of stream" signal anymore.
- Known gap: two friends using the same nickname overwrite each other.
- Browsers drop the displayed data when they lose the server and reconnect on their own. The server sends an `event: ping` every 5 s, and the page reconnects after 12 s without any message: a proxy (Vite's dev proxy, the host's) can keep the browser side open after the Node server died.
