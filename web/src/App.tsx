import { useTelemetry } from "./useTelemetry";
import type { Player } from "./types";

export function App() {
  const { players, online } = useTelemetry();
  const list = Object.values(players);
  const connected = list.filter((p) => p.connected).length;

  return (
    <>
      <header className="bar">
        <span className="indicator">
          <span className={online ? "dot on" : "dot"} />
          Server
        </span>
        <span className="stats">
          {connected}/{list.length} player(s) online
        </span>
      </header>

      <main>
        {list.length === 0 && <p className="empty">No players yet…</p>}
        {list.map((player) => (
          <PlayerSection key={player.name} player={player} />
        ))}
      </main>
    </>
  );
}

// Raw view for now: one panel per telemetry block, JSON as-is
function PlayerSection({ player }: { player: Player }) {
  const lag = player.ageMs !== null ? ` · last msg ${player.ageMs} ms ago` : "";

  return (
    <section className="player">
      <header className="player-head">
        <span className={player.connected ? "dot on" : "dot"} />
        <h1 className="player-name">{player.name}</h1>
        <span className="tag">{player.source}</span>
        <span className="stats">
          {player.received} msg{lag}
        </span>
      </header>
      {!player.connected && player.error && <p className="error">{player.error}</p>}
      <div className="blocks">
        {/* Blocks missing from the snapshot simply disappear: the state is replaced on every frame */}
        {Object.entries(player.state).map(([key, value]) => (
          <article key={key} className="block">
            <h2>{key}</h2>
            <pre>{JSON.stringify(value, null, 2)}</pre>
          </article>
        ))}
      </div>
    </section>
  );
}
