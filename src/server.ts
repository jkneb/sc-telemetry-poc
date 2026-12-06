import http from "node:http";
import os from "node:os";
import express from "express";
import { config } from "./config.js";
import { PlayerHub } from "./players.js";
import { TelemetryClient } from "./telemetry.js";
import { ingestRouter } from "./ingest.js";
import { eventsRouter } from "./events.js";
import { startFixtureReplay } from "./fixtures.js";

const hub = new PlayerHub();
const expireTimer = setInterval(() => hub.expireSilent(config.silenceTimeoutMs), 1000);

// Local game, if this machine runs one
let telemetry: TelemetryClient | null = null;
if (config.localPlayer) {
  const name = config.localPlayer;
  telemetry = new TelemetryClient(config.gameAddress, config.protoPath, config.reconnectDelayMs);
  telemetry.on("frame", (frame) => hub.pushFrame(name, "local", frame));
  telemetry.on("status", (connected, error) => {
    console.log(`[grpc] ${connected ? "receiving local telemetry" : `local game unavailable: ${error}`}`);
    hub.setStatus(name, "local", connected, error);
  });
}

// Offline development: recorded frames instead of a live game
const stopFixtures = config.fixturesDir
  ? startFixtureReplay(hub, config.fixturesDir, config.fixtureIntervalMs)
  : null;

const app = express();
app.use(express.static(config.publicDir));
app.use(ingestRouter(hub, config.ingestToken));
app.use(eventsRouter(hub, config.broadcastIntervalMs));

// Plain HTTP endpoints, handy for debugging from any device
app.get("/api/health", (_req, res) => {
  const players = Object.values(hub.snapshot()).map(({ state, ...meta }) => meta);
  res.json({ ok: true, players });
});
app.get("/api/telemetry", (_req, res) => {
  res.json(hub.snapshot());
});

const server = http.createServer(app);
// Ingest uploads and SSE streams last as long as the session: disable Node's default request timeout
server.requestTimeout = 0;

server.listen(config.port, config.host, () => {
  console.log(`Local player: ${config.localPlayer || "(disabled)"}`);
  if (config.fixturesDir) console.log(`Fixtures: replaying ${config.fixturesDir}`);
  console.log(`Ingest token: ${config.ingestToken ? "set" : "NOT SET (anyone can push data)"}`);
  console.log(`Local:   http://localhost:${config.port}`);
  for (const addrs of Object.values(os.networkInterfaces())) {
    for (const a of addrs ?? []) {
      if (a.family === "IPv4" && !a.internal) console.log(`Network: http://${a.address}:${config.port}`);
    }
  }
  telemetry?.start();
});

// Clean shutdown on Ctrl+C
process.on("SIGINT", () => {
  console.log("\nShutting down…");
  telemetry?.stop();
  clearInterval(expireTimer);
  stopFixtures?.();
  server.closeAllConnections();
  server.close(() => process.exit(0));
});
