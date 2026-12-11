import type { ReactNode } from "react";
import classNames from "classnames";

import "./Badge.scss";

export type Tone = "neutral" | "success" | "warning" | "error" | "off";

interface BadgeProps {
  children: ReactNode;
  tone?: Tone;
  // Blinks, e.g. a flashing annunciator
  blink?: boolean;
  title?: string;
}

// Short status label: a role, a system on/off, an alert
export function Badge({ children, tone = "neutral", blink, title }: BadgeProps) {
  return (
    <span className={classNames("badge", `badge--${tone}`, { "badge--blink": blink })} title={title}>
      {children}
    </span>
  );
}
