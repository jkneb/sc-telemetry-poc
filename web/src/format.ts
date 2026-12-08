import type { Gauge } from "./types";

// Display helpers shared by every component. Raw values come from the game, camelCase enums
// such as "ACTOR_CREW_ROLE_PILOT" and item names suffixed with an entity id.

export function fixed(value: number | undefined, digits = 0): string {
  // Avoid "-0" for tiny negative noise such as -1.7e-8
  return (value ?? 0).toFixed(digits).replace(/^-(0\.?0*)$/, "$1");
}

export function percent(value: number | undefined): string {
  return `${Math.round(value ?? 0)} %`;
}

/** current / max, or undefined when the gauge has no usable max */
export function gaugeRatio(gauge: Gauge | undefined): number | undefined {
  const max = gauge?.max ?? 0;
  return max > 0 ? (gauge?.current ?? 0) / max : undefined;
}

// "ACTOR_CREW_ROLE_PILOT" -> "pilot": the last word(s) after the known enum prefixes
const ENUM_PREFIX =
  /^(ACTOR_LOCOMOTION_STATE|ACTOR_CREW_ROLE|VEHICLE_TYPE|VEHICLE_MASTER_MODE|ANNUNCIATOR_STATE|VEHICLE_COMPONENT_DEPLOYMENT_STATE|COUNTERMEASURE_TYPE)_/;
export function enumLabel(value: string | undefined): string {
  if (!value) return "unknown";
  return value.replace(ENUM_PREFIX, "").replace(/_/g, " ").toLowerCase();
}

// "BEHR_BallisticRepeater_S3_969446447730" -> "BEHR BallisticRepeater S3": drop the entity id suffix
export function itemLabel(value: string | undefined): string {
  if (!value) return "unknown";
  return value.replace(/_\d+$/, "").replace(/_/g, " ");
}

/** "DRAK_Ironclad_Assault_969446447620" -> "969446447620" (the game's entity id) */
export function entityId(value: string | undefined): string | undefined {
  return value?.match(/_(\d+)$/)?.[1];
}

const splitCamel = (word: string) => word.replace(/([a-z])([A-Z])/g, "$1 $2");

// Words that only make a seat label longer: every seat is a seat, turrets are manned
const SEAT_NOISE = new Set(["seat", "dashboard", "manned"]);

/**
 * Short seat name, without what the ship's class name already says nor filler words:
 * "DRAK_Ironclad_MannedTurret_Bottom_Assault_9694…" on a DRAK_Ironclad_Assault -> "Turret Bottom",
 * "DRAK_Ironclad_SCItem_SeatDashboard_Pilot_9694…" -> "Pilot"
 */
export function seatLabel(seatName: string | undefined, className: string | undefined): string {
  if (!seatName) return "unknown seat";
  const shipWords = new Set((className ?? "").toLowerCase().split("_"));
  const words = seatName
    .replace(/_\d+$/, "")
    .split("_")
    .filter((word) => !shipWords.has(word.toLowerCase()) && word !== "SCItem")
    .flatMap((word) => splitCamel(word).split(" "))
    .filter((word) => !SEAT_NOISE.has(word.toLowerCase()));
  return words.length > 0 ? words.join(" ") : itemLabel(seatName);
}

/** "DRAK_Ironclad_Assault" -> { maker: "DRAK", model: "Ironclad Assault" } */
export function shipLabel(className: string | undefined): { maker?: string; model: string } {
  const [maker, ...rest] = (className ?? "").split("_");
  if (rest.length === 0) return { model: itemLabel(className) };
  return { maker: maker.toUpperCase(), model: rest.map(splitCamel).join(" ") };
}

// Above this the value is the game's "no reading" sentinel (FLT_MAX, 3.4028235e38), not a distance
const NO_READING = 1e30;

/**
 * Distance with a unit that keeps it short: radar altitude can reach millions of meters in space.
 * 850 -> 850 m, 12 345 -> 12.3 km, 4 567 890 -> 4 568 km. Returned as Stat props: <Stat {...distance(x)} />
 */
export function distance(meters: number | undefined): { value: string; unit: string } {
  const m = meters ?? 0;
  // With no ground in range (deep space) the game sends the largest 32-bit float, 3.4e38: no reading
  if (!Number.isFinite(m) || Math.abs(m) >= NO_READING) return { value: "–", unit: "" };
  if (Math.abs(m) < 10_000) return { value: fixed(m), unit: "m" };
  const km = m / 1000;
  if (Math.abs(km) < 100) return { value: fixed(km, 1), unit: "km" };
  return { value: Math.round(km).toLocaleString("fr-FR").replace(/\u202f|\u00a0/g, " "), unit: "km" };
}
