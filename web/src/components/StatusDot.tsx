import classNames from "classnames";
import type { Tone } from "./Badge";

import "./StatusDot.scss";

interface StatusDotProps {
  // Shorthand for online / offline: green or red
  on?: boolean;
  // Any status color; wins over `on`
  tone?: Tone;
  title?: string;
}

export function StatusDot({ on, tone, title }: StatusDotProps) {
  const resolved: Tone = tone ?? (on ? "success" : "error");
  return <span className={classNames("status-dot", `status-dot--${resolved}`)} title={title} />;
}
