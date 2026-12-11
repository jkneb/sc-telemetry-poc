import { Card } from "../components";
import type { Fleet } from "../model/fleet";
import { groupPlayers, PlayersList } from "./PlayersList";

import "./PlayersPanel.scss";

// Column next to the ships: every player of the lobby, same list as the header's dropdown
export function PlayersPanel({ fleet, total }: { fleet: Fleet; total: number }) {
  return (
    <Card title={`Players - ${total}`} className="players-panel">
      <PlayersList groups={groupPlayers(fleet)} />
    </Card>
  );
}
