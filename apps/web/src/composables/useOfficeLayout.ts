import { computed, type MaybeRefOrGetter, toValue } from 'vue';

export interface LayoutEmployee {
  id: string;
  desk: { x: number; z: number; rotation: number; room: string } | null;
}

export interface PlacedDesk {
  id: string;
  index: number;
  x: number;
  z: number;
  rotation: number;
  room: string;
}

export interface RoomBounds {
  room: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const PAD = 1.6;

/** Pure layout math: desks come from /office data (never hardcoded); rooms, walls and plants are derived from them. */
export function computeLayout(employees: LayoutEmployee[]) {
  const desks: PlacedDesk[] = employees
    .filter((e): e is LayoutEmployee & { desk: NonNullable<LayoutEmployee['desk']> } => !!e.desk)
    .map((e, index) => ({
      id: e.id,
      index,
      x: e.desk.x,
      z: e.desk.z,
      rotation: e.desk.rotation,
      room: e.desk.room,
    }));

  const byRoom = new Map<string, RoomBounds>();
  for (const d of desks) {
    const b = byRoom.get(d.room) ?? {
      room: d.room,
      minX: Infinity,
      maxX: -Infinity,
      minZ: Infinity,
      maxZ: -Infinity,
    };
    b.minX = Math.min(b.minX, d.x - PAD);
    b.maxX = Math.max(b.maxX, d.x + PAD);
    b.minZ = Math.min(b.minZ, d.z - PAD);
    b.maxZ = Math.max(b.maxZ, d.z + PAD);
    byRoom.set(d.room, b);
  }
  const rooms = [...byRoom.values()];

  const all = rooms.length
    ? {
        minX: Math.min(...rooms.map((r) => r.minX)) - 1,
        maxX: Math.max(...rooms.map((r) => r.maxX)) + 1,
        minZ: Math.min(...rooms.map((r) => r.minZ)) - 1,
        maxZ: Math.max(...rooms.map((r) => r.maxZ)) + 1,
      }
    : { minX: -5, maxX: 5, minZ: -5, maxZ: 5 };
  const center = { x: (all.minX + all.maxX) / 2, z: (all.minZ + all.maxZ) / 2 };

  // Plants in each room's corners (decoration, derived from desk bounds).
  const plants = rooms.flatMap((r) => [
    { x: r.minX + 0.3, z: r.minZ + 0.3 },
    { x: r.maxX - 0.3, z: r.maxZ - 0.3 },
  ]);

  return { desks, rooms, bounds: all, center, plants };
}

export function useOfficeLayout(employees: MaybeRefOrGetter<LayoutEmployee[]>) {
  return computed(() => computeLayout(toValue(employees)));
}

/** Generates N synthetic desks (perf check with 50 employees). */
export function mockEmployees(n: number): LayoutEmployee[] {
  const perRow = 8;
  return Array.from({ length: n }, (_, i) => ({
    id: `perf-${i}`,
    desk: {
      x: (i % perRow) * 2.6 - (perRow * 2.6) / 2,
      z: Math.floor(i / perRow) * 3.2 - 8,
      rotation: Math.floor(i / perRow) % 2 ? Math.PI : 0,
      room: i % perRow < perRow / 2 ? 'East' : 'West',
    },
  }));
}
