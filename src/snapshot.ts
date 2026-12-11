import express, { Router, type NextFunction, type Request, type Response } from "express";
import type { Frame, PlayerHub } from "./players.js";

const PLAYER_NAME = /^[\w-]{1,32}$/;

/**
 * Receives one full telemetry snapshot per request: POST /lobby/:code/snapshot/:player
 * Mounted under the lobby router, which has already checked the lobby code.
 *
 * Players send their latest snapshot a few times per second, as short requests: hosts like
 * Render buffer a request body until it ends, so an endless streaming upload never got through.
 * There is no "end of stream" anymore: a player who stops sending is marked disconnected by
 * PlayerHub.expireSilent after SILENCE_TIMEOUT_MS.
 * Game events exist in a single frame only, so a sender that skips frames must collect them and
 * send them with its next upload: `?events=ACTOR_DOWNED,ACTOR_RESPAWN` (oldest first, the
 * GAME_EVENT_TYPE_ prefix is optional). Without that parameter, the frame's own `events` block
 * is used. Unknown names are ignored.
 * Known gap: two players using the same name overwrite each other.
 */
export function snapshotRouter(hub: PlayerHub): Router {
  const router = Router();

  // Accept any content type: the body is always JSON, whatever the sender declares
  const json = express.json({ type: () => true, limit: "1mb" });

  router.post("/snapshot/:player", json, (req, res) => {
    const name = req.params.player;
    if (!PLAYER_NAME.test(name)) {
      res.status(400).send("Invalid player name (letters, digits, - and _ only, max 32)\n");
      return;
    }
    const frame: unknown = req.body;
    if (!frame || typeof frame !== "object" || Array.isArray(frame)) {
      res.status(400).send("Body must be one JSON object (a telemetry snapshot)\n");
      return;
    }
    const query = req.query.events;
    const events = typeof query === "string" ? query.split(",").filter(Boolean) : undefined;
    hub.pushFrame(name, "remote", frame as Frame, events);
    res.status(204).end();
  });

  // Invalid JSON or too large: short plain-text answer instead of Express's HTML stack trace
  router.use((err: { status?: number; message?: string }, _req: Request, res: Response, _next: NextFunction) => {
    res.status(err.status ?? 400).send(`Invalid snapshot: ${err.message ?? "bad request"}\n`);
  });

  return router;
}
