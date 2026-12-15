<script setup lang="ts">
/**
 * Everything inside the TresCanvas, built imperatively for draw-call control.
 *
 * Campus: one office per department, side by side along +X. Each office is either
 *  - the optimized "Isometric office" environment (public/models/office.config.json), people take its real
 *    desks (seats extracted by scripts/optimize-office.mjs); clones share geometry/materials, or
 *  - the generated fallback (instanced desks + room) when there is no environment, the department has more
 *    people than the environment has desks, or in ?perf mode.
 *
 * Draw calls: generated props, score rings and beacons are ONE InstancedMesh each across the whole campus;
 * robots (RobotExpressive, CC0) are one baked skinned mesh per person; picking uses an invisible instanced
 * hit box. Offices outside the view are frustum-culled; the "low" quality tier only builds the active office.
 * "Office life" (coffee, task hand-offs, stand-ups) runs per office. Everything is disposed on unmount.
 */
import { onMounted, onUnmounted, shallowRef, watch } from 'vue';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { useLoop, useTres } from '@tresjs/core';
import { useGLTF } from '@tresjs/cientos';
import type { LiveStatus } from '@/api/types';
import { computeLayout, type PlacedDesk } from '@/composables/useOfficeLayout';
import { useCameraFly } from '@/composables/useCameraFly';
import { ROBOT_CLIPS, useCharacterAnimation } from '@/composables/useCharacterAnimation';
import { bakeRobot, ROBOT_HEIGHT } from '@/composables/useRobotModel';
import {
  ACTIVITY_LABEL,
  createOfficeLife,
  type Agent,
  type Poi,
  type Room,
  type Seat,
} from '@/composables/useOfficeLife';
import { useQuality } from '@/composables/useQuality';
import { useSelectionStore } from '@/stores/selection';
import { BAND_HEX, bandOf, STATUS_META, tintFor } from '@/lib/format';
import {
  activityLabels,
  environment,
  officeLabels,
  perfStats,
  setLabel,
  pruneLabels,
  sceneActions,
  screenLabels,
  type EnvironmentAttribution,
} from './sceneState';

export interface SceneEmployee {
  id: string;
  name: string;
  score: number;
  status: LiveStatus;
  desk: { x: number; z: number; rotation: number; room: string } | null;
  title?: string;
  team?: string;
  departmentId?: string | null;
}
export interface SceneDepartment {
  id: string;
  name: string;
  color: string;
}

const props = defineProps<{
  employees: SceneEmployee[];
  departments?: SceneDepartment[];
  /** department whose office the camera focuses (null = whole campus) */
  activeDepartmentId?: string | null;
  perf?: boolean;
}>();

/** Tier is fixed per mount: OfficeScene remounts the canvas when it changes. */
const quality = useQuality();
const tier = quality.settings.value;

const { camera, renderer, sizes, advance } = useTres();
const { onBeforeRender } = useLoop();
const cam = useCameraFly();
const selection = useSelectionStore();

const root = new THREE.Group();
const staticGroup = new THREE.Group();
const envGroup = new THREE.Group();
const dynamicGroup = new THREE.Group();
root.add(envGroup, staticGroup, dynamicGroup);
const rootRef = shallowRef(root);

const GLTF_OPTS = { draco: true, decoderPath: '/draco/' };
const deskGltf = useGLTF('/models/desk.glb', GLTF_OPTS);
const monitorGltf = useGLTF('/models/monitor.glb', GLTF_OPTS);
const plantGltf = useGLTF('/models/plant.glb', GLTF_OPTS);
const robotGltf = useGLTF('/models/robot.glb', GLTF_OPTS);

/** Generated mode: robot stands at the (standing) desk, facing the monitor. */
const STAND_Z = 0.62;
const RING_Z = 0.25;
const OFFICE_GAP = 4;

// ---------- disposal bookkeeping ----------
const owned: { dispose(): void }[] = [];
const own = <T extends { dispose(): void }>(x: T) => (owned.push(x), x);
function clearGroup(g: THREE.Group, disposables: { dispose(): void }[]) {
  g.clear();
  disposables.splice(0).forEach((d) => d.dispose());
}

// ---------- lights + fading floor (built once) ----------
const key = new THREE.DirectionalLight('#fff4e6', 1.7);
key.castShadow = tier.shadows;
key.shadow.mapSize.set(tier.shadowMapSize, tier.shadowMapSize);
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.03;
key.shadow.radius = 4;
const fill = new THREE.DirectionalLight('#dfe7ff', 0.45);
fill.position.set(-14, 10, -6);
const hemi = new THREE.HemisphereLight('#ffffff', '#e9e1d6', 0.95);
root.add(key, key.target, fill, hemi);

function radialTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(128, 128, 20, 128, 128, 128);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.6, 'rgba(255,255,255,0.85)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const floorMat = own(
  new THREE.MeshStandardMaterial({
    color: '#f6f3ee',
    roughness: 1,
    transparent: true,
    alphaMap: own(radialTexture()),
    depthWrite: false,
  }),
);
const floor = new THREE.Mesh(own(new THREE.CircleGeometry(30, 64)), floorMat);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.25;
floor.receiveShadow = true;
root.add(floor);

