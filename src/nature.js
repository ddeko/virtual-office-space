// The living island: a painterly meadow around the office with wind-swept grass and flowers, bushes hugging
// the walls, a stepping-stone path from the front door to the dock, and wildlife: fish in the shallows,
// crabs on the sand, gulls overhead, butterflies by day, fireflies at night, and footstep puffs.
//
// fit(w, d)            meadow ground + wildlife ranges (lot size changed)
// decorate(rects, it)  grass/flowers/bushes/path that dodge the furniture; returns solid rects for collision
// tick(dt, t, night)   animate everything
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ball, blobGeo, cone, mergeInto, mesh, placed, put, rnd, toon, toonVC, vnoise } from "./kit.js";
import { shore } from "./beach.js";
import { bakedGeometry, has, model } from "./models.js";

const quiet = (m) => ((m.userData = { outlineParameters: { visible: false } }), m);
const TAU = Math.PI * 2;
const wind = { value: 0 };

// shared wind sway for grass + flowers: tips bend, roots stay put; tufts near a walker are pushed aside
const walkers = { value: Array.from({ length: 4 }, () => new THREE.Vector3(1e4, 0, 1e4)) };
function windy(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = wind;
    sh.uniforms.uWalkers = walkers;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform vec3 uWalkers[4];")
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 ip = instanceMatrix[3].xyz;
          float bend = max(position.y, 0.0);
          bend *= bend;
          float gust = sin(uTime * 1.6 + ip.x * 0.35 + ip.z * 0.22) * 0.6 + sin(uTime * 3.3 + ip.x * 1.7 - ip.z) * 0.25;
          vec2 sway = vec2(0.9, 0.45) * gust * 0.55;
          for (int i = 0; i < 4; i++) {
            vec2 dd = ip.xz - uWalkers[i].xz;
            float l = length(dd);
            sway += (dd / max(l, 0.001)) * (1.0 - smoothstep(0.1, 0.75, l)) * 2.6;
          }
          transformed.xz += sway * bend;
          transformed.y -= length(sway) * bend * 0.25;
        #endif`,
      );
  };
  return mat;
}

// ---------- geometry ----------
function tuftGeo() {
  // 7 tapered blades fanning out; normals point up so lighting matches the ground under them
  const pos = [], col = [], base = new THREE.Color("#4f9a45"), tip = new THREE.Color("#c4ec86");
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + rnd(i) * 0.6, lean = 0.12 + rnd(i + 3) * 0.18;
    const h = 0.22 + rnd(i + 7) * 0.2, w = 0.035;
    const cx = Math.cos(a), cz = Math.sin(a), px = -cz * w, pz = cx * w;
    const ox = cx * 0.05, oz = cz * 0.05;
    const tx = ox + cx * lean, tz = oz + cz * lean;
    pos.push(ox - px, 0, oz - pz, ox + px, 0, oz + pz, tx, h, tz);
    col.push(base.r, base.g, base.b, base.r, base.g, base.b, tip.r, tip.g, tip.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return g;
}
function flowerGeo() {
  const parts = [];
  const stem = new THREE.CylinderGeometry(0.008, 0.01, 0.2, 4).translate(0, 0.1, 0);
  parts.push(colorize(stem, "#5aa65a"));
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU;
    const p = new THREE.SphereGeometry(0.035, 6, 4).scale(1, 0.35, 1.5).rotateY(-a).translate(Math.cos(a) * 0.04, 0.2, Math.sin(a) * 0.04);
    parts.push(colorize(p, "#ffffff"));
  }
  parts.push(colorize(new THREE.SphereGeometry(0.025, 6, 4).translate(0, 0.21, 0), "#ffcf4a"));
  const g = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  // flowers face the sky: same up-normals trick as the grass
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return g;
}
function colorize(geo, c) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  const col = new THREE.Color(c), a = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < a.length; i += 3) a.set([col.r, col.g, col.b], i);
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  g.deleteAttribute("uv");
  return g;
}
// Blender grass tuft, shaded root-dark to tip-light (the wind shader bends by height), normals up so the
// blades light like the ground they grow from
function blenderTuft() {
  const g = bakedGeometry("grass_tuft");
  if (!g) return null;
  // low contrast, close to the meadow's own greens, so tufts read as soft texture rather than spikes
  const p = g.attributes.position, col = g.attributes.color, base = new THREE.Color("#6bb453"), tip = new THREE.Color("#a8dc78"), c = new THREE.Color();
  let top = 0;
  for (let i = 0; i < p.count; i++) top = Math.max(top, p.getY(i));
  for (let i = 0; i < p.count; i++) {
    c.copy(base).lerp(tip, p.getY(i) / (top || 1));
    col.setXYZ(i, c.r, c.g, c.b);
  }
  return upNormals(g);
}
function upNormals(g) {
  if (!g) return null;
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return g;
}
function fishGeo() {
  const b = bakedGeometry("fish");
  if (b) return b;
  const body = new THREE.SphereGeometry(0.12, 8, 6).scale(0.45, 0.35, 1);
  const tail = new THREE.ConeGeometry(0.07, 0.12, 4).rotateX(-Math.PI / 2).translate(0, 0, -0.16);
  const g = mergeGeometries([body.toNonIndexed(), tail.toNonIndexed()]);
  body.dispose();
  tail.dispose();
  return g;
}

