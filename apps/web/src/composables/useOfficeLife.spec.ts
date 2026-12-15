import { describe, expect, it } from 'vitest';
import { createOfficeLife, routeVia, turnToward, type LifeMember } from './useOfficeLife';

const seat = (x: number, z: number) => ({ x, z, facing: 0 });
const members: LifeMember[] = [
  { id: 'lead', team: 'East', lead: true, seat: seat(0, 0) },
  { id: 'a', team: 'East', lead: false, seat: seat(2, 0) },
  { id: 'b', team: 'East', lead: false, seat: seat(4, 0) },
];
const poi = { coffee: { x: -6, z: 0 }, meeting: { x: 0, z: 8, radius: 1 } };

/** seeded PRNG so the scheduler is deterministic in tests */
function seeded(s = 1) {
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}
function run(life: ReturnType<typeof createOfficeLife>, seconds: number) {
  for (let t = 0; t < seconds; t += 0.1) life.tick(0.1);
}

describe('office life', () => {
  it('someone leaves for coffee, walks, stays, and comes back to their seat', () => {
    const clips: string[] = [];
    const homes: string[] = [];
    const life = createOfficeLife({
      members,
      poi,
      available: () => true,
      onClip: (id, c) => clips.push(`${id}:${c}`),
      onHome: (id) => homes.push(id),
      random: seeded(3),
    });
    run(life, 5);
    const goer = life.agents.find((a) => a.activity === 'coffee');
    expect(goer).toBeDefined();
    expect(goer!.lead).toBe(false); // leads don't take coffee breaks in this sim
    expect(clips).toContain(`${goer!.id}:Walk`);
    run(life, 40);
    expect(homes).toContain(goer!.id);
  });

  it('nobody on a call leaves their desk', () => {
    const life = createOfficeLife({
      members,
      poi,
      available: () => false,
      onClip: () => undefined,
      onHome: () => undefined,
      random: seeded(5),
    });
    run(life, 60);
    for (const a of life.agents) {
      expect(a.phase).toBe('home');
      expect(a.pos).toEqual({ x: a.seat.x, z: a.seat.z });
    }
  });

  it('a stand-up gathers the team around the meeting point', () => {
    const life = createOfficeLife({
      members,
      poi,
      available: () => true,
      onClip: () => undefined,
      onHome: () => undefined,
      random: seeded(11),
    });
    let gathered = false;
    for (let t = 0; t < 40 && !gathered; t += 0.1) {
      life.tick(0.1);
      gathered =
        life.agents.filter((a) => a.activity === 'standup' && a.phase === 'there').length >= 2;
    }
    expect(gathered).toBe(true);
    for (const a of life.agents.filter((x) => x.activity === 'standup' && x.phase === 'there')) {
      expect(Math.hypot(a.pos.x - poi.meeting.x, a.pos.z - poi.meeting.z)).toBeCloseTo(
        poi.meeting.radius,
        1,
      );
    }
  });

  it('a team lead walks over to hand a report a task, and the report nods', () => {
    const life = createOfficeLife({
      members,
      poi,
      available: () => true,
      onClip: () => undefined,
      onHome: () => undefined,
      random: seeded(7),
    });
    let seen = false;
    for (let t = 0; t < 60 && !seen; t += 0.1) {
      life.tick(0.1);
      seen = life.agents.some((a) => a.activity === 'task-get');
    }
    expect(seen).toBe(true);
    expect(life.agents.find((a) => a.activity === 'task-give')?.id).toBe('lead');
  });

  it('a call recalls someone: they walk straight home and stay there', () => {
    const onCall = new Set<string>();
    const life = createOfficeLife({
      members,
      poi,
      available: (id) => !onCall.has(id),
      onClip: () => undefined,
      onHome: () => undefined,
      random: seeded(3),
    });
    run(life, 5);
    const away = life.agents.find((a) => a.phase !== 'home')!;
    onCall.add(away.id);
    life.recall(away.id);
    expect(['returning', 'home']).toContain(away.phase);
    run(life, 20);
    expect(away.phase).toBe('home');
  });

  it('turnToward takes the short way round', () => {
    expect(turnToward(3.1, -3.1, 1)).toBeCloseTo(-3.1); // across ±π
    expect(turnToward(0, 2, 0.5)).toBeCloseTo(0.5);
  });
});

describe('routeVia', () => {
  const meeting = {
    name: 'meeting',
    minX: -10,
    maxX: -5.5,
    minZ: 7,
    maxZ: 10,
    door: { x: -6, z: 7 },
  };
  it('goes straight when both points are in the open office', () => {
    expect(routeVia([meeting], { x: 0, z: 0 }, { x: -3, z: 3 })).toEqual([{ x: -3, z: 3 }]);
  });
  it('enters a walled room through its door', () => {
    expect(routeVia([meeting], { x: -3, z: 3 }, { x: -8, z: 8.5 })).toEqual([
      { x: -6, z: 6.5 },
      { x: -6, z: 7.5 },
      { x: -8, z: 8.5 },
    ]);
  });
  it('leaves a walled room through its door', () => {
    expect(routeVia([meeting], { x: -8, z: 8.5 }, { x: -3, z: 3 })).toEqual([
      { x: -6, z: 7.5 },
      { x: -6, z: 6.5 },
      { x: -3, z: 3 },
    ]);
  });
});
