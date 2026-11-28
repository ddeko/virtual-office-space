// Chibi doodle characters built from primitives.
import * as THREE from "three";
import { INK, ball, box, cone, cyl, flat, mergeInto, mesh, put, shade, toon } from "./kit.js";
import { has, model, nodePosition } from "./models.js";

export const LOOK = {
  skin: ["#ffe3cc", "#f6c9a0", "#dca574", "#a8703f", "#6e4527"],
  hair: ["short", "spiky", "long", "bun", "ponytail", "curly", "cat", "bald"],
  hairColor: ["#2b2340", "#6e4527", "#e8a33d", "#ff8fb1", "#7b8cff", "#6ec6b8", "#f4f1ea"],
  shirt: ["#6ec6b8", "#ff8a7a", "#ffd166", "#7b8cff", "#b38cff", "#ff9ecf", "#7fd18b", "#f4f1ea"],
  pants: ["#2b2340", "#4a5a8a", "#6e4527", "#8a8f9e", "#8a3b34"],
  shoes: ["#3b6fd8", "#ffffff", "#ff8a7a", "#2b2340", "#ffd166"],
  extra: ["none", "strawhat", "cap", "glasses", "headphones", "flower", "partyhat", "sprout", "crown"],
};
export const LOOK_LABELS = {
  skin: "Skin", hair: "Hair", hairColor: "Hair color", shirt: "Shirt", pants: "Pants", shoes: "Shoes", extra: "Extra",
};
export const randomLook = () =>
  Object.fromEntries(Object.entries(LOOK).map(([k, v]) => [k, v[(Math.random() * v.length) | 0]]));
// remote looks come off the wire: only accept known styles, or plain hex for colors (NPCs use any color)
const HEX = /^#[0-9a-f]{6}$/i;
const safe = (look = {}) =>
  Object.fromEntries(
    Object.entries(LOOK).map(([k, v]) => [k, v.includes(look[k]) || (v[0].startsWith("#") && HEX.test(look[k])) ? look[k] : v[0]]),
  );

function hair(head, style, c) {
  const soft = toon(c, THREE.DoubleSide);
  const cap = () => {
    const m = mesh(new THREE.SphereGeometry(0.365, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.44), soft);
    m.scale.set(1.05, 0.98, 1.02);
    return put(head, m, 0, 0.02, -0.01, -0.32);
  };
  switch (style) {
    case "short": {
      cap();
      const ahoge = mesh(new THREE.TorusGeometry(0.07, 0.018, 6, 14, Math.PI * 1.3), c);
      put(head, ahoge, 0.02, 0.4, 0.02, 0, Math.PI / 2, 0.4);
      break;
    }
    case "spiky":
      cap();
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        put(head, cone(0.08, 0.2, c, 6), Math.sin(a) * 0.2, 0.3, Math.cos(a) * 0.2 - 0.05, Math.cos(a) * 0.7, 0, -Math.sin(a) * 0.7);
      }
      break;
    case "long":
      cap();
      put(head, box(0.66, 0.62, 0.22, c, 0.1), 0, -0.12, -0.2);
      for (const s of [-1, 1]) put(head, box(0.12, 0.42, 0.14, c, 0.05), s * 0.31, -0.12, 0.08);
      break;
    case "bun":
      cap();
      put(head, ball(0.14, c), 0, 0.37, -0.12);
      break;
    case "cat":
      cap();
      for (const s of [-1, 1]) {
        put(head, cone(0.1, 0.2, c, 4), s * 0.2, 0.39, 0, 0, Math.PI / 4, -s * 0.35);
        put(head, cone(0.05, 0.1, flat("#ff9ecf"), 4), s * 0.2, 0.37, 0.045, 0, Math.PI / 4, -s * 0.35);
      }
      break;
    case "bald":
      put(head, ball(0.05, flat("#ffffff", 0.7), 8), 0.1, 0.27, 0.15).scale.set(1.4, 0.6, 0.6);
      break;
  }
}

