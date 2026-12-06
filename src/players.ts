import { EventEmitter } from "node:events";

export type Frame = Record<string, unknown>;
export type PlayerSource = "local" | "remote" | "fixture";

export interface Player {
  name: string;
  source: PlayerSource;
  connected: boolean;
  received: number;
  error: string | null;
  lastSeen: number | null; // ms since epoch
  state: Frame; // latest full snapshot: top-level blocks (vehicle, actor...)
}

interface HubEvents {
  change: [];
}

/**
 * In-memory registry of every player streaming telemetry, local or remote.
 * Emits "change" whenever any player's data or status changes.
 */
export class PlayerHub extends EventEmitter<HubEvents> {
  private readonly players = new Map<string, Player>();

  private get(name: string, source: PlayerSource): Player {
    let player = this.players.get(name);
    if (!player) {
      player = {
        name,
        source,
        connected: false,
        received: 0,
        error: null,
        lastSeen: null,
        state: {},
      };
      this.players.set(name, player);
    }
    player.source = source;
    return player;
  }

  pushFrame(name: string, source: PlayerSource, frame: Frame): void {
    const player = this.get(name, source);
    // Each frame is a full snapshot: replace the state, never merge (stale blocks would linger)
    player.state = frame;
    player.received++;
    player.lastSeen = Date.now();
    player.connected = true;
    player.error = null;
    this.emit("change");
  }

  setStatus(
    name: string,
    source: PlayerSource,
    connected: boolean,
    error: string | null = null,
  ): void {
    const player = this.get(name, source);
    player.connected = connected;
    player.error = error;
    // A stream that stopped has no current data: drop the last snapshot instead of showing it frozen
    if (!connected) player.state = {};
    this.emit("change");
  }

  /**
   * Marks players silent for longer than `timeoutMs` as disconnected.
   * The game sends frames continuously while running, so silence means it is closed, frozen,
   * or the connection died without notice (e.g. a friend's PC lost its network).
   */
  expireSilent(timeoutMs: number): void {
    const now = Date.now();
    for (const player of this.players.values()) {
      if (player.connected && player.lastSeen !== null && now - player.lastSeen > timeoutMs) {
        this.setStatus(player.name, player.source, false, `No data for ${Math.round(timeoutMs / 1000)} s`);
      }
    }
  }

  isStreaming(name: string): boolean {
    return this.players.get(name)?.connected ?? false;
  }

  // ageMs is computed server-side so viewers don't depend on their own clock
  snapshot(): Record<string, Player & { ageMs: number | null }> {
    const now = Date.now();
    return Object.fromEntries(
      [...this.players].map(([name, p]) => [
        name,
        { ...p, ageMs: p.lastSeen ? now - p.lastSeen : null },
      ]),
    );
  }
}
