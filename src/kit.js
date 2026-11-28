// Tiny toon/doodle toolkit shared by characters and furniture.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export const INK = "#2b2340";
const NO_OUTLINE = { outlineParameters: { visible: false } };

// smooth wrap-around ramp: light rolls softly over every form like the reference video (no cartoon
// bands), and the shadow side stays lifted (~0.4) so nothing goes muddy
const ramp = new THREE.DataTexture(new Uint8Array([104, 126, 148, 170, 192, 213, 235, 255]), 8, 1, THREE.RedFormat);
ramp.minFilter = ramp.magFilter = THREE.LinearFilter;
ramp.needsUpdate = true;

const cache = new Map();
const cached = (key, make) => cache.get(key) ?? cache.set(key, make()).get(key);

export const toon = (color, side = THREE.FrontSide) =>
  cached(`t${color}${side}`, () => new THREE.MeshToonMaterial({ color, gradientMap: ramp, side }));
// toon that multiplies in per-vertex color (painterly foliage gradients)
export const toonVC = (side = THREE.FrontSide) =>
  cached(`vc${side}`, () => new THREE.MeshToonMaterial({ color: "#ffffff", vertexColors: true, gradientMap: ramp, side }));

// Unlit materials ignore the lights, so at night they'd shine like daytime. Every one is registered here
// and setNightLevel() dims them, except "glow" ones (screens, bulbs, flames) which get brighter instead.
const unlit = new Set();
let nightLevel = 0;
function applyNight(m) {
  const g = m.userData.glow;
  m.color.copy(m.userData.baseColor).multiplyScalar(g ? 1 + nightLevel * g : 1 - nightLevel * 0.45);
  return m;
}
function track(m, glowAmt = 0) {
  m.userData.baseColor = m.color.clone();
  m.userData.glow = glowAmt;
  unlit.add(m);
  return applyNight(m);
}
export function setNightLevel(n) {
  if (Math.abs(n - nightLevel) < 0.004) return;
  nightLevel = n;
  unlit.forEach(applyNight);
}

// flat, unlit, no outline: eyes, screens, blush
export const flat = (color, opacity = 1) =>
  cached(`f${color}${opacity}`, () => {
    const m = new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity });
    m.userData = { ...NO_OUTLINE };
    return track(m);
  });
// a light source (bulbs, flames): ordinary by day, bright enough to bloom at night
export const glow = (color, strength = 2.5) =>
  cached(`g${color}${strength}`, () => {
    const m = new THREE.MeshBasicMaterial({ color });
    m.userData = { ...NO_OUTLINE };
    return track(m, strength);
  });

export function mesh(geo, mat, shadow = true) {
  const m = new THREE.Mesh(geo, typeof mat === "string" ? toon(mat) : mat);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}
export const box = (w, h, d, c, r = 0.035) => mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)), c);
export const cyl = (rt, rb, h, c, seg = 18) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), c);
export const ball = (r, c, seg = 20) => mesh(new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7)), c);
export const cone = (r, h, c, seg = 16) => mesh(new THREE.ConeGeometry(r, h, seg), c);
export const plane = (w, h, mat) => mesh(new THREE.PlaneGeometry(w, h), mat, false);

export function put(parent, obj, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  obj.position.set(x, y, z);
  obj.rotation.set(rx, ry, rz);
  parent.add(obj);
  return obj;
}

export const shade = (c, amt) => {
  const col = new THREE.Color(c);
  return "#" + (amt > 0 ? col.lerp(new THREE.Color("#fff"), amt) : col.multiplyScalar(1 + amt)).getHexString();
};

// Canvas → flat material. draw(ctx, w, h) paints it.
export function canvasMat(w, h, draw, key, glowAmt = 0) {
  const make = () => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d"), w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const m = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
    m.userData = { ...NO_OUTLINE, own: !key }; // uncached = owned by its mesh, disposed with it
    return track(m, glowAmt);
  };
  return key ? cached("c" + key, make) : make();
}

// Free GPU memory for a removed object. Geometries are never shared; cached materials are
// (so only materials flagged `own` are disposed). Also drops CSS2D label elements.
export function disposeTree(root) {
  root.traverse((o) => {
    o.geometry?.dispose();
    const m = o.material;
    if (m?.userData?.own) m.map?.dispose(), m.dispose(), unlit.delete(m);
    o.element?.remove();
  });
}

