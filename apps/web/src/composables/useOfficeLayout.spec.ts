import { describe, expect, it } from 'vitest';
import { computeLayout, mockEmployees } from './useOfficeLayout';

describe('computeLayout', () => {
  it('places desks only for employees that have one, in input order', () => {
    const l = computeLayout([
      { id: 'a', desk: { x: 0, z: 0, rotation: 0, room: 'East' } },
      { id: 'b', desk: null },
      { id: 'c', desk: { x: 4, z: 2, rotation: Math.PI, room: 'West' } },
    ]);
    expect(l.desks.map((d) => [d.id, d.index])).toEqual([
      ['a', 0],
      ['c', 1],
    ]);
    expect(l.rooms.map((r) => r.room).sort()).toEqual(['East', 'West']);
  });

  it('derives room bounds, centre and plants from desks (nothing hardcoded)', () => {
    const l = computeLayout([
      { id: 'a', desk: { x: -2, z: 0, rotation: 0, room: 'East' } },
      { id: 'b', desk: { x: 2, z: 0, rotation: 0, room: 'East' } },
    ]);
    const east = l.rooms[0]!;
    expect(east.minX).toBeLessThan(-2);
    expect(east.maxX).toBeGreaterThan(2);
    expect(l.center.x).toBeCloseTo(0);
    expect(l.plants).toHaveLength(2);
  });

  it('handles an empty office', () => {
    const l = computeLayout([]);
    expect(l.desks).toEqual([]);
    expect(l.bounds).toEqual({ minX: -5, maxX: 5, minZ: -5, maxZ: 5 });
  });

  it('mockEmployees builds N unique desks for the perf check', () => {
    const m = mockEmployees(50);
    expect(m).toHaveLength(50);
    expect(new Set(m.map((e) => `${e.desk!.x},${e.desk!.z}`)).size).toBe(50);
  });
});
