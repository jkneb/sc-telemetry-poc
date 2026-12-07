import path from "node:path";
import { Router } from "express";
import type { PlayerHub } from "./players.js";
import { snapshotRouter } from "./snapshot.js";
import { eventsRouter } from "./events.js";

/**
 * Everything under /lobby/:code. A single hard-coded lobby for now: any other code is a 404.
 *   GET  /lobby/:code                  the web page
 *   GET  /lobby/:code/events           SSE stream of this lobby's players
 *   POST /lobby/:code/snapshot/:player a player's latest snapshot
 *   GET  /lobby/:code/api/telemetry    latest full state as JSON
 */
export function lobbyRouter(
  hub: PlayerHub,
  code: string,
  publicDir: string,
  broadcastIntervalMs: number,
): Router {
  const router = Router({ mergeParams: true });

  router.use((req, res, next) => {
    if ((req.params as { code?: string }).code !== code) {
      res.status(404).send("Unknown lobby\n");
      return;
    }
    next();
  });

  // The front end is a single page: it reads the lobby code from the URL
  router.get("/", (_req, res) => res.sendFile(path.join(publicDir, "index.html")));
  router.use(snapshotRouter(hub));
  router.use(eventsRouter(hub, broadcastIntervalMs));
  router.get("/api/telemetry", (_req, res) => {
    res.json(hub.snapshot());
  });

  return router;
}