export const FONT = "Fredoka, 'Patrick Hand', system-ui, sans-serif";
// cache=false for user-typed text, so every keystroke doesn't leak a texture
export function signMat(text, bg = "#fff7e6", fg = INK, w = 512, h = 128, cache = true) {
  return canvasMat(w, h, (g) => {
    g.fillStyle = bg;
    g.beginPath();
    g.roundRect(4, 4, w - 8, h - 8, 28);
    g.fill();
    g.lineWidth = 8;
    g.strokeStyle = INK;
    g.stroke();
    g.fillStyle = fg;
    g.font = `700 ${Math.round(h * 0.46)}px ${FONT}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, w / 2, h / 2 + 4, w - 40);
  }, cache && `sign${text}${bg}${fg}${w}${h}`);
}

// cheap deterministic "random" for doodle variety (books, polaroids…)
export const rnd = (i) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// ---------- painterly foliage ----------
const hash3 = (x, y, z) => {
  const v = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
  return v - Math.floor(v);
};
export function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  const L = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => hash3(xi + dx, yi + dy, zi + dz);
  return L(L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v), L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
/**
 * A lumpy foliage clump: an icosphere pushed out by noise, flattened underneath, with a vertex-color
 * gradient (shaded underside → sunlit top, speckled leaf tones). Normals are bent toward the sphere's
 * so the toon bands fall as big soft clumps rather than facets. Non-indexed so it merges cleanly.
 */
export function blobGeo(r, seed, { lo = "#3f8f4f", hi = "#9be07a", detail = 3, lump = 0.22, squash = 0.82 } = {}) {
  const src = new THREE.IcosahedronGeometry(r, detail);
  const g = src.index ? src.toNonIndexed() : src;
  const p = g.attributes.position, cols = [], v = new THREE.Vector3(), n = new THREE.Vector3();
  const cLo = new THREE.Color(lo), cHi = new THREE.Color(hi), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    n.copy(v).normalize();
    const k = vnoise(n.x * 2.6 + seed, n.y * 2.6, n.z * 2.6) * 0.7 + vnoise(n.x * 6 + seed, n.y * 6 - seed, n.z * 6) * 0.3;
    v.multiplyScalar(1 + (k - 0.5) * lump * 2);
    if (v.y < 0) v.y *= 0.6;
    v.y *= squash;
    p.setXYZ(i, v.x, v.y, v.z);
    const t = THREE.MathUtils.clamp(0.42 + n.y * 0.55 + (k - 0.5) * 0.6, 0, 1);
    c.copy(cLo).lerp(cHi, t * t * (3 - 2 * t));
    cols.push(c.r, c.g, c.b);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
  g.computeVertexNormals();
  const nn = g.attributes.normal;
  for (let i = 0; i < nn.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    n.set(nn.getX(i) * 0.4 + v.x * 0.6, nn.getY(i) * 0.4 + v.y * 0.6, nn.getZ(i) * 0.4 + v.z * 0.6).normalize();
    nn.setXYZ(i, n.x, n.y, n.z);
  }
  if (g !== src) src.dispose();
  g.deleteAttribute("uv");
  return g;
}
/** A geometry with a flat vertex color (so it can merge with blobGeo pieces under toonVC). */
export function tinted(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  g.deleteAttribute("uv");
  return g;
}
/** Scale + move a standalone geometry in place (for merging). */
export const placed = (geo, x, y, z, s = 1) => geo.scale(s, s, s).translate(x, y, z);

/**
 * Bake a group's static meshes into one mesh per material (in the group's own space), keeping the
 * nodes in `keep` (and everything under them) as they are. Animated rigs use it per bone: every piece
 * that moves with that bone becomes a single draw instead of a dozen, which matters because each mesh
 * here is drawn ~4× a frame (shadow map, outline effect ×2, AO normals).
 */
export function mergeInto(group, keep = []) {
  const skip = new Set(keep);
  const found = [];
  const walk = (node) => {
    for (const c of node.children) {
      if (skip.has(c) || c.isCSS2DObject) continue;
      if (c.isMesh && !c.children.length && !c.isInstancedMesh) found.push(c);
      else if (!c.isMesh) walk(c);
    }
  };
  walk(group);
  if (found.length < 2) return group;
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert(), m = new THREE.Matrix4();
  const byMat = new Map();
  for (const o of found) (byMat.get(o.material) ?? byMat.set(o.material, []).get(o.material)).push(o);
  for (const [mat, meshes] of byMat) {
    if (meshes.length < 2) continue;
    const geos = meshes.map((o) => {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv", "color"].includes(k)) g.deleteAttribute(k);
      if (!g.attributes.uv) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      m.multiplyMatrices(inv, o.matrixWorld);
      g.applyMatrix4(m);
      // a mirrored part (scale.x = -1) turns inside-out once its transform is baked in: swap each
      // triangle's last two corners so the outside faces out again
      if (m.determinant() < 0) flipWinding(g);
      return g;
    });
    const sameColor = geos.every((g) => !!g.attributes.color) || geos.every((g) => !g.attributes.color);
    if (!sameColor) geos.forEach((g) => g.deleteAttribute("color"));
    const merged = mergeGeometriesLite(geos);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const out = new THREE.Mesh(merged, mat);
    out.castShadow = meshes.some((o) => o.castShadow);
    out.receiveShadow = true;
    for (const o of meshes) o.parent.remove(o), o.geometry.dispose();
    group.add(out);
  }
  return group;
}
function flipWinding(g) {
  for (const a of Object.values(g.attributes)) {
    const n = a.itemSize, arr = a.array;
    for (let t = 0; t + 2 < a.count; t += 3)
      for (let k = 0; k < n; k++) {
        const i1 = (t + 1) * n + k, i2 = (t + 2) * n + k, tmp = arr[i1];
        arr[i1] = arr[i2];
        arr[i2] = tmp;
      }
    a.needsUpdate = true;
  }
}
// minimal non-indexed merge (position/normal/uv[/color]), so kit doesn't need BufferGeometryUtils
function mergeGeometriesLite(geos) {
  const keys = Object.keys(geos[0].attributes);
  if (!geos.every((g) => keys.every((k) => g.attributes[k]))) return null;
  const out = new THREE.BufferGeometry();
  for (const k of keys) {
    const size = geos[0].attributes[k].itemSize;
    const total = geos.reduce((n, g) => n + g.attributes[k].count * size, 0), arr = new Float32Array(total);
    let off = 0;
    for (const g of geos) {
      const a = g.attributes[k];
      for (let i = 0; i < a.count; i++) for (let j = 0; j < size; j++) arr[off++] = a.getComponent(i, j);
    }
    out.setAttribute(k, new THREE.BufferAttribute(arr, size));
  }
  return out;
}
