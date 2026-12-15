import { reactive } from 'vue';
import * as THREE from 'three';

/** True isometric elevation: atan(1/sqrt(2)) ≈ 35.26°. */
export const ISO_ELEVATION = Math.atan(1 / Math.SQRT2);
const DISTANCE = 40;
const BASE_AZIMUTH = Math.PI / 4;

/**
 * Camera state shared by the canvas (which applies it every frame) and the HUD buttons.
 * Pan + zoom only; rotation snaps in 90° steps; everything eases toward its "desired" value.
 */
const state = reactive({
  target: { x: 0, z: 0 },
  desiredTarget: { x: 0, z: 0 },
  home: { x: 0, z: 0 },
  quarter: 0,
  azimuth: BASE_AZIMUTH,
  zoom: 1,
  desiredZoom: 1,
});

export function useCameraFly() {
  const flyTo = (x: number, z: number, zoom = 1.8) => {
    state.desiredTarget = { x, z };
    state.desiredZoom = zoom;
  };
  const setHome = (x: number, z: number) => {
    state.home = { x, z };
  };
  const reset = () => {
    state.desiredTarget = { ...state.home };
    state.desiredZoom = 1;
    state.quarter = 0;
  };
  const zoomBy = (f: number) =>
    (state.desiredZoom = THREE.MathUtils.clamp(state.desiredZoom * f, 0.5, 4));
  const rotate = (dir: 1 | -1) => (state.quarter += dir);

  /** Pans by a screen-space delta (pixels) at the current zoom. */
  const panBy = (dx: number, dy: number, pxPerUnit: number) => {
    const s = 1 / (pxPerUnit * state.zoom);
    const a = state.azimuth;
    // screen right = (cos a, -sin a) in xz; screen up (on the ground) = (-sin a, -cos a) scaled by 1/sin(elevation)
    const up = s / Math.sin(ISO_ELEVATION);
    state.desiredTarget.x -= dx * s * Math.cos(a) + dy * up * Math.sin(a);
    state.desiredTarget.z -= -dx * s * Math.sin(a) + dy * up * Math.cos(a);
    state.target = { ...state.desiredTarget };
  };

  /** Called every frame from the render loop. Returns true while still moving. */
  const apply = (camera: THREE.OrthographicCamera, delta: number) => {
    const k = 1 - Math.exp(-delta * 6);
    const desiredAz = BASE_AZIMUTH + state.quarter * (Math.PI / 2);
    state.target.x += (state.desiredTarget.x - state.target.x) * k;
    state.target.z += (state.desiredTarget.z - state.target.z) * k;
    state.azimuth += (desiredAz - state.azimuth) * k;
    state.zoom += (state.desiredZoom - state.zoom) * k;

    const ce = Math.cos(ISO_ELEVATION);
    camera.position.set(
      state.target.x + Math.sin(state.azimuth) * ce * DISTANCE,
      Math.sin(ISO_ELEVATION) * DISTANCE,
      state.target.z + Math.cos(state.azimuth) * ce * DISTANCE,
    );
    camera.lookAt(state.target.x, 0, state.target.z);
    if (Math.abs(camera.zoom - state.zoom) > 1e-4) {
      camera.zoom = state.zoom;
      camera.updateProjectionMatrix();
    }
  };

  return { state, flyTo, setHome, reset, zoomBy, rotate, panBy, apply };
}
