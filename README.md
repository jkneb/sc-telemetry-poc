# SC Telemetry POC

Relays Star Citizen's gRPC telemetry to browsers as Server-Sent Events. Flow is one-way, nothing is ever sent back to the game.

```
Players ──grpcurl | PowerShell, POST /lobby/<code>/snapshot/x 2/s──> Node (Express) ──SSE /lobby/<code>/events──> browsers
```

The server never talks to a game itself: every player, including whoever hosts the server, sends their own stream with the PowerShell block below.

Everything happens in a lobby, identified by a short code (e.g. 6 characters). There is a single hard-coded lobby for now (`LOBBY_CODE`); knowing the code is the only access check.

## Installation

```
npm install
```

The schema `proto/sc_game_telemetry_v1.proto` is included in the repo: players need it next to grpcurl (see the PowerShell block below). The server itself does not use it.

## Running

```
npm run build   # builds the front end into web/dist
npm start
```

This is the production-like mode: a single Node server on port `8889` (`PORT`) serves both the built front end and the data routes. Open `http://localhost:8889/lobby/123456` (`123456` is the default `LOBBY_CODE`).

## Local development

Run the server and the front end side by side, in two terminals:

```
npm run dev       # terminal 1: Node server (tsx watch, restarts on change), port 8889
npm run dev:web   # terminal 2: Vite, hot reload for the front end
```

Then open the URL Vite prints followed by `/lobby/<code>`, e.g. `http://localhost:5173/lobby/123456`. Vite serves the page itself and proxies the lobby's data routes (`events`, `snapshot`, `api`) and `/api` to the Node server on port 8889 (see `vite.config.ts`).

### Without the game: replaying fixtures

`fixtures/` holds recorded grpcurl output, one snapshot per file. Two ways to replay them:

**Built-in replay.** Use `npm run dev:fixtures` instead of `npm run dev`: it replays every file in `fixtures/` as a player named in order (Jed42, Menos, Abreuvoir, JamesFractal, then Player 5, Player 6...), through the same pipeline as a live stream. Settings come from `.env.fixtures`. File names mean nothing: who a player is and which seat they occupy must be read from the frames, as with a real stream.

**Acting as a remote player with curl.** This goes through the real `POST /lobby/<code>/snapshot/<player>` route, exactly like the PowerShell block below. With `npm run dev` running, in a third terminal:

```
while true; do curl -sS --data-binary @fixtures/grpc-logs-m80-pilot.txt http://localhost:8889/lobby/123456/snapshot/Jed42; sleep 0.5; done
```

