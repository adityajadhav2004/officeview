import type { ClipName } from './useCharacterAnimation';

/**
 * "Office life": robots leave their desks for coffee, team leads walk over to hand out tasks,
 * and teams gather for a stand-up. Pure logic (no three.js): the scene reads `agents`
 * every frame and listens to `onClip` / `onLabel`. Deterministic when given a seeded `random`.
 *
 * Purely visual: no CRM data is created by these scenes.
 */

export interface Pt {
  x: number;
  z: number;
}
export interface Seat extends Pt {
  /** direction the person faces at their desk (radians, atan2(dx, dz)) */
  facing: number;
}
export interface LifeMember {
  id: string;
  team: string;
  lead: boolean;
  seat: Seat;
}
/** A walled room people must enter / leave through its door. Walls are axis-aligned. */
export interface Room {
  name: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  door: Pt;
}

const inside = (r: Room, p: Pt) => p.x >= r.minX && p.x <= r.maxX && p.z >= r.minZ && p.z <= r.maxZ;
/** Points just inside / outside a room's door (0.5 m either side of the wall). */
function doorSides(r: Room) {
  const onZWall =
    Math.min(Math.abs(r.door.z - r.minZ), Math.abs(r.door.z - r.maxZ)) <
    Math.min(Math.abs(r.door.x - r.minX), Math.abs(r.door.x - r.maxX));
  const cx = (r.minX + r.maxX) / 2;
  const cz = (r.minZ + r.maxZ) / 2;
  const toward = onZWall
    ? { x: 0, z: Math.sign(cz - r.door.z) || 1 }
    : { x: Math.sign(cx - r.door.x) || 1, z: 0 };
  return {
    in: { x: r.door.x + toward.x * 0.5, z: r.door.z + toward.z * 0.5 },
    out: { x: r.door.x - toward.x * 0.5, z: r.door.z - toward.z * 0.5 },
  };
}
/** Waypoints from `from` to `to`, going out of / into walled rooms through their doors. */
export function routeVia(rooms: Room[], from: Pt, to: Pt): Pt[] {
  const a = rooms.find((r) => inside(r, from));
  const b = rooms.find((r) => inside(r, to));
  if (a === b) return [to];
  const path: Pt[] = [];
  if (a) {
    const d = doorSides(a);
    path.push(d.in, d.out);
  }
  if (b) {
    const d = doorSides(b);
    path.push(d.out, d.in);
  }
  path.push(to);
  return path;
}

export interface Poi {
  coffee: Pt;
  meeting: Pt & { radius: number };
}

type Phase = 'home' | 'going' | 'there' | 'returning';
export type ActivityKind = 'coffee' | 'task-give' | 'task-get' | 'standup';
export interface Agent {
  id: string;
  team: string;
  lead: boolean;
  seat: Seat;
  pos: Pt;
  heading: number;
  phase: Phase;
  target: Pt;
  /** remaining waypoints after `target` */
  path: Pt[];
  /** where to look when arrived */
  lookAt: Pt | null;
  until: number;
  activity: ActivityKind | null;
  clip: ClipName;
}

export const ACTIVITY_LABEL: Record<ActivityKind, string> = {
  coffee: 'Coffee break',
  'task-give': 'Assigning a task',
  'task-get': 'Getting a task',
  standup: 'Stand-up',
};

const SPEED = 1.1; // m/s
const COFFEE_EVERY = 14;
const TASK_EVERY = 22;
const STANDUP_EVERY = 70;
const FIRST_STANDUP = 12;

