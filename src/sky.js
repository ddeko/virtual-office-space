// Time of day: sky dome (gradient, sun/moon discs, stars), sun ↔ moon light, hemisphere bounce, fog,
// drifting cloud shadows, and a palette other modules read (sea colors, color grade, how "night" it is).
//
// One day = DAY_SECONDS real seconds in auto mode. Presets pin the clock to a time.
import * as THREE from "three";

const quiet = (m) => ((m.userData = { outlineParameters: { visible: false } }), m);
export const DAY_SECONDS = 480;

// keyframes over the 24h clock; everything in between is interpolated
// top/hor: sky gradient · sun: light color · si: light intensity · hs/hg/hi: hemisphere sky/ground/intensity
// sea: deep, mid, shallow, foam · tint/sat: color grade · night: 0 day … 1 night (lamps, windows, fireflies)
const KEYS = [
  { h: 0, top: "#0a0f2e", hor: "#1f2b5e", sun: "#a9bcff", si: 0.75, hs: "#4a5fa8", hg: "#22284a", hi: 0.8, fog: "#1c2752",
    sea: ["#0b2350", "#14396e", "#2a6a8c", "#6f8cc0"], tint: "#c9d4ff", sat: 0.92, night: 1 },
  { h: 4.6, top: "#0d1436", hor: "#2a3468", sun: "#a9bcff", si: 0.7, hs: "#4a5fa8", hg: "#22284a", hi: 0.8, fog: "#25305e",
    sea: ["#0b2350", "#14396e", "#2a6a8c", "#6f8cc0"], tint: "#c9d4ff", sat: 0.92, night: 1 },
  { h: 5.8, top: "#4e64b4", hor: "#ffb08a", sun: "#ffad7a", si: 1.1, hs: "#c6c0ff", hg: "#f0b08c", hi: 1.0, fog: "#e8b39c",
    sea: ["#2a5aa4", "#4b84c4", "#9fcfd2", "#fff1e6"], tint: "#ffe6dc", sat: 1.02, night: 0.55 },
  { h: 7.5, top: "#79caf2", hor: "#d8f2ff", sun: "#fff0d6", si: 2.2, hs: "#e6f7ff", hg: "#f6dcae", hi: 1.3, fog: "#cdeefa",
    sea: ["#0fa3c2", "#16c6cc", "#3fdccf", "#ffffff"], tint: "#fffaf2", sat: 1.08, night: 0 },
  { h: 12, top: "#58bff0", hor: "#bfe9f7", sun: "#fff6e8", si: 2.3, hs: "#e6f7ff", hg: "#f6dcae", hi: 1.35, fog: "#bfe9f7",
    sea: ["#0fa3c2", "#16c6cc", "#3fdccf", "#ffffff"], tint: "#ffffff", sat: 1.1, night: 0 },
  { h: 16, top: "#62bdee", hor: "#ffe8c6", sun: "#ffe2b2", si: 2.2, hs: "#fff0de", hg: "#f6d2a0", hi: 1.25, fog: "#f4e6cf",
    sea: ["#109dbf", "#1bc0cb", "#4ad8cc", "#ffffff"], tint: "#fff3e2", sat: 1.1, night: 0 },
  { h: 18.3, top: "#6a74c8", hor: "#ffaa80", sun: "#ffb47e", si: 1.9, hs: "#ffe2d2", hg: "#d8ab96", hi: 1.0, fog: "#f0b49c",
    sea: ["#2f5aa6", "#5584c8", "#d9c0a8", "#fff0e0"], tint: "#fff0e6", sat: 1.04, night: 0.2 },
  { h: 19.4, top: "#262d72", hor: "#a35e7e", sun: "#b2a6ff", si: 0.8, hs: "#6c68aa", hg: "#463858", hi: 0.85, fog: "#4d3e6e",
    sea: ["#152d64", "#264a86", "#4e6f9a", "#c6c8f0"], tint: "#d8d2ff", sat: 0.98, night: 0.85 },
  { h: 20.6, top: "#0a0f2e", hor: "#1f2b5e", sun: "#a9bcff", si: 0.75, hs: "#4a5fa8", hg: "#22284a", hi: 0.8, fog: "#1c2752",
    sea: ["#0b2350", "#14396e", "#2a6a8c", "#6f8cc0"], tint: "#c9d4ff", sat: 0.92, night: 1 },
];
KEYS.push({ ...KEYS[0], h: 24 });
const COLOR_KEYS = ["top", "hor", "sun", "hs", "hg", "fog", "tint"];
for (const k of KEYS) {
  for (const c of COLOR_KEYS) k[c] = new THREE.Color(k[c]);
  k.sea = k.sea.map((c) => new THREE.Color(c));
}