/** Dark mode: dimmer, cooler light and a floor that matches the page. */
function applyTheme() {
  const dark = document.documentElement.classList.contains('dark');
  floorMat.color.set(dark ? '#1b1d27' : '#f6f3ee');
  hemi.intensity = dark ? 0.55 : 0.95;
  hemi.color.set(dark ? '#cdd6ff' : '#ffffff');
  hemi.groundColor.set(dark ? '#20212b' : '#e9e1d6');
  key.intensity = dark ? 1.25 : 1.7;
  key.color.set(dark ? '#e6e9ff' : '#fff4e6');
}
const themeObserver = new MutationObserver(applyTheme);
applyTheme();

// ---------- environment config ----------
interface EnvLayout {
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  seats: { name: string; x: number; z: number; facing: number }[];
  poi: {
    coffee?: { x: number; z: number };
    meeting?: { x: number; z: number };
    lounge?: { x: number; z: number };
  };
}
interface EnvConfig {
  enabled: boolean;
  scale: number;
  position: [number, number, number];
  rotationY: number;
  robotHeight?: number;
  rooms?: Room[];
  attribution: EnvironmentAttribution;
  layout?: EnvLayout;
}
let envConfig: EnvConfig | null = null;
let envTemplate: THREE.Object3D | null = null;
let disposed = false;

// ---------- per-build state ----------
const staticOwned: { dispose(): void }[] = [];
const dynOwned: { dispose(): void }[] = [];
/** One entry per visible person: seat + which office they are in. */
interface Slot extends Seat {
  id: string;
  office: number;
  scale: number;
  ringScale: number;
  /** generated-mode desk (for ring placement), null in environment offices */
  desk: PlacedDesk | null;
}
interface Office {
  key: string;
  name: string;
  color: string;
  env: boolean;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}
let slots: Slot[] = [];
let offices: Office[] = [];
let ringMesh: THREE.InstancedMesh | null = null;
let beaconMesh: THREE.InstancedMesh | null = null;
let hitMesh: THREE.InstancedMesh | null = null;
let selectedRing: THREE.Mesh | null = null;
let selectedDisc: THREE.Mesh | null = null;
let hoverDisc: THREE.Mesh | null = null;
type Character = {
  id: string;
  object: THREE.Object3D;
  anim: ReturnType<typeof useCharacterAnimation>;
};
let characters = new Map<string, Character>();
let robot: ReturnType<typeof bakeRobot> | null = null;
let lives: ReturnType<typeof createOfficeLife>[] = [];
let agents = new Map<string, Agent>();

const tmp = new THREE.Object3D();
const color = new THREE.Color();

function placeLocal(
  d: { x: number; z: number; rotation: number },
  lx: number,
  lz: number,
  y = 0,
  extraRot = 0,
  scale = 1,
) {
  const c = Math.cos(d.rotation);
  const s = Math.sin(d.rotation);
  tmp.position.set(d.x + lx * c + lz * s, y, d.z - lx * s + lz * c);
  tmp.rotation.set(0, d.rotation + extraRot, 0);
  tmp.scale.setScalar(scale);
  tmp.updateMatrix();
  return tmp.matrix;
}
function at(x: number, y: number, z: number, scale = 1, rotY = 0) {
  tmp.position.set(x, y, z);
  tmp.rotation.set(0, rotY, 0);
  tmp.scale.setScalar(scale);
  tmp.updateMatrix();
  return tmp.matrix;
}
function firstMesh(o: THREE.Object3D | undefined): THREE.Mesh | null {
  let m: THREE.Mesh | null = null;
  o?.traverse((c) => {
    if (!m && (c as THREE.Mesh).isMesh) m = c as THREE.Mesh;
  });
  return m;
}
function instanced(source: THREE.Mesh | null, mats: THREE.Matrix4[]) {
  if (!source || !mats.length) return null;
  const mesh = new THREE.InstancedMesh(source.geometry, source.material, mats.length);
  mats.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}

const isLead = (e?: SceneEmployee) => !!e?.title && /head|lead|manager/i.test(e.title);
const employeeOf = (id: string) => props.employees.find((x) => x.id === id);

/** Departments in campus order; people without a department get their own office at the end. */
function groups() {
  const deps = props.departments ?? [];
  const out = deps.map((d) => ({
    key: d.id,
    name: d.name,
    color: d.color,
    people: props.employees.filter((e) => e.departmentId === d.id),
  }));
  const orphans = props.employees.filter(
    (e) => !e.departmentId || !deps.some((d) => d.id === e.departmentId),
  );
  if (orphans.length)
    out.push({
      key: '__none',
      name: deps.length ? 'Unassigned' : 'Office',
      color: '#8b8fa3',
      people: orphans,
    });
  const active = props.activeDepartmentId;
  // Phones / weak GPUs: build only the office being looked at.
  if (!tier.shadows && active && out.some((g) => g.key === active))
    return out.filter((g) => g.key === active);
  return out.filter((g) => g.people.length || g.key === active);
}

