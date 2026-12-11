import fs from "node:fs";
import path from "node:path";
import { JsonObjectSplitter } from "./json-stream.js";
import type { Frame, PlayerHub } from "./players.js";

// Display names for replayed players, assigned in order; extra players fall back to "Player N"
const FIXTURE_NAMES = ["Jed42", "Menoss", "Abreuvoir", "JamesFractal"];

/**
 * Offline development: replays recorded grpcurl output as if players were streaming.
 * Each file in `dir` becomes one player, named from FIXTURE_NAMES in order, then "Player N".
 * File names carry no meaning: like a real stream, who the player is and which seat they
 * occupy must be inferred from the frames only. Frames are pushed in a loop through
 * PlayerHub.pushFrame, so the rest of the pipeline behaves exactly as with a live game.
 * A file holding a single frame is simply re-sent on every tick, keeping it fresh.
 */
export function startFixtureReplay(hub: PlayerHub, dir: string, intervalMs: number): () => void {
  const players = fs
    .readdirSync(dir)
    .filter((file) => /\.(txt|json)$/i.test(file))
    .sort()
    .map((file) => {
      const frames: Frame[] = [];
      // Fixtures are raw grpcurl output: concatenated, pretty-printed JSON objects
      const splitter = new JsonObjectSplitter((value) => {
        if (value && typeof value === "object") frames.push(value as Frame);
      });
      splitter.write(fs.readFileSync(path.join(dir, file), "utf8"));
      return frames;
    })
    .filter((frames) => frames.length > 0)
    .map((frames, i) => ({ name: FIXTURE_NAMES[i] ?? `Player ${i + 1}`, frames, next: 0 }));

  for (const p of players) {
    console.log(`[fixtures] ${p.name}: ${p.frames.length} frame(s)`);
  }
  if (players.length === 0) console.log(`[fixtures] no fixture found in ${dir}`);

  const tick = () => {
    for (const p of players) {
      hub.pushFrame(p.name, "fixture", p.frames[p.next]);
      p.next = (p.next + 1) % p.frames.length;
    }
  };
  tick();
  const timer = setInterval(tick, intervalMs);
  return () => clearInterval(timer);
}
