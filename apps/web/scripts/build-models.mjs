// Generates the low-poly GLB models in public/models (Draco-compressed) and copies the Draco decoder.
// Everything here is authored in this repo and released as CC0 - see public/models/LICENSES.md.
//
//   pnpm --filter @officeview/web models
//
// Props are a single merged mesh with vertex colours (one material) so the scene can
// render each prop type with ONE InstancedMesh. Characters are RobotExpressive
// (three.js examples, CC0), fetched by scripts/fetch-robot.mjs.
import { mkdirSync, copyFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Document, NodeIO } from '@gltf-transform/core';
import { KHRDracoMeshCompression } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..', 'public', 'models');
mkdirSync(out, { recursive: true });

// ---------- geometry helpers ----------
const col = (hex) => new THREE.Color(hex);
/** Non-indexed box with a flat vertex colour, positioned by its min corner-centre. */
function box(w, h, d, x, y, z, color, rot = null) {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)));
  g.translate(x, y, z);
  return paint(g, color);
}
function cyl(rt, rb, h, x, y, z, color, seg = 8) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg).toNonIndexed();
  g.translate(x, y, z);
  return paint(g, color);
}
function ico(r, x, y, z, color, detail = 0) {
  const g = new THREE.IcosahedronGeometry(r, detail);
  g.translate(x, y, z);
  return paint(g, color);
}
function paint(g, color) {
  const c = col(color);
  const n = g.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  g.deleteAttribute('uv');
  return g;
}
/** Merge parts, compute flat normals, then index (Draco needs indexed primitives). */
const merge = (parts) => {
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return mergeVertices(g);
};

// ---------- glTF writer ----------
async function writeGlb(file, build) {
  const doc = new Document();
  doc.createBuffer();
  const scene = doc.createScene('Scene');
  build(doc, scene);
  doc
    .createExtension(KHRDracoMeshCompression)
    .setRequired(true)
    .setEncoderOptions({ method: KHRDracoMeshCompression.EncoderMethod.EDGEBREAKER });
  const io = new NodeIO().registerExtensions([KHRDracoMeshCompression]).registerDependencies({
    'draco3d.encoder': await draco3d.createEncoderModule(),
    'draco3d.decoder': await draco3d.createDecoderModule(),
  });
  const bin = await io.writeBinary(doc);
  writeFileSync(join(out, file), bin);
  console.log(`  ${file}  ${(bin.byteLength / 1024).toFixed(1)} KB`);
}

function primitiveFrom(doc, geom, extra = {}) {
  const material = doc
    .createMaterial('mat')
    .setBaseColorFactor([1, 1, 1, 1])
    .setRoughnessFactor(0.85)
    .setMetallicFactor(0);
  const prim = doc
    .createPrimitive()
    .setMaterial(material)
    .setAttribute(
      'POSITION',
      doc
        .createAccessor()
        .setType('VEC3')
        .setArray(new Float32Array(geom.attributes.position.array)),
    )
    .setAttribute(
      'NORMAL',
      doc.createAccessor().setType('VEC3').setArray(new Float32Array(geom.attributes.normal.array)),
    )
    .setAttribute(
      'COLOR_0',
      doc.createAccessor().setType('VEC3').setArray(new Float32Array(geom.attributes.color.array)),
    );
  for (const [k, v] of Object.entries(extra)) prim.setAttribute(k, v);
  prim.setIndices(
    doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(geom.index.array)),
  );
  return prim;
}

async function prop(file, name, parts) {
  const geom = merge(parts);
  await writeGlb(file, (doc, scene) => {
    const mesh = doc.createMesh(name).addPrimitive(primitiveFrom(doc, geom));
    scene.addChild(doc.createNode(name).setMesh(mesh));
  });
}

// ---------- props (1 unit = 1 m; standing desks face +Z, the robot stands at +Z) ----------
const WOOD = '#e4cfb2';
const LEG = '#f2f1ef';
const PANEL = '#e9e6e1';
const DARK = '#2c3142';
const SCREEN = '#8fb0ff';
const KEYS = '#e9ebf1';
const POT = '#ffffff';
const LEAF = '#8fd3a0';
const LEAF2 = '#69bd85';
const TOP = 0.95; // standing-desk height

console.log('Building models ->', out);
await prop('desk.glb', 'Desk', [
  box(1.6, 0.05, 0.8, 0, TOP, 0, WOOD),
  ...[
    [-0.72, 0],
    [0.72, 0],
  ].map(([x, z]) => box(0.06, TOP - 0.02, 0.6, x, (TOP - 0.02) / 2, z, LEG)),
  box(1.5, 0.32, 0.02, 0, TOP - 0.25, -0.33, PANEL),
]);
await prop('monitor.glb', 'Monitor', [
  box(0.62, 0.38, 0.03, 0, TOP + 0.34, -0.2, DARK),
  box(0.56, 0.32, 0.005, 0, TOP + 0.34, -0.183, SCREEN),
  box(0.05, 0.28, 0.04, 0, TOP + 0.16, -0.23, DARK),
  box(0.22, 0.02, 0.16, 0, TOP + 0.035, -0.22, DARK),
  box(0.4, 0.02, 0.14, 0, TOP + 0.035, 0.05, KEYS), // keyboard
  box(0.08, 0.015, 0.11, 0.32, TOP + 0.032, 0.07, KEYS), // mouse
]);
await prop('plant.glb', 'Plant', [
  cyl(0.22, 0.17, 0.42, 0, 0.21, 0, POT, 10),
  ico(0.36, 0, 0.78, 0, LEAF, 0),
  ico(0.24, 0.15, 1.05, 0.05, LEAF2, 0),
  ico(0.2, -0.16, 0.98, -0.08, LEAF, 0),
]);

// ---------- Draco decoder (served locally; no CDN at runtime) ----------
const require = createRequire(import.meta.url);
const dracoSrc = join(
  dirname(require.resolve('three')),
  '..',
  'examples',
  'jsm',
  'libs',
  'draco',
  'gltf',
);
const dracoOut = join(here, '..', 'public', 'draco');
mkdirSync(dracoOut, { recursive: true });
for (const f of ['draco_decoder.js', 'draco_decoder.wasm', 'draco_wasm_wrapper.js'])
  copyFileSync(join(dracoSrc, f), join(dracoOut, f));
console.log('  draco decoder copied to public/draco/');