/** Environment seats for one office: the first team lead gets the private office, teams sit together. */
function envSlots(
  layout: EnvLayout,
  people: SceneEmployee[],
  dx: number,
  office: number,
  scale: number,
): Slot[] {
  const sorted = [...people].sort(
    (a, b) => (a.team ?? '').localeCompare(b.team ?? '') || Number(isLead(b)) - Number(isLead(a)),
  );
  const seats = [...layout.seats];
  const privateIdx = seats.findIndex((s) => s.name.startsWith('Desk.019'));
  const privateSeat = privateIdx >= 0 ? seats.splice(privateIdx, 1)[0] : undefined;
  seats.sort((a, b) => a.z - b.z || a.x - b.x);
  let privateTaken = false;
  return sorted.map((e) => {
    const s =
      !privateTaken && privateSeat && isLead(e)
        ? ((privateTaken = true), privateSeat)
        : (seats.shift() ?? privateSeat!);
    return {
      id: e.id,
      x: s.x + dx,
      z: s.z,
      facing: s.facing,
      office,
      scale,
      ringScale: 0.5,
      desk: null,
    };
  });
}

function buildCampus() {
  clearGroup(staticGroup, staticOwned);
  envGroup.clear(); // clones share geometry/materials with the template; disposed with it on unmount
  slots = [];
  offices = [];
  const layout = envTemplate && envConfig?.layout ? envConfig.layout : null;
  const envScale = (envConfig?.robotHeight ?? 1.15) / ROBOT_HEIGHT;
  const generatedDesks: PlacedDesk[] = [];
  const generatedRooms: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    walls: boolean;
  }[] = [];
  const plants: { x: number; z: number }[] = [];
  let cursor = 0;

  for (const g of groups()) {
    const index = offices.length;
    const useEnv = !!layout && g.people.length <= layout.seats.length;
    if (useEnv) {
      const w = layout.bounds.maxX - layout.bounds.minX;
      const dx = cursor - layout.bounds.minX;
      const clone = envTemplate!.clone();
      clone.position.x += dx;
      clone.updateMatrixWorld(true);
      envGroup.add(clone);
      slots.push(...envSlots(layout, g.people, dx, index, envScale));
      offices.push({
        key: g.key,
        name: g.name,
        color: g.color,
        env: true,
        bounds: {
          minX: cursor,
          maxX: cursor + w,
          minZ: layout.bounds.minZ,
          maxZ: layout.bounds.maxZ,
        },
      });
      cursor += w + OFFICE_GAP;
    } else {
      const l = computeLayout(g.people);
      const dx = cursor - l.bounds.minX;
      for (const d of l.desks) {
        const desk = { ...d, x: d.x + dx };
        generatedDesks.push(desk);
        const p = new THREE.Vector3().setFromMatrixPosition(placeLocal(desk, 0, STAND_Z));
        slots.push({
          id: d.id,
          x: p.x,
          z: p.z,
          facing: d.rotation + Math.PI,
          office: index,
          scale: 1,
          ringScale: 1,
          desk,
        });
      }
      for (const r of l.rooms)
        generatedRooms.push({
          minX: r.minX + dx,
          maxX: r.maxX + dx,
          minZ: r.minZ,
          maxZ: r.maxZ,
          walls: false,
        });
      const b = {
        minX: l.bounds.minX + dx,
        maxX: l.bounds.maxX + dx,
        minZ: l.bounds.minZ,
        maxZ: l.bounds.maxZ,
      };
      generatedRooms.push({ ...b, walls: true });
      plants.push(...l.plants.map((p) => ({ x: p.x + dx, z: p.z })));
      offices.push({ key: g.key, name: g.name, color: g.color, env: false, bounds: b });
      cursor += b.maxX - b.minX + OFFICE_GAP;
    }
  }
  Object.assign(environment, {
    loaded: offices.some((o) => o.env),
    attribution: offices.some((o) => o.env) ? (envConfig?.attribution ?? null) : null,
  });

  buildGeneratedParts(generatedDesks, generatedRooms, plants);
  buildMarkers();
  fitLightsAndFloor();
  buildLife();
  focusActive(false);
}

function campusBounds() {
  if (!offices.length) return { minX: -5, maxX: 5, minZ: -5, maxZ: 5 };
  return {
    minX: Math.min(...offices.map((o) => o.bounds.minX)),
    maxX: Math.max(...offices.map((o) => o.bounds.maxX)),
    minZ: Math.min(...offices.map((o) => o.bounds.minZ)),
    maxZ: Math.max(...offices.map((o) => o.bounds.maxZ)),
  };
}

function fitLightsAndFloor() {
  const b = campusBounds();
  const w = b.maxX - b.minX;
  const d = b.maxZ - b.minZ;
  const cx = (b.minX + b.maxX) / 2;
  const cz = (b.minZ + b.maxZ) / 2;
  floor.position.set(cx, -0.25, cz);
  floor.scale.setScalar(Math.max(1, Math.max(w, d) / 18));
  const half = Math.max(w, d) / 2 + 3;
  Object.assign(key.shadow.camera, {
    left: -half,
    right: half,
    top: half,
    bottom: -half,
    near: 1,
    far: 120,
  });
  key.target.position.set(cx, 0, cz);
  key.position.set(cx + 10, 24, cz + 14);
  key.shadow.camera.updateProjectionMatrix();
}

