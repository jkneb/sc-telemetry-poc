import type { CSSProperties } from "react";
import classNames from "classnames";

import "./Avatar.scss";

// Same name, same color on every screen. FNV-1a hash of the name, spread with the golden angle so
// that close names ("Player 1", "Player 2") still get clearly different hues.
function hue(name: string): number {
  let hash = 0x811c9dc5;
  for (const char of name) hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193);
  return Math.round(((hash >>> 0) % 360) * 137.508) % 360;
}

// "Player 1" -> "P1", "space_cowboy" -> "SC", "Juju" -> "JU"
function initials(name: string): string {
  const words = name.split(/[\s_-]+/).filter(Boolean);
  if (words.length > 1) return (words[0][0] + words[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

interface AvatarProps {
  name: string;
  // Greyed out when the player is offline
  dimmed?: boolean;
}

// Round badge with a player's initials
export function Avatar({ name, dimmed }: AvatarProps) {
  return (
    <span
      className={classNames("avatar", { "avatar--dimmed": dimmed })}
      style={{ "--avatar-hue": hue(name) } as CSSProperties}
      title={name}
    >
      {initials(name)}
    </span>
  );
}

interface AvatarStackProps {
  names: string[];
  // Beyond this many, the rest is summed up as "+n"
  max?: number;
}

// Overlapping avatars, the first one on top
export function AvatarStack({ names, max = 5 }: AvatarStackProps) {
  const shown = names.slice(0, max);
  const rest = names.length - shown.length;
  return (
    <span className="avatar-stack">
      {shown.map((name, i) => (
        // Each one drawn over the next: the first player stays fully visible on the left
        <span key={name} className="avatar-stack__item" style={{ zIndex: shown.length - i + 1 }}>
          <Avatar name={name} />
        </span>
      ))}
      {rest > 0 && (
        <span className="avatar-stack__item">
          <span className="avatar avatar--more">+{rest}</span>
        </span>
      )}
    </span>
  );
}