export function createOfficeLife(opts: {
  members: LifeMember[];
  poi: Poi;
  /** walled rooms (entered / left through their doors) */
  rooms?: Room[];
  /** may the person leave the desk right now? (e.g. not on a call) */
  available: (id: string) => boolean;
  onClip: (id: string, clip: ClipName) => void;
  /** clip to return to when back at the desk (status driven) */
  onHome: (id: string) => void;
  random?: () => number;
}) {
  const rnd = opts.random ?? Math.random;
  const agents: Agent[] = opts.members.map((m) => ({
    ...m,
    pos: { x: m.seat.x, z: m.seat.z },
    heading: m.seat.facing,
    phase: 'home',
    target: { x: m.seat.x, z: m.seat.z },
    path: [],
    lookAt: null,
    until: 0,
    activity: null,
    clip: 'Typing',
  }));
  const byId = new Map(agents.map((a) => [a.id, a]));
  let now = 0;
  let nextCoffee = 4;
  let nextTask = 8;
  let nextStandup = FIRST_STANDUP;

  const setClip = (a: Agent, clip: ClipName) => {
    if (a.clip === clip) return;
    a.clip = clip;
    opts.onClip(a.id, clip);
  };
  const free = (a: Agent) => a.phase === 'home' && opts.available(a.id);

  /** Send an agent somewhere to do something for `stay` seconds, then walk home. */
  const rooms = opts.rooms ?? [];
  function walk(a: Agent, to: Pt) {
    const [first, ...rest] = routeVia(rooms, a.pos, to);
    a.target = first!;
    a.path = rest;
  }
  function send(a: Agent, target: Pt, activity: ActivityKind, stay: number, lookAt: Pt | null) {
    a.phase = 'going';
    walk(a, target);
    a.activity = activity;
    a.lookAt = lookAt;
    a.until = stay; // seconds to stay once arrived
    setClip(a, 'Walk');
  }
  /** Keep the agent at its desk but give it an activity (e.g. receiving a task). */
  function doAtDesk(a: Agent, activity: ActivityKind, stay: number, lookAt: Pt) {
    a.phase = 'there';
    a.activity = activity;
    a.lookAt = lookAt;
    a.until = now + stay;
    setClip(a, 'Phone_Call'); // nodding along
  }
  function goHome(a: Agent) {
    a.phase = 'returning';
    walk(a, { x: a.seat.x, z: a.seat.z });
    a.lookAt = null;
    a.activity = null;
    setClip(a, 'Walk');
  }
  /** Interrupt (e.g. a call came in): walk straight back. */
  function recall(id: string) {
    const a = byId.get(id);
    if (a && a.phase !== 'home') {
      if (a.phase === 'there' && dist(a.pos, a.seat) < 0.05) settle(a);
      else goHome(a);
    }
  }
  function settle(a: Agent) {
    a.phase = 'home';
    a.activity = null;
    a.lookAt = null;
    a.pos = { x: a.seat.x, z: a.seat.z };
    a.clip = 'Typing';
    opts.onHome(a.id);
  }

  function schedule() {
    const idle = agents.filter(free);
    if (now >= nextCoffee) {
      nextCoffee = now + COFFEE_EVERY * (0.7 + rnd() * 0.6);
      const a = pick(
        idle.filter((x) => !x.lead),
        rnd,
      );
      if (a) {
        const ang = rnd() * Math.PI * 2;
        send(
          a,
          {
            x: opts.poi.coffee.x + Math.sin(ang) * 0.7,
            z: opts.poi.coffee.z + Math.cos(ang) * 0.7,
          },
          'coffee',
          6 + rnd() * 4,
          opts.poi.coffee,
        );
      }
    }
    if (now >= nextTask) {
      nextTask = now + TASK_EVERY * (0.7 + rnd() * 0.6);
      const lead = pick(
        idle.filter((x) => x.lead),
        rnd,
      );
      const report =
        lead &&
        pick(
          idle.filter((x) => !x.lead && x.team === lead.team),
          rnd,
        );
      if (lead && report) {
        const side = { x: Math.cos(report.seat.facing), z: -Math.sin(report.seat.facing) }; // to the person's side
        const spot = { x: report.seat.x + side.x * 0.75, z: report.seat.z + side.z * 0.75 };
        send(lead, spot, 'task-give', 5, report.seat);
        // the report starts nodding once the lead arrives (see tick)
        report.lookAt = null;
        (lead as Agent & { partner?: string }).partner = report.id;
      }
    }
    if (now >= nextStandup) {
      const teams = [...new Set(agents.map((a) => a.team))];
      const team = teams[Math.floor(rnd() * teams.length)];
      const crew = idle.filter((a) => a.team === team);
      // Not enough people at their desks yet (coffee, a call…): try again shortly.
      nextStandup = now + (crew.length >= 2 ? STANDUP_EVERY * (0.8 + rnd() * 0.4) : 5);
      if (crew.length >= 2) {
        const m = opts.poi.meeting;
        crew.forEach((a, i) => {
          const ang = (i / crew.length) * Math.PI * 2;
          send(
            a,
            { x: m.x + Math.sin(ang) * m.radius, z: m.z + Math.cos(ang) * m.radius },
            'standup',
            12,
            m,
          );
        });
      }
    }
  }

  function tick(dt: number) {
    now += dt;
    schedule();
    for (const a of agents) {
      if (a.phase === 'going' || a.phase === 'returning') {
        const dx = a.target.x - a.pos.x;
        const dz = a.target.z - a.pos.z;
        const d = Math.hypot(dx, dz);
        const step = SPEED * dt;
        a.heading = turnToward(a.heading, Math.atan2(dx, dz), dt * 8);
        if (d <= step) {
          a.pos = { ...a.target };
          if (a.path.length) a.target = a.path.shift()!;
          else if (a.phase === 'returning') settle(a);
          else arrive(a);
        } else {
          a.pos = { x: a.pos.x + (dx / d) * step, z: a.pos.z + (dz / d) * step };
        }
      } else if (a.phase === 'there') {
        if (a.lookAt)
          a.heading = turnToward(
            a.heading,
            Math.atan2(a.lookAt.x - a.pos.x, a.lookAt.z - a.pos.z),
            dt * 6,
          );
        if (now >= a.until) {
          if (dist(a.pos, a.seat) < 0.05) settle(a);
          else goHome(a);
        }
      } else {
        a.heading = turnToward(a.heading, a.seat.facing, dt * 6);
      }
    }
  }

  function arrive(a: Agent) {
    a.phase = 'there';
    a.until = now + a.until;
    setClip(
      a,
      a.activity === 'task-give' || (a.activity === 'standup' && a.lead) ? 'Phone_Call' : 'Typing',
    );
    const partner = (a as Agent & { partner?: string }).partner;
    if (a.activity === 'task-give' && partner) {
      const r = byId.get(partner);
      if (r && free(r)) doAtDesk(r, 'task-get', a.until - now, a.pos);
      (a as Agent & { partner?: string }).partner = undefined;
    }
  }

  return {
    agents,
    tick,
    recall,
    get time() {
      return now;
    },
  };
}

export function turnToward(from: number, to: number, maxStep: number) {
  let d = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d) <= maxStep ? to : from + Math.sign(d) * maxStep;
}
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.z - b.z);
function pick<T>(xs: T[], rnd: () => number): T | undefined {
  return xs.length ? xs[Math.floor(rnd() * xs.length)] : undefined;
}
