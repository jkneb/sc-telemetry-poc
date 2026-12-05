import type { ReactNode } from "react";
import { useTelemetry } from "./useTelemetry";
import type { ActorFrame, Availability, Gauge, Player, VehicleState, WeaponsFrame } from "./types";

// The page is served at /lobby/<code>; the code picks which SSE stream to follow
const lobby = window.location.pathname.match(/^\/lobby\/([^/]+)/)?.[1];

export function App() {
  if (!lobby) return <p className="empty">Open /lobby/&lt;code&gt; to join a lobby.</p>;
  return <Lobby code={lobby} />;
}

function Lobby({ code }: { code: string }) {
  const { players, online } = useTelemetry(code);
  const list = Object.values(players);
  const connected = list.filter((p) => p.connected).length;

  return (
    <>
      <header className="bar">
        <span className="indicator">
          <span className={online ? "dot on" : "dot"} />
          Lobby {code}
        </span>
        <span className="stats">
          {connected}/{list.length} player(s) online
        </span>
      </header>

      <main>
        {list.length === 0 && <p className="empty">No players yet…</p>}
        {list.map((player) => (
          <PlayerSection key={player.name} player={player} />
        ))}
      </main>
    </>
  );
}

// Everything renders from the latest snapshot: a block missing from it simply disappears
function PlayerSection({ player }: { player: Player }) {
  const { actor, vehicle, weapons } = player.state;
  const lag = player.ageMs !== null ? ` · last msg ${player.ageMs} ms ago` : "";

  return (
    <section className="player">
      <header className="player-head">
        <span className={player.connected ? "dot on" : "dot"} />
        <h1 className="player-name">{player.name}</h1>
        <span className="tag">{player.source}</span>
        <span className="stats">
          {player.received} msg{lag}
        </span>
      </header>
      {!player.connected && player.error && <p className="error">{player.error}</p>}
      <div className="blocks">
        {/* One card per top-level block, one section per sub-object, as in the proto */}
        {actor && (
          <Block title="actor">
            {actor.vitals && <Vitals vitals={actor.vitals} />}
            {actor.state && <ActorStatus state={actor.state} />}
          </Block>
        )}
        {vehicle?.state && (
          <Block title="vehicle">
            <Ship ship={vehicle.state} />
            {vehicle.state.flight && <Flight flight={vehicle.state.flight} />}
          </Block>
        )}
        {weapons && (
          <Block title="weapons">
            <Weapons weapons={weapons} />
          </Block>
        )}
      </div>
    </section>
  );
}

function Vitals({ vitals }: { vitals: NonNullable<ActorFrame["vitals"]> }) {
  return (
    <Section title="vitals">
      <GaugeRow label="Health" gauge={vitals.health} />
      <GaugeRow label="Oxygen" gauge={vitals.oxygen} />
      <GaugeRow label="Hunger" gauge={vitals.hunger} />
      <GaugeRow label="Thirst" gauge={vitals.thirst} />
      <Row label="Body temp" value={`${fixed(vitals.bodyTemperature?.current, 1)} °C`} />
      <Row label="Heart rate" value={`${fixed(vitals.heartRate)} bpm`} />
      <Row label="Gravity" value={`${fixed(vitals.gravity, 2)} g`} />
      {/* Unit not documented: ~1.0 at sea level, shown as-is */}
      <Row label="Pressure" value={fixed(vitals.pressure, 2)} />
    </Section>
  );
}

function ActorStatus({ state }: { state: NonNullable<ActorFrame["state"]> }) {
  return (
    <Section title="state">
      <Row label="Locomotion" value={enumLabel(state.locomotion)} />
      {state.crewRole && <Row label="Role" value={enumLabel(state.crewRole)} />}
      {state.seatName && <Row label="Seat" value={itemLabel(state.seatName)} />}
    </Section>
  );
}

function Ship({ ship }: { ship: VehicleState }) {
  const fuel = ship.flight?.instruments;
  // Only annunciators that need attention: nominal and off are left out
  const alerts = Object.entries(ship.annunciators ?? {}).filter(
    ([, state]) => !/_(NOMINAL|OFF|UNSPECIFIED)$/.test(state),
  );
  return (
    <Section title="state">
      <Row label="Ship" value={itemLabel(ship.className ?? ship.name)} />
      <Row label="Type" value={enumLabel(ship.type)} />
      {ship.health !== undefined && <Row label="Hull" value={fixed(ship.health, 2)} />}
      {ship.shields && <Row label="Shields" value={fixed(ship.shields.level, 2)} />}
      {ship.masterMode && (
        <Row
          label="Mode"
          value={enumLabel(ship.masterMode.mode) + (ship.masterMode.spooled ? " (spooled)" : "")}
        />
      )}
      {fuel?.hydrogenFuel !== undefined && <Row label="Hydrogen" value={fixed(fuel.hydrogenFuel, 2)} />}
      {fuel?.quantumFuel !== undefined && <Row label="Quantum" value={fixed(fuel.quantumFuel, 2)} />}
      {alerts.map(([name, state]) => (
        <Row key={name} label={`Alert ${name}`} value={enumLabel(state)} />
      ))}
    </Section>
  );
}

