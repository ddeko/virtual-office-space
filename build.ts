import { cpSync, readdirSync, statSync, writeFileSync } from "node:fs";
// Static build for hosts like Vercel: bundles index.html + JS/CSS into dist/.
// Vercel can't run the WebSocket server, so point the client at wherever server.ts runs:
//   OFFICE_WS_URL=wss://your-office.up.railway.app bun run build
// or build a solo site with no multiplayer at all:
//   OFFICE_WS_URL=off bun run build
const wsUrl = process.env.OFFICE_WS_URL || "";
if (!wsUrl) console.warn("OFFICE_WS_URL not set: the site will look for the WebSocket server on its own domain.");

const out = await Bun.build({
  entrypoints: ["./index.html"],
  outdir: "dist",
  minify: true,
  define: { OFFICE_WS_URL: JSON.stringify(wsUrl.replace(/\/+$/, "")) },
});
if (!out.success) {
  for (const log of out.logs) console.error(log);
  process.exit(1);
}
// the Blender-made models are fetched at runtime from /models/, so ship them as-is
cpSync("public/models", "dist/models", { recursive: true });
// same manifest the dev server serves: model name → mtime, used as a cache-busting ?v=
const manifest: Record<string, number> = {};
for (const f of readdirSync("public/models")) if (f.endsWith(".glb")) manifest[f.slice(0, -4)] = Math.round(statSync(`public/models/${f}`).mtimeMs);
writeFileSync("dist/models/manifest.json", JSON.stringify(manifest));
console.log(`Built ${out.outputs.length} files into dist/ (+ models)`);
