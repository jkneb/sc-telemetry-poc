import { Fragment } from "react";
import { Badge, Card } from "../components";
import { itemLabel, seatLabel } from "../format";
import type { Ship } from "../model/fleet";

// Weapons are reported per seat: grouped by the crew member who controls them
export function WeaponsPanel({ ship }: { ship: Ship }) {
  const stations = ship.crew.filter((m) => (m.weapons?.weapons ?? []).length > 0);
  return (
    <Card variant="inset" title="Weapons">
      {stations.length === 0 && <p className="subtitle">No weapon reported</p>}
      {stations.map((member) => (
        <section key={member.player.name}>
          <p className="subtitle">
            {seatLabel(member.seatName, ship.className)} - {member.player.name}
            {member.weapons?.presetName ? ` - ${member.weapons.presetName}` : ""}
          </p>
          <dl className="kv">
            {member.weapons!.weapons!.map((weapon, i) => (
              <Fragment key={weapon.name ?? i}>
                <dt>{itemLabel(weapon.name)}</dt>
                <dd>
                  <Badge tone={!weapon.isPowered ? "off" : weapon.readyToFire ? "success" : "warning"}>
                    {!weapon.isPowered ? "off" : weapon.readyToFire ? "ready" : "powered"}
                  </Badge>
                </dd>
              </Fragment>
            ))}
          </dl>
        </section>
      ))}
    </Card>
  );
}
