import * as THREE from 'three';
import type { LiveStatus } from '@/api/types';

export const CLIPS = ['Sit_Idle', 'Typing', 'Phone_Call', 'Walk', 'Celebrate'] as const;
export type ClipName = (typeof CLIPS)[number];

export const STATUS_CLIP: Record<LiveStatus, ClipName> = {
  WORKING: 'Typing',
  ON_CALL: 'Phone_Call',
  IDLE: 'Sit_Idle',
  DEAL_WON: 'Celebrate',
};

/**
 * Logical clip -> clip name inside the GLB. RobotExpressive (three.js examples, CC0) has no
 * "Typing"/"Phone_Call" clips, so the closest ones are used. `once` clamps on the last frame.
 */
export type ClipAliases = Partial<Record<ClipName, { clip: string; once?: boolean }>>;
export const ROBOT_CLIPS: ClipAliases = {
  Sit_Idle: { clip: 'Sitting', once: true }, // idle / inactive: sits down and stays seated
  Typing: { clip: 'Idle' }, // working: standing at the desk, breathing
  Phone_Call: { clip: 'Yes' }, // on a call: nodding along
  Walk: { clip: 'Walking' },
  Celebrate: { clip: 'Dance' },
};

const FADE = 0.3;
const CELEBRATE_SECONDS = 3;

/**
 * One AnimationMixer per character. Actions are created lazily on first use
 * (clips live in the GLB; nothing is bound until it is needed). Crossfades over 0.3s.
 * DEAL_WON plays Celebrate for 3 seconds, then returns to the status clip.
 */
export function useCharacterAnimation(
  root: THREE.Object3D,
  clips: THREE.AnimationClip[],
  aliases: ClipAliases = {},
) {
  const mixer = new THREE.AnimationMixer(root);
  const actions = new Map<ClipName, THREE.AnimationAction>();
  let current: THREE.AnimationAction | null = null;
  let currentName: ClipName | null = null;
  let celebrateLeft = 0;
  let after: ClipName = 'Typing';

  const action = (name: ClipName) => {
    let a = actions.get(name);
    if (!a) {
      const alias = aliases[name];
      const clip = clips.find((c) => c.name === (alias?.clip ?? name));
      if (!clip) return null;
      a = mixer.clipAction(clip);
      if (alias?.once) {
        a.setLoop(THREE.LoopOnce, 1);
        a.clampWhenFinished = true;
      }
      actions.set(name, a);
    }
    return a;
  };

  function play(name: ClipName) {
    if (name === currentName) return;
    const next = action(name);
    if (!next) return;
    next.reset().setEffectiveWeight(1).fadeIn(FADE).play();
    current?.fadeOut(FADE);
    current = next;
    currentName = name;
  }

  function setStatus(status: LiveStatus) {
    if (status === 'DEAL_WON') {
      celebrateLeft = CELEBRATE_SECONDS;
      play('Celebrate');
      return;
    }
    after = STATUS_CLIP[status];
    if (celebrateLeft <= 0) play(after);
  }

  function update(delta: number) {
    if (celebrateLeft > 0) {
      celebrateLeft -= delta;
      if (celebrateLeft <= 0) play(after);
    }
    mixer.update(delta);
  }

  function dispose() {
    mixer.stopAllAction();
    mixer.uncacheRoot(root);
  }

  return {
    mixer,
    play,
    setStatus,
    update,
    dispose,
    get current() {
      return currentName;
    },
  };
}
