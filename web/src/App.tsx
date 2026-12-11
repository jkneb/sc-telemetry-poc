import { useMemo } from "react";
import { useTelemetry } from "./useTelemetry";
import { Header } from "./components";
import { FleetView } from "./fleet/FleetView";
import { PlayersMenu } from "./fleet/PlayersMenu";
import { PlayersPanel } from "./fleet/PlayersPanel";
import { buildFleet } from "./model/fleet";

// The page is served at /lobby/<code>; the code picks which SSE stream to follow
const lobby = window.location.pathname.match(/^\/lobby\/([^/]+)/)?.[1];

export function App() {
  if (!lobby) return <p className="empty">Open /lobby/&lt;code&gt; to join a lobby.</p>;
  return <Lobby code={lobby} />;
}

function Lobby({ code }: { code: string }) {
  const { players, online } = useTelemetry(code);
  // Rebuilt from scratch on every snapshot: players are grouped by the ship they sit in
  const fleet = useMemo(() => buildFleet(players), [players]);
  const list = Object.values(players);
  const connected = list.filter((p) => p.connected).length;

  return (
    <>
      <Header code={code} online={online}>
        <PlayersMenu fleet={fleet} connected={connected} total={list.length} />
      </Header>
      <main className="lobby">
        <div className="lobby__ships">
          {list.length === 0 ? <p className="empty">No players yet…</p> : <FleetView fleet={fleet} />}
        </div>
        <aside className="lobby__players">
          <PlayersPanel fleet={fleet} total={list.length} />
        </aside>
      </main>
    </>
  );
}
