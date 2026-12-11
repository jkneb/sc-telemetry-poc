import type { ActorFrame, Player, Snapshot, VehicleState, WeaponsFrame } from "../types";

/**
 * The lobby seen from the ships: every player seated in a vehicle becomes a crew member of that
 * vehicle, and players sharing the same vehicle instance form its crew.
 *
 * Grouping key: `vehicle.state.name`, the ship's class name followed by its entity id in the game
 * (e.g. "DRAK_Ironclad_Assault_969446447620"). Every seat of one ship reports the same value, two
 * ships of the same model do not. `className` only names the model and must never be used to group.
 */
export interface Fleet {
  ships: Ship[];
  // Connected players who are not in a vehicle (on foot, EVA...), then offline ones
  standby: Player[];
}

export interface Ship {
  id: string; // vehicle.state.name
  className?: string;
  /**
   * Ship-wide data (flight, systems, annunciators...) taken from one crew member only.
   * Each seat only sees part of the ship (a turret gets no speed nor heading), so the pilot's
   * view is preferred, then the crew member whose snapshot has the most flight instruments.
   */
  state: VehicleState;
  source: string; // name of the player whose snapshot `state` comes from
  countermeasures: NonNullable<WeaponsFrame["countermeasures"]>;
  crew: CrewMember[];
}

export interface CrewMember {
  player: Player;
  role?: string; // ACTOR_CREW_ROLE_*
  seatName?: string;
  vitals?: ActorFrame["vitals"];
  // Weapons belong to a seat: the pilot's guns, a turret's cannons...
  weapons?: WeaponsFrame;
}

const ROLE_ORDER: Record<string, number> = {
  ACTOR_CREW_ROLE_PILOT: 0,
  ACTOR_CREW_ROLE_GUNNER: 1,
  ACTOR_CREW_ROLE_CREW: 2,
};

const roleRank = (member: CrewMember) => ROLE_ORDER[member.role ?? ""] ?? 3;
const instrumentCount = (member: CrewMember) =>
  Object.keys(member.player.state.vehicle?.state?.flight?.instruments ?? {}).length;

export function buildFleet(players: Snapshot): Fleet {
  const crews = new Map<string, CrewMember[]>();
  const standby: Player[] = [];

  for (const player of Object.values(players)) {
    const { actor, vehicle, weapons } = player.state;
    const shipId = vehicle?.state?.name;
    if (!player.connected || !shipId) {
      standby.push(player);
      continue;
    }
    const member: CrewMember = {
      player,
      role: actor?.state?.crewRole,
      seatName: actor?.state?.seatName,
      vitals: actor?.vitals,
      weapons,
    };
    crews.set(shipId, [...(crews.get(shipId) ?? []), member]);
  }

  const ships = [...crews].map(([id, crew]): Ship => {
    crew.sort((a, b) => roleRank(a) - roleRank(b) || a.player.name.localeCompare(b.player.name));
    // Pilot first, otherwise whoever sees the most flight instruments
    const source =
      crew.find((m) => m.role === "ACTOR_CREW_ROLE_PILOT") ??
      [...crew].sort((a, b) => instrumentCount(b) - instrumentCount(a))[0];
    const state = source.player.state.vehicle?.state ?? {};
    return {
      id,
      className: state.className,
      state,
      source: source.player.name,
      countermeasures: source.weapons?.countermeasures ?? [],
      crew,
    };
  });

  // Biggest crews first; the id keeps the order stable between snapshots
  ships.sort((a, b) => b.crew.length - a.crew.length || a.id.localeCompare(b.id));
  standby.sort((a, b) => Number(b.connected) - Number(a.connected) || a.name.localeCompare(b.name));
  return { ships, standby };
}
