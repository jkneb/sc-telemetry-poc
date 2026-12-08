import { Badge, Card, Meter, Stat } from "../components";
import { distance, enumLabel, fixed } from "../format";
import type { Availability, VehicleState } from "../types";

import "./FlightPanel.scss";

type Flight = NonNullable<VehicleState["flight"]>;

// enabled = switched on by the pilot, active = currently engaged (e.g. G-safe while limiting)
function Assist({ label, assist }: { label: string; assist: Availability | undefined }) {
  const tone = assist?.active ? "success" : assist?.enabled ? "neutral" : "off";
  return (
    <Badge tone={tone} title={assist?.active ? "active" : assist?.enabled ? "on" : "off"}>
      {label}
    </Badge>
  );
}

// Instruments only show when the field is in the snapshot (a turret gets no speed nor heading)
export function FlightPanel({ flight }: { flight: Flight }) {
  const { state, settings, instruments: inst } = flight;
  return (
    <Card variant="inset" title="Flight" className="flight">
      <div className="flight__body">
        <div className="flight__main">
          <div className="flight__stats">
            {inst?.speed !== undefined && <Stat label="Speed" value={fixed(inst.speed)} unit="m/s" />}
            {inst?.verticalSpeedIndicator !== undefined && (
              <Stat label="Vertical" value={fixed(inst.verticalSpeedIndicator)} unit="m/s" />
            )}
            {inst?.radarAltitude !== undefined && (
              <Stat label="Radar alt" {...distance(inst.radarAltitude)} />
            )}
            {inst?.heading !== undefined && <Stat label="Heading" value={fixed(inst.heading)} unit="°" />}
            {inst?.gMeter && <Stat label="G" value={fixed(inst.gMeter.current, 1)} unit="g" />}
          </div>
          {settings && (
            <div className="badges">
              <Badge tone={settings.ifcsCoupled?.active ? "neutral" : "warning"}>
                {settings.ifcsCoupled?.active ? "coupled" : "decoupled"}
              </Badge>
              <Assist label="speed limiter" assist={settings.ifcsSpeedLimiter} />
              <Assist label="G-safe" assist={settings.ifcsGSafe} />
              <Assist label="ESP" assist={settings.ifcsEsp} />
              {state?.gear && <Badge tone="off">gear {enumLabel(state.gear)}</Badge>}
            </div>
          )}
        </div>
        {inst?.boost && (
          <Meter
            orientation="vertical"
            label={inst.boost.engaged ? "BOOST" : "Boost"}
            ratio={inst.boost.reserves ?? 0}
          />
        )}
      </div>
    </Card>
  );
}
