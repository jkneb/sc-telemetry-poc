import { EventEmitter } from "node:events";

export type Frame = Record<string, unknown>;
export type PlayerSource = "remote" | "fixture";

/**
 * Game events (GameEvent.GameEventType in the .proto), without the GAME_EVENT_TYPE_ prefix.
 * Each one exists in a single frame only, so senders collect them between two uploads.
 */
export const GAME_EVENTS = [
  "ACTOR_SPAWN",
  "ACTOR_DEAD",
  "ACTOR_ENTER_SEAT",
  "ACTOR_LEAVE_SEAT",
  "ACTOR_RESPAWN",
  "ACTOR_DOWNED",
] as const;
export type GameEventType = (typeof GAME_EVENTS)[number];

/**
 * Whether the player's character is up, derived from events because no telemetry field says it.
 * It sticks until the event that ends it: downed -> dead or respawn, dead -> respawn.
 * The game sends no "revived" event (proto as of 5.0): a downed player who gets revived stays
 * "downed" until their next spawn, respawn or death.
 */
export type Condition = "alive" | "downed" | "dead";

const CONDITION_AFTER: Partial<Record<GameEventType, Condition>> = {
  ACTOR_SPAWN: "alive",
  ACTOR_RESPAWN: "alive",
  ACTOR_DOWNED: "downed",
  ACTOR_DEAD: "dead",
};

export interface GameEventRecord {
  type: GameEventType;
  at: number; // ms since epoch, when the server received it
}

export interface Player {
  name: string;
  source: PlayerSource;
  connected: boolean;
  received: number;
  error: string | null;
  lastSeen: number | null; // ms since epoch
  state: Frame; // latest full snapshot: top-level blocks (vehicle, actor...)
  condition: Condition;
  conditionSince: number | null; // ms since epoch, null until an event changed it
  lastEvent: GameEventRecord | null;
}

interface HubEvents {
  change: [];
}

/**
 * In-memory registry of every player streaming telemetry (remote players and fixtures).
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
        condition: "alive",
        conditionSince: null,
        lastEvent: null,
      };
      this.players.set(name, player);
    }
    player.source = source;
    return player;
  }

  /**
   * Stores a player's latest snapshot and applies its game events.
   * `events`: every event the sender collected since its previous upload, oldest first. When
   * omitted, the events carried by the frame itself are used (fixtures, a sender that uploads
   * every frame).
   */
  pushFrame(name: string, source: PlayerSource, frame: Frame, events?: string[]): void {
    const player = this.get(name, source);
    const now = Date.now();
    // Each frame is a full snapshot: replace the state, never merge (stale blocks would linger)
    player.state = frame;
    player.received++;
    player.lastSeen = now;
    player.connected = true;
    player.error = null;
    for (const raw of events ?? frameEvents(frame)) {
      const type = parseGameEvent(raw);
      if (!type) continue;
      player.lastEvent = { type, at: now };
      const condition = CONDITION_AFTER[type];
      if (condition && condition !== player.condition) {
        player.condition = condition;
        player.conditionSince = now;
      }
      console.log(`[event] ${name}: ${type}`);
    }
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
    if (!connected) {
      player.state = {};
      // The game may restart before the player is back: start again from a living character
      player.condition = "alive";
      player.conditionSince = null;
      player.lastEvent = null;
    }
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
        this.setStatus(player.name, player.source, false, `Offline`);
      }
    }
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

/** Accepts "GAME_EVENT_TYPE_ACTOR_DOWNED" (grpcurl) or "ACTOR_DOWNED"; unknown names give null */
export function parseGameEvent(raw: string): GameEventType | null {
  const type = raw.trim().replace(/^GAME_EVENT_TYPE_/, "");
  return (GAME_EVENTS as readonly string[]).includes(type) ? (type as GameEventType) : null;
}

// grpcurl shape: { "events": { "events": [ { "type": "GAME_EVENT_TYPE_ACTOR_DOWNED" } ] } }
function frameEvents(frame: Frame): string[] {
  const list = (frame.events as { events?: unknown } | undefined)?.events;
  if (!Array.isArray(list)) return [];
  return list
    .map((e) => (e as { type?: unknown } | null)?.type)
    .filter((t): t is string => typeof t === "string");
}