export function createNature(scene, beach, { quality = "high" } = {}) {
  const hi = quality === "high";
  const root = put(scene, new THREE.Group());
  const meadowMat = quiet(new THREE.MeshToonMaterial({ color: "#ffffff", vertexColors: true, gradientMap: toonVC().gradientMap }));
  const grassMat = quiet(windy(new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true, side: THREE.DoubleSide })));
  const flowerMat = quiet(windy(new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true })));
  const stoneMat = toon("#e3d9c6");
  const TUFT = blenderTuft() || tuftGeo(), FLOWER = upNormals(bakedGeometry("flower")) || flowerGeo();

  let meadow = null, deco = null, grass = null, flowers = null;
  let W = 24, D = 18;
  const M = { cx: 0, cz: 0, rx: 1, rz: 1 };
  const edge = (a) => 1 + 0.06 * Math.sin(3 * a + 1.3) + 0.04 * Math.sin(5 * a + 0.4) + 0.025 * Math.sin(9 * a + 2);
  // how far inside the meadow a point is: > 0 inside (≈ 1 at the middle), < 0 outside
  function meadowAt(x, z) {
    const isl = beach.island();
    const ix = (x - isl.cx) / isl.rx, iz = (z - isl.cz) / isl.rz;
    const ir = Math.hypot(ix, iz) / (shore(Math.atan2(iz, ix)) * 0.9);
    const qx = (x - M.cx) / M.rx, qz = (z - M.cz) / M.rz;
    const r = Math.hypot(qx, qz) / edge(Math.atan2(qz, qx));
    return Math.min(1 - r, 1 - ir);
  }
  const inLot = (x, z, m = 0) => x > -m && x < W + m && z > -m && z < D + m;

  // ---------- meadow ground ----------
  function buildMeadow() {
    if (meadow) root.remove(meadow), meadow.geometry.dispose();
    const R = 26, S = 180, pos = [], col = [], idx = [];
    const isl = beach.island(), c = new THREE.Color(), lo = new THREE.Color("#6dbb52"), mid = new THREE.Color("#8fd162"), top = new THREE.Color("#b5e27a");
    for (let i = 0; i <= R; i++)
      for (let j = 0; j < S; j++) {
        const a = (j / S) * TAU, rr = (i / R) * edge(a);
        let x = M.cx + Math.cos(a) * M.rx * rr, z = M.cz + Math.sin(a) * M.rz * rr;
        // never spill past the beach
        const ix = (x - isl.cx) / isl.rx, iz = (z - isl.cz) / isl.rz, ia = Math.atan2(iz, ix), lim = shore(ia) * 0.9, ir = Math.hypot(ix, iz);
        if (ir > lim) (x = isl.cx + (ix / ir) * lim * isl.rx), (z = isl.cz + (iz / ir) * lim * isl.rz);
        pos.push(x, -0.004, z);
        const n = vnoise(x * 0.18, 0, z * 0.18) * 0.65 + vnoise(x * 0.6, 3, z * 0.6) * 0.35;
        c.copy(lo).lerp(mid, THREE.MathUtils.smoothstep(n, 0.3, 0.55)).lerp(top, THREE.MathUtils.smoothstep(n, 0.62, 0.78));
        if (i === R) c.lerp(new THREE.Color("#c9d98a"), 0.55); // sun-bleached fringe where grass meets sand
        col.push(c.r, c.g, c.b);
        if (i) {
          const a0 = (i - 1) * S + j, a1 = (i - 1) * S + ((j + 1) % S), b0 = i * S + j, b1 = i * S + ((j + 1) % S);
          idx.push(a0, a1, b0, a1, b1, b0); // counter-clockwise seen from above
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    g.setIndex(idx);
    meadow = new THREE.Mesh(g, meadowMat);
    meadow.receiveShadow = true;
    root.add(meadow);
  }

  // ---------- wildlife ----------
  const fishN = hi ? 40 : 18;
  const fish = new THREE.InstancedMesh(fishGeo(), quiet(new THREE.MeshBasicMaterial({ color: "#ffffff" })), fishN); // opaque: drawn before the see-through water, which tints it
  fish.frustumCulled = false;
  const fishData = Array.from({ length: fishN }, (_, i) => ({
    a: rnd(i * 3) * TAU, k: 1.05 + rnd(i * 5) * 0.32, v: (0.03 + rnd(i * 7) * 0.04) * (i % 3 ? 1 : -1), ph: rnd(i) * 9,
  }));
  for (let i = 0; i < fishN; i++) fish.setColorAt(i, new THREE.Color(["#1f4a6e", "#24557a", "#3a6a8a", "#ff9a6a"][i % 13 === 0 ? 3 : i % 3]));
  root.add(fish);

  const crabs = Array.from({ length: hi ? 6 : 3 }, (_, i) => {
    const g = new THREE.Group();
    const m = model("crab");
    if (m) {
      g.add(m);
      mergeInto(g);
      root.add(g);
      return { g, a: rnd(i * 11) * TAU, dir: 1, wait: rnd(i) * 3, k: 0.94 };
    }
    put(g, ball(0.09, "#ff6b57", 10), 0, 0.07, 0).scale.set(1.3, 0.6, 1);
    for (const s of [-1, 1]) {
      put(g, ball(0.035, "#ff6b57", 6), s * 0.13, 0.08, 0.06);
      put(g, ball(0.018, "#2b2340", 6), s * 0.035, 0.13, 0.06);
      for (const k of [-0.04, 0, 0.04]) put(g, cone(0.012, 0.09, "#e0503e", 3), s * 0.1, 0.04, k, 0, 0, s * 1.1);
    }
    mergeInto(g);
    root.add(g);
    return { g, a: rnd(i * 11) * TAU, dir: 1, wait: rnd(i) * 3, k: 0.94 };
  });

  const gullMat = toon("#ffffff");
  const gulls = Array.from({ length: hi ? 5 : 3 }, (_, i) => {
    const seed = { r: 9 + rnd(i * 4) * 10, h: 7 + rnd(i * 2) * 4, v: 0.12 + rnd(i * 6) * 0.08, ph: rnd(i) * TAU };
    const m = model("gull");
    const wl = m?.getObjectByName("wing_l"), wr = m?.getObjectByName("wing_r");
    if (m && wl && wr) {
      root.add(m);
      return { g: m, wings: [wl, wr], ...seed };
    }
    const g = new THREE.Group();
    put(g, ball(0.12, gullMat, 8), 0, 0, 0).scale.set(0.7, 0.6, 1.6);
    put(g, cone(0.04, 0.12, "#ffb347", 4), 0, 0, 0.24, Math.PI / 2);
    const wings = [-1, 1].map((s) => {
      const w = put(g, new THREE.Group(), s * 0.06, 0.03, 0);
      put(w, mesh(new THREE.BoxGeometry(0.5, 0.02, 0.16), gullMat), s * 0.25, 0, 0);
      put(w, mesh(new THREE.BoxGeometry(0.14, 0.022, 0.12), toon("#4a4a5a")), s * 0.47, 0, -0.01);
      return w;
    });
    root.add(g);
    return { g, wings, r: 9 + rnd(i * 4) * 10, h: 7 + rnd(i * 2) * 4, v: 0.12 + rnd(i * 6) * 0.08, ph: rnd(i) * TAU };
  });

  const butterflies = Array.from({ length: hi ? 7 : 3 }, (_, i) => {
    const g = new THREE.Group();
    const c = ["#ffd166", "#ff9ecf", "#9fd8ff", "#ffffff"][i % 4];
    const wm = quiet(new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
    const wings = [-1, 1].map((s) => {
      const w = put(g, new THREE.Group());
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.07, 8), wm);
      m.rotation.x = -Math.PI / 2;
      m.position.x = s * 0.06;
      m.scale.set(1, 1.3, 1);
      w.add(m);
      return w;
    });
    root.add(g);
    return { g, wings, ph: rnd(i * 9) * 50, base: new THREE.Vector3() };
  });

  // fireflies: one Points cloud, animated entirely in the shader
  const FF = hi ? 140 : 60;
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(FF * 3), 3));
  ffGeo.setAttribute("seed", new THREE.Float32BufferAttribute(Float32Array.from({ length: FF }, (_, i) => rnd(i * 13) * 100), 1));
  const ffMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { time: wind, night: { value: 0 }, scale: { value: 300 } },
    vertexShader: /* glsl */ `
      uniform float time, scale; attribute float seed; varying float vA;
      void main() {
        vec3 p = position + vec3(sin(time * 0.5 + seed) * 0.6, sin(time * 0.9 + seed * 2.0) * 0.25 + 0.15, cos(time * 0.4 + seed * 1.3) * 0.6);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vA = pow(0.5 + 0.5 * sin(time * 2.2 + seed * 7.0), 3.0);
        // perspective: shrink with distance; orthographic (iso view): a fixed size
        gl_PointSize = projectionMatrix[3][3] > 0.5 ? scale * 0.03 : scale * 0.2 / max(-mv.z, 0.5);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float night; varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = 1.0 - smoothstep(0.0, 0.5, d);
        gl_FragColor = vec4(vec3(1.0, 0.93, 0.5) * 2.2, a * vA * night);
      }`,
  });
  const fireflies = new THREE.Points(ffGeo, ffMat);
  fireflies.frustumCulled = false;
  root.add(fireflies);

  // footstep puffs (a small pool, recycled)
  const puffMat = quiet(new THREE.MeshBasicMaterial({ color: "#fff4dc", transparent: true, opacity: 0.8, depthWrite: false }));
  const puffs = Array.from({ length: 24 }, () => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), puffMat.clone());
    m.material.userData = puffMat.userData;
    m.visible = false;
    root.add(m);
    return { m, t: 1, vx: 0, vz: 0 };
  });
  let puffI = 0;

  function fit(w, d) {
    [W, D] = [w, d];
    const isl = beach.island();
    Object.assign(M, { cx: isl.cx, cz: isl.cz - isl.rz * 0.14, rx: isl.rx * 0.9, rz: isl.rz * 0.76 });
    buildMeadow();
    // fireflies hover over the meadow and around the garden
    const p = ffGeo.attributes.position;
    for (let i = 0, n = 0; i < 4000 && n < FF; i++) {
      const x = M.cx + (rnd(i * 3 + 1) - 0.5) * M.rx * 2, z = M.cz + (rnd(i * 7 + 2) - 0.5) * M.rz * 2;
      if (meadowAt(x, z) > 0.02 && !inLot(x, z, 0.3)) p.setXYZ(n++, x, 0.3 + rnd(i) * 1.2, z);
    }
    p.needsUpdate = true;
  }

  // ---------- per-layout dressing ----------
  function decorate(rects, items) {
    if (deco) root.remove(deco), deco.traverse((o) => o.geometry?.dispose());
    for (const m of [grass, flowers]) if (m) root.remove(m), m.dispose();
    deco = put(root, new THREE.Group());
    const solids = [];
    const blocked = (x, z, m) => rects.some((r) => x > r.minX - m && x < r.maxX + m && z > r.minZ - m && z < r.maxZ + m);

    // stepping stones: front door → down the beach → the dock's walkway
    const path = [], stones = put(deco, new THREE.Group());
    const door = items.find((it) => it.type === "double_door" && it.z === D - 1 && (it.rot & 3) === 2);
    const dock = items.find((it) => it.type === "dock");
    if (door) {
      const dx = door.x + 1, pts = [[dx, D + 0.2], [dx, D + 1.8]];
      if (dock) {
        const r = rects.find((q) => q.item === dock);
        if (r) pts.push([(r.minX + r.maxX) / 2, Math.min(r.minZ, r.maxZ) + 0.2]);
      } else pts.push([dx, D + 4]);
      for (let s = 0; s < pts.length - 1; s++) {
        const [ax, az] = pts[s], [bx, bz] = pts[s + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 0.62));
        for (let i = 0; i < n; i++) {
          const k = i / n, x = ax + (bx - ax) * k + (rnd(i + s * 9) - 0.5) * 0.18, z = az + (bz - az) * k;
          path.push([x, z]);
          const st = model("stones", { part: `stone${(i + s) % 3}` }) || mesh(new THREE.CylinderGeometry(0.24 + rnd(i * 3 + s) * 0.06, 0.27, 0.05, 9), stoneMat);
          put(stones, st, x, has("stones") ? -0.01 : 0.012, z, 0, rnd(i + s) * 3, 0);
          st.scale.z *= 0.8 + rnd(i * 5 + s) * 0.3;
          st.traverse((o) => (o.castShadow = false));
        }
      }
    }
    mergeInto(stones); // one draw for the whole path
    const nearPath = (x, z, m) => path.some(([px, pz]) => Math.hypot(x - px, z - pz) < m);

    // bushes: hug the outside of the office walls (with gaps), plus clumps out in the meadow
    const bushSpots = [];
    const along = (fixed, from, to, axis) => {
      for (let v = from; v < to; v += 1.15 + rnd(v * 7 + fixed) * 0.9) {
        if (rnd(v * 13 + fixed * 3) < 0.22) continue;
        bushSpots.push(axis === "x" ? [v, fixed, 0.75 + rnd(v) * 0.35] : [fixed, v, 0.75 + rnd(v) * 0.35]);
      }
    };
    along(-0.15, 0.5, W - 0.5, "x");
    along(-0.15, 0.8, D - 0.5, "z");
    along(W + 0.15, 0.8, D - 0.5, "z");
    along(D + 0.15, 0.5, W - 0.5, "x");
    for (let i = 0, n = 0; i < 400 && n < (hi ? 16 : 8); i++) {
      const x = M.cx + (rnd(i * 17 + 5) - 0.5) * M.rx * 1.9, z = M.cz + (rnd(i * 23 + 1) - 0.5) * M.rz * 1.9;
      if (meadowAt(x, z) > 0.12 && !inLot(x, z, 1.6)) bushSpots.push([x, z, 0.9 + rnd(i) * 0.6]), n++;
    }
    const tones = [["#2f7a45", "#8fdc6e"], ["#3b8a3f", "#b4e46a"], ["#2a6e52", "#7fd49a"], ["#4a8a2f", "#c9e070"]];
    const geos = [];
    const bushGroup = put(deco, new THREE.Group());
    bushSpots.forEach(([x, z, s], i) => {
      if (blocked(x, z, 0.45 * s) || nearPath(x, z, 0.9) || (meadowAt(x, z) < 0 && !inLot(x, z, 0.4))) return;
      const [lo, hi2] = tones[i % tones.length], seed = x * 3.1 + z * 1.7;
      const bm = model(["bush_a", "bush_a", "bush_b", "bush_c"][Math.floor(rnd(seed) * 4)]);
      if (bm) {
        put(bushGroup, bm, x, 0, z, 0, rnd(seed * 3) * TAU, 0).scale.setScalar(s);
        solids.push({ minX: x - 0.32 * s, maxX: x + 0.32 * s, minZ: z - 0.32 * s, maxZ: z + 0.32 * s });
        return;
      }
      const n = 2 + ((rnd(seed) * 3) | 0);
      for (let k = 0; k < n; k++) {
        const a = rnd(seed + k) * TAU, o = k ? 0.22 * s : 0;
        geos.push(placed(blobGeo((0.38 - k * 0.04) * s, seed + k * 4.1, { lo, hi: hi2, detail: 2 }), x + Math.cos(a) * o, (0.3 - k * 0.03) * s, z + Math.sin(a) * o));
      }
      solids.push({ minX: x - 0.32 * s, maxX: x + 0.32 * s, minZ: z - 0.32 * s, maxZ: z + 0.32 * s });
    });
    mergeInto(bushGroup); // all the hedge in a handful of draws
    if (geos.length) {
      const b = put(deco, mesh(mergeGeometries(geos), toonVC()));
      b.castShadow = true;
      geos.forEach((g) => g.dispose());
    }

    // grass tufts + flowers, thinning out toward the meadow's edge
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3(), c = new THREE.Color();
    // density per square metre of meadow, so a bigger island isn't a balder one
    // a soft lawn like the reference: mostly smooth ground, small scattered tufts, lots of tiny flowers
    const area = Math.PI * M.rx * M.rz - W * D, N = hi ? Math.min(9000, Math.round(area * 11)) : 0, F = hi ? Math.min(1800, Math.round(area * 2.2)) : 260;
    if (N) {
      grass = new THREE.InstancedMesh(TUFT, grassMat, N);
      let n = 0;
      for (let i = 0; i < N * 3 && n < N; i++) {
        const x = M.cx + (Math.random() - 0.5) * M.rx * 2.2, z = M.cz + (Math.random() - 0.5) * M.rz * 2.2;
        const f = meadowAt(x, z);
        if (f < 0.01 || Math.random() > f * 6 || inLot(x, z, 0.05) || nearPath(x, z, 0.34) || blocked(x, z, -0.05)) continue;
        const s = 0.3 + Math.random() * 0.32; // ankle-high at most: the lawn must never hide paths, props or legs
        m4.compose(ps.set(x, -0.004, z), q, sc.set(Math.random() < 0.5 ? -s : s, s * (0.8 + Math.random() * 0.5), s));
        grass.setMatrixAt(n, m4);
        grass.setColorAt(n++, c.setHSL(0.25 + Math.random() * 0.06, 0.55, 0.42 + Math.random() * 0.16));
      }
      grass.count = n;
      grass.receiveShadow = true;
      root.add(grass);
    }
    flowers = new THREE.InstancedMesh(FLOWER, flowerMat, F);
    const petal = ["#ffffff", "#ffffff", "#fff6fa", "#ffffff", "#ffd6e6", "#fff1b8"]; // mostly tiny white flowers, as in the reference
    let fn = 0;
    for (let i = 0; i < F * 6 && fn < F; i++) {
      // flowers come in little drifts, like they seeded themselves
      const cx = M.cx + (rnd((i >> 3) * 7.1) - 0.5) * M.rx * 2, cz = M.cz + (rnd((i >> 3) * 3.3 + 1) - 0.5) * M.rz * 2;
      const x = cx + (Math.random() - 0.5) * 1.8, z = cz + (Math.random() - 0.5) * 1.8;
      if (meadowAt(x, z) < 0.04 || inLot(x, z, 0.05) || nearPath(x, z, 0.4) || blocked(x, z, 0)) continue;
      const s = 0.55 + Math.random() * 0.4;
      m4.compose(ps.set(x, -0.004, z), q.setFromAxisAngle(sc.set(0, 1, 0), Math.random() * TAU), sc.setScalar(s));
      flowers.setMatrixAt(fn, m4);
      flowers.setColorAt(fn++, c.set(petal[(i >> 3) % petal.length]));
    }
    flowers.count = fn;
    root.add(flowers);
    return solids;
  }

  const tmpM = new THREE.Matrix4(), tq = new THREE.Quaternion(), tv = new THREE.Vector3(), ts = new THREE.Vector3(1, 1, 1), up = new THREE.Vector3(0, 1, 0);
  function tick(dt, t, night, people = []) {
    wind.value = t;
    for (let i = 0; i < 4; i++) {
      const p = people[i];
      if (p) walkers.value[i].copy(p);
      else walkers.value[i].set(1e4, 0, 1e4);
    }
    const isl = beach.island();
    const at = (a, k) => {
      const s = shore(a) * k;
      return [isl.cx + Math.cos(a) * isl.rx * s, isl.cz + Math.sin(a) * isl.rz * s];
    };

    fishData.forEach((f, i) => {
      f.a += f.v * dt * (1 + Math.sin(t * 0.7 + f.ph) * 0.4);
      const k = f.k + Math.sin(t * 0.3 + f.ph) * 0.05;
      const [x, z] = at(f.a, k), [x2, z2] = at(f.a + Math.sign(f.v) * 0.01, k);
      tq.setFromAxisAngle(up, Math.atan2(x2 - x, z2 - z) + Math.sin(t * 9 + f.ph) * 0.25);
      fish.setMatrixAt(i, tmpM.compose(tv.set(x, -0.62, z), tq, ts));
    });
    fish.instanceMatrix.needsUpdate = true;

    for (const c of crabs) {
      if ((c.wait -= dt) > 0) continue;
      if (c.wait < -2.5 - rnd(c.a * 10) * 3) (c.wait = 1 + Math.random() * 3), (c.dir = Math.random() < 0.5 ? -1 : 1);
      c.a += c.dir * dt * 0.025;
      const [x, z] = at(c.a, c.k), [x2, z2] = at(c.a + 0.01, c.k);
      c.g.position.set(x, Math.abs(Math.sin(t * 22)) * 0.012, z);
      c.g.rotation.y = Math.atan2(x2 - x, z2 - z) + Math.PI / 2; // crabs walk sideways
    }

    const day = 1 - THREE.MathUtils.smoothstep(night, 0.4, 0.8);
    for (const g of gulls) {
      g.g.visible = day > 0.05;
      const a = t * g.v + g.ph;
      g.g.position.set(isl.cx + Math.cos(a) * g.r, g.h + Math.sin(t * 0.6 + g.ph) * 0.5, isl.cz + Math.sin(a) * g.r * 0.8);
      g.g.rotation.set(0, -a + (g.v > 0 ? Math.PI : 0), Math.sin(t * 0.5 + g.ph) * 0.25);
      const flap = Math.sin(t * 7 + g.ph) * 0.5 * (0.5 + 0.5 * Math.sin(t * 0.4 + g.ph));
      g.wings[0].rotation.z = -flap;
      g.wings[1].rotation.z = flap;
    }

    butterflies.forEach((b, i) => {
      b.g.visible = day > 0.3;
      const u = t * 0.12 + b.ph;
      const x = M.cx + Math.sin(u * 1.3 + i) * M.rx * 0.75, z = M.cz + Math.cos(u * 0.9 + i * 2) * M.rz * 0.75;
      b.g.position.set(x, 0.55 + Math.sin(t * 2.3 + i) * 0.25, z);
      b.g.rotation.y = u * 4 + i;
      const flap = Math.sin(t * 18 + i) * 1.1;
      b.wings[0].rotation.z = flap;
      b.wings[1].rotation.z = -flap;
    });

    ffMat.uniforms.night.value = THREE.MathUtils.smoothstep(night, 0.5, 0.9);

    for (const p of puffs) {
      if (!p.m.visible) continue;
      p.t += dt * 2.2;
      p.m.position.x += p.vx * dt;
      p.m.position.z += p.vz * dt;
      p.m.position.y = 0.05 + p.t * 0.12;
      p.m.scale.setScalar(0.6 + p.t * 1.6);
      p.m.material.opacity = 0.75 * (1 - p.t);
      if (p.t >= 1) p.m.visible = false;
    }
  }

  function puff(x, z, n = 2) {
    for (let i = 0; i < n; i++) {
      const p = puffs[puffI++ % puffs.length];
      p.t = 0;
      p.vx = (Math.random() - 0.5) * 0.8;
      p.vz = (Math.random() - 0.5) * 0.8;
      p.m.position.set(x + (Math.random() - 0.5) * 0.12, 0.05, z + (Math.random() - 0.5) * 0.12);
      p.m.visible = true;
    }
  }

  return { fit, decorate, tick, puff, meadowAt, aoSkip: [fireflies, ...puffs.map((p) => p.m)] };
}
