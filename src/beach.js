// Sand island in a toon ocean: animated waves, shore foam, swaying seaweed, lily pads, rocks, coral, shells.
// fit(w, d) sizes the island around the lot; tick(t) animates; keepOnIsland(p) stops walking into the sea.
import * as THREE from "three";
import { ball, cone, cyl, mesh, put, rnd, shade, toon } from "./kit.js";

const SAND = "#f6dfaa", WET = "#e2c48a";
const quiet = (m) => ((m.userData = { outlineParameters: { visible: false } }), m);
// wobbly shoreline: radius multiplier by angle (same formula in the water shader)
const shore = (a) => 1 + 0.04 * Math.sin(3 * a) + 0.03 * Math.sin(7 * a + 1);

// shared by the shader (vertex waves) and boats bobbing on top
export const waveY = (x, z, t) => -0.32 + Math.sin(x * 0.35 + t * 1.2) * 0.07 + Math.sin(z * 0.28 - t * 0.9) * 0.07;

const waterMat = new THREE.ShaderMaterial({
  fog: true,
  transparent: true,
  uniforms: THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      time: { value: 0 },
      center: { value: new THREE.Vector2() },
      radii: { value: new THREE.Vector2(20, 20) },
      deep: { value: new THREE.Color("#1f7fc4") },
      mid: { value: new THREE.Color("#35a6dc") },
      shallow: { value: new THREE.Color("#6fdcd6") },
      horizon: { value: new THREE.Color("#bfe9f7") },
      foam: { value: new THREE.Color("#ffffff") },
    },
  ]),
  vertexShader: /* glsl */ `
    uniform float time;
    varying vec3 vWorld;
    varying float vWave;
    #include <fog_pars_vertex>
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      float w = sin(wp.x * 0.35 + time * 1.2) * 0.07 + sin(wp.z * 0.28 - time * 0.9) * 0.07;
      wp.y += w;
      vWave = w / 0.14;
      vWorld = wp.xyz;
      vec4 mvPosition = viewMatrix * wp;
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`,
  fragmentShader: /* glsl */ `
    uniform float time;
    uniform vec2 center, radii;
    uniform vec3 deep, mid, shallow, horizon, foam;
    varying vec3 vWorld;
    varying float vWave;
    #include <fog_pars_fragment>
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
    }
    float fbm(vec2 p) { return noise(p) * 0.6 + noise(p * 2.13 + 7.1) * 0.3 + noise(p * 4.7 - 3.3) * 0.1; }
    void main() {
      vec2 q = (vWorld.xz - center) / radii;
      float a = atan(q.y, q.x);
      float d = (length(q) - (1.0 + 0.04 * sin(3.0 * a) + 0.03 * sin(7.0 * a + 1.0))) * min(radii.x, radii.y);
      float n = fbm(vWorld.xz * 0.35 + vec2(time * 0.05, -time * 0.04));

      // depth bands with soft toon edges, wobbled by noise so they don't look like rings
      float dd = d + (n - 0.5) * 2.5;
      vec3 col = mix(shallow, mid, smoothstep(2.4, 3.0, dd));
      col = mix(col, deep, smoothstep(9.0, 10.5, dd));
      // gentle crest highlight from the vertex waves
      col *= 0.96 + 0.08 * vWave;

      // caustic web in the shallows
      float c1 = fbm(vWorld.xz * 0.9 + vec2(time * 0.25, time * 0.1));
      float c2 = fbm(vWorld.xz * 0.9 - vec2(time * 0.18, -time * 0.22) + 4.0);
      float web = 1.0 - smoothstep(0.0, 0.06, abs(c1 - c2));
      col = mix(col, foam, web * 0.35 * (1.0 - smoothstep(1.0, 7.0, d)));

      // broken wave lines rolling toward the shore
      float band = fract(d * 0.15 + time * 0.2 + sin(a * 5.0) * 0.15);
      float dash = step(0.45, noise(vec2(a * 18.0, floor(d * 0.15 + time * 0.2) * 3.1)));
      if (d > 2.5 && d < 18.0 && band < 0.035 * (1.0 - d / 18.0) + 0.01 && dash > 0.5) col = mix(col, foam, 0.7);

      // shore foam laps in and out, with a lace line trailing behind it
      float edge = 0.45 + 0.35 * sin(time * 0.9) + (noise(vec2(a * 30.0, time * 0.4)) - 0.5) * 0.5;
      float lace = abs(d - edge - 0.55 - 0.25 * noise(vec2(a * 50.0, time)));
      float alpha = mix(0.55, 0.97, smoothstep(0.0, 7.0, d));
      if (d < edge) { col = foam; alpha = 0.95; }
      else if (lace < 0.07) { col = mix(col, foam, 0.8); alpha = max(alpha, 0.85); }

      // sun glints: sparse, twinkling
      float g = noise(vWorld.xz * 1.6 + vec2(time * 0.6, time * 0.3)) * noise(vWorld.xz * 2.3 - time * 0.4);
      if (d > 3.0 && g > 0.55) col = mix(col, foam, 0.85);

      // fresnel: water toward the horizon picks up the sky
      vec3 V = normalize(cameraPosition - vWorld);
      col = mix(col, horizon, pow(1.0 - clamp(V.y, 0.0, 1.0), 4.0) * 0.7);

      gl_FragColor = vec4(col, alpha);
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`,
});
quiet(waterMat);

