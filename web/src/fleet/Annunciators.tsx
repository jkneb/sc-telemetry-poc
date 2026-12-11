import { Badge, type Tone } from "../components";
import type { VehicleState } from "../types";

// Order of the cockpit warning panel, as in the proto
const ORDER = ["pwr", "wpn", "thr", "shld", "cool", "qdrv", "radr", "prox", "hit", "misl"];

function tone(state: string): Tone {
  if (state.includes("MAJOR")) return "error";
  if (state.includes("MINOR")) return "warning";
  if (state.endsWith("NOMINAL")) return "success";
  return "off"; // OFF, UNSPECIFIED
}

// The ship's warning lights, always in the same place so a change stands out
export function Annunciators({ annunciators }: { annunciators: NonNullable<VehicleState["annunciators"]> }) {
  const names = [...ORDER, ...Object.keys(annunciators).filter((name) => !ORDER.includes(name))];
  return (
    <div className="badges" aria-label="Annunciators">
      {names
        .filter((name) => annunciators[name] !== undefined)
        .map((name) => {
          const state = annunciators[name];
          return (
            <Badge key={name} tone={tone(state)} blink={state.includes("FLASHING")} title={state}>
              {name.toUpperCase()}
            </Badge>
          );
        })}
    </div>
  );
}
