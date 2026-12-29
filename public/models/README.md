# CC0 3D Models (`public/models/`)

Terra Live ships with an articulated procedural fallback rig (instanced head, torso, arms, legs with 9 animation states: `idle`, `walk`, `run`, `work`, `talk`, `sit`, `sleep`, `carry`, `mourn`), so every feature works immediately with zero external downloads.

To upgrade to full CC0 rigged GLB meshes with animation clips (keep total under **45 MB**):

1. **People (Quaternius — Universal Base Characters / Animated Humanoids, CC0)**
   - Download from `https://quaternius.com` → *Animated Characters Pack* / *Universal Animation Library*
   - Export/place as `public/models/human_base.glb` containing clips:
     `Idle`, `Walk`, `Run`, `Work`, `Talk`, `Sit`, `Sleep`, `Carry`, `Mourn`
2. **Animals (Quaternius — Ultimate Animated Animal Pack, CC0)**
   - Download from `https://quaternius.com` → *Ultimate Animated Animal Pack*
   - Place lightweight GLBs under `public/models/animals/`
3. **Vehicles & Props (Kenney — Car Kit / Train Kit / Watercraft Pack, CC0)**
   - Download from `https://kenney.nl/assets` → *Car Kit*, *Train Kit*, *Watercraft Pack*
   - Place GLBs under `public/models/vehicles/`
4. Register each file in `public/models/manifest.json` — `src/render/modelLoader.ts` automatically probes and loads them at startup.
