import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Height (world units) the robot is scaled to; desks are ~0.75 tall. */
export const ROBOT_HEIGHT = 1.45;
/** Material whose surfaces get the per-employee tint (baked to white vertex colour). */
const TINT_MATERIAL = 'Main';

/**
 * RobotExpressive ships as 14 mesh nodes / 3 materials (20 draw calls per robot), mostly rigid
 * parts parented to bones. This bakes it ONCE into a single SkinnedMesh with vertex colours:
 * rigid parts are bound 100% to their parent bone, skinned parts keep their weights remapped
 * onto one shared skeleton. Result: 1 draw call per robot, clonable with SkeletonUtils.
 */
export function bakeRobot(gltfScene: THREE.Object3D, animations: THREE.AnimationClip[]) {
  const root = gltfScene;
  root.updateMatrixWorld(true);

  const bones: THREE.Bone[] = [];
  root.traverse((o) => (o as THREE.Bone).isBone && bones.push(o as THREE.Bone));
  const boneIndex = new Map(bones.map((b, i) => [b, i]));
  const nearestBone = (o: THREE.Object3D) => {
    for (let p: THREE.Object3D | null = o.parent; p; p = p.parent)
      if ((p as THREE.Bone).isBone) return boneIndex.get(p as THREE.Bone) ?? 0;
    return 0;
  };

  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => (o as THREE.Mesh).isMesh && meshes.push(o as THREE.Mesh));

  const parts = meshes.map((m) => {
    const src = m.geometry;
    const n = src.attributes.position!.count;
    const pos = new Float32Array(n * 3);
    const skinIndex = new Uint16Array(n * 4);
    const skinWeight = new Float32Array(n * 4);
    const v = new THREE.Vector3();
    const sm = m as THREE.SkinnedMesh;

    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(src.attributes.position as THREE.BufferAttribute, i);
      if (sm.isSkinnedMesh) {
        sm.applyBoneTransform(i, v); // bind-pose position in mesh space
        for (let k = 0; k < 4; k++) {
          const j = (src.attributes.skinIndex as THREE.BufferAttribute).getComponent(i, k);
          skinIndex[i * 4 + k] = boneIndex.get(sm.skeleton.bones[j]!) ?? 0;
          skinWeight[i * 4 + k] = (src.attributes.skinWeight as THREE.BufferAttribute).getComponent(
            i,
            k,
          );
        }
      } else {
        skinIndex[i * 4] = nearestBone(m);
        skinWeight[i * 4] = 1;
      }
      v.applyMatrix4(m.matrixWorld);
      pos.set([v.x, v.y, v.z], i * 3);
    }

    const mat = (
      Array.isArray(m.material) ? m.material[0] : m.material
    ) as THREE.MeshStandardMaterial;
    const c = mat.name === TINT_MATERIAL ? new THREE.Color(1, 1, 1) : mat.color;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) colors.set([c.r, c.g, c.b], i * 3);

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndex, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeight, 4));
    if (src.index) g.setIndex(src.index.clone());
    return g;
  });

  const indexed = parts.every((p) => p.index);
  const geom = mergeGeometries(
    indexed ? parts : parts.map((p) => (p.index ? p.toNonIndexed() : p)),
  )!;
  geom.computeVertexNormals();
  parts.forEach((p) => p.dispose());

  // Remove the original meshes, keep the bone hierarchy, attach the baked mesh at the root.
  meshes.forEach((m) => {
    m.removeFromParent();
    m.geometry.dispose();
  });
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.5,
    metalness: 0.15,
  });
  const mesh = new THREE.SkinnedMesh(geom, material);
  mesh.name = 'RobotBody';
  root.add(mesh);
  root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones), mesh.matrixWorld);

  // Scale to office size (feet on the floor).
  geom.computeBoundingBox();
  const h = geom.boundingBox!.max.y - geom.boundingBox!.min.y;
  root.scale.setScalar(ROBOT_HEIGHT / h);

  // Keep only bone tracks (face morph tracks targeted meshes that no longer exist).
  const boneNames = new Set(bones.map((b) => b.name));
  const clips = animations.map((clip) => {
    const c = clip.clone();
    c.tracks = c.tracks.filter((t) => boneNames.has(t.name.split('.')[0]!));
    return c;
  });

  return { template: root, clips };
}