function extra(head, kind) {
  switch (kind) {
    case "glasses":
      for (const s of [-1, 1]) put(head, mesh(new THREE.TorusGeometry(0.075, 0.016, 6, 20), flat(INK)), s * 0.12, 0.02, 0.33);
      put(head, box(0.08, 0.018, 0.018, flat(INK)), 0, 0.03, 0.34);
      break;
    case "headphones":
      put(head, mesh(new THREE.TorusGeometry(0.38, 0.03, 8, 28, Math.PI), "#ff8fb1"), 0, 0.02, 0);
      for (const s of [-1, 1]) put(head, cyl(0.09, 0.09, 0.08, "#ff8fb1"), s * 0.36, 0.0, 0, 0, 0, Math.PI / 2);
      break;
    case "partyhat":
      put(head, cone(0.13, 0.34, "#ff8fb1"), 0.08, 0.46, -0.02, 0, 0, -0.25);
      put(head, ball(0.05, "#ffd166"), 0.125, 0.63, -0.02);
      break;
    case "sprout":
      put(head, cyl(0.012, 0.012, 0.16, "#5aa66a"), 0, 0.42, 0);
      for (const s of [-1, 1]) put(head, ball(0.06, "#7fd18b"), s * 0.06, 0.5, 0, 0, 0, s * 0.6).scale.set(1.4, 0.5, 0.8);
      break;
    case "crown":
      put(head, cyl(0.16, 0.15, 0.08, "#ffd166", 10), 0, 0.37, -0.02);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        put(head, cone(0.035, 0.09, "#ffd166", 4), Math.sin(a) * 0.14, 0.45, Math.cos(a) * 0.14 - 0.02);
      }
      break;
  }
}

export function buildCharacter(rawLook) {
  const L = safe(rawLook);
  const root = new THREE.Group();
  const body = put(root, new THREE.Group());
  // the Blender kit (tools/blender/assets/character.py) when it loaded, else the original primitive doodle
  const rig = has("character") ? fromKit(body, L) : primitive(body, L);
  const { legs, arms, head, eyes, knees, elbows, sitDrop, sitForward = 0, armOut = 0.15 } = rig;

  let phase = 0, blink = 2 + Math.random() * 3, squash = 0;
  const damp = (obj, key, target, k) => (obj[key] += (target - obj[key]) * k);

  function update(dt, t, anim) {
    const k = 1 - Math.exp(-dt * 14);
    const walking = anim === "walk" || anim === "run";
    const before = phase;
    if (walking) phase += dt * (anim === "run" ? 15 : 10);
    // each footfall (every half stride) lets main.js kick up a little sand puff
    if (walking && Math.floor(phase / Math.PI) !== Math.floor(before / Math.PI)) api.onStep?.(anim === "run");
    const row = anim === "row";
    if (row) phase += dt * 5.5;
    const sw = walking ? Math.sin(phase) : 0;
    // "lounge": a beanbag: legs stretched out, leaning back
    // "boat": sitting on the rowboat's thwart (no sliding forward like on a chair)
    const lounge = anim === "lounge", inBoat = anim === "boat" || row, sit = anim === "sit" || inBoat || lounge, dance = anim === "dance", wave = anim === "wave";

    legs.forEach((l, i) => damp(l.rotation, "x", sit ? -1.45 : (i ? -sw : sw) * 0.75, k));
    // kit only: knees bend on the back-swing (and fold when sitting), elbows stay soft
    knees?.forEach((kn, i) => damp(kn.rotation, "x", lounge ? 0.35 : sit ? 1.45 : walking ? Math.max(0, Math.cos(phase + i * Math.PI)) * 0.8 + 0.05 : 0, k));
    elbows?.forEach((el) => damp(el.rotation, "x", sit ? -0.6 : walking ? -0.45 : -0.15, k));
    arms.forEach((a, i) => {
      const s = i ? 1 : -1;
      // rowing: push the handles out and up, then pull them back down to the lap
      damp(a.rotation, "x", row ? -1.0 - Math.sin(phase) * 0.45 : sit ? -0.5 : (i ? sw : -sw) * 0.65, row ? k * 2 : k);
      let z = row ? -s * 0.5 : s * armOut; // hands in toward the oar handles
      if (dance) z = s * (1.4 + Math.sin(t * 9 + i * Math.PI) * 0.9);
      if (wave && i) z = 2.6 + Math.sin(t * 14) * 0.35;
      damp(a.rotation, "z", z, k);
    });
    const bob = walking ? Math.abs(Math.sin(phase)) * 0.06 : dance ? Math.abs(Math.sin(t * 9)) * 0.12 : 0;
    damp(body.position, "y", (sit ? sitDrop : 0) + bob, k * 1.5);
    // seated, the kit's big head and deeper body need to sit forward of the backrest
    damp(body.position, "z", sit && !inBoat ? sitForward : 0, k * 1.5);
    damp(body.rotation, "y", dance ? Math.sin(t * 4.5) * 0.5 : 0, k);
    damp(body.rotation, "x", row ? Math.sin(phase) * -0.18 : lounge ? -0.1 : 0, k * 2);
    damp(head.rotation, "z", walking ? sw * 0.06 : dance ? Math.sin(t * 9) * 0.15 : 0, k);

    squash = Math.max(0, squash - dt * 4);
    const breathe = anim === "idle" ? Math.sin(t * 2.5) * 0.015 : 0;
    body.scale.set(1 + squash * 0.18, 1 - squash * 0.25 + breathe, 1 + squash * 0.18);

    blink -= dt;
    const closed = blink < 0;
    eyes.forEach((e) => (e.scale.y = (e.userData.open ?? 1.3) * (closed ? 0.12 : 1)));
    if (blink < -0.12) blink = 1.5 + Math.random() * 4;
  }

  // boatY: how far the character drops into the rowboat so it sits on the thwart
  const api = { root, update, land: () => (squash = 1), look: L, hands: arms.map((a) => a.userData.hand), onStep: null, boatY: rig.boatY ?? -0.25, boatZ: rig.boatZ ?? 0 };
  return api;
}

