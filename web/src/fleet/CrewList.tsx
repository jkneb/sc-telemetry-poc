import { Avatar, Card, Icon, type IconName, StatusDot } from "../components";
import { fixed, gaugeRatio, seatLabel } from "../format";
import type { CrewMember } from "../model/fleet";
import type { Gauge } from "../types";

import "./CrewList.scss";

// The ship's most important information: who sits where (the seat name already says pilot,
// turret...) and how they are doing. One block per crew member, side by side when there is room.
export function CrewList({ crew }: { crew: CrewMember[] }) {
  return (
    <Card variant="inset" title={`Crew · ${crew.length}`} className="crew">
      <ul className="crew__list">
        {crew.map((member) => (
          <CrewRow key={member.player.name} member={member} />
        ))}
      </ul>
    </Card>
  );
}

function CrewRow({ member }: { member: CrewMember }) {
  const { player, vitals } = member;
  const className = player.state.vehicle?.state?.className;
  return (
    <li className="crew__member">
      <div className="crew__who">
        <Avatar name={player.name} />
        <span className="crew__identity">
          <span className="crew__name">{player.name}</span>
          <span className="crew__seat">{seatLabel(member.seatName, className)}</span>
        </span>
        <StatusDot
          on={player.connected}
          title={player.ageMs !== null ? `Last data ${player.ageMs} ms ago` : undefined}
        />
      </div>
      {vitals && (
        <div className="crew__vitals">
          <Vital icon="health" label="Health" gauge={vitals.health} />
          <Vital icon="food" label="Hunger" gauge={vitals.hunger} />
          <Vital icon="water" label="Thirst" gauge={vitals.thirst} />
          <span className="crew__vital" title="Heart rate">
            <Icon name="heart" label="Heart rate" />
            {fixed(vitals.heartRate)} bpm
          </span>
        </div>
      )}
    </li>
  );
}

// "♥ 98 %": turns orange then red as the gauge empties
function Vital({ icon, label, gauge }: { icon: IconName; label: string; gauge: Gauge | undefined }) {
  const ratio = gaugeRatio(gauge);
  const tone =
    ratio === undefined
      ? ""
      : ratio < 0.25
        ? "crew__vital--error"
        : ratio < 0.5
          ? "crew__vital--warning"
          : "";
  return (
    <span className={`crew__vital ${tone}`} title={label}>
      <Icon name={icon} label={label} />
      {ratio === undefined ? "–" : `${Math.round(ratio * 100)} %`}
    </span>
  );
}
