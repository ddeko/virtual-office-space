// Sand island in a toon ocean: animated waves, shore foam, swaying seaweed, lily pads, rocks, coral, shells.
// fit(w, d) sizes the island around the lot; tick(t) animates; keepOnIsland(p) stops walking into the sea.
import * as THREE from "three";
import { ball, cone, cyl, mesh, put, rnd, shade, toon } from "./kit.js";
import { model } from "./models.js";

const SAND = "#f6dfaa", WET = "#e2c48a";
const quiet = (m) => ((m.userData = { outlineParameters: { visible: false } }), m);
// wobbly shoreline: radius multiplier by angle (same formula in the water shader)
export const shore = (a) => 1 + 0.04 * Math.sin(3 * a) + 0.03 * Math.sin(7 * a + 1);

// shared by the shader (vertex waves) and boats bobbing on top
export const waveY = (x, z, t) => -0.32 + Math.sin(x * 0.35 + t * 1.2) * 0.07 + Math.sin(z * 0.28 - t * 0.9) * 0.07;

// shared GLSL: value noise, fbm, and signed distance to the wobbly shoreline (metres, + is out at sea)
const NOISE = /* glsl */ `
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
    }
    float fbm(vec2 p) { return noise(p) * 0.6 + noise(p * 2.13 + 7.1) * 0.3 + noise(p * 4.7 - 3.3) * 0.1; }
    float shoreDist(vec2 xz, vec2 center, vec2 radii, out float ang) {
      vec2 q = (xz - center) / radii;
      ang = atan(q.y, q.x);
      return (length(q) - (1.0 + 0.04 * sin(3.0 * ang) + 0.03 * sin(7.0 * ang + 1.0))) * min(radii.x, radii.y);
    }
    // bright cell-edge web: the classic stylised caustic
    float web(vec2 p, float t) {
      float c1 = fbm(p + vec2(t * 0.25, t * 0.1));
      float c2 = fbm(p - vec2(t * 0.18, -t * 0.22) + 4.0);
      return 1.0 - smoothstep(0.0, 0.07, abs(c1 - c2));
    }`;

