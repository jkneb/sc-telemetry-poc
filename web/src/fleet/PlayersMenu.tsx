import { AvatarStack, Avatar } from "../components";
import { enumLabel, seatLabel, shipLabel } from "../format";
import type { Fleet } from "../model/fleet";
import type { ActorFrame } from "../types";
import { Vitals } from "./Vitals";

import "./PlayersMenu.scss";

interface Entry {
  name: string;
  detail: string;
  connected: boolean;
  vitals?: ActorFrame["vitals"];
}

interface PlayersMenuProps {
  fleet: Fleet;
  connected: number;
  total: number;
}

// Header button: stacked avatars of the connected players. Opens a dropdown listing every
// player, grouped by where they are: in a ship, not in a ship, offline.
// Built on the native popover API: closes on Escape and on a click outside, no JS state.
export function PlayersMenu({ fleet, connected, total }: PlayersMenuProps) {
  const inShip: Entry[] = fleet.ships.flatMap((ship) =>
    ship.crew.map((member) => ({
      name: member.player.name,
      detail: `${shipLabel(ship.className).model} · ${seatLabel(member.seatName, ship.className)}`,
      connected: true,
      vitals: member.vitals,
    })),
  );
  const notInShip: Entry[] = fleet.standby
    .filter((p) => p.connected)
    .map((p) => ({
      name: p.name,
      detail: enumLabel(p.state.actor?.state?.locomotion),
      connected: true,
      vitals: p.state.actor?.vitals,
    }));
  const offline: Entry[] = fleet.standby
    .filter((p) => !p.connected)
    .map((p) => ({ name: p.name, detail: p.error ?? "offline", connected: false }));

  const online = [...inShip, ...notInShip].map((entry) => entry.name);

  return (
    <>
      <button type="button" className="players-button" popoverTarget="players-menu">
        {online.length > 0 && <AvatarStack names={online} />}
        <span className="stats">
          {connected}/{total} online
        </span>
      </button>
      <div id="players-menu" className="players-menu" popover="auto">
        <Group title="In a ship" entries={inShip} />
        <Group title="Not in a ship" entries={notInShip} />
        <Group title="Offline" entries={offline} />
        {total === 0 && <p className="players-menu__empty">No players yet</p>}
      </div>
    </>
  );
}

function Group({ title, entries }: { title: string; entries: Entry[] }) {
  if (entries.length === 0) return null;
  return (
    <section className="players-menu__group">
      <h2 className="players-menu__title">
        {title} · {entries.length}
      </h2>
      <ul className="players-menu__list">
        {entries.map((entry) => (
          <li key={entry.name} className="players-menu__player">
            <Avatar name={entry.name} dimmed={!entry.connected} />
            <span className="players-menu__who">
              <span className="players-menu__name">{entry.name}</span>
              <span className="players-menu__detail">{entry.detail}</span>
              {entry.vitals && <Vitals vitals={entry.vitals} size="sm" />}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