- `--data-binary @file`: the `@` tells curl to send the file's contents as the request body (without it, curl would send the file name as text). `--data-binary` keeps the content byte for byte.
- The last path segment (`Jed42`) is the player's nickname (letters, digits, `-` and `_`, max 32).
- `sleep 0.5` gives 2 snapshots per second, like a real player. Ctrl+C to stop; the player shows as disconnected after `SILENCE_TIMEOUT_MS` (3 s).
- To simulate a game event, add it to the URL of one request, e.g. `curl -sS --data-binary @fixtures/grpc-logs-m80-pilot.txt "http://localhost:8889/lobby/123456/snapshot/Jed42?events=ACTOR_DOWNED"` while the loop runs (`ACTOR_DEAD`, `ACTOR_RESPAWN`, `ACTOR_SPAWN` work the same way). See [Player events](#player-events).
- To simulate several players, run one loop per terminal with another fixture (`grpc-logs-ica-pilot.txt`, `grpc-logs-ica-ventral-turret.txt`) and another nickname.
- To test a deployed server (e.g. Render) the same way, replace `http://localhost:8889` with its URL and `123456` with its lobby code.

## Structure

```bash
src/
  config.ts       # settings (env vars)
  players.ts      # in-memory registry of players and their latest snapshot
  lobby.ts        # /lobby/:code routes, checks the lobby code
  snapshot.ts     # POST /lobby/:code/snapshot/:player, one snapshot per request from players
  json-stream.ts  # splits grpcurl's concatenated JSON output
  events.ts       # GET /lobby/:code/events, SSE broadcast (throttled)
  fixtures.ts     # offline dev: replays fixtures/ as players
  server.ts       # Express app, wiring
web/              # React + Vite front end (built to web/dist)
fixtures/         # recorded grpcurl output, for offline dev
proto/
  sc_game_telemetry_v1.proto   # telemetry schema, used by players' grpcurl
```

## Endpoints

- `GET /`: the web page
- `GET /lobby/:code`: the lobby's web page
- `GET /lobby/:code/events`: SSE stream (`event: snapshot`)
- `POST /lobby/:code/snapshot/:player[?events=ACTOR_DOWNED,...]`: receives one full snapshot (JSON object) from a friend, plus the game events collected since the previous one, answers 204
- `GET /lobby/:code/api/telemetry`: latest full state as JSON
- `GET /api/health`: `{ ok: true }`, for the host's health check

A wrong lobby code returns 404.

## Environment variables

| Variable                | Default                            | Note                                                                                         |
| ----------------------- | ---------------------------------- | -------------------------------------------------------------------------------------------- |
| `PORT`                  | `8889`                             | provided automatically by most hosts                                                         |
| `HOST`                  | `0.0.0.0`                          |                                                                                              |
| `LOBBY_CODE`            | `123456`                           | the single lobby's code, set your own online                                                 |
| `BROADCAST_INTERVAL_MS` | `100`                              |                                                                                              |
| `FIXTURES_DIR`          | *(empty)*                          | offline dev: folder of fixtures to replay, empty = disabled                                  |
| `FIXTURE_INTERVAL_MS`   | `500`                              | delay between replayed frames                                                                |
| `SILENCE_TIMEOUT_MS`    | `3000`                             | a player with no snapshot for this long is shown as disconnected (players send 2 per second) |

## Sending your stream (friend side, in PowerShell)

Needs only `grpcurl` in the PATH; PowerShell ships with Windows. Open PowerShell in the folder containing the `.proto`, set the URL on the first line (lobby code and nickname), then paste the whole block:

```powershell
$url = "https://your-app.example.com/lobby/123456/snapshot/nickname"
$intervalMs = 500  # 2 snapshots per second
[Console]::OutputEncoding = [Text.Encoding]::UTF8
[Net.ServicePointManager]::Expect100Continue = $false
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
while ($true) {
  $lines = @(); $events = @(); $sent = [DateTime]::MinValue
  grpcurl -plaintext -import-path . -proto sc_game_telemetry_v1.proto 127.0.0.1:2942 sc.game.telemetry.v1.GameTelemetryService/TelemetryStream | ForEach-Object {
    $lines += $_
    if ($_ -ne "}") { return }
    $frame = $lines -join "`n"; $lines = @()
    # Game events (downed, dead, respawn...) exist in one frame only: keep them for the next POST
    $events += @([regex]::Matches($frame, 'GAME_EVENT_TYPE_(\w+)') | ForEach-Object { $_.Groups[1].Value })
    if ($events.Count -eq 0 -and ([DateTime]::Now - $sent).TotalMilliseconds -lt $intervalMs) { return }
    $sent = [DateTime]::Now
    $uri = if ($events.Count) { "$($url)?events=$($events -join ',')" } else { $url }
    try { Invoke-RestMethod -Method Post -Uri $uri -ContentType "application/json" -Body ([Text.Encoding]::UTF8.GetBytes($frame)) -TimeoutSec 5 | Out-Null; $events = @() }
    catch { Write-Warning $_.Exception.Message }
  }
  Write-Host "grpcurl stopped (game closed or not started), retrying in 5 s"
  Start-Sleep 5
}
```

grpcurl reads the game; the block rebuilds each JSON object (grpcurl ends each one with a `}` line) and POSTs at most one snapshot every 500 ms, so 2 short requests per second. Game events (downed, dead, respawn, enter/leave seat) only exist in the single frame where they happen, so the block collects them from every frame, skipped ones included, sends them right away with the current snapshot (`?events=ACTOR_DOWNED,...`) and keeps them for the next try if the POST fails. Short requests are required: hosts like Render buffer a request body until it ends, so an endless `curl -T -` upload never reached the server. The block loops forever: when the game is closed (or not started yet), grpcurl fails and it tries again 5 seconds later. Ctrl+C to stop.

To test without Windows or the game, replay a fixture with curl instead (see [Local development](#local-development)).

## Player events

The game reports what happens to a player's character with events (`GameEvent` in the `.proto`): `ACTOR_SPAWN`, `ACTOR_DOWNED`, `ACTOR_DEAD`, `ACTOR_RESPAWN`, `ACTOR_ENTER_SEAT`, `ACTOR_LEAVE_SEAT`. Each one is in a single frame only, for the player who streams it.

- The sender collects them between two uploads (see the PowerShell block); without `?events=`, the server reads the frame's own `events` block.
- The server turns them into a lasting `condition` per player: `alive`, `downed` or `dead`, with `conditionSince`, until the event that ends it (downed until dead or respawn, dead until respawn or spawn). `lastEvent` keeps the latest event of any kind.
- The front end shows "Downed" or "Dead" next to the player's name, in the crew blocks and the players list.
- Health fallback: a downed or dead character has 0 health. Once it has been seen at 0, health above 0 again (`actor.vitals.health`, even a partial heal by a teammate) puts the player back to `alive`. The game has no "revived" event, and in game (2026-12-11) DEAD and RESPAWN did not always arrive after DOWNED.
- There is no disconnect event: see below. A disconnected player starts again as `alive`.

## Disconnections

- A player who sends nothing for `SILENCE_TIMEOUT_MS` (game closed or frozen, PowerShell stopped, dead connection) is shown as disconnected and their data is cleared. There is no "end of stream" signal anymore.
- Known gap: two players using the same nickname overwrite each other.
- Browsers drop the displayed data when they lose the server and reconnect on their own. The server sends an `event: ping` every 5 s, and the page reconnects after 12 s without any message: a proxy (Vite's dev proxy, the host's) can keep the browser side open after the Node server died.
