import type { Fleet } from "../model/fleet";
import { ShipCard } from "./ShipCard";

import "./FleetView.scss";

// One card per occupied ship. Players outside any ship only appear in the header's players menu.
export function FleetView({ fleet }: { fleet: Fleet }) {
  return (
    <div className="fleet">
      {fleet.ships.length === 0 && <p className="empty">No one is seated in a ship yet…</p>}
      {fleet.ships.map((ship) => (
        <ShipCard key={ship.id} ship={ship} />
      ))}
    </div>
  );
}
