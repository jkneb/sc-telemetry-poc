import { Router } from "express";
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

    if (hub.isStreaming(name)) {
      res.status(409).send("This player name is already streaming\n");
      return;
    }

    console.log(`[ingest] ${name} connected from ${req.socket.remoteAddress}`);
    hub.setStatus(name, "remote", true);

    const splitter = new JsonObjectSplitter((value) => {
      if (value && typeof value === "object") hub.pushFrame(name, "remote", value as Frame);
    });

    req.setEncoding("utf8");
    req.on("data", (chunk: string) => splitter.write(chunk));

    const finish = (reason: string) => {
      console.log(`[ingest] ${name} disconnected (${reason})`);
      hub.setStatus(name, "remote", false, reason);
    };
    req.on("end", () => {
      finish("stream ended");
      res.send("Bye\n");
    });
    req.on("aborted", () => finish("connection lost"));
  });

  return router;
}