/** Generated offices: raised slabs, two low walls each, instanced desks / monitors / plants. */
function buildGeneratedParts(
  desks: PlacedDesk[],
  rooms: { minX: number; maxX: number; minZ: number; maxZ: number; walls: boolean }[],
  plants: { x: number; z: number }[],
) {
  const slabMat = new THREE.MeshStandardMaterial({ color: '#fbfaf8', roughness: 0.95 });
  const lipMat = new THREE.MeshStandardMaterial({ color: '#e7e3dc', roughness: 1 });
  const wallMat = new THREE.MeshStandardMaterial({ color: '#f1eee9', roughness: 0.9 });
  const capMat = new THREE.MeshStandardMaterial({ color: '#dcd7cf', roughness: 0.9 });
  staticOwned.push(slabMat, lipMat, wallMat, capMat);
  const add = (
    g: THREE.BufferGeometry,
    m: THREE.Material,
    x: number,
    y: number,
    z: number,
    cast = false,
  ) => {
    staticOwned.push(g);
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    mesh.castShadow = cast && tier.shadows;
    staticGroup.add(mesh);
  };
  for (const r of rooms) {
    const w = r.maxX - r.minX;
    const d = r.maxZ - r.minZ;
    const cx = (r.minX + r.maxX) / 2;
    const cz = (r.minZ + r.maxZ) / 2;
    if (!r.walls) {
      add(new THREE.BoxGeometry(w + 0.12, 0.05, d + 0.12), lipMat, cx, 0.025, cz);
      add(new THREE.BoxGeometry(w, 0.07, d), slabMat, cx, 0.035, cz);
      continue;
    }
    add(new THREE.BoxGeometry(w, 1.6, 0.14), wallMat, cx, 0.8, r.minZ - 0.07, true);
    add(new THREE.BoxGeometry(0.14, 1.6, d), wallMat, r.minX - 0.07, 0.8, cz, true);
    add(new THREE.BoxGeometry(w + 0.04, 0.04, 0.2), capMat, cx, 1.62, r.minZ - 0.07);
    add(new THREE.BoxGeometry(0.2, 0.04, d + 0.04), capMat, r.minX - 0.07, 1.62, cz);
  }
  const deskMats = desks.map((d) => placeLocal(d, 0, 0).clone());
  for (const p of [
    instanced(firstMesh(deskGltf.state.value?.scene), deskMats),
    instanced(firstMesh(monitorGltf.state.value?.scene), deskMats),
    instanced(
      firstMesh(plantGltf.state.value?.scene),
      plants.map((p, i) => at(p.x, 0.07, p.z, 1, i).clone()),
    ),
  ])
    if (p) staticGroup.add(p);
}

/** Score rings (1 draw call), beacons (1), hit boxes (0), selection + hover discs. */
function buildMarkers() {
  const n = slots.length;
  const ringG = new THREE.RingGeometry(0.98, 1.06, 64).rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    toneMapped: false,
    transparent: true,
    opacity: 0.9,
  });
  ringMesh = new THREE.InstancedMesh(ringG, ringMat, Math.max(n, 1));
  ringMesh.count = n;
  slots.forEach((s, i) =>
    ringMesh!.setMatrixAt(
      i,
      s.desk ? placeLocal(s.desk, 0, RING_Z, 0.08) : at(s.x, 0.02, s.z, s.ringScale),
    ),
  );
  const beaconG = new THREE.SphereGeometry(0.075, 16, 12);
  const beaconMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
  beaconMesh = new THREE.InstancedMesh(beaconG, beaconMat, Math.max(n, 1));
  beaconMesh.count = n;
  const hitG = new THREE.BoxGeometry(1, 2, 1);
  const hitMat = new THREE.MeshBasicMaterial();
  hitMesh = new THREE.InstancedMesh(hitG, hitMat, Math.max(n, 1));
  hitMesh.count = n;
  hitMesh.visible = false;
  staticOwned.push(ringG, ringMat, beaconG, beaconMat, hitG, hitMat);
  staticGroup.add(ringMesh, beaconMesh, hitMesh);

  const selG = new THREE.RingGeometry(0.92, 1.14, 64).rotateX(-Math.PI / 2);
  const selMat = new THREE.MeshBasicMaterial({ color: '#5b5bf0', toneMapped: false });
  const discG = new THREE.CircleGeometry(0.92, 64).rotateX(-Math.PI / 2);
  const discMat = new THREE.MeshBasicMaterial({
    color: '#5b5bf0',
    transparent: true,
    opacity: 0.12,
    toneMapped: false,
    depthWrite: false,
  });
  const hoverG = new THREE.CircleGeometry(1.02, 64).rotateX(-Math.PI / 2);
  const hoverMat = new THREE.MeshBasicMaterial({
    color: '#8b7cf6',
    transparent: true,
    opacity: 0.18,
    toneMapped: false,
    depthWrite: false,
  });
  selectedRing = new THREE.Mesh(selG, selMat);
  selectedDisc = new THREE.Mesh(discG, discMat);
  hoverDisc = new THREE.Mesh(hoverG, hoverMat);
  for (const m of [selectedRing, selectedDisc, hoverDisc]) {
    m.visible = false;
    m.matrixAutoUpdate = false;
  }
  staticOwned.push(selG, selMat, discG, discMat, hoverG, hoverMat);
  staticGroup.add(selectedDisc, selectedRing, hoverDisc);
  updateRings();
  updateBeacons();
  updateSelectionVisuals();
}

