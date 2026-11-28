// Blender-made models (tools/blender → public/models/*.glb), loaded once at startup.
//
// Materials are swapped for the game's own by name (see tools/blender/_lib.py):
//   names in `colors` (Main, Skin, Shirt…)  → toon in that colour (recolourable items, character looks)
//   Flat*                                   → unlit (eyes, blush), dimmed at night like every unlit thing
//   emissive                                → glow (bulbs, flames): brighter at night, blooms
//   anything in `special` (e.g. Glass)      → whatever that callback returns
//   everything else                         → toon in its Blender colour
// If a file is missing or fails to load, has(name) is false and callers fall back to their old
// procedural geometry, so a bad export can never take the office down.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { flat, glow, toon } from "./kit.js";

export const MODEL_NAMES = [
  "palm", "tree", "bush_a", "bush_b", "bush_c", "boulder", "rock_a", "rock_b", "stones", "grass_tuft", "flower",
  "seaweed", "coral", "lily", "starfish", "shell", "tiki_torch", "umbrella", "surfboard", "dock", "boat", "mailbox",
  "crab", "gull", "fish", "cat", "wall", "window", "post", "double_door", "sign", "desk", "chair", "whiteboard",
  "bookshelf", "lamp", "sofa", "beanbag", "coffee_table", "rug", "plant", "coffee", "arcade", "projects_board",
  "trophy_shelf", "about_desk", "character",
];

const templates = new Map();

export async function loadModels(base = "./models/") {
  const loader = new GLTFLoader();
  // ?models=0 skips them entirely (instant fallback to the procedural office)
  if (new URLSearchParams(location.search).get("models") === "0") return 0;
  // file versions (mtimes) so a rebuilt model always bypasses the browser cache
  const versions = await fetch(`${base}manifest.json`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  await Promise.all(
    MODEL_NAMES.map((n) =>
      loader.loadAsync(`${base}${n}.glb${versions[n] ? `?v=${versions[n]}` : ""}`).then(
        (gltf) => templates.set(n, gltf.scene),
        (e) => console.warn(`model ${n} not loaded, using the built-in shape`, e?.message || e),
      ),
    ),
  );
  return templates.size;
}

export const has = (name) => templates.has(name);

const hexOf = (c) => "#" + c.getHexString();
function convert(src, colors, special) {
  const side = src.side === THREE.DoubleSide ? THREE.DoubleSide : THREE.FrontSide;
  const name = src.name || "";
  if (special?.[name]) return special[name](src);
  if (colors && name in colors) return toon(colors[name], side);
  if (name.startsWith("Flat")) return flat(hexOf(src.color));
  if (src.emissive && src.emissiveIntensity > 0 && src.emissive.getHex() !== 0) return glow(hexOf(src.emissive), 3);
  return toon(hexOf(src.color), side);
}

/**
 * A fresh copy of a model (or of one named part of it), with game materials.
 * Geometry is cloned too: items get merged and disposed independently, so nothing is shared.
 */
export function model(name, { colors, special, part } = {}) {
  const t = templates.get(name);
  if (!t) return null;
  const srcNode = part ? t.getObjectByName(part) : t;
  if (!srcNode) return null;
  const g = srcNode.clone(true);
  if (part) g.position.set(0, 0, 0); // a part sits at its joint: the caller places it
  g.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry = o.geometry.clone();
    o.material = convert(o.material, colors, special);
    o.castShadow = o.receiveShadow = true;
  });
  return g;
}

/** Keep a part's own offset/rotation from Blender (hats, mouth) instead of zeroing it. */
export function partAsIs(name, part, opts = {}) {
  const t = templates.get(name);
  const src = t?.getObjectByName(part);
  if (!src) return null;
  const g = model(name, { ...opts, part });
  g.position.copy(src.position);
  return g;
}

/**
 * One merged geometry for instancing (grass, flowers, fish): every mesh in the model, with its
 * material colour baked into a `color` attribute.
 */
export function bakedGeometry(name) {
  const t = templates.get(name);
  if (!t) return null;
  t.updateMatrixWorld(true);
  const parts = [];
  t.traverse((o) => {
    if (!o.isMesh) return;
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld);
    const c = o.material.color, n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    for (const k of Object.keys(g.attributes)) if (!["position", "normal", "color"].includes(k)) g.deleteAttribute(k);
    parts.push(g);
  });
  if (!parts.length) return null;
  const count = parts.reduce((a, g) => a + g.attributes.position.count, 0);
  const out = new THREE.BufferGeometry();
  for (const k of ["position", "normal", "color"]) {
    const arr = new Float32Array(count * 3);
    let off = 0;
    for (const g of parts) arr.set(g.attributes[k].array, off), (off += g.attributes[k].array.length);
    out.setAttribute(k, new THREE.BufferAttribute(arr, 3));
  }
  parts.forEach((g) => g.dispose());
  return out;
}

/** Position of a named empty in a model (e.g. the character kit's J_hip joint markers), or null. */
export function nodePosition(name, node) {
  const o = templates.get(name)?.getObjectByName(node);
  return o ? o.position.clone() : null;
}
