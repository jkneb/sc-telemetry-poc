// Mirrors PlayerHub.snapshot() in src/players.ts, as sent on GET /lobby/:code/events
export interface Player {
  name: string;
  source: "local" | "remote" | "fixture";
  connected: boolean;
  received: number;
  error: string | null;
  lastSeen: number | null;
  ageMs: number | null;
  // Latest full snapshot: top-level blocks (actor, vehicle, weapons...)
  state: Record<string, unknown>;
}

export type Snapshot = Record<string, Player>;