/** Office life per office: coffee runs, task hand-offs, stand-ups. */
function buildLife() {
  lives = [];
  agents = new Map();
  offices.forEach((o, index) => {
    const mine = slots.filter((s) => s.office === index);
    if (!mine.length) return;
    const env = o.env ? envConfig!.layout! : null;
    const dx = o.bounds.minX - (env?.bounds.minX ?? o.bounds.minX);
    const cx = (o.bounds.minX + o.bounds.maxX) / 2;
    const cz = (o.bounds.minZ + o.bounds.maxZ) / 2;
    const poi: Poi = env
      ? {
          coffee: env.poi.coffee
            ? { x: env.poi.coffee.x + 0.7 + dx, z: env.poi.coffee.z }
            : { x: cx, z: cz },
          meeting: env.poi.meeting
            ? { x: env.poi.meeting.x + dx, z: env.poi.meeting.z, radius: 1.75 }
            : { x: cx, z: cz, radius: 1.2 },
        }
      : {
          coffee: { x: o.bounds.minX + 1.2, z: o.bounds.minZ + 1.2 },
          meeting: { x: cx, z: cz + 0.2, radius: 1.2 },
        };
    const rooms = env
      ? (envConfig?.rooms ?? []).map((r) => ({
          ...r,
          minX: r.minX + dx,
          maxX: r.maxX + dx,
          door: { x: r.door.x + dx, z: r.door.z },
        }))
      : [];
    const life = createOfficeLife({
      members: mine.map((s) => {
        const e = employeeOf(s.id);
        return {
          id: s.id,
          team: e?.team ?? o.name,
          lead: isLead(e),
          seat: { x: s.x, z: s.z, facing: s.facing },
        };
      }),
      poi,
      rooms,
      available: (id) => {
        const st = employeeOf(id)?.status;
        return st === 'WORKING' || st === 'IDLE';
      },
      onClip: (id, clip) => characters.get(id)?.anim.play(clip),
      onHome: (id) => {
        const ch = characters.get(id);
        if (!ch) return;
        ch.anim.play('Typing');
        ch.anim.setStatus(employeeOf(id)?.status ?? 'WORKING');
      },
    });
    lives.push(life);
    for (const a of life.agents) agents.set(a.id, a);
  });
}

/** Robots: SkeletonUtils clone of the baked template (own skeleton), body tinted per employee. */
function buildCharacters() {
  clearGroup(dynamicGroup, dynOwned);
  characters.forEach((c) => c.anim.dispose());
  characters = new Map();
  const gltf = robotGltf.state.value;
  if (gltf && !robot) robot = bakeRobot(gltf.scene, gltf.animations);
  if (!robot) return buildFallback();
  for (const s of slots) {
    const object = cloneSkinned(robot.template);
    object.scale.multiplyScalar(s.scale);
    object.traverse((c) => {
      const m = c as THREE.SkinnedMesh;
      if (!m.isMesh) return;
      m.castShadow = tier.robotShadows;
      m.frustumCulled = false;
      const mat = (m.material as THREE.MeshStandardMaterial).clone();
      const tint = new THREE.Color(tintFor(s.id));
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uTint = { value: tint };
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform vec3 uTint;')
          .replace(
            '#include <color_fragment>',
            '#include <color_fragment>\n#ifdef USE_COLOR\nif (vColor.r + vColor.g + vColor.b > 2.95) diffuseColor.rgb *= uTint;\n#endif',
          );
      };
      mat.customProgramCacheKey = () => 'officeview-tinted';
      m.material = mat;
      dynOwned.push(mat);
    });
    object.position.set(s.x, s.desk ? 0.07 : 0, s.z);
    object.rotation.set(0, s.facing, 0);
    dynamicGroup.add(object);
    const anim = useCharacterAnimation(object, robot.clips, ROBOT_CLIPS);
    anim.setStatus(employeeOf(s.id)?.status ?? 'WORKING');
    anim.mixer.update(Math.random() * 3); // de-synchronise idle loops
    characters.set(s.id, { id: s.id, object, anim });
  }
}

function buildFallback() {
  const g = new THREE.CapsuleGeometry(0.22, 0.7, 4, 12);
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 });
  dynOwned.push(g, m);
  const caps = new THREE.InstancedMesh(g, m, Math.max(slots.length, 1));
  caps.count = slots.length;
  slots.forEach((s, i) => {
    caps.setMatrixAt(i, at(s.x, 0.65 * s.scale, s.z, s.scale));
    caps.setColorAt(i, color.set(tintFor(s.id)));
  });
  caps.castShadow = tier.robotShadows;
  dynamicGroup.add(caps);
}

const posOf = (i: number) => agents.get(slots[i]!.id)?.pos ?? slots[i]!;
const headY = (i: number) => (ROBOT_HEIGHT + 0.28) * slots[i]!.scale;

