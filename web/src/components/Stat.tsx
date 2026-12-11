import "./Stat.scss";

interface StatProps {
  label: string;
  value: string;
  unit?: string;
}

// One instrument reading: small label above, big value and its unit
export function Stat({ label, value, unit }: StatProps) {
  return (
    <div className="stat">
      <span className="stat__label">{label}</span>
      <span className="stat__value">
        {value}
        {unit && <span className="stat__unit">{unit}</span>}
      </span>
    </div>
  );
}
