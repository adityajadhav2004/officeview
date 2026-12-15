// Downloads RobotExpressive (Tomás Laulhé, CC0, from the three.js examples) and writes a
// Draco-compressed copy to public/models/robot.glb. The app bakes it into a single skinned
// mesh at load time (see src/composables/useRobotModel.ts).
//
//   pnpm --filter @officeview/web robot
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { KHRDracoMeshCompression } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';

const URL =
  'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/models/gltf/RobotExpressive/RobotExpressive.glb';
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'models', 'robot.glb');

const res = await fetch(URL);
if (!res.ok) throw new Error(`download failed: ${res.status}`);
const io = new NodeIO().registerExtensions([KHRDracoMeshCompression]).registerDependencies({
  'draco3d.encoder': await draco3d.createEncoderModule(),
  'draco3d.decoder': await draco3d.createDecoderModule(),
});
const doc = await io.readBinary(new Uint8Array(await res.arrayBuffer()));
doc.createExtension(KHRDracoMeshCompression).setRequired(true);
const bin = await io.writeBinary(doc);
writeFileSync(out, bin);
console.log(`wrote ${out} (${(bin.byteLength / 1024).toFixed(1)} KB)`);