function islandGeo(rTop, rBot, h) {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, 96, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), k = shore(Math.atan2(z, x));
    p.setXYZ(i, x * k, p.getY(i), z * k);
  }
  g.computeVertexNormals();
  return g;
}

const SEAWEED = ["#3fae7a", "#5cc98a", "#2f9a6c"];
const CORAL = ["#ff8a7a", "#ff9ecf", "#ffb366"];

export function createBeach(scene) {
  const root = new THREE.Group();
  scene.add(root);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(420, 420, 140, 140), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.32;
  water.frustumCulled = false;
  root.add(water);

  // sea floor under the see-through shallows
  const bed = new THREE.Mesh(new THREE.CircleGeometry(1, 64), quiet(toon("#8fd3c0").clone()));
  bed.rotation.x = -Math.PI / 2;
  root.add(bed);
  const sand = mesh(islandGeo(1, 1.12, 1), quiet(toon(SAND).clone()), false);
  const wet = mesh(islandGeo(1.02, 1.2, 1), quiet(toon(WET).clone()), false);
  root.add(sand, wet);

  let deco = new THREE.Group(), sway = [];
  const isl = { cx: 0, cz: 0, rx: 1, rz: 1 };

  // a point on the ellipse at angle a, k × radius (k > 1 is out at sea)
  const at = (a, k) => {
    const s = shore(a) * k;
    return [isl.cx + Math.cos(a) * isl.rx * s, isl.cz + Math.sin(a) * isl.rz * s];
  };

  function seaweed(x, z, i) {
    const g = put(deco, new THREE.Group(), x, -0.45, z);
    const n = 3 + ((rnd(i) * 3) | 0);
    for (let k = 0; k < n; k++) {
      const blade = put(g, new THREE.Group(), (rnd(i + k) - 0.5) * 0.5, 0, (rnd(i + k + 9) - 0.5) * 0.5);
      const h = 0.6 + rnd(i * 3 + k) * 0.6;
      put(blade, cone(0.07, h, SEAWEED[(i + k) % 3], 6), 0, h / 2, 0).scale.z = 0.4;
      blade.userData.ph = rnd(i * 7 + k) * 6;
      sway.push(blade);
    }
  }
  function lily(x, z, i) {
    const g = put(deco, new THREE.Group(), x, -0.2, z);
    const pad = put(g, mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.03, 20, 1, false, 0.4, Math.PI * 1.8), "#6cc070"), 0, 0, 0);
    pad.rotation.y = rnd(i) * 6;
    if (rnd(i + 3) > 0.45) {
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        put(g, ball(0.08, "#ffb3d1", 8), Math.cos(a) * 0.08, 0.07, Math.sin(a) * 0.08).scale.set(1, 0.6, 1.6);
      }
      put(g, ball(0.05, "#ffd166", 8), 0, 0.1, 0);
    }
    g.userData.ph = rnd(i) * 6;
    g.userData.bob = true;
    sway.push(g);
  }
  function rock(x, z, i, y = -0.35) {
    const r = 0.35 + rnd(i) * 0.6;
    const m = put(deco, mesh(new THREE.DodecahedronGeometry(r, 0), shade("#a9a3b8", (rnd(i + 1) - 0.5) * 0.2)), x, y, z, rnd(i) * 3, rnd(i + 2) * 3, 0);
    m.scale.y = 0.7;
  }
  function coral(x, z, i) {
    const g = put(deco, new THREE.Group(), x, -0.5, z);
    const c = CORAL[i % 3];
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + rnd(i);
      put(g, cyl(0.05, 0.07, 0.6, c, 8), Math.cos(a) * 0.12, 0.3, Math.sin(a) * 0.12, Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4);
      put(g, ball(0.08, c, 10), Math.cos(a) * 0.24, 0.58, Math.sin(a) * 0.24);
    }
  }
  function starfish(x, z, i) {
    const s = new THREE.Shape();
    for (let k = 0; k <= 10; k++) {
      const a = (k / 10) * Math.PI * 2, r = k % 2 ? 0.08 : 0.2;
      s[k ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
    }
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 });
    put(deco, mesh(geo, i % 2 ? "#ff8a7a" : "#ffb366"), x, 0.0, z, -Math.PI / 2, 0, rnd(i) * 6);
  }
  function shell(x, z, i) {
    const m = put(deco, ball(0.1, i % 2 ? "#fff0e0" : "#ffd6e0", 10), x, -0.01, z, 0, rnd(i) * 6, 0);
    m.scale.set(1, 0.45, 0.8);
  }

  function fit(w, d) {
    Object.assign(isl, { cx: w / 2, cz: d / 2 + 2, rx: w / 2 + 8, rz: d / 2 + 9 });
    sand.scale.set(isl.rx, 1, isl.rz);
    sand.position.set(isl.cx, -0.51, isl.cz); // top at y = -0.01: flush with the floor, so nothing outside floats
    wet.scale.set(isl.rx, 1, isl.rz);
    wet.position.set(isl.cx, -0.61, isl.cz);
    bed.scale.setScalar(Math.max(isl.rx, isl.rz) * 2.4);
    bed.position.set(isl.cx, -1.15, isl.cz);
    water.position.x = isl.cx;
    water.position.z = isl.cz;
    waterMat.uniforms.center.value.set(isl.cx, isl.cz);
    waterMat.uniforms.radii.value.set(isl.rx, isl.rz);

    root.remove(deco);
    deco.traverse((o) => o.geometry?.dispose());
    deco = put(root, new THREE.Group());
    sway = [];
    for (let i = 0; i < 46; i++) {
      const a = rnd(i * 13) * Math.PI * 2;
      const [x, z] = at(a, 1.06 + rnd(i * 5) * 0.22);
      [seaweed, lily, seaweed, coral, lily][i % 5](x, z, i);
    }
    for (let i = 0; i < 16; i++) {
      const [x, z] = at(rnd(i * 31) * Math.PI * 2, 1.0 + rnd(i * 17) * 0.1);
      rock(x, z, i);
    }
    for (let i = 0; i < 14; i++) {
      const [x, z] = at(rnd(i * 41 + 5) * Math.PI * 2, 0.9 + rnd(i * 3) * 0.06);
      (i % 2 ? starfish : shell)(x, z, i);
    }
  }

  return {
    fit,
    tick(t) {
      waterMat.uniforms.time.value = t;
      for (const s of sway) {
        if (s.userData.bob) s.position.y = -0.2 + Math.sin(t * 1.2 + s.userData.ph) * 0.05;
        else s.rotation.z = Math.sin(t * 1.4 + s.userData.ph) * 0.25;
      }
    },
    // keep a boat at sea: off the beach, but not past the horizon
    keepInSea(p) {
      const dx = (p.x - isl.cx) / isl.rx, dz = (p.z - isl.cz) / isl.rz, r = Math.hypot(dx, dz) || 1;
      const k = Math.min(2.3, Math.max(1.1, r)) / r;
      p.x = isl.cx + dx * k * isl.rx;
      p.z = isl.cz + dz * k * isl.rz;
      return p;
    },
    // pull a point back onto dry sand
    // piers: walkable rects that stick out over the water (docks)
    keepOnIsland(p, piers = []) {
      // follow the real wavy shoreline so you can walk right up to the foam
      const dx = (p.x - isl.cx) / isl.rx, dz = (p.z - isl.cz) / isl.rz, r = Math.hypot(dx, dz), max = shore(Math.atan2(dz, dx)) * 0.99;
      if (r <= max) return p;
      let bx = isl.cx + (dx / r) * max * isl.rx, bz = isl.cz + (dz / r) * max * isl.rz, best = Math.hypot(p.x - bx, p.z - bz);
      for (const b of piers) {
        const x = Math.min(b.maxX, Math.max(b.minX, p.x)), z = Math.min(b.maxZ, Math.max(b.minZ, p.z)), dist = Math.hypot(p.x - x, p.z - z);
        if (dist < best) (best = dist), (bx = x), (bz = z);
      }
      p.x = bx;
      p.z = bz;
      return p;
    },
  };
}