// Clear tropical water, after the reference video: you see straight through the turquoise shallows to the
// sand, the colour deepens to teal-blue further out, a thick white foam band laps the beach with a lace
// line behind it, and sparkles twinkle on the surface.
const waterMat = new THREE.ShaderMaterial({
  fog: true,
  transparent: true,
  uniforms: THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      time: { value: 0 },
      center: { value: new THREE.Vector2() },
      radii: { value: new THREE.Vector2(20, 20) },
      deep: { value: new THREE.Color("#1b8fc0") },
      mid: { value: new THREE.Color("#2cc0d0") },
      shallow: { value: new THREE.Color("#7fe6d8") },
      horizon: { value: new THREE.Color("#bfe9f7") },
      foam: { value: new THREE.Color("#ffffff") },
      sparkle: { value: 1 },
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
    uniform float time, sparkle;
    uniform vec2 center, radii;
    uniform vec3 deep, mid, shallow, horizon, foam;
    varying vec3 vWorld;
    varying float vWave;
    #include <fog_pars_fragment>
    ${NOISE}
    void main() {
      float a;
      float d = shoreDist(vWorld.xz, center, radii, a);
      float n = fbm(vWorld.xz * 0.3 + vec2(time * 0.04, -time * 0.03));

      // depth colour: turquoise, teal, then blue, wobbled so it doesn't read as rings
      float dd = d + (n - 0.5) * 3.0;
      vec3 col = mix(shallow, mid, smoothstep(1.0, 7.0, dd));
      col = mix(col, deep, smoothstep(9.0, 20.0, dd));
      col *= 0.97 + 0.06 * vWave;
      // very clear near the beach (the sand and its caustics show through), opaque far out
      // even the shallows carry a strong turquoise tint (the reference never looks washed out)
      float alpha = mix(0.5, 0.92, smoothstep(0.2, 14.0, d));

      // soft rippling light on the surface itself
      float w = web(vWorld.xz * 0.55, time * 0.8);
      col = mix(col, foam, w * 0.16 * (1.0 - smoothstep(3.0, 22.0, d)));

      // sun glitter comes in drifting patches, dense inside them and rare outside (as in the reference)
      vec2 sp = vWorld.xz * 2.6;
      float glitter = smoothstep(0.5, 0.78, noise(vWorld.xz * 0.07 + vec2(time * 0.03, -time * 0.02)));
      float h = hash(floor(sp) + floor(time * 1.7 + hash(floor(sp)) * 7.0));
      float spark = step(mix(0.996, 0.9, glitter), h) * (1.0 - smoothstep(0.05, 0.26, length(fract(sp) - 0.5)));
      spark *= sparkle * smoothstep(1.2, 3.0, d);
      col = mix(col, foam, spark);
      alpha = max(alpha, spark * 0.95);

      // shore foam: a thick white band lapping in and out, a lace line behind it, a fainter line further out
      // shore: a thin bright foam line where the water meets the sand, lapping in and out, with a
      // broken second line just behind it (the reference has lines, not a thick band)
      float lap = 0.25 + 0.22 * sin(time * 0.9 + a * 2.0) + (noise(vec2(a * 26.0, time * 0.35)) - 0.5) * 0.3;
      float edge = abs(d - lap);
      float lace = abs(d - lap - 0.55 - 0.2 * noise(vec2(a * 44.0, time * 0.8)));
      float dash = step(0.38, noise(vec2(a * 34.0, floor(time * 0.6))));
      if (d < lap - 0.14) { col = mix(col, foam, 0.35); alpha = max(alpha, 0.5); }
      else if (edge < 0.14) { col = foam; alpha = 0.97; }
      else if (lace < 0.05 && dash > 0.5) { col = mix(col, foam, 0.75); alpha = max(alpha, 0.75); }

      // fresnel: toward the horizon the water picks up the sky
      vec3 V = normalize(cameraPosition - vWorld);
      col = mix(col, horizon, pow(1.0 - clamp(V.y, 0.0, 1.0), 4.0) * 0.65);

      gl_FragColor = vec4(col, alpha);
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`,
});
quiet(waterMat);

// Sea floor + the island's underwater slope: sand fading to teal with depth, animated caustics where it's
// under water. Lit by one colour the sky hands over (setLight): it only has to read as sunny or moonlit.
const bedMat = new THREE.ShaderMaterial({
  fog: true,
  uniforms: THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      time: { value: 0 },
      center: { value: new THREE.Vector2() },
      radii: { value: new THREE.Vector2(20, 20) },
      sandCol: { value: new THREE.Color("#ecd29a") },
      deepCol: { value: new THREE.Color("#3a9fa6") },
      light: { value: new THREE.Color(1, 1, 1) },
      causticCol: { value: new THREE.Color("#ffffff") },
    },
  ]),
  vertexShader: /* glsl */ `
    varying vec3 vWorld;
    varying vec3 vN;
    #include <fog_pars_vertex>
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorld = wp.xyz;
      vN = normalize(mat3(modelMatrix) * normal);
      vec4 mvPosition = viewMatrix * wp;
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`,
  fragmentShader: /* glsl */ `
    uniform float time;
    uniform vec2 center, radii;
    uniform vec3 sandCol, deepCol, light, causticCol;
    varying vec3 vWorld;
    varying vec3 vN;
    #include <fog_pars_fragment>
    ${NOISE}
    void main() {
      float a;
      float d = shoreDist(vWorld.xz, center, radii, a);
      float n = fbm(vWorld.xz * 0.25);
      vec3 col = mix(sandCol, deepCol, smoothstep(0.5, 16.0, d + (n - 0.5) * 5.0));
      col *= 0.92 + 0.08 * noise(vWorld.xz * vec2(1.6, 0.4)); // faint sand ripples
      col *= 0.78 + 0.22 * max(vN.y, 0.0);
      float under = 1.0 - smoothstep(-0.42, -0.3, vWorld.y);
      // big lazy caustic cells (the network of light lines on the sea floor in the reference) + finer ones
      float c = web(vWorld.xz * 0.42, time * 0.7) * 0.9 + web(vWorld.xz * 1.1 + 9.0, time) * 0.3;
      c *= under * (1.0 - smoothstep(3.0, 24.0, d));
      col = col * light + causticCol * light * c * 0.42;
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`,
});
quiet(bedMat);

// foam rings where rocks and posts break the surface
const ringMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: { time: { value: 0 }, foam: waterMat.uniforms.foam },
  vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform float time; uniform vec3 foam; varying vec2 vUv;
    void main() {
      vec2 q = vUv - 0.5;
      float r = length(q) * 2.0, ang = atan(q.y, q.x);
      float wob = 0.06 * sin(ang * 7.0 + time * 2.0);
      float hug = 1.0 - smoothstep(0.02, 0.07, abs(r - 0.56 - wob)); // thin line hugging the rock
      float pulse = fract(time * 0.45);
      float ring = (1.0 - smoothstep(0.0, 0.04, abs(r - (0.62 + pulse * 0.35)))) * (1.0 - pulse);
      float a = max(hug * 0.95, ring * 0.7);
      if (a < 0.02) discard;
      gl_FragColor = vec4(foam, a);
      #include <colorspace_fragment>
    }`,
});
quiet(ringMat);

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

  // sea floor under the see-through shallows; the island's wet underwater slope shares its caustics
  const bed = new THREE.Mesh(new THREE.CircleGeometry(1, 96), bedMat);
  bed.rotation.x = -Math.PI / 2;
  root.add(bed);
  const sand = mesh(islandGeo(1, 1.12, 1), quiet(toon(SAND).clone()), false);
  const wet = new THREE.Mesh(islandGeo(1.02, 1.35, 1), bedMat);
  root.add(sand, wet);

  // foam rings: around shoreline rocks (built in fit) and posts/boats the layout reports (setPosts)
  const ringGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  let rings = new THREE.Group(), postRings = new THREE.Group();
  root.add(rings, postRings);
  const ring = (parent, x, z, r) => {
    const m = new THREE.Mesh(ringGeo, ringMat);
    m.position.set(x, -0.27, z);
    m.scale.setScalar(r * 2.6);
    m.renderOrder = 3;
    parent.add(m);
  };

  let deco = new THREE.Group(), sway = [];
  const isl = { cx: 0, cz: 0, rx: 1, rz: 1 };

  // a point on the ellipse at angle a, k × radius (k > 1 is out at sea)
  const at = (a, k) => {
    const s = shore(a) * k;
    return [isl.cx + Math.cos(a) * isl.rx * s, isl.cz + Math.sin(a) * isl.rz * s];
  };

  // Blender deco when loaded, the old primitives otherwise
  const fromModel = (name, x, y, z, i, s = 1) => {
    const m = model(name);
    if (!m) return null;
    const g = put(deco, new THREE.Group(), x, y, z, 0, rnd(i * 5) * Math.PI * 2, 0);
    g.add(m);
    g.scale.setScalar(s);
    return g;
  };
  function seaweed(x, z, i) {
    const m = fromModel("seaweed", x, -0.5, z, i, 0.8 + rnd(i) * 0.5);
    if (m) {
      m.userData.ph = rnd(i * 7) * 6;
      sway.push(m);
      return;
    }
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
    const m = fromModel("lily", x, -0.2, z, i, 0.9 + rnd(i) * 0.3);
    if (m) {
      m.userData.ph = rnd(i) * 6;
      m.userData.bob = true;
      sway.push(m);
      return;
    }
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
    if (fromModel(rnd(i + 4) > 0.35 ? "rock_a" : "rock_b", x, y - 0.12, z, i, r / 0.6 * 1.1)) return void ring(rings, x, z, r);
    const m = put(deco, mesh(new THREE.DodecahedronGeometry(r, 0), shade("#a9a3b8", (rnd(i + 1) - 0.5) * 0.2)), x, y, z, rnd(i) * 3, rnd(i + 2) * 3, 0);
    m.scale.y = 0.7;
    ring(rings, x, z, r);
  }
  function coral(x, z, i) {
    if (fromModel("coral", x, -0.55, z, i, 0.8 + rnd(i) * 0.4)) return;
    const g = put(deco, new THREE.Group(), x, -0.5, z);
    const c = CORAL[i % 3];
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + rnd(i);
      put(g, cyl(0.05, 0.07, 0.6, c, 8), Math.cos(a) * 0.12, 0.3, Math.sin(a) * 0.12, Math.sin(a) * 0.4, 0, -Math.cos(a) * 0.4);
      put(g, ball(0.08, c, 10), Math.cos(a) * 0.24, 0.58, Math.sin(a) * 0.24);
    }
  }
  function starfish(x, z, i) {
    const sf = fromModel("starfish", x, 0.0, z, i);
    if (sf) {
      if (i % 2) sf.traverse((o) => o.material && (o.material = toon("#ffb366")));
      return;
    }
    const s = new THREE.Shape();
    for (let k = 0; k <= 10; k++) {
      const a = (k / 10) * Math.PI * 2, r = k % 2 ? 0.08 : 0.2;
      s[k ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
    }
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 });
    put(deco, mesh(geo, i % 2 ? "#ff8a7a" : "#ffb366"), x, 0.0, z, -Math.PI / 2, 0, rnd(i) * 6);
  }
  function shell(x, z, i) {
    if (fromModel("shell", x, -0.01, z, i)) return;
    const m = put(deco, ball(0.1, i % 2 ? "#fff0e0" : "#ffd6e0", 10), x, -0.01, z, 0, rnd(i) * 6, 0);
    m.scale.set(1, 0.45, 0.8);
  }

  function fit(w, d) {
    // a roomy island: ~16 m of garden and beach all round the office, a bit more out front for the dock
    Object.assign(isl, { cx: w / 2, cz: d / 2 + 3, rx: w / 2 + 16, rz: d / 2 + 16 });
    sand.scale.set(isl.rx, 1, isl.rz);
    sand.position.set(isl.cx, -0.51, isl.cz); // top at y = -0.01: flush with the floor, so nothing outside floats
    wet.scale.set(isl.rx, 1, isl.rz);
    wet.position.set(isl.cx, -0.61, isl.cz);
    bed.scale.setScalar(Math.max(isl.rx, isl.rz) * 2.4);
    bed.position.set(isl.cx, -1.1, isl.cz);
    water.position.x = isl.cx;
    water.position.z = isl.cz;
    for (const u of [waterMat.uniforms, bedMat.uniforms]) {
      u.center.value.set(isl.cx, isl.cz);
      u.radii.value.set(isl.rx, isl.rz);
    }

    root.remove(rings);
    rings = put(root, new THREE.Group());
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
    island: () => isl,
    // time of day: [deep, mid, shallow, foam] + the fog/horizon color the far water fades into
    setPalette(sea, horizon) {
      const u = waterMat.uniforms;
      u.deep.value.copy(sea[0]);
      u.mid.value.copy(sea[1]);
      u.shallow.value.copy(sea[2]);
      u.foam.value.copy(sea[3]);
      u.horizon.value.copy(horizon);
    },
    water,
    // light falling on the sea floor (sky colour × intensity), and how much the surface sparkles
    setLight(color, sparkle) {
      bedMat.uniforms.light.value.copy(color);
      waterMat.uniforms.sparkle.value = sparkle;
    },
    // posts and hulls standing in the water get foam rings: [{x, z, r}]
    setPosts(list) {
      root.remove(postRings);
      postRings = put(root, new THREE.Group());
      for (const p of list) ring(postRings, p.x, p.z, p.r);
    },
    tick(t) {
      waterMat.uniforms.time.value = t;
      bedMat.uniforms.time.value = t;
      ringMat.uniforms.time.value = t;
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
