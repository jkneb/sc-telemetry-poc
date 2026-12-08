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

/**
 * Seat name without what the ship's class name already says:
 * "DRAK_Ironclad_MannedTurret_Bottom_Assault_9694…" on a DRAK_Ironclad_Assault -> "Manned Turret Bottom"
 */
export function seatLabel(seatName: string | undefined, className: string | undefined): string {
  if (!seatName) return "unknown seat";
  const shipWords = new Set((className ?? "").toLowerCase().split("_"));
  const words = seatName
    .replace(/_\d+$/, "")
    .split("_")
    .filter((word) => !shipWords.has(word.toLowerCase()) && word !== "SCItem");
  return words.length > 0 ? words.map(splitCamel).join(" ") : itemLabel(seatName);
}

/** "DRAK_Ironclad_Assault" -> { maker: "DRAK", model: "Ironclad Assault" } */
export function shipLabel(className: string | undefined): { maker?: string; model: string } {
  const [maker, ...rest] = (className ?? "").split("_");
  if (rest.length === 0) return { model: itemLabel(className) };
  return { maker: maker.toUpperCase(), model: rest.map(splitCamel).join(" ") };
}