// Optional rows only show when the field is in the snapshot (e.g. a turret gets no speed nor heading)
function Flight({ flight }: { flight: NonNullable<VehicleState["flight"]> }) {
  const { state, settings, instruments: inst } = flight;
  return (
    <Section title="state.flight">
      {inst?.speed !== undefined && <Row label="Speed" value={`${fixed(inst.speed)} m/s`} />}
      {inst?.verticalSpeedIndicator !== undefined && (
        <Row label="Vertical speed" value={`${fixed(inst.verticalSpeedIndicator)} m/s`} />
      )}
      {inst?.radarAltitude !== undefined && <Row label="Radar alt" value={`${fixed(inst.radarAltitude)} m`} />}
      {inst?.heading !== undefined && <Row label="Heading" value={`${fixed(inst.heading)}°`} />}
      {inst?.gMeter && <Row label="G" value={`${fixed(inst.gMeter.current, 1)} g`} />}
      {inst?.boost && (
        <Row
          label="Boost"
          value={percent((inst.boost.reserves ?? 0) * 100) + (inst.boost.engaged ? " (engaged)" : "")}
        />
      )}
      <Row label="Landed" value={state?.isLanded ? "yes" : "no"} />
      {state?.gear && <Row label="Gear" value={enumLabel(state.gear)} />}
      {settings && (
        <>
          <Row label="Coupled" value={settings.ifcsCoupled?.active ? "coupled" : "decoupled"} />
          <Row label="Speed limiter" value={onOff(settings.ifcsSpeedLimiter)} />
          <Row label="G-safe" value={onOff(settings.ifcsGSafe)} />
          <Row label="ESP" value={onOff(settings.ifcsEsp)} />
        </>
      )}
    </Section>
  );
}

function Weapons({ weapons }: { weapons: WeaponsFrame }) {
  return (
    <>
      {weapons.presetName && (
        <Section>
          <Row label="Preset" value={weapons.presetName} />
        </Section>
      )}
      <Section title="weapons" list>
        {(weapons.weapons ?? []).map((weapon, i) => (
          <Row
            key={weapon.name ?? i}
            label={itemLabel(weapon.name)}
            value={!weapon.isPowered ? "off" : weapon.readyToFire ? "ready" : "powered"}
          />
        ))}
      </Section>
      <Section title="countermeasures" list>
        {(weapons.countermeasures ?? []).map((cm, i) => (
          <Row key={cm.type ?? i} label={enumLabel(cm.type)} value={String(cm.amount ?? 0)} />
        ))}
      </Section>
    </>
  );
}

// A top-level block of the snapshot (actor, vehicle, weapons)
function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className="block">
      <h2>{title}</h2>
      {children}
    </article>
  );
}

// A sub-object of a block (actor.vitals, vehicle.state.flight...)
function Section({ title, list, children }: { title?: string; list?: boolean; children: ReactNode }) {
  return (
    <>
      {title && <h3>{title}</h3>}
      <dl className={list ? "list" : undefined}>{children}</dl>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </>
  );
}

function GaugeRow({ label, gauge }: { label: string; gauge?: Gauge }) {
  const max = gauge?.max ?? 0;
  const ratio = max > 0 ? (gauge?.current ?? 0) / max : 0;
  return <Row label={label} value={percent(ratio * 100)} />;
}

function fixed(value: number | undefined, digits = 0): string {
  // Avoid "-0" for tiny negative noise such as -1.7e-8
  return (value ?? 0).toFixed(digits).replace(/^-(0\.?0*)$/, "$1");
}

// enabled = switched on by the pilot, active = currently engaged (e.g. G-safe while limiting)
function onOff(assist: Availability | undefined): string {
  if (assist?.active) return "active";
  return assist?.enabled ? "on" : "off";
}

function percent(value: number | undefined): string {
  return `${Math.round(value ?? 0)} %`;
}

// "ACTOR_CREW_ROLE_PILOT" -> "pilot": the last word(s) after the known enum prefixes
const ENUM_PREFIX =
  /^(ACTOR_LOCOMOTION_STATE|ACTOR_CREW_ROLE|VEHICLE_TYPE|VEHICLE_MASTER_MODE|ANNUNCIATOR_STATE|VEHICLE_COMPONENT_DEPLOYMENT_STATE|COUNTERMEASURE_TYPE)_/;
function enumLabel(value: string | undefined): string {
  if (!value) return "unknown";
  return value.replace(ENUM_PREFIX, "").replace(/_/g, " ").toLowerCase();
}

// "BEHR_BallisticRepeater_S3_969446447730" -> "BEHR BallisticRepeater S3": drop the entity id suffix
function itemLabel(value: string | undefined): string {
  if (!value) return "unknown";
  return value.replace(/_\d+$/, "").replace(/_/g, " ");
}
