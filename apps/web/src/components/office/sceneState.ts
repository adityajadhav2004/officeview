import { reactive } from 'vue';

/** Screen-space positions (px) of the floating name labels, written by the render loop. */
export const screenLabels = reactive(new Map<string, { x: number; y: number }>());

/** One floating name chip per department office (campus view). */
export const officeLabels = reactive(
  new Map<
    string,
    { x: number; y: number; name: string; color: string; count: number; active: boolean }
  >(),
);

/** Small chips above people who are mid-activity (coffee, stand-up, task hand-off). */
export const activityLabels = reactive(
  new Map<string, { x: number; y: number; text: string; kind: string }>(),
);

/** Writes only when the value moved >= 1px or its text changed, so Vue doesn't re-render every frame. */
export function setLabel<T extends { x: number; y: number }>(map: Map<string, T>, id: string, v: T) {
  const o = map.get(id);
  if (o && Math.abs(o.x - v.x) < 1 && Math.abs(o.y - v.y) < 1) {
    let same = true;
    for (const k in v) if (k !== 'x' && k !== 'y' && o[k] !== v[k]) same = false;
    if (same) return;
  }
  map.set(id, v);
}
/** Removes every key not in `keep`. */
export function pruneLabels(map: Map<string, unknown>, keep: Set<string>) {
  for (const k of [...map.keys()]) if (!keep.has(k)) map.delete(k);
}

/** Rolling render stats; exposed on window for the Playwright performance check. */
export const perfStats = reactive({ fps: 0, frameMs: 0, drawCalls: 0, triangles: 0, employees: 0 });
(globalThis as { __officePerf?: typeof perfStats }).__officePerf = perfStats;

/** WebGL availability (2D fallback otherwise). */
export function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') ?? c.getContext('webgl'));
  } catch {
    return false;
  }
}

export interface EnvironmentAttribution {
  title: string;
  author: string;
  url: string;
  license: string;
  licenseUrl: string;
}

/** Optional third-party office environment (see public/models/office.config.json). */
export const environment = reactive({
  loaded: false,
  attribution: null as EnvironmentAttribution | null,
});

/** Imperative camera actions implemented inside the canvas, called from HUD buttons. */
export const sceneActions = { focusOffice: () => undefined as void };