export const PRESETS = [
  { id: "auto", label: "Auto", icon: "🔄" },
  { id: "morning", label: "Morning", icon: "🌅", h: 8 },
  { id: "noon", label: "Noon", icon: "☀️", h: 12.5 },
  { id: "sunset", label: "Sunset", icon: "🌇", h: 18.2 },
  { id: "night", label: "Night", icon: "🌙", h: 23 },
];
const PHASES = [
  [4.5, "Night", "🌙"], [6.5, "Dawn", "🌅"], [11, "Morning", "🌤️"], [14, "Noon", "☀️"],
  [17.5, "Afternoon", "🌞"], [19.5, "Sunset", "🌇"], [21, "Evening", "🌆"], [24, "Night", "🌙"],
];
export function phaseOf(h) {
  const i = PHASES.findIndex(([end]) => h < end);
  return { name: PHASES[i][1], icon: PHASES[i][2], next: PHASES[(i + 1) % PHASES.length][1] };
}

const skyMat = quiet(new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
  uniforms: {
    top: { value: new THREE.Color() }, hor: { value: new THREE.Color() },
    sunDir: { value: new THREE.Vector3() }, moonDir: { value: new THREE.Vector3() },
    sunCol: { value: new THREE.Color() }, night: { value: 0 }, time: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec3 vDir;
    void main() {
      vDir = normalize(position);
      vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      gl_Position = p.xyww; // always at the far plane
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 top, hor, sunCol, sunDir, moonDir;
    uniform float night, time;
    varying vec3 vDir;
    float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
    void main() {
      vec3 d = normalize(vDir);
      float y = clamp(d.y, -0.2, 1.0);
      vec3 col = mix(hor, top, pow(smoothstep(-0.05, 0.75, y), 0.7));
      // sun: soft glow + disc
      float s = max(dot(d, sunDir), 0.0);
      col += sunCol * (pow(s, 12.0) * 0.35 + smoothstep(0.9985, 0.9993, s) * 1.6) * (1.0 - night * 0.9);
      // moon disc with a little crescent shadow
      float m = dot(d, moonDir);
      float disc = smoothstep(0.9990, 0.9994, m);
      float bite = smoothstep(0.9990, 0.9994, dot(d, normalize(moonDir + vec3(0.012, 0.01, 0.0))));
      col += vec3(1.0, 0.97, 0.88) * (disc - bite * 0.85) * night * 1.4 + vec3(0.5, 0.6, 1.0) * pow(max(m, 0.0), 40.0) * 0.25 * night;
      // stars: a hashed grid on the sphere, twinkling
      vec3 g = floor(d * 140.0);
      float h = hash(g);
      float twinkle = 0.6 + 0.4 * sin(time * 2.0 + h * 40.0);
      float star = step(0.985, h) * (1.0 - smoothstep(0.0, 0.65, length(fract(d * 140.0) - 0.5) * 2.0)) * twinkle;
      col += vec3(star) * night * smoothstep(0.0, 0.25, y) * 1.2;
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }`,
}));

// soft drifting cloud shadows over the island (not inside the office)
const cloudMat = quiet(new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: {
    time: { value: 0 }, strength: { value: 0.2 }, color: { value: new THREE.Color("#28406e") },
    lot: { value: new THREE.Vector4(0, 0, 24, 18) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vXZ;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vXZ = wp.xz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`,
  fragmentShader: /* glsl */ `
    uniform float time, strength;
    uniform vec3 color;
    uniform vec4 lot;
    varying vec2 vXZ;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
    }
    void main() {
      vec2 p = vXZ * 0.045 + vec2(time * 0.012, time * 0.007);
      float n = noise(p) * 0.6 + noise(p * 2.1 + 3.0) * 0.3 + noise(p * 4.3 - 1.0) * 0.1;
      float a = smoothstep(0.55, 0.72, n);
      vec2 q = max(max(lot.xy - vXZ, vXZ - lot.zw), 0.0);
      a *= smoothstep(0.0, 1.5, length(q)); // keep the floor of the office clean
      gl_FragColor = vec4(color, a * strength);
      #include <colorspace_fragment>
    }`,
}));

const lerpKeys = (h) => {
  let i = 0;
  while (KEYS[i + 1].h <= h) i++;
  const a = KEYS[i], b = KEYS[i + 1], k = (h - a.h) / (b.h - a.h);
  const s = k * k * (3 - 2 * k); // ease so the colors don't change linearly-abruptly at keys
  return { a, b, s };
};

