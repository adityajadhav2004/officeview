import { computed, ref } from 'vue';

export type QualityTier = 'low' | 'high';

/** Rendering settings per tier. "low" targets phones / integrated GPUs, "high" desktops. */
export const TIER_SETTINGS = {
  low: {
    dpr: [0.75, 1] as [number, number],
    /** max render rate (fps); the loop sleeps between frames */
    fpsCap: 30,
    antialias: false,
    shadows: false,
    shadowMapSize: 1024,
    /** animation update rate for robots (Hz); 0 = every frame */
    animationHz: 15,
    robotShadows: false,
    beaconBob: false,
    environment: 'lo' as const,
  },
  high: {
    dpr: [1, 1.5] as [number, number],
    fpsCap: 60,
    antialias: true,
    shadows: true,
    shadowMapSize: 2048,
    animationHz: 0,
    robotShadows: true,
    beaconBob: true,
    environment: 'hi' as const,
  },
};

const KEY = 'officeview.quality';

/** Picks a tier from device signals. Pure so it can be unit-tested. */
export function detectTier(env: {
  coarsePointer: boolean;
  width: number;
  cores?: number;
  memoryGb?: number;
  saveData?: boolean;
  weakGpu?: boolean;
}): QualityTier {
  if (env.saveData) return 'low';
  if (env.coarsePointer || env.width < 768) return 'low';
  if ((env.cores ?? 8) <= 4 || (env.memoryGb ?? 8) <= 4) return 'low';
  if (env.weakGpu) return 'low';
  return 'high';
}

/** Detects integrated / old / software GPUs from the WebGL renderer string. */
function isWeakGpu(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /swiftshader|llvmpipe|software|intel|uhd|hd graphics|gt ?[0-9]{3}\b|gma|mali|adreno|powervr|apple gpu/i.test(
      name,
    );
  } catch {
    return false;
  }
}

function initialTier(): QualityTier {
  const url = new URLSearchParams(location.search).get('quality');
  if (url === 'low' || url === 'high') return url;
  const saved = localStorage.getItem(KEY);
  if (saved === 'low' || saved === 'high') return saved;
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };
  return detectTier({
    coarsePointer: matchMedia('(pointer: coarse)').matches,
    width: innerWidth,
    cores: nav.hardwareConcurrency,
    memoryGb: nav.deviceMemory,
    saveData: nav.connection?.saveData,
    weakGpu: isWeakGpu(),
  });
}

const tier = ref<QualityTier>(typeof window === 'undefined' ? 'high' : initialTier());
/** true once the user picked a tier by hand: adaptive downgrade then stays out of the way. */
const pinned = ref(typeof localStorage !== 'undefined' && !!localStorage.getItem(KEY));
const autoDowngraded = ref(false);

export function useQuality() {
  const settings = computed(() => TIER_SETTINGS[tier.value]);
  function set(t: QualityTier) {
    tier.value = t;
    pinned.value = true;
    localStorage.setItem(KEY, t);
  }
  /**
   * Adaptive guard: if "high" sustains < 40 fps for 4 consecutive seconds, drop to "low" once.
   * Feed it the fps measured each second by the render loop.
   */
  let slow = 0;
  function reportFps(fps: number) {
    if (tier.value !== 'high' || pinned.value || autoDowngraded.value) return;
    slow = fps > 0 && fps < 40 ? slow + 1 : 0;
    if (slow >= 4) {
      tier.value = 'low';
      autoDowngraded.value = true;
    }
  }
  return { tier, settings, set, reportFps, autoDowngraded };
}

/** Test helper. */
export function _resetQuality(t: QualityTier = 'high') {
  tier.value = t;
  pinned.value = false;
  autoDowngraded.value = false;
}
