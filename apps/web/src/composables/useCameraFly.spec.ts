import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ISO_ELEVATION, useCameraFly } from './useCameraFly';

describe('useCameraFly', () => {
  it('uses a true isometric elevation (~35.26°)', () => {
    expect(THREE.MathUtils.radToDeg(ISO_ELEVATION)).toBeCloseTo(35.26, 1);
  });

  it('eases toward a fly-to target and looks at it from 45° azimuth', () => {
    const cam = useCameraFly();
    const c = new THREE.OrthographicCamera();
    cam.flyTo(5, -3, 2);
    for (let i = 0; i < 300; i++) cam.apply(c, 1 / 60);
    expect(cam.state.target.x).toBeCloseTo(5, 2);
    expect(cam.state.target.z).toBeCloseTo(-3, 2);
    expect(c.zoom).toBeCloseTo(2, 2);
    // camera sits on the +x/+z diagonal relative to the target
    expect(c.position.x - 5).toBeCloseTo(c.position.z + 3, 3);
  });

  it('rotates in 90° snaps and resets home', () => {
    const cam = useCameraFly();
    const c = new THREE.OrthographicCamera();
    cam.setHome(0, 0);
    cam.rotate(1);
    for (let i = 0; i < 400; i++) cam.apply(c, 1 / 60);
    expect(cam.state.azimuth).toBeCloseTo(Math.PI / 4 + Math.PI / 2, 2);
    cam.reset();
    for (let i = 0; i < 400; i++) cam.apply(c, 1 / 60);
    expect(cam.state.target.x).toBeCloseTo(0, 2);
    expect(cam.state.zoom).toBeCloseTo(1, 2);
    expect(cam.state.azimuth).toBeCloseTo(Math.PI / 4, 2);
  });

  it('clamps zoom', () => {
    const cam = useCameraFly();
    for (let i = 0; i < 50; i++) cam.zoomBy(2);
    expect(cam.state.desiredZoom).toBe(4);
  });
});
