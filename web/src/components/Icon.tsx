import "./Icon.scss";

// Small line icons drawn with the current text color. Add a path here to add an icon.
const PATHS = {
  // Medical cross
  health: "M9 3h6v6h6v6h-6v6H9v-6H3V9h6z",
  // Fork and knife
  food: "M7 2v8M4 2v5a3 3 0 0 0 6 0V2M7 10v12M17 22V2c-2.5 1.5-4 4.5-4 8v3h4",
  // Water drop
  water: "M12 2.5S5 10 5 14.5a7 7 0 0 0 14 0C19 10 12 2.5 12 2.5z",
  // Heart rate trace
  heart: "M2 12h4l3-7 4 14 3-7h6",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, label }: { name: IconName; label?: string }) {
  return (
    <svg
      className="icon"
      viewBox="0 0 24 24"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {label && <title>{label}</title>}
      <path d={PATHS[name]} />
    </svg>
  );
}
