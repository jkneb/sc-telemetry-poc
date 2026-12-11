import { Avatar, Card, StatusDot } from "../components";
import { seatLabel } from "../format";
import type { CrewMember } from "../model/fleet";

import { ConditionBadge } from "./ConditionBadge";
import { Vitals } from "./Vitals";

import "./CrewList.scss";

// The ship's most important information: who sits where (the seat name already says pilot,
// turret...) and how they are doing. One block per crew member, side by side when there is room.
export function CrewList({ crew }: { crew: CrewMember[] }) {
  return (
    <Card variant="inset" title={`Crew - ${crew.length}`} className="crew">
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
          <span className="crew__name">
            {player.name} <ConditionBadge condition={player.condition} />
          </span>
          <span className="crew__seat">{seatLabel(member.seatName, className)}</span>
        </span>
        <StatusDot
          on={player.connected}
          title={player.ageMs !== null ? `Last data ${player.ageMs} ms ago` : undefined}
        />
      </div>
      {vitals && <Vitals vitals={vitals} />}
    </li>
  );
}
