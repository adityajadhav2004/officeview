# Source models (not committed)

Put downloaded source assets here; they are git-ignored. Only optimized output in `public/models/` is shipped.

## Isometric office (optional environment)

1. Download "Isometric office" by Companion_Cube (CC BY 4.0) as **glTF** from
   https://sketchfab.com/3d-models/isometric-office-d31464eed8044190911b221648aca432 (needs a Sketchfab login).
2. Unzip to `models-src/isometric-office/` (so `models-src/isometric-office/scene.gltf` exists).
3. `pnpm --filter @officeview/web office:optimize models-src/isometric-office/scene.gltf`
4. In `public/models/office.config.json` set `"enabled": true`, then tune `scale`, `position`, `rotationY` until the
   room sits under the desks (open `/office`, edits apply on reload).
5. Licence: the author states some props were downloaded from other Sketchfab authors and does not list their
   licences. Review them before a commercial release (see `public/models/LICENSES.md`). The scene is inspired by
   the TV show _The Office (US)_; avoid using show branding.
