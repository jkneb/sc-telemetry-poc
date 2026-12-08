import { Badge, Card } from "../components";
import { enumLabel, shipLabel } from "../format";
import type { Ship } from "../model/fleet";
import { Annunciators } from "./Annunciators";
import { CrewList } from "./CrewList";
import { FlightPanel } from "./FlightPanel";
import { SystemsPanel } from "./SystemsPanel";

import "./ShipCard.scss";

// One occupied ship: name and status, warning lights, systems, then the crew (2/3) and flight (1/3).
// WeaponsPanel is set aside for now (not rendered).
export function ShipCard({ ship }: { ship: Ship }) {
  const { maker, model } = shipLabel(ship.className);
  const { state } = ship;
  const mode = state.masterMode;
  const flightState = state.flight?.state;

  return (
    <Card className="ship">
      <header className="ship__head">
        <h1 className="ship__name">
          {maker && <span className="ship__maker">{maker}</span>}
          {model}
        </h1>
        <div className="ship__status">
          <Badge>{ship.crew.length} crew</Badge>
          {mode?.mode && (
            <Badge tone={mode.spooled ? "success" : "neutral"}>
              {enumLabel(mode.mode)}
              {mode.spooled ? " · spooled" : ""}
            </Badge>
          )}
          {flightState && <Badge tone="off">{flightState.isLanded ? "landed" : "in flight"}</Badge>}
        </div>
      </header>

      {state.annunciators && <Annunciators annunciators={state.annunciators} />}

      <SystemsPanel state={state} countermeasures={ship.countermeasures} />

      <div className="ship__panels">
        <CrewList crew={ship.crew} />
        {state.flight && <FlightPanel flight={state.flight} />}
      </div>
    </Card>
  );
}
