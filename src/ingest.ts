import { Router, type Request } from "express";
import { JsonObjectSplitter } from "./json-stream.js";
import type { Frame, PlayerHub } from "./players.js";

const PLAYER_NAME = /^[\w-]{1,32}$/;

/**
 * Receives a friend's telemetry as one long-lived streaming HTTP upload:
 *   grpcurl ... | curl -T - http://server/ingest/<name>
 * The request body never ends while the game runs; each JSON object is one frame.
 */
export function ingestRouter(hub: PlayerHub, token: string): Router {
  const router = Router();
  const uploads = new Map<string, Request>(); // current upload per player name

  router.all("/ingest/:player", (req, res) => {
    if (req.method !== "PUT" && req.method !== "POST") {
      res.status(405).send("Use PUT or POST\n");
      return;
    }

    const name = req.params.player;
    if (!PLAYER_NAME.test(name)) {
      res.status(400).send("Invalid player name (letters, digits, - and _ only, max 32)\n");
      return;
    }

    // Very basic shared secret, enough to keep random visitors out of a POC
    if (token && req.get("authorization") !== `Bearer ${token}`) {
      res.status(401).send("Bad token\n");
      return;
    }

    // One upload per name. A previous upload that went silent (see PlayerHub.expireSilent) is a
    // dead connection the server was never told about: drop it so the friend can come back.
    const previous = uploads.get(name);
    if (previous) {
      if (hub.isStreaming(name)) {
        res.status(409).send("This player name is already streaming\n");
        return;
      }
      uploads.delete(name);
      previous.destroy();
    }
    uploads.set(name, req);
    console.log(`[ingest] ${name} connected from ${req.socket.remoteAddress}`);

    // Shown as connected on the first frame (PlayerHub.pushFrame), not on connect: when the game
    // is not running, grpcurl fails at once and curl uploads an empty body.
    const splitter = new JsonObjectSplitter((value) => {
      if (value && typeof value === "object") hub.pushFrame(name, "remote", value as Frame);
    });

    req.setEncoding("utf8");
    req.on("data", (chunk: string) => splitter.write(chunk));

    let ended = false;
    const finish = (reason: string) => {
      // Ignore an upload that was already replaced by a newer one for the same name
      if (uploads.get(name) !== req) return;
      uploads.delete(name);
      console.log(`[ingest] ${name} disconnected (${reason})`);
      hub.setStatus(name, "remote", false, reason);
    };
    req.on("end", () => {
      ended = true;
      finish("Stream ended");
      res.send("Bye\n");
    });
    req.on("close", () => {
      if (!ended) finish("Connection lost");
    });
  });

  return router;
}
