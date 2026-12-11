// Mirrors PlayerHub.snapshot() in src/players.ts, as sent on GET /lobby/:code/events
export interface Player {
  name: string;
  source: "remote" | "fixture";
  connected: boolean;
  received: number;
  error: string | null;
  lastSeen: number | null;
  ageMs: number | null;
  // Latest full snapshot: top-level blocks (actor, vehicle, weapons...)
  state: TelemetryFrame;
  // Derived server-side from game events, lasts until the event that ends it
  condition: Condition;
  conditionSince: number | null;
  lastEvent: { type: string; at: number } | null;
}

export type Condition = "alive" | "downed" | "dead";

export type Snapshot = Record<string, Player>;

// Subset of TelemetryStreamResponse (proto/sc_game_telemetry_v1.proto), camelCase as sent by grpcurl.
// proto3 omits default values, so every field may be missing: 0, false, "" or an absent block.
export interface TelemetryFrame {
  actor?: ActorFrame;
  vehicle?: { state?: VehicleState };
  weapons?: WeaponsFrame;
  [block: string]: unknown;
}

export interface Gauge {
  current?: number;
  max?: number;
}

export interface ActorFrame {
  vitals?: {
    health?: Gauge;
    oxygen?: Gauge;
    hunger?: Gauge;
    thirst?: Gauge;
    bodyTemperature?: Gauge;
    heartRate?: number;
    gravity?: number;
    pressure?: number;
  };
  state?: {
    locomotion?: string;
    crewRole?: string;
    seatName?: string;
  };
  environment?: {
    externalTemperature?: number;
    breathableAtmosphere?: boolean;
  };
}

export interface Availability {
  enabled?: boolean;
  active?: boolean;
}

export interface VehicleState {
  name?: string;
  className?: string;
  manufacturer?: string;
  type?: string;
  // Every subsystem the proto knows; proto3 omits false, so a missing key inside `power` means off
  power?: Partial<Record<PowerSystem, boolean>>;
  // Scale of health, shield level and fuel is not documented: shown as received
  health?: number;
  shields?: { level?: number };
  masterMode?: { mode?: string; spooled?: boolean };
  // Annunciator name (pwr, wpn, shld...) -> ANNUNCIATOR_STATE_*
  annunciators?: Record<string, string>;
  flight?: {
    state?: { isLanded?: boolean; gear?: string; vtol?: string };
    settings?: {
      ifcsCoupled?: Availability;
      ifcsSpeedLimiter?: Availability;
      ifcsGSafe?: Availability;
      ifcsEsp?: Availability;
    };
    instruments?: {
      speed?: number;
      hydrogenFuel?: number;
      quantumFuel?: number;
      gMeter?: Gauge;
      boost?: { engaged?: boolean; reserves?: number };
      radarAltitude?: number;
      verticalSpeedIndicator?: number;
      heading?: number;
    };
  };
}

export type PowerSystem =
  | "powerplants"
  | "engines"
  | "weapons"
  | "coolers"
  | "lifeSupport"
  | "gravityGenerators"
  | "sensors"
  | "shieldGenerators"
  | "shieldEmitters";

export interface WeaponsFrame {
  settings?: { gimbalsLocked?: boolean };
  presetName?: string;
  weapons?: { name?: string; isPowered?: boolean; readyToFire?: boolean }[];
  countermeasures?: { type?: string; amount?: number }[];
}