function updateRings() {
  if (!ringMesh) return;
  slots.forEach((s, i) =>
    ringMesh!.setColorAt(i, color.set(BAND_HEX[bandOf(employeeOf(s.id)?.score ?? 0)])),
  );
  if (ringMesh.instanceColor) ringMesh.instanceColor.needsUpdate = true;
}
function updateBeacons() {
  if (!beaconMesh) return;
  slots.forEach((s, i) =>
    beaconMesh!.setColorAt(i, color.set(STATUS_META[employeeOf(s.id)?.status ?? 'WORKING'].hex)),
  );
  if (beaconMesh.instanceColor) beaconMesh.instanceColor.needsUpdate = true;
}
function updateSelectionVisuals() {
  const selIdx = slots.findIndex((s) => s.id === selection.selectedId);
  if (selectedRing && selectedDisc) {
    selectedRing.visible = selectedDisc.visible = selIdx >= 0;
    if (selIdx >= 0) {
      const hex = BAND_HEX[bandOf(employeeOf(slots[selIdx]!.id)?.score ?? 0)];
      (selectedRing.material as THREE.MeshBasicMaterial).color.set(hex);
      (selectedDisc.material as THREE.MeshBasicMaterial).color.set(hex);
    }
  }
  if (hoverDisc) hoverDisc.visible = slots.some((s) => s.id === selection.hoveredId);
}

/** Camera: the active department's office, or the whole campus. */
const VIEW_HALF_HEIGHT = 6.5;
function focusActive(animate = true) {
  const o = offices.find((x) => x.key === props.activeDepartmentId);
  const b = o?.bounds ?? campusBounds();
  const cx = (b.minX + b.maxX) / 2;
  const cz = (b.minZ + b.maxZ) / 2;
  const size = Math.max(b.maxX - b.minX, b.maxZ - b.minZ);
  cam.setHome(cx, cz);
  const zoom = THREE.MathUtils.clamp((2 * VIEW_HALF_HEIGHT) / (size * 1.2), 0.3, 4);
  cam.flyTo(cx, cz, zoom);
  if (!animate) {
    cam.state.target = { x: cx, z: cz };
    cam.state.zoom = zoom;
  }
}
sceneActions.focusOffice = () => {
  cam.reset();
  focusActive();
};

// ---------- reactivity ----------
const layoutKey = () =>
  `${props.employees.map((e) => `${e.id}:${e.departmentId}`).join('|')}#${(props.departments ?? []).map((d) => d.id).join(',')}#${tier.shadows ? '' : props.activeDepartmentId}`;
const propsLoaded = () =>
  !!(deskGltf.state.value && monitorGltf.state.value && plantGltf.state.value);
const robotSettled = () => !!robotGltf.state.value || !robotGltf.isLoading.value;
function rebuild() {
  if (!propsLoaded()) return;
  buildCampus();
  if (robotSettled()) buildCharacters();
}
watch([layoutKey, propsLoaded, robotSettled], rebuild, { immediate: true });
watch(
  () => props.activeDepartmentId,
  () => tier.shadows && focusActive(),
);
watch(
  () => props.employees.map((e) => e.score).join(),
  () => (updateRings(), updateSelectionVisuals()),
);
watch(
  () => props.employees.map((e) => e.status).join(),
  () => {
    updateBeacons();
    for (const c of characters.values()) {
      const st = employeeOf(c.id)?.status ?? 'WORKING';
      if (st === 'ON_CALL' || st === 'DEAL_WON') lives.forEach((l) => l.recall(c.id)); // a call pulls them back
      const a = agents.get(c.id);
      if (!a || a.phase === 'home') c.anim.setStatus(st);
    }
  },
);
watch(() => [selection.selectedId, selection.hoveredId], updateSelectionVisuals);
watch(
  () => selection.selectedId,
  (id) => {
    const i = slots.findIndex((s) => s.id === id);
    if (i >= 0) {
      const p = posOf(i);
      cam.flyTo(p.x, p.z, offices[slots[i]!.office]?.env ? 2.4 : 1.8);
    }
  },
);

// ---------- optional office environment (public/models/office.config.json) ----------
async function loadEnvironment() {
  // ?perf measures the generated 50-desk layout; ?env=0 turns the environment off (tests, debugging).
  if (props.perf || new URLSearchParams(location.search).get('env') === '0') return;
  try {
    // Config + model download in parallel (the model is the long pole).
    const draco = new DRACOLoader().setDecoderPath('/draco/');
    const [res, gltf] = await Promise.all([
      fetch('/models/office.config.json'),
      new GLTFLoader().setDRACOLoader(draco).loadAsync(`/models/office-${tier.environment}.glb`),
    ]);
    draco.dispose();
    if (!res.ok) return;
    envConfig = (await res.json()) as EnvConfig;
    if (!envConfig.enabled) return;
    if (disposed) return;
    envTemplate = gltf.scene;
    envTemplate.scale.setScalar(envConfig.scale);
    envTemplate.position.fromArray(envConfig.position);
    envTemplate.rotation.y = envConfig.rotationY;
    envTemplate.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = false; // static backdrop: receives shadows, never casts
        m.receiveShadow = tier.shadows;
      }
    });
    rebuild();
  } catch (err) {
    console.warn('[office] environment not loaded, using the generated office:', err);
  }
}

// ---------- picking / pan / zoom ----------
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let downAt: { x: number; y: number } | null = null;
let last = { x: 0, y: 0 };
let dragging = false;
let canvasEl: HTMLCanvasElement | null = null;

