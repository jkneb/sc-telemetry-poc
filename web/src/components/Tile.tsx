import type { Tone } from "./Badge";
import { StatusDot } from "./StatusDot";

import "./Tile.scss";

interface TileProps {
  label: string;
  tone: Tone;
  // Optional reading under the label (a level, a count)
  value?: string;
  title?: string;
}

// Mini dark card: a name, an optional value and a status dot in the top right corner
export function Tile({ label, tone, value, title }: TileProps) {
  return (
    <div className="tile" title={title}>
      <span className="tile__label">{label}</span>
      {value !== undefined && <span className="tile__value">{value}</span>}
      <span className="tile__dot">
        <StatusDot tone={tone} />
      </span>
    </div>
  );
}
