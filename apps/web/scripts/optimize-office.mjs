// Optimizes a downloaded office environment (e.g. Sketchfab "Isometric office" by Companion_Cube, CC BY 4.0)
// into two tiers the app loads by device class:
//   public/models/office-hi.glb  desktops: textures <= 1024px WebP, Draco
//   public/models/office-lo.glb  phones:   ~45% triangles, textures <= 512px WebP, Draco
//
//   pnpm --filter @officeview/web office:optimize models-src/isometric-office/scene.gltf
//
// Then calibrate placement in public/models/office.config.json (scale / position / rotation).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import {
  dedup,
  draco,
  join as joinMeshes,
  prune,
  simplify,
  textureCompress,
  weld,
  flatten,
  resample,
} from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import draco3d from 'draco3dgltf';
import sharp from 'sharp';

const input = process.argv[2];
if (!input || !existsSync(input)) {
  console.error('Usage: pnpm --filter @officeview/web office:optimize <path/to/scene.gltf|.glb>');
  process.exit(1);
}
const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'models');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.encoder': await draco3d.createEncoderModule(),
  'draco3d.decoder': await draco3d.createDecoderModule(),
});
await MeshoptSimplifier.ready;

const stats = (doc) => {
  const r = doc.getRoot();
  const tris = r
    .listMeshes()
    .flatMap((m) => m.listPrimitives())
    .reduce(
      (t, p) => t + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3,
      0,
    );
  return `${Math.round(tris / 1000)}k tris, ${r.listMeshes().length} meshes, ${r.listMaterials().length} materials, ${r.listTextures().length} textures`;
};

// ---------- layout extraction (model space, metres) ----------
// Seats: every top-level "Desk*" group that has an office chair and a keyboard. The person sits at the chair,
// facing the keyboard. Points of interest come from well-known node names; edit office.config.json to adjust.
{
  const doc = await io.read(resolve(input));
  const nodes = doc.getRoot().listNodes();
  const center = (n) => {
    const b = getBounds(n);
    return { x: (b.min[0] + b.max[0]) / 2, z: (b.min[2] + b.max[2]) / 2 };
  };
  const round = (v) => Math.round(v * 100) / 100;
  const find = (re) => nodes.find((n) => re.test(n.getName()));
  const seats = [];
  for (const desk of nodes.filter((n) => /^Desk[._]/.test(n.getName()))) {
    const kids = desk.listChildren();
    const chair = kids.find((k) => /chair/i.test(k.getName()));
    const kb =
      kids.find((k) => /keyboard/i.test(k.getName())) ??
      kids.find((k) => /monitor/i.test(k.getName()));
    if (!chair || !kb) continue;
    const c = center(chair);
    const k = center(kb);
    const facing = Math.atan2(k.x - c.x, k.z - c.z);
    // stand just in front of the chair, towards the desk
    seats.push({
      name: desk.getName(),
      x: round(c.x + (k.x - c.x) * 0.25),
      z: round(c.z + (k.z - c.z) * 0.25),
      facing: round(facing),
    });
  }
  const poi = (re, label) => {
    const n = find(re);
    if (!n) return undefined;
    const c = center(n);
    return { name: n.getName(), label, x: round(c.x), z: round(c.z) };
  };
  const b = getBounds(doc.getRoot().listScenes()[0]);
  const layout = {
    bounds: {
      minX: round(b.min[0]),
      maxX: round(b.max[0]),
      minZ: round(b.min[2]),
      maxZ: round(b.max[2]),
    },
    seats,
    poi: {
      coffee: poi(/water ?d[ie]spen[cs]er|coffee/i, 'Coffee'),
      meeting: poi(/meeting ?table/i, 'Meeting table'),
      lounge: poi(/couch|sofa/i, 'Lounge'),
      reception: poi(/reception/i, 'Reception'),
    },
  };
  const cfgPath = join(outDir, 'office.config.json');
  const cfg = existsSync(cfgPath) ? JSON.parse(readFileSync(cfgPath, 'utf8')) : {};
  writeFileSync(cfgPath, JSON.stringify({ ...cfg, layout }, null, 2) + '\n');
  console.log(
    `layout: ${seats.length} seats, POIs: ${Object.entries(layout.poi)
      .filter(([, v]) => v)
      .map(([k]) => k)
      .join(', ')}`,
  );
}

for (const tier of ['hi', 'lo']) {
  const doc = await io.read(resolve(input));
  if (tier === 'hi') console.log('input:', stats(doc));
  await doc.transform(
    dedup(),
    flatten(), // static scene: bake node transforms so meshes can be joined
    joinMeshes({ keepNamed: false }), // one draw call per material instead of per node
    weld(),
    ...(tier === 'lo'
      ? [simplify({ simplifier: MeshoptSimplifier, ratio: 0.45, error: 0.002 })]
      : []),
    resample(),
    prune(),
    textureCompress({
      encoder: sharp,
      targetFormat: 'webp',
      resize: tier === 'hi' ? [1024, 1024] : [512, 512],
    }),
    draco(),
  );
  const out = join(outDir, `office-${tier}.glb`);
  await io.write(out, doc);
  console.log(`office-${tier}.glb:`, stats(doc));
}
console.log(
  'Done. Set "enabled": true in public/models/office.config.json and calibrate scale/position.',
);
