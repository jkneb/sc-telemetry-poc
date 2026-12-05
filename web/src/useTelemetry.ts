import { useEffect, useState } from "react";
import type { Snapshot } from "./types";

/** Subscribes to the SSE stream. Each snapshot replaces the previous one, never merged. */
export function useTelemetry() {
  const [players, setPlayers] = useState<Snapshot>({});
  const [online, setOnline] = useState(false);

  useEffect(() => {
    // EventSource reconnects automatically, no retry logic needed
    const events = new EventSource("/events");
    events.addEventListener("open", () => setOnline(true));
    events.addEventListener("error", () => setOnline(false));
    events.addEventListener("snapshot", (event) =>
      setPlayers(JSON.parse(event.data) as Snapshot),
    );
    return () => events.close();
  }, []);

  return { players, online };
}
