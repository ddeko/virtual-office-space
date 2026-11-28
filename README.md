# Doodle Office 🏢

A portfolio you can walk around in: a multiplayer virtual office with doodle-style characters. Visitors in the same session see each other move and can chat. The owner can redecorate it Sims-style.

```bash
bun install
bun run dev        # http://localhost:3000
```

## Controls
WASD / arrows, or click/tap to walk (the character routes around walls and furniture) · Shift run · Space jump · drag to orbit · wheel / pinch zoom · **E** or tap the prompt to interact · Enter chat · 1 wave · 2 dance · **V** switch between 3rd person and iso · **T** time of day · **B** build mode.
On touch screens you get a joystick and a jump button.

## Look & feel
- **Time of day**: the ☀️ chip (or **T**) steps through Auto → Morning → Noon → Sunset → Night. Auto starts at your local time and runs a full day every 8 minutes. `?time=night` pins it from the URL.
- **Graphics**: the ✨ button switches High (ambient occlusion, bloom, wind-swept grass, night lamp lights, 4K shadows) and Low (for phones; touch devices start here). `?q=low` / `?q=high` override it.
- **Look**: no ink outlines, smooth shading, soft blurred shadows and a light tilt-shift blur, after the reference video. `?ink=1` brings back the old doodle outlines.
- `src/sky.js` holds the sky, sun/moon and the time-of-day palette; `src/nature.js` the meadow, grass, bushes, path and wildlife.

## 3D models (Blender)
Every prop, plant and animal is modelled by Python scripts in `tools/blender/assets/` and exported to `public/models/*.glb`. Rebuild them headless (about 3 s):
```bash
"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup -P tools/blender/build.py            # all
"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup -P tools/blender/build.py -- palm dock  # some
"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup -P tools/blender/render_sheet.py -- sheet.png  # contact sheet
```
The game swaps the Blender materials for its toon ones by name (`Main*` takes the item's colour, `Skin`/`Shirt`/`Hair`… the visitor's look, `Flat*` is unlit, emissive glows at night). If a model is missing it falls back to the old code-built shape; `?models=0` forces that fallback everywhere.

## Where things live
| File | What |
|---|---|
| `src/data.js` | **Your content**: profile, projects, experience, contact |
| `src/furniture.js` | Furniture catalog (incl. NPC "office buddies" and floor labels, whose text is editable in build mode) + default office layout |
| `src/character.js` | Chibi character builder + customization options |
| `src/main.js` | Scene, cameras, movement, multiplayer, build mode |
| `src/path.js` | A* grid path-finding for click-to-walk |
| `server.ts` | Bun server: serves the page + WebSocket sessions + layout saving |

## Sessions
`/?s=anything` puts you in a separate room. Only people in the same session see each other. Everyone shares the same office layout.

## Build mode (owner only saves)
Press **B**. Tools:
- **Select**: pick furniture from the catalog, then place, move, rotate (R), copy, recolor, delete (Del), edit sign text, or swap a wall for a window
- **Paint**: color floor tiles; ↺ resets a tile, 🌱 removes it so the floor can take any shape
- **Wall**: drag along grid lines to draw walls
- **Room**: drag a rectangle to get four walls plus a painted floor
- **Erase wall**: drag along walls to knock them down (for doorways)
- **Lot size**: grow or shrink the buildable area
- **Undo / Redo**: Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z

**Save** asks for the owner key, which you set with `OWNER_KEY` (the default is `dev`, so change it before deploying). Saved layouts go to `layout.json` and are pushed live to everyone. Visitors can play in build mode too, but their changes stay on their own screen.

## Deploy: site on Vercel, multiplayer on Fly.io (or Render)
Vercel serves the static site. It can't run the WebSocket server or keep `layout.json`, so `server.ts` runs on Fly.io or Render from the included `Dockerfile`.

**1. Multiplayer server on Fly.io** (`fly.toml`: Singapore region, one always-on machine, 1 GB volume at `/data`)
```bash
fly auth login
fly launch --copy-config --no-deploy        # keep app name or pick your own
fly volumes create office_data --size 1 --region sin
fly secrets set OWNER_KEY=some-long-secret
fly deploy
```
Your server is now at `wss://<app>.fly.dev` (it also serves the full site at `https://<app>.fly.dev`).

*Render instead:* New → Blueprint → pick this repo (`render.yaml`). Set `OWNER_KEY` when asked. Disks need a paid instance.

**2. Site on Vercel** (`vercel.json` runs `bun run build` and serves `dist/`)
1. Import the GitHub repo at vercel.com/new (no framework preset needed).
2. Add an environment variable `OFFICE_WS_URL` = `wss://<app>.fly.dev`, then deploy.

Every push to `main` redeploys the site. Run `fly deploy` again when `server.ts` changes.

To check a static build locally: `OFFICE_WS_URL=ws://localhost:3000 bun run build`, then serve `dist/` while `bun run dev` runs.

## Tests
`bun test` runs the path-finding tests plus server checks (junk messages, session isolation, owner key, concurrent saves).