// the original primitive-built doodle
function primitive(body, L) {
  const legs = [-1, 1].map((s) => {
    const hip = put(body, new THREE.Group(), s * 0.1, 0.3, 0);
    put(hip, cyl(0.075, 0.07, 0.24, L.pants), 0, -0.12, 0);
    put(hip, ball(0.09, "#3a3350"), 0, -0.26, 0.03).scale.set(1, 0.6, 1.35);
    return hip;
  });
  put(body, mesh(new THREE.CapsuleGeometry(0.2, 0.16, 6, 16), L.shirt), 0, 0.5, 0).scale.set(1.1, 1, 0.9);
  const arms = [-1, 1].map((s) => {
    const sh = put(body, new THREE.Group(), s * 0.25, 0.62, 0);
    put(sh, mesh(new THREE.CapsuleGeometry(0.06, 0.14, 4, 10), L.shirt), 0, -0.1, 0);
    sh.userData.hand = put(sh, ball(0.065, L.skin), 0, -0.22, 0);
    return sh;
  });

  const head = put(body, new THREE.Group(), 0, 0.98, 0);
  put(head, ball(0.34, L.skin, 32), 0, 0, 0).scale.set(1.05, 0.95, 1);
  const eyes = [-1, 1].map((s) => {
    const e = put(head, ball(0.045, flat(INK), 12), s * 0.12, 0.02, 0.305);
    e.scale.set(1, 1.3, 0.6);
    put(e, ball(0.015, flat("#ffffff"), 8), 0.012, 0.018, 0.035);
    return e;
  });
  for (const s of [-1, 1]) put(head, mesh(new THREE.CircleGeometry(0.05, 16), flat("#ff8fa3", 0.6), false), s * 0.19, -0.07, 0.29, 0, s * 0.55);
  put(head, mesh(new THREE.TorusGeometry(0.035, 0.011, 6, 12, Math.PI), flat(INK), false), 0, -0.085, 0.322, 0, 0, Math.PI);
  hair(head, L.hair, L.hairColor);
  extra(head, L.extra);
  return { legs, arms, head, eyes, sitDrop: 0.17 };
}

/**
 * The Animal Crossing-style kit from Blender. Joint positions come from the J_* markers in the model, so
 * the proportions live in one place (tools/blender/assets/character.py). legs/arms are the hip/shoulder
 * pivots the original animation drives; knees/elbows are the extra joints the kit adds.
 */
