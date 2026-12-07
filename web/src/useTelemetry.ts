import { useEffect, useState } from "react";
import type { Snapshot } from "./types";

const RECONNECT_DELAY_MS = 2_000;
// The server sends a ping every 5 s: silence for longer means the connection is dead even if
// the browser was not told (backend killed behind a proxy, sleeping tablet, network switch).
const SILENCE_TIMEOUT_MS = 12_000;

/** Subscribes to a lobby's SSE stream. Each snapshot replaces the previous one, never merged. */
export function useTelemetry(lobby: string) {
  const [players, setPlayers] = useState<Snapshot>({});
  const [online, setOnline] = useState(false);

  useEffect(() => {
    let events: EventSource | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
    let silenceTimer: ReturnType<typeof setTimeout> | undefined;

    // Without the server, the last snapshot is no longer true: show nothing rather than frozen data
    const goOffline = () => {
      setOnline(false);
      setPlayers({});
    };

    // EventSource retries on its own after a network drop, but gives up for good (CLOSED) when
    // the server answers with an error, e.g. a 500 from the Vite proxy or a 502 from the host
    // while the Node server is down. Hence a fresh EventSource in that case and on silence.
    const reconnect = () => {
      events?.close();
      goOffline();
      clearTimeout(silenceTimer);
      clearTimeout(reconnectTimer);
      reconnectTimer = setTimeout(connect, RECONNECT_DELAY_MS);
    };

    const alive = () => {
      clearTimeout(silenceTimer);
      silenceTimer = setTimeout(reconnect, SILENCE_TIMEOUT_MS);
    };

    const connect = () => {
      events = new EventSource(`/lobby/${lobby}/events`);
      events.addEventListener("open", () => {
        setOnline(true);
        alive();
      });
      events.addEventListener("ping", alive);
      events.addEventListener("snapshot", (event) => {
        alive();
        setPlayers(JSON.parse(event.data) as Snapshot);
      });
      events.addEventListener("error", () => {
        if (events?.readyState === EventSource.CLOSED) reconnect();
        else goOffline(); // CONNECTING: the browser is already retrying
      });
    };

    connect();
    return () => {
      clearTimeout(reconnectTimer);
      clearTimeout(silenceTimer);
      events?.close();
    };
  }, [lobby]);

  return { players, online };
}