function pick(e: PointerEvent): string | null {
  if (!hitMesh || !canvasEl || !camera.value) return null;
  const r = canvasEl.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera.value);
  const hit = raycaster.intersectObject(hitMesh, false)[0];
  return hit?.instanceId !== undefined ? (slots[hit.instanceId]?.id ?? null) : null;
}
const pxPerUnit = () => sizes.height.value / (2 * VIEW_HALF_HEIGHT);
const pointers = new Map<number, { x: number; y: number }>();
let pinchDist = 0;
const spread = () => {
  const [a, b] = [...pointers.values()];
  return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
};
function onDown(e: PointerEvent) {
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) {
    pinchDist = spread();
    dragging = true;
    return;
  }
  downAt = last = { x: e.clientX, y: e.clientY };
  dragging = false;
}
function onMove(e: PointerEvent) {
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) {
    const dist = spread();
    if (pinchDist > 0 && dist > 0) cam.zoomBy(dist / pinchDist);
    pinchDist = dist;
    return;
  }
  if (downAt && e.buttons) {
    if (Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 5) dragging = true;
    if (dragging) {
      cam.panBy(e.clientX - last.x, e.clientY - last.y, pxPerUnit());
      if (canvasEl) canvasEl.style.cursor = 'grabbing';
    }
    last = { x: e.clientX, y: e.clientY };
    return;
  }
  const id = pick(e);
  if (id !== selection.hoveredId) selection.hover(id);
  if (canvasEl) canvasEl.style.cursor = id ? 'pointer' : 'grab';
}
function onUp(e: PointerEvent) {
  pointers.delete(e.pointerId);
  if (pointers.size) return;
  if (downAt && !dragging) {
    const id = pick(e);
    if (id) selection.select(id);
  }
  downAt = null;
  dragging = false;
}
function onLeave(e: PointerEvent) {
  pointers.delete(e.pointerId);
  selection.hover(null);
}
function onWheel(e: WheelEvent) {
  e.preventDefault();
  cam.zoomBy(e.deltaY > 0 ? 0.9 : 1.1);
}

// ---------- throttled render driver (manual render mode) ----------
// Caps fps per tier and sleeps entirely while the tab is hidden, replacing the
// uncapped always-on requestAnimationFrame loop.
let rafId = 0;
let lastFrame = 0;
function drive(now: number) {
  rafId = requestAnimationFrame(drive);
  if (document.hidden || disposed) return;
  if (now - lastFrame < 1000 / tier.fpsCap - 2) return;
  lastFrame = now;
  advance();
}
function startDriver() {
  if (!rafId) rafId = requestAnimationFrame(drive);
}
function stopDriver() {
  cancelAnimationFrame(rafId);
  rafId = 0;
}
function onVisibility() {
  if (document.hidden) stopDriver();
  else startDriver();
}

onMounted(() => {
  document.addEventListener('visibilitychange', onVisibility);
  startDriver();
  const r = renderer as THREE.WebGLRenderer;
  r.shadowMap.enabled = tier.shadows;
  r.shadowMap.type = THREE.PCFShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 0.95;
  r.setClearColor(0x000000, 0);
  canvasEl = r.domElement;
  canvasEl.addEventListener('pointerdown', onDown);
  canvasEl.addEventListener('pointermove', onMove);
  canvasEl.addEventListener('pointerup', onUp);
  canvasEl.addEventListener('pointerleave', onLeave);
  canvasEl.addEventListener('pointercancel', onLeave);
  canvasEl.addEventListener('wheel', onWheel, { passive: false });
  canvasEl.style.touchAction = 'none';
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  void loadEnvironment();
});

// ---------- frame loop ----------
let lastAspect = 0;
const head = new THREE.Vector3();
let elapsed = 0;
let perfAcc = 0;
let perfFrames = 0;
let perfLog = 0;
let animAcc = 0;
const project = (x: number, y: number, z: number, c: THREE.Camera) => {
  head.set(x, y, z).project(c);
  return {
    x: (head.x * 0.5 + 0.5) * sizes.width.value,
    y: (-head.y * 0.5 + 0.5) * sizes.height.value,
  };
};

