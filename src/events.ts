import { Router, type Response } from "express";
import type { PlayerHub } from "./players.js";

const HEARTBEAT_MS = 5_000; // the front end treats ~2 missed heartbeats as a dead connection

/**
 * Server-Sent Events endpoint: GET /lobby/:code/events (mounted under the lobby router)
 * Pushes every player's telemetry to viewers. One-way only (server -> browser).
 * Updates are throttled: at most one snapshot per interval, only when something changed.
 */
export function eventsRouter(hub: PlayerHub, intervalMs: number): Router {
  const router = Router();
  const viewers = new Set<Response>();
  let dirty = false;

  const snapshot = () => `event: snapshot\ndata: ${JSON.stringify(hub.snapshot())}\n\n`;

  router.get("/events", (req, res) => {
    res.set({
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no", // ask reverse proxies not to buffer the stream
    });
    res.flushHeaders();
    res.write("retry: 1000\n\n"); // browser reconnect delay
    res.write(snapshot());

    viewers.add(res);
    console.log(`[sse] viewer connected from ${req.socket.remoteAddress} (${viewers.size} total)`);

    req.on("close", () => {
      viewers.delete(res);
      console.log(`[sse] viewer disconnected (${viewers.size} total)`);
    });
  });

  hub.on("change", () => {
    dirty = true;
  });

  setInterval(() => {
    if (!dirty || viewers.size === 0) return;
    dirty = false;
    const payload = snapshot();
    for (const res of viewers) res.write(payload);
  }, intervalMs);

  // Keeps idle connections alive through proxies, and lets browsers notice a silently dead one.
  // A real event (not a ": comment" line) because comments are invisible to EventSource.
  setInterval(() => {
    for (const res of viewers) res.write("event: ping\ndata: ping\n\n");
  }, HEARTBEAT_MS);

  return router;
}
