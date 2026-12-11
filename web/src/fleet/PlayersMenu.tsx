import { AvatarStack } from "../components";
import type { Fleet } from "../model/fleet";
import { groupPlayers, PlayersList } from "./PlayersList";

import "./PlayersMenu.scss";

interface PlayersMenuProps {
  fleet: Fleet;
  connected: number;
  total: number;
}

// Header button: stacked avatars of the connected players. Opens a dropdown with the players list.
// Built on the native popover API: closes on Escape and on a click outside, no JS state.
export function PlayersMenu({ fleet, connected, total }: PlayersMenuProps) {
  const groups = groupPlayers(fleet);
  const online = [...groups.inShip, ...groups.notInShip].map((entry) => entry.name);

  return (
    <>
      <button type="button" className="players-button" popoverTarget="players-menu">
        {online.length > 0 && <AvatarStack names={online} />}
        <span className="stats">
          {connected}/{total} online
        </span>
      </button>
      <div id="players-menu" className="players-menu" popover="auto">
        <PlayersList groups={groups} />
      </div>
    </>
  );
}