function fromKit(body, L) {
  const colors = {
    Skin: L.skin, Nose: shade(L.skin, -0.12), Shirt: L.shirt, ShirtLight: shade(L.shirt, 0.4), Pants: L.pants,
    PantsLight: shade(L.pants, 0.18), Shoes: L.shoes, ShoesSole: shade(L.shoes, 0.65), Hair: L.hairColor,
    HairDark: shade(L.hairColor, -0.15), Brow: shade(L.hairColor, -0.25), CapColor: shade(L.shirt, -0.15),
  };
  const J = (n, fx, fy, fz) => nodePosition("character", "J_" + n) || new THREE.Vector3(fx, fy, fz);
  const hip = J("hip", 0.085, 0.37, 0), knee = J("knee", 0.085, 0.22, 0), ankle = J("ankle", 0.085, 0.075, 0);
  const sh = J("shoulder", 0.185, 0.72, 0), el = J("elbow", 0.2, 0.585, 0), hd = J("hand", 0.205, 0.465, 0);
  const headC = J("head", 0, 1.1, 0), eye = J("eye", 0.112, 1.1, 0.27), mouthP = J("mouth", 0, 0.97, 0.27), tailP = J("tail", 0, 1.26, -0.27);
  const P = (name, parent, x = 0, y = 0, z = 0, mirror = false, keepOffset = false) => {
    const m = model("character", { colors, part: name });
    if (!m) return null;
    if (keepOffset) {
      const src = nodePosition("character", name);
      if (src) m.position.copy(src);
    } else m.position.set(x, y, z);
    if (mirror) m.scale.x *= -1;
    parent.add(m);
    return m;
  };
  P("torso", body);
  const knees = [], elbows = [];
  const legs = [-1, 1].map((s) => {
    const h = put(body, new THREE.Group(), s * hip.x, hip.y, hip.z);
    P("thigh", h, 0, 0, 0, s < 0);
    const kn = put(h, new THREE.Group(), s * (knee.x - hip.x), knee.y - hip.y, 0);
    P("shin", kn, 0, 0, 0, s < 0);
    const an = put(kn, new THREE.Group(), s * (ankle.x - knee.x), ankle.y - knee.y, 0);
    P("shoe", an, 0, 0, 0, s < 0);
    knees.push(kn);
    mergeInto(an);
    return h;
  });
  const arms = [-1, 1].map((s) => {
    const a = put(body, new THREE.Group(), s * sh.x, sh.y, sh.z);
    P("upperarm", a, 0, 0, 0, s < 0);
    const e = put(a, new THREE.Group(), s * (el.x - sh.x), el.y - sh.y, 0);
    P("forearm", e, 0, 0, 0, s < 0);
    a.userData.hand = P("hand", e, s * (hd.x - el.x), hd.y - el.y, 0, s < 0) || put(e, new THREE.Group(), 0, hd.y - el.y, 0);
    elbows.push(e);
    return a;
  });
  const head = put(body, new THREE.Group(), headC.x, headC.y, headC.z);
  P("head", head);
  const eyes = [-1, 1].map((s) => {
    const e = P("eye", head, s * eye.x, eye.y - headC.y, eye.z) || put(head, new THREE.Group());
    e.rotation.y = s * 0.3;
    e.userData.open = 1; // the kit's eye has its shape baked in
    return e;
  });
  const mouth = P("mouth", head, 0, mouthP.y - headC.y, mouthP.z);
  P("hair_" + L.hair, head);
  let tail = null;
  if (L.hair === "ponytail") {
    tail = put(head, new THREE.Group(), 0, tailP.y - headC.y, tailP.z, 0.5);
    P("ponytail_tail", tail);
  }
  if (L.extra !== "none") P("extra_" + L.extra, head, 0, 0, 0, false, true);
  mergeInto(head, [...eyes, mouth, tail].filter(Boolean));
  mergeInto(body, [...legs, ...arms, head]);
  // a seated hip should sit on a 0.5 m seat: the room spawns sitters 0.47 below the seat
  // the hip rides one thigh-radius above the seat, so the thighs rest ON the cushion, not in it
  const THIGH_R = 0.07;
  // armOut: arms hang a little wider than the original's, so the round fists clear the hips
  return { legs, arms, head, eyes, knees, elbows, sitDrop: 0.5 - 0.03 - hip.y + THIGH_R, sitForward: 0.17, armOut: 0.32, boatY: -0.19, boatZ: -0.45 };
}
