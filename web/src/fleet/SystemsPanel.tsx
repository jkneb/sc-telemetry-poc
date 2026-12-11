import { Tile, type Tone } from "../components";
import { enumLabel, fixed } from "../format";
import type { Ship } from "../model/fleet";
import type { VehicleState } from "../types";

import "./SystemsPanel.scss";

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

// Low is a warning, very low an error. Values outside 0..1 have an undocumented scale: no color.
function levelTone(value: number): Tone {
  if (value < 0 || value > 1) return "neutral";
  return value < 0.25 ? "error" : value < 0.5 ? "warning" : "success";
}

function levelText(value: number): string {
  return value >= 0 && value <= 1 ? `${Math.round(value * 100)} %` : fixed(value, 2);
}

interface SystemsPanelProps {
  state: VehicleState;
  countermeasures: Ship["countermeasures"];
}

// One square tile per system, straight on the ship card (no panel around): levels (hull, shields, fuels), countermeasures
export function SystemsPanel({ state, countermeasures }: SystemsPanelProps) {
  const inst = state.flight?.instruments;
  const levels = (
    [
      ["Hull", state.health],
      ["Shields", state.shields?.level],
      ["Hydrogen", inst?.hydrogenFuel],
      ["Quantum", inst?.quantumFuel],
    ] as [string, number | undefined][]
  ).filter((entry): entry is [string, number] => entry[1] !== undefined);

  return (
    <div className="systems" aria-label="Systems">
      {levels.map(([label, value]) => (
        <Tile key={label} label={label} value={levelText(value)} tone={levelTone(value)} />
      ))}
      {countermeasures.map((cm, i) => (
        <Tile
          key={cm.type ?? i}
          label={capitalize(enumLabel(cm.type))}
          value={String(cm.amount ?? 0)}
          tone={(cm.amount ?? 0) > 0 ? "success" : "error"}
        />
      ))}
    </div>
  );
}
