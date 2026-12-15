import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CLIPS, ROBOT_CLIPS, STATUS_CLIP, useCharacterAnimation } from './useCharacterAnimation';

const clips = CLIPS.map(
  (name) =>
    new THREE.AnimationClip(name, 1, [new THREE.NumberKeyframeTrack('.visible', [0, 1], [1, 1])]),
);

describe('useCharacterAnimation', () => {
  it('resolves aliases to the GLB clip names (RobotExpressive)', () => {
    const robotClips = ['Idle', 'Yes', 'Sitting', 'Walking', 'Dance'].map(
      (name) =>
        new THREE.AnimationClip(name, 1, [
          new THREE.NumberKeyframeTrack('.visible', [0, 1], [1, 1]),
        ]),
    );
    const a = useCharacterAnimation(new THREE.Object3D(), robotClips, ROBOT_CLIPS);
    a.setStatus('ON_CALL');
    expect(a.current).toBe('Phone_Call');
    expect(a.mixer.existingAction(robotClips[1]!)).toBeTruthy();
    a.setStatus('IDLE');
    expect(a.mixer.existingAction(robotClips[2]!)!.loop).toBe(THREE.LoopOnce);
  });

  it('maps live status to clips', () => {
    expect(STATUS_CLIP).toEqual({
      WORKING: 'Typing',
      ON_CALL: 'Phone_Call',
      IDLE: 'Sit_Idle',
      DEAL_WON: 'Celebrate',
    });
  });

  it('celebrates for 3 seconds after a deal win, then returns to the status clip', () => {
    const a = useCharacterAnimation(new THREE.Object3D(), clips);
    a.setStatus('ON_CALL');
    expect(a.current).toBe('Phone_Call');
    a.setStatus('DEAL_WON');
    expect(a.current).toBe('Celebrate');
    a.setStatus('IDLE'); // arrives mid-celebration: queued
    expect(a.current).toBe('Celebrate');
    a.update(2.9);
    expect(a.current).toBe('Celebrate');
    a.update(0.2);
    expect(a.current).toBe('Sit_Idle');
    a.dispose();
  });
});