onBeforeRender(({ delta }) => {
  const c = camera.value as THREE.OrthographicCamera | undefined;
  if (!c?.isOrthographicCamera) return;
  const dt = Math.min(delta, 0.1);
  elapsed += dt;
  const aspect = sizes.width.value / Math.max(sizes.height.value, 1);
  if (aspect !== lastAspect) {
    lastAspect = aspect;
    Object.assign(c, {
      left: -VIEW_HALF_HEIGHT * aspect,
      right: VIEW_HALF_HEIGHT * aspect,
      top: VIEW_HALF_HEIGHT,
      bottom: -VIEW_HALF_HEIGHT,
      near: 0.1,
      far: 300,
    });
    c.updateProjectionMatrix();
  }
  cam.apply(c, dt);

  for (const l of lives) l.tick(dt);
  for (const ch of characters.values()) {
    const a = agents.get(ch.id);
    if (!a) continue;
    ch.object.position.x = a.pos.x;
    ch.object.position.z = a.pos.z;
    ch.object.rotation.y = a.heading;
  }
  animAcc += dt;
  const step = tier.animationHz ? 1 / tier.animationHz : 0;
  if (!step || animAcc >= step) {
    for (const ch of characters.values()) ch.anim.update(animAcc);
    animAcc = 0;
  }

  if (beaconMesh && hitMesh) {
    for (let i = 0; i < slots.length; i++) {
      const p = posOf(i);
      const s = slots[i]!;
      const hy = headY(i);
      const st = employeeOf(s.id)?.status;
      const pulse =
        st === 'ON_CALL' || st === 'DEAL_WON'
          ? 1 + 0.25 * Math.max(0, Math.sin(elapsed * 6 + i))
          : 1;
      beaconMesh.setMatrixAt(
        i,
        at(
          p.x,
          hy + (tier.beaconBob ? Math.sin(elapsed * 2 + i) * 0.04 : 0),
          p.z,
          pulse * Math.max(s.scale, 0.8),
        ),
      );
      hitMesh.setMatrixAt(i, at(p.x, hy / 2, p.z, Math.max(s.scale, 0.75)));
    }
    beaconMesh.instanceMatrix.needsUpdate = true;
    hitMesh.instanceMatrix.needsUpdate = true;
    hitMesh.computeBoundingSphere();
  }

  const selIdx = slots.findIndex((s) => s.id === selection.selectedId);
  if (selIdx >= 0 && selectedRing && selectedDisc) {
    const p = posOf(selIdx);
    const rs = slots[selIdx]!.ringScale;
    selectedRing.matrix.copy(at(p.x, 0.03, p.z, rs * (1 + Math.sin(elapsed * 3) * 0.025)));
    selectedDisc.matrix.copy(at(p.x, 0.025, p.z, rs));
  }
  const hovIdx = slots.findIndex((s) => s.id === selection.hoveredId);
  if (hovIdx >= 0 && hoverDisc) {
    const p = posOf(hovIdx);
    hoverDisc.matrix.copy(at(p.x, 0.022, p.z, slots[hovIdx]!.ringScale));
  }

  // Name chips (hover / selection), activity chips, and one floating name per office.
  pruneLabels(screenLabels, new Set([selection.selectedId, selection.hoveredId].filter(Boolean) as string[]));
  for (const id of [selection.selectedId, selection.hoveredId]) {
    const i = id ? slots.findIndex((s) => s.id === id) : -1;
    if (i < 0) continue;
    const p = posOf(i);
    setLabel(screenLabels, slots[i]!.id, project(p.x, headY(i) + 0.25, p.z, c));
  }
  const actKeep = new Set<string>();
  for (const [id, a] of agents) {
    if (!a.activity || id === selection.selectedId || id === selection.hoveredId) continue;
    const i = slots.findIndex((s) => s.id === id);
    actKeep.add(id);
    setLabel(activityLabels, id, {
      ...project(a.pos.x, headY(Math.max(i, 0)) + 0.2, a.pos.z, c),
      text: ACTIVITY_LABEL[a.activity],
      kind: a.activity,
    });
  }
  pruneLabels(activityLabels, actKeep);
  if (offices.length <= 1) officeLabels.clear();
  else {
    pruneLabels(officeLabels, new Set(offices.map((o) => o.key)));
    for (const o of offices) {
      setLabel(officeLabels, o.key, {
        ...project((o.bounds.minX + o.bounds.maxX) / 2, 2.4, o.bounds.minZ, c),
        name: o.name,
        color: o.color,
        count: slots.filter((s) => offices[s.office] === o).length,
        active: o.key === props.activeDepartmentId,
      });
    }
  }

  perfAcc += delta;
  perfFrames++;
  if (perfAcc >= 1) {
    const info = (renderer as THREE.WebGLRenderer).info;
    Object.assign(perfStats, {
      fps: Math.round(perfFrames / perfAcc),
      frameMs: Math.round((perfAcc / perfFrames) * 1000 * 10) / 10,
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      employees: slots.length,
    });
    quality.reportFps(perfStats.fps);
    perfAcc = 0;
    perfFrames = 0;
    if (props.perf && ++perfLog % 2 === 0) console.info('[perf]', JSON.stringify(perfStats));
  }
});

onUnmounted(() => {
  disposed = true;
  stopDriver();
  document.removeEventListener('visibilitychange', onVisibility);
  themeObserver.disconnect();
  canvasEl?.removeEventListener('pointerdown', onDown);
  canvasEl?.removeEventListener('pointermove', onMove);
  canvasEl?.removeEventListener('pointerup', onUp);
  canvasEl?.removeEventListener('pointerleave', onLeave);
  canvasEl?.removeEventListener('pointercancel', onLeave);
  canvasEl?.removeEventListener('wheel', onWheel);
  envTemplate?.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.geometry.dispose();
    for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
      for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose();
      mat.dispose();
    }
  });
  Object.assign(environment, { loaded: false, attribution: null });
  characters.forEach((c) => c.anim.dispose());
  clearGroup(dynamicGroup, dynOwned);
  clearGroup(staticGroup, staticOwned);
  envGroup.clear();
  owned.forEach((o) => o.dispose());
  key.shadow.map?.dispose();
  for (const g of [deskGltf, monitorGltf, plantGltf]) {
    g.state.value?.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      (Array.isArray(m.material) ? m.material : [m.material]).forEach((mat) => mat.dispose());
    });
  }
  robot?.template.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  });
  screenLabels.clear();
  activityLabels.clear();
  officeLabels.clear();
});
</script>

<template>
  <primitive :object="rootRef" />
</template>