export function createSky(scene, { quality = "high" } = {}) {
  const hemi = new THREE.HemisphereLight("#e6f7ff", "#f6dcae", 1.35);
  const sun = new THREE.DirectionalLight("#fff0d6", 2.3);
  sun.castShadow = true;
  const sz = quality === "high" ? 4096 : 2048;
  sun.shadow.mapSize.set(sz, sz);
  sun.shadow.normalBias = 0.03;
  sun.shadow.bias = -0.0004;
  sun.shadow.radius = quality === "high" ? 7 : 4; // VSM blur: soft-edged shadows
  sun.shadow.blurSamples = quality === "high" ? 16 : 8;
  const fill = new THREE.DirectionalLight("#9fd8ff", 0.35);
  scene.add(hemi, sun, sun.target, fill);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 16), skyMat);
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  scene.add(dome);

  const clouds = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), cloudMat);
  clouds.rotation.x = -Math.PI / 2;
  clouds.renderOrder = 2;
  scene.add(clouds);

  scene.fog = new THREE.Fog("#bfe9f7", 55, 150);
  scene.background = new THREE.Color("#bfe9f7");

  const center = new THREE.Vector3(12, 0, 9);
  let span = 30;
  const now = new Date();
  const state = {
    mode: "auto",
    hour: now.getHours() + now.getMinutes() / 60, // auto starts at the visitor's local time
    night: 0,
    sea: [new THREE.Color(), new THREE.Color(), new THREE.Color(), new THREE.Color()],
    tint: new THREE.Color(1, 1, 1),
    sat: 1,
    sunDir: new THREE.Vector3(),
  };
  const moonDir = new THREE.Vector3(), tmp = new THREE.Color();

  function fit(w, d, isl) {
    center.set(w / 2, 0, d / 2);
    span = Math.max(isl.rx, isl.rz) + 6; // the whole island casts and receives
    Object.assign(sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 1, far: 140 });
    sun.shadow.camera.updateProjectionMatrix();
    cloudMat.uniforms.lot.value.set(-0.2, -0.2, w + 0.2, d + 0.2);
    clouds.scale.set(isl.rx * 2.6, isl.rz * 2.6, 1);
    clouds.position.set(isl.cx, 0.03, isl.cz);
    fill.position.set(center.x - 20, 12, center.z - 16);
    fill.target.position.copy(center);
  }

  function setMode(id) {
    const p = PRESETS.find((x) => x.id === id) || PRESETS[0];
    state.mode = p.id;
    if (p.h !== undefined) state.hour = p.h;
  }

  function update(dt, t, camera) {
    if (state.mode === "auto") state.hour = (state.hour + (dt * 24) / DAY_SECONDS) % 24;
    const h = state.hour;
    const { a, b, s } = lerpKeys(h);
    const mix = (key) => tmp.copy(a[key]).lerp(b[key], s);
    const num = (key) => a[key] + (b[key] - a[key]) * s;

    // sun arc 5.5h → 19.2h, moon takes the other side of the clock
    const dayU = (h - 5.5) / 13.7;
    const sunEl = Math.sin(Math.PI * dayU);
    const nightU = (((h - 19.2 + 24) % 24)) / 10.3;
    const moonEl = Math.sin(Math.PI * Math.min(Math.max(nightU, 0), 1));
    const arc = (u, el, out) => {
      const az = Math.PI * (1 - u), c = Math.cos(Math.asin(Math.max(-1, Math.min(1, el))));
      return out.set(Math.cos(az) * 0.85 * c, el, 0.55 * c + 0.25).normalize();
    };
    arc(Math.min(Math.max(dayU, 0), 1), sunEl, state.sunDir);
    arc(Math.min(Math.max(nightU, 0), 1), moonEl, moonDir);
    const sunUp = sunEl > 0;
    // the shadow-casting light is whichever body is up; it never drops so low the shadows streak forever
    const light = sunUp ? state.sunDir : moonDir;
    const el = Math.max(sunUp ? sunEl : moonEl, 0);
    const dir = light.clone();
    dir.y = Math.max(dir.y, 0.42);
    dir.normalize();
    sun.position.copy(center).addScaledVector(dir, 60);
    sun.target.position.copy(center);
    sun.color.copy(mix("sun"));
    sun.intensity = num("si") * THREE.MathUtils.smoothstep(el, 0, 0.14);

    hemi.color.copy(mix("hs"));
    hemi.groundColor.copy(mix("hg"));
    hemi.intensity = num("hi");
    fill.intensity = 0.35 * (1 - num("night") * 0.5);

    const fog = mix("fog");
    scene.fog.color.copy(fog);
    scene.background.copy(fog);

    skyMat.uniforms.top.value.copy(mix("top"));
    skyMat.uniforms.hor.value.copy(mix("hor"));
    skyMat.uniforms.sunCol.value.copy(mix("sun"));
    skyMat.uniforms.sunDir.value.copy(state.sunDir);
    skyMat.uniforms.moonDir.value.copy(moonDir);
    skyMat.uniforms.night.value = num("night");
    skyMat.uniforms.time.value = t;
    dome.position.copy(camera.position);

    for (let i = 0; i < 4; i++) state.sea[i].copy(a.sea[i]).lerp(b.sea[i], s);
    state.tint.copy(mix("tint"));
    state.sat = num("sat");
    state.night = num("night");

    cloudMat.uniforms.time.value = t;
    cloudMat.uniforms.strength.value = 0.22 * (1 - state.night) * Math.min(1, sun.intensity / 1.5);
  }

  return { state, fit, update, setMode, sun, hemi, aoSkip: [dome, clouds] };
}
