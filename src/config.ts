import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// All settings can be overridden with environment variables
export const config = {
  port: Number(process.env.PORT ?? 8889),
  host: process.env.HOST ?? "0.0.0.0", // listen on all interfaces so remote devices can connect
  publicDir: path.join(root, "web", "dist"), // built by `npm run build`
  broadcastIntervalMs: Number(process.env.BROADCAST_INTERVAL_MS ?? 100),

  // A player sending no frame for this long is shown as disconnected
  silenceTimeoutMs: Number(process.env.SILENCE_TIMEOUT_MS ?? 3_000),

  // The single lobby for now: everyone streams to and watches /lobby/<code>.
  // Knowing the code is the only access check, so set your own LOBBY_CODE online.
  lobbyCode: process.env.LOBBY_CODE ?? "123456",

  // Offline development: replay recorded frames from this folder (relative to the repo root).
  // Empty = disabled. See `npm run dev:fixtures`.
  fixturesDir: process.env.FIXTURES_DIR ? path.resolve(root, process.env.FIXTURES_DIR) : "",
  fixtureIntervalMs: Number(process.env.FIXTURE_INTERVAL_MS ?? 500),
};
