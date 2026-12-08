import classNames from "classnames";

import "./Meter.scss";

interface MeterProps {
  label: string;
  // 0..1, undefined when unknown (the bar stays empty and the value reads "–")
  ratio: number | undefined;
  // Text shown with the label; defaults to the ratio as a percentage
  value?: string;
  // vertical: value on top, bar filling from the bottom, label below; stretches to its parent's height
  orientation?: "horizontal" | "vertical";
}

// Labelled gauge. Its color follows the ratio: low is a warning, very low an error.
export function Meter({ label, ratio, value, orientation = "horizontal" }: MeterProps) {
  const clamped = ratio === undefined ? 0 : Math.min(1, Math.max(0, ratio));
  const tone = ratio === undefined ? "off" : clamped < 0.25 ? "error" : clamped < 0.5 ? "warning" : "success";
  const size = `${clamped * 100}%`;
  return (
    <div className={classNames("meter", `meter--${orientation}`, `meter--${tone}`)}>
      <span className="meter__label">{label}</span>
      <span className="meter__value">{value ?? (ratio === undefined ? "–" : `${Math.round(clamped * 100)} %`)}</span>
      <span className="meter__track">
        <span
          className="meter__fill"
          style={orientation === "vertical" ? { blockSize: size } : { inlineSize: size }}
        />
      </span>
    </div>
  );
}
