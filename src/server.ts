import http from "node:http";
import os from "node:os";
import express from "express";
import { config } from "./config.js";
import { PlayerHub } from "./players.js";
import { lobbyRouter } from "./lobby.js";
import { startFixtureReplay } from "./fixtures.js";

const hub = new PlayerHub();
// Checked often so a silent player shows offline close to SILENCE_TIMEOUT_MS, not up to 1 s later
const expireTimer = setInterval(() => hub.expireSilent(config.silenceTimeoutMs), 250);

// Offline development: recorded frames instead of a live game
const stopFixtures = config.fixturesDir
  ? startFixtureReplay(hub, config.fixturesDir, config.fixtureIntervalMs)
  : null;

const app = express();
app.use(express.static(config.publicDir));
app.use("/lobby/:code", lobbyRouter(hub, config.lobbyCode, config.publicDir, config.broadcastIntervalMs));

// Host health check. Says nothing about players: that needs the lobby code
app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

const server = http.createServer(app);
// SSE streams last as long as the session: disable Node's default request timeout
server.requestTimeout = 0;

server.listen(config.port, config.host, () => {
  if (config.fixturesDir) console.log(`Fixtures: replaying ${config.fixturesDir}`);
  console.log(`Lobby:   ${config.lobbyCode}`);
  console.log(`Local:   http://localhost:${config.port}/lobby/${config.lobbyCode}`);
  for (const addrs of Object.values(os.networkInterfaces())) {
    for (const a of addrs ?? []) {
      if (a.family === "IPv4" && !a.internal) {
        console.log(`Network: http://${a.address}:${config.port}/lobby/${config.lobbyCode}`);
      }
    }
  }
});

// Clean shutdown on Ctrl+C
process.on("SIGINT", () => {
  console.log("\nShutting down…");
  clearInterval(expireTimer);
  stopFixtures?.();
  server.closeAllConnections();
  server.close(() => process.exit(0));
});
