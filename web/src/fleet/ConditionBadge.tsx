import { Badge } from "../components";
import type { Condition } from "../types";

// Downed or dead, from the game's events; nothing for a living player
export function ConditionBadge({ condition }: { condition: Condition }) {
  if (condition === "downed") return <Badge tone="warning" blink>Downed</Badge>;
  if (condition === "dead") return <Badge tone="error">Dead</Badge>;
  return null;
}
