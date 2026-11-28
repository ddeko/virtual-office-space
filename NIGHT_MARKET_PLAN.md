# Night Market Plan (Video 2 style)

Goal: recreate the mood of the Japanese night-market video (warm lanterns, bloom, fog, dark canal, cobblestone, fox-mask NPCs) in the Three.js repo, with props built in Blender.

Honest expectation: about 85% of the vibe, not a pixel-exact copy. Lighting and atmosphere come from code; props come from Blender; hand-painted finish is the gap.

## Why the night market
Most doable and cheapest in tokens: the look is mostly lighting and simple props, and darkness hides flaws.

## Stack
- Existing: Bun, Bun server, Three.js ^0.186 (repo `virtual-office-space`)
- Add: `postprocessing` (bloom, vignette, SSAO, tilt-shift)
- Assets: `.glb` exported from Blender; CC0 packs (Poly Haven, Kenney, Quaternius)
- Blender 4.x + `blender-mcp` addon (needs `uv`)
- Optional: Hyper3D Rodin / Hunyuan3D for AI meshes (user supplies own API key)
- Platform: Mac is fine (EEVEE previews are fast, final render is the browser)

## Prep checklist (user)
- [ ] Install Blender 4.x
- [ ] `brew install uv`
- [ ] Download `addon.py` from `ahujasid/blender-mcp`; install in Blender, enable, click Connect (N panel > BlenderMCP)
- [ ] Add the blender-mcp server to Claude Code (`uvx blender-mcp`), restart session
- [ ] Toggle Poly Haven on in the addon
- [ ] Optional: AI mesh API key (paste into addon, never into chat)
- [ ] 5-10 sharp reference screenshots of video 2 (the WhatsApp video is blurry)

## Decisions
- Scope: one street + canal slice (recommended) vs full scene
- Characters: skip in slice 1 (recommended)
- Camera: fixed isometric-style angle (recommended)
- Restyle `virtual-office-space` or new folder

## Phases
1. **Connect and verify**: Blender MCP responds; build one lantern, render, export `.glb`, load in Three.js.
2. **Lighting slice**: dark scene, warm point lights, bloom, fog, reflective canal, fixed camera.
3. **Props**: lanterns, torii gate, stalls, lamp posts, fence ropes, boats, crates (procedural in Blender, instanced in Three.js).
4. **Ground and water**: cobblestone (Poly Haven textures), wet-look roughness, canal shader.
5. **Polish**: vignette, SSAO, floating lantern particles, UI overlay.
6. **Optional**: simple NPC with fox mask, idle animation.

## Cost control
- Small slice first (one street, canal, ~5 props)
- Cap screenshot-compare loops at ~3 rounds per asset
- Prefer free Poly Haven / Kenney assets over modeling everything
- No characters in slice 1

## Done when (slice 1)
- Scene loads in browser at a fixed camera angle
- Warm lantern glow with bloom, fog, dark water
- At least 5 distinct props as `.glb`
- Side-by-side screenshot vs video 2 frame looks close in mood
