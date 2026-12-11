import classNames from "classnames";
import { Icon, type IconName } from "../components";
import { fixed, gaugeRatio } from "../format";
import type { ActorFrame, Gauge } from "../types";

import "./Vitals.scss";

interface VitalsProps {
  vitals: NonNullable<ActorFrame["vitals"]>;
  // sm: smaller text, for lists such as the players menu
  size?: "md" | "sm";
}

// A player's vitals on one line: health, hunger, thirst as percentages, then the heart rate
export function Vitals({ vitals, size = "md" }: VitalsProps) {
  return (
    <div className={classNames("vitals", `vitals--${size}`)}>
      <Vital icon="health" label="Health" gauge={vitals.health} />
      <Vital icon="food" label="Hunger" gauge={vitals.hunger} />
      <Vital icon="water" label="Thirst" gauge={vitals.thirst} />
      <span className="vitals__item" title="Heart rate">
        <Icon name="heart" label="Heart rate" />
        {fixed(vitals.heartRate)} bpm
      </span>
    </div>
  );
}

// "+ 98 %": turns orange then red as the gauge empties
function Vital({ icon, label, gauge }: { icon: IconName; label: string; gauge: Gauge | undefined }) {
  const ratio = gaugeRatio(gauge);
  return (
    <span
      className={classNames("vitals__item", {
        "vitals__item--warning": ratio !== undefined && ratio >= 0.25 && ratio < 0.5,
        "vitals__item--error": ratio !== undefined && ratio < 0.25,
      })}
      title={label}
    >
      <Icon name={icon} label={label} />
      {ratio === undefined ? "–" : `${Math.round(ratio * 100)} %`}
    </span>
  );
}
