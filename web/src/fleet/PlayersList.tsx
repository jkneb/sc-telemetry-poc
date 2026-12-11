import { Avatar } from "../components";
import { enumLabel, seatLabel, shipLabel } from "../format";
import type { Fleet } from "../model/fleet";
import type { ActorFrame, Condition } from "../types";
import { ConditionBadge } from "./ConditionBadge";
import { Vitals } from "./Vitals";

import "./PlayersList.scss";

interface Entry {
  name: string;
  detail: string;
  connected: boolean;
  condition: Condition;
  vitals?: ActorFrame["vitals"];
}

export interface PlayerGroups {
  inShip: Entry[];
  notInShip: Entry[];
  offline: Entry[];
}

/** Every player of the lobby, grouped by where they are: in a ship, not in a ship, offline */
export function groupPlayers(fleet: Fleet): PlayerGroups {
  return {
    inShip: fleet.ships.flatMap((ship) =>
      ship.crew.map((member) => ({
        name: member.player.name,
        detail: `${shipLabel(ship.className).model} - ${seatLabel(member.seatName, ship.className)}`,
        connected: true,
        condition: member.player.condition,
        vitals: member.vitals,
      })),
    ),
    notInShip: fleet.standby
      .filter((p) => p.connected)
      .map((p) => ({
        name: p.name,
        detail: enumLabel(p.state.actor?.state?.locomotion),
        connected: true,
        condition: p.condition,
        vitals: p.state.actor?.vitals,
      })),
    offline: fleet.standby
      .filter((p) => !p.connected)
      .map((p) => ({ name: p.name, detail: p.error ?? "offline", connected: false, condition: p.condition })),
  };
}

// The grouped list itself, shared by the header's dropdown and the column next to the ships
export function PlayersList({ groups }: { groups: PlayerGroups }) {
  const total = groups.inShip.length + groups.notInShip.length + groups.offline.length;
  return (
    <div className="players-list">
      <Group title="In a ship" entries={groups.inShip} />
      <Group title="Not in a ship" entries={groups.notInShip} />
      <Group title="Offline" entries={groups.offline} />
      {total === 0 && <p className="players-list__empty">No players yet</p>}
    </div>
  );
}

function Group({ title, entries }: { title: string; entries: Entry[] }) {
  if (entries.length === 0) return null;
  return (
    <section className="players-list__group">
      <h2 className="players-list__title">
        {title} - {entries.length}
      </h2>
      <ul className="players-list__list">
        {entries.map((entry) => (
          <li key={entry.name} className="players-list__player">
            <Avatar name={entry.name} dimmed={!entry.connected} />
            <span className="players-list__who">
              <span className="players-list__name">
                {entry.name} <ConditionBadge condition={entry.condition} />
              </span>
              <span className="players-list__detail">{entry.detail}</span>
              {entry.vitals && <Vitals vitals={entry.vitals} size="sm" />}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
