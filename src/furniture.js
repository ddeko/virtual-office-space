// Furniture catalog + default office layout. 1 tile = 1 world unit, tile (x,z) spans x..x+1, z..z+1.
// Each builder draws around its footprint center, floor at y=0, front facing +z.
import * as THREE from "three";
import { CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { LOOK, buildCharacter } from "./character.js";
import { FONT, INK, ball, blobGeo, box, canvasMat, cone, cyl, flat, glow, mergeInto, mesh, placed, plane, put, rnd, shade, signMat, toon, toonVC } from "./kit.js";
import { PROFILE } from "./data.js";
import { model } from "./models.js";

export const W = 24, D = 18;
const METAL = "#8a7a9e";
const G = () => new THREE.Group();

const screenMat = () =>
  canvasMat(256, 160, (g, w, h) => {
    g.fillStyle = "#9fd8ff";
    g.fillRect(0, 0, w, h);
    const cols = ["#ff8fb1", "#ffd166", "#7fd18b", "#7b8cff", INK];
    for (let i = 0; i < 7; i++) {
      g.fillStyle = cols[i % cols.length];
      g.fillRect(18 + (i % 3) * 14, 18 + i * 19, 40 + rnd(i) * 150, 9);
    }
  }, "screen", 0.9);

const boardMat = () =>
  canvasMat(512, 320, (g, w, h) => {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#7b8cff";
    g.lineWidth = 6;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(60, 230);
    g.bezierCurveTo(140, 120, 220, 280, 300, 150);
    g.lineTo(290, 175);
    g.moveTo(300, 150);
    g.lineTo(272, 160);
    g.stroke();
    g.fillStyle = "#ff8fb1";
    g.font = `700 54px ${FONT}`;
    g.fillText("ideas ✨", 40, 80);
    for (const [x, y, c] of [[360, 60, "#ffd166"], [420, 150, "#7fd18b"], [350, 220, "#ff9ecf"]]) {
      g.fillStyle = c;
      g.fillRect(x, y, 70, 70);
    }
  }, "whiteboard");

const glassBase = () =>
  canvasMat(128, 128, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, "rgba(150,220,255,0.6)");
    grd.addColorStop(1, "rgba(220,250,255,0.45)");
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(255,255,255,0.75)";
    for (const [x, t] of [[20, 18], [52, 8]]) {
      g.beginPath();
      g.moveTo(x, h);
      g.lineTo(x + t, h);
      g.lineTo(x + t + 60, 0);
      g.lineTo(x + 60, 0);
      g.fill();
    }
  }, "glass", 0.6);
// windows light up warm at night (main.js finds them, including faded clones, by this flag)
const glassMat = () => {
  const m = glassBase();
  m.userData.glass = true;
  return m;
};

const arcadeMat = () =>
  canvasMat(128, 128, (g) => {
    g.fillStyle = "#1c1630";
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = "#ffd166";
    g.font = `700 18px ${FONT}`;
    g.textAlign = "center";
    g.fillText("INSERT", 64, 44);
    g.fillText("COIN", 64, 66);
    g.fillStyle = "#ff8fb1";
    for (let i = 0; i < 5; i++) g.fillRect(18 + i * 20, 90, 12, 12);
  }, "arcade", 0.9);

// palm frond: a long arched strip folded along its spine, with a zig-zag edge for the leaflets
function frondGeo(len, droop) {
  const N = 18, pos = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const w = 0.34 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.05)), 0.6) * (i % 2 ? 1 : 0.62) + 0.01;
    const y = 0.38 * u - droop * u * u; // rise then droop
    const z = u * len;
    pos.push(-w, y - w * 0.35, z, 0, y + 0.02, z, w, y - w * 0.35, z);
    if (i) {
      const a = (i - 1) * 3, b = i * 3;
      idx.push(a, b, a + 1, a + 1, b, b + 1, a + 1, b + 1, a + 2, a + 2, b + 1, b + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

// little rowboat: also drawn under anyone who's out boating. Local y = 0 is the waterline.
function hullShape(k) {
  // top view, bow at +z: pointed front, rounded stern
  const sh = new THREE.Shape();
  sh.moveTo(0, -1.0 * k); // shape y → world -z after rotateX(-90°), so -1 here is the bow
  sh.quadraticCurveTo(0.52 * k, -0.55 * k, 0.48 * k, 0.25 * k);
  sh.quadraticCurveTo(0.44 * k, 0.8 * k, 0, 0.8 * k);
  sh.quadraticCurveTo(-0.44 * k, 0.8 * k, -0.48 * k, 0.25 * k);
  sh.quadraticCurveTo(-0.52 * k, -0.55 * k, 0, -1.0 * k);
  return sh;
}
function slab(shape, depth, color) {
  const geo = new THREE.ExtrudeGeometry(shape, { depth, curveSegments: 14, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1 });
  geo.rotateX(-Math.PI / 2);
  return mesh(geo, color);
}
export function boatMesh(c = "#ff8a7a") {
  // Blender rowboat: the two oars are separate parts the rower's hands lever (see rowOars)
  const m = model("boat", { colors: { Main: c } });
  if (m) {
    const oars = [m.getObjectByName("oar_l"), m.getObjectByName("oar_r")];
    if (oars[0] && oars[1]) {
      m.userData.oars = oars.map((oar, i) => {
        const s = i ? 1 : -1;
        oar.userData = { s, lock: new THREE.Vector3(s * 0.5, 0.33, 0.1) };
        placeOar(oar, new THREE.Vector3(s * 0.15, 0.36, 0.3));
        return oar;
      });
      return m;
    }
  }
  const g = G();
  // keel (narrower, under water) + walls (a ring) + wooden floor that hides the water inside
  put(g, slab(hullShape(0.86), 0.16, shade(c, -0.3)), 0, -0.16, 0);
  const wall = hullShape(1);
  wall.holes.push(hullShape(0.86));
  put(g, slab(wall, 0.3, c), 0, -0.04, 0);
  put(g, slab(hullShape(0.88), 0.03, "#c99a62"), 0, 0.02, 0);
  // white gunwale stripe on top
  const rim = hullShape(1.02);
  rim.holes.push(hullShape(0.9));
  put(g, slab(rim, 0.04, "#f4f1ea"), 0, 0.26, 0);
  // seats
  put(g, box(0.86, 0.05, 0.22, "#e0b07a"), 0, 0.2, 0.05);
  put(g, box(0.62, 0.05, 0.2, "#e0b07a"), 0, 0.2, -0.5);
  // oars: each runs from the rower's hand, through its oarlock, out to the blade (see rowOars)
  g.userData.oars = [-1, 1].map((s) => {
    put(g, cyl(0.03, 0.03, 0.08, "#3a3350", 6), s * 0.5, 0.3, 0.1);
    const oar = put(g, G());
    put(oar, cyl(0.022, 0.022, OAR, "#c99a62", 6), 0, 0, 0);
    put(oar, cyl(0.03, 0.03, 0.14, "#8a5a32", 6), 0, -OAR / 2 + 0.07, 0); // grip
    put(oar, box(0.03, 0.34, 0.13, "#c99a62", 0.02), 0, OAR / 2 - 0.15, 0);
    oar.userData = { s, lock: new THREE.Vector3(s * 0.5, 0.33, 0.1) };
    placeOar(oar, new THREE.Vector3(s * 0.15, 0.36, 0.3)); // parked: handles resting inside
    return oar;
  });
  return g;
}

// lay an oar from the hand (boat-local point) through its oarlock
const OAR = 1.6, UP = new THREE.Vector3(0, 1, 0), tmpD = new THREE.Vector3(), tmpH = new THREE.Vector3();
function placeOar(oar, hand) {
  tmpD.copy(oar.userData.lock).sub(hand).normalize();
  oar.quaternion.setFromUnitVectors(UP, tmpD);
  oar.position.copy(hand).addScaledVector(tmpD, OAR / 2 - 0.06);
}
// the rower's hands drive the oars: as the hands move, the blades lever through the water and out
export function rowOars(boat, char) {
  char.root.updateWorldMatrix(true, true);
  boat.updateWorldMatrix(true, false);
  for (const oar of boat.userData.oars || []) {
    char.hands[oar.userData.s > 0 ? 1 : 0].getWorldPosition(tmpH);
    placeOar(oar, boat.worldToLocal(tmpH));
  }
}

// fishing rod held in the right hand
export function rodMesh() {
  const g = G();
  const rod = put(g, G(), 0.26, 0.48, 0.12, -0.9, 0, 0);
  put(rod, cyl(0.015, 0.025, 1.5, "#6e4527", 6), 0, 0.75, 0);
  put(rod, cyl(0.05, 0.05, 0.05, "#3a3350", 10), 0, 0.15, 0.05, 0, 0, Math.PI / 2);
  g.userData.tip = put(rod, ball(0.025, "#ff5a5a", 6), 0, 1.5, 0);
  return g;
}
export function bobberMesh() {
  const g = G();
  put(g, ball(0.08, "#ff5a5a", 12), 0, 0.03, 0);
  put(g, ball(0.08, "#ffffff", 12), 0, -0.01, 0).scale.y = 0.6;
  put(g, cyl(0.008, 0.008, 0.12, INK, 4), 0, 0.13, 0);
  return g;
}

export const CATALOG = Object.assign(Object.create(null), {
  // ---------- structure ----------
  wall: {
    name: "Wall", icon: "🧱", w: 1, d: 1, color: "#fffaf2", box: [1, 0.2, 0.4], fade: true, cat: "build",
    build(c) {
      const g = G();
      put(g, box(1, 2.4, 0.2, c, 0.02), 0, 1.2, 0.4);
      put(g, box(1, 0.14, 0.23, "#7fcfc9", 0.02), 0, 0.07, 0.4);
      put(g, box(1, 0.07, 0.25, shade(c, -0.06), 0.02), 0, 2.42, 0.4);
      return g;
    },
  },
  window: {
    name: "Window", icon: "🪟", w: 1, d: 1, color: "#fffaf2", box: [1, 0.2, 0.4], fade: true, cat: "build",
    build(c) {
      const g = G();
      put(g, box(1, 0.9, 0.2, c, 0.02), 0, 0.45, 0.4);
      put(g, box(1, 0.5, 0.2, c, 0.02), 0, 2.15, 0.4);
      put(g, box(1, 0.14, 0.23, "#7fcfc9", 0.02), 0, 0.07, 0.4);
      put(g, box(1, 0.07, 0.25, shade(c, -0.06), 0.02), 0, 2.42, 0.4);
      put(g, plane(0.94, 1, glassMat()), 0, 1.4, 0.4);
      for (const x of [-0.47, 0, 0.47]) put(g, box(0.06, 1, 0.22, "#ffffff", 0.01), x, 1.4, 0.4);
      put(g, box(0.98, 0.07, 0.3, "#ffffff", 0.02), 0, 0.92, 0.42);
      return g;
    },
  },
  // fills the little square where two outer walls meet (rot picks the corner)
  post: {
    name: "Corner post", icon: "◾", w: 1, d: 1, color: "#fffaf2", box: [0.01, 0.01], solid: false, fade: true, cat: "build",
    build(c) {
      const g = G();
      put(g, box(0.2, 2.4, 0.2, c, 0.02), 0.4, 1.2, 0.4);
      put(g, box(0.23, 0.14, 0.23, "#7fcfc9", 0.02), 0.4, 0.07, 0.4);
      put(g, box(0.25, 0.07, 0.25, shade(c, -0.06), 0.02), 0.4, 2.42, 0.4);
      return g;
    },
  },
  double_door: {
    name: "Double door", icon: "🚪", w: 2, d: 1, color: "#3a3350", box: [2, 0.2, 0.4], solid: false, fade: true, door: true, cat: "build",
    build(c) {
      const g = G();
      const z = 0.4;
      for (const x of [-0.97, 0.97]) put(g, box(0.06, 2.3, 0.24, "#ffffff", 0.02), x, 1.15, z);
      put(g, box(2, 0.18, 0.24, "#ffffff", 0.02), 0, 2.31, z);
      put(g, box(2, 0.07, 0.25, shade("#fffaf2", -0.06), 0.02), 0, 2.42, z);
      const leaves = [-1, 1].map((s) => {
        const hinge = put(g, G(), s * 0.94, 0, z);
        // full-glass leaf: slim frame, one big pane, long bar handle
        const leaf = put(hinge, G(), -s * 0.46, 0, 0);
        for (const x of [-0.43, 0.43]) put(leaf, box(0.05, 2.12, 0.06, c, 0.015), x, 1.08, 0);
        put(leaf, box(0.9, 0.05, 0.06, c, 0.015), 0, 2.12, 0);
        put(leaf, box(0.9, 0.12, 0.06, c, 0.015), 0, 0.08, 0);
        for (const f of [-1, 1]) put(leaf, plane(0.82, 1.98, glassMat()), 0, 1.13, f * 0.005, 0, f > 0 ? 0 : Math.PI);
        for (const f of [-1, 1]) {
          // bar handles at the meeting edge (away from the hinge)
          put(leaf, cyl(0.018, 0.018, 0.8, "#d6dbe8", 8), -s * 0.33, 1.05, f * 0.07);
          for (const y of [0.7, 1.4]) put(leaf, box(0.02, 0.02, 0.05, "#d6dbe8"), -s * 0.33, y, f * 0.045);
        }
        return hinge;
      });
      mergeInto(g, leaves); // static frame → a few draws; each swinging leaf → a few more
      leaves.forEach((h) => mergeInto(h));
      const v = new THREE.Vector3();
      let open = 0, last = 0, swing = 0;
      g.userData.tick = (t, people = []) => {
        const dt = last ? Math.min(t - last, 0.05) : 0;
        last = t;
        // swing away from the nearest person within reach
        let side = 0, best = 1.7;
        for (const p of people) {
          g.worldToLocal(v.copy(p).setY(1));
          const dist = Math.hypot(v.x, v.z - z);
          if (dist < best && Math.abs(v.x) < 1.4) (best = dist), (side = v.z - z >= 0 ? 1 : -1);
        }
        // latch the swing direction while open: walking through must not flip the doors back into you
        if (side && !swing) swing = side;
        if (!side && Math.abs(open) < 0.05) swing = 0;
        open += ((side ? -swing * 1.5 : 0) - open) * (1 - Math.exp(-dt * (side ? 9 : 4)));
        leaves[0].rotation.y = -open;
        leaves[1].rotation.y = open;
      };
      return g;
    },
  },
  sign: {
    name: "Sign", icon: "🪧", w: 2, d: 1, color: "#ffd166", box: [2, 0.2], text: true, cat: "decor",
    build(c, it) {
      const g = G();
      for (const x of [-0.8, 0.8]) put(g, cyl(0.04, 0.04, 1.3, METAL), x, 0.65, 0);
      put(g, box(1.9, 0.6, 0.08, c), 0, 1.5, 0);
      put(g, plane(1.8, 0.5, signMat(it.text || PROFILE.officeName, shade(c, 0.6), INK, 512, 128, false)), 0, 1.5, 0.045);
      return g;
    },
  },

  // ---------- office ----------
  desk: {
    name: "Desk", icon: "🖥️", w: 2, d: 1, color: "#f4c989", cat: "office",
    build(c) {
      const g = G();
      put(g, box(1.8, 0.08, 0.8, c), 0, 0.72, 0);
      for (const [x, z] of [[-0.82, -0.32], [0.82, -0.32], [-0.82, 0.32], [0.82, 0.32]]) put(g, cyl(0.035, 0.035, 0.7, METAL), x, 0.35, z);
      put(g, box(0.72, 0.46, 0.05, "#3a3350"), 0, 1.1, -0.2);
      put(g, plane(0.64, 0.38, screenMat()), 0, 1.1, -0.172);
      put(g, cyl(0.03, 0.03, 0.2, "#3a3350"), 0, 0.85, -0.22);
      put(g, box(0.25, 0.02, 0.15, "#3a3350"), 0, 0.77, -0.22);
      put(g, box(0.5, 0.03, 0.16, "#f4f1ea"), 0, 0.775, 0.1);
      put(g, cyl(0.05, 0.045, 0.11, "#ff8a7a"), 0.6, 0.815, 0.1);
      put(g, box(0.18, 0.02, 0.24, "#7fd18b"), -0.6, 0.77, 0.05, 0, 0.3);
      return g;
    },
  },
  chair: {
    name: "Chair", icon: "🪑", w: 1, d: 1, color: "#7b8cff", solid: false, action: "sit", seat: 0.5, front: 0.25, cat: "office",
    build(c) {
      const g = G();
      put(g, cyl(0.22, 0.22, 0.04, METAL), 0, 0.03, 0);
      put(g, cyl(0.03, 0.03, 0.4, METAL), 0, 0.23, 0);
      put(g, box(0.5, 0.08, 0.5, c, 0.04), 0, 0.46, 0);
      put(g, box(0.5, 0.5, 0.08, c, 0.04), 0, 0.76, -0.22);
      return g;
    },
  },
  whiteboard: {
    name: "Whiteboard", icon: "📋", w: 2, d: 1, color: "#b38cff", box: [1.9, 0.3, -0.25], cat: "office",
    build(c) {
      const g = G();
      for (const x of [-0.85, 0.85]) put(g, cyl(0.04, 0.04, 1.8, c), x, 0.9, -0.25);
      put(g, box(1.8, 1.1, 0.06, "#ffffff"), 0, 1.25, -0.25);
      put(g, plane(1.7, 1.02, boardMat()), 0, 1.25, -0.215);
      put(g, box(1.2, 0.04, 0.1, c), 0, 0.68, -0.2);
      return g;
    },
  },
  bookshelf: {
    name: "Bookshelf", icon: "📚", w: 2, d: 1, color: "#c98b5e", box: [1.9, 0.5, -0.22], cat: "office",
    build(c) {
      const g = G();
      const z = -0.22;
      for (const x of [-0.92, 0.92]) put(g, box(0.06, 1.8, 0.45, c, 0.02), x, 0.9, z);
      for (const y of [0.03, 0.6, 1.2, 1.78]) put(g, box(1.9, 0.05, 0.45, c, 0.02), 0, y, z);
      put(g, box(1.84, 1.76, 0.03, shade(c, 0.35), 0.01), 0, 0.9, z - 0.2);
      const cols = ["#ff8a7a", "#ffd166", "#7b8cff", "#7fd18b", "#ff9ecf", "#6ec6b8", "#f4f1ea"];
      let i = 0;
      for (const y of [0.06, 0.63, 1.23]) {
        for (let x = -0.85; x < 0.78; i++) {
          const bw = 0.06 + rnd(i) * 0.07, bh = 0.3 + rnd(i + 99) * 0.18;
          const tilt = rnd(i + 7) > 0.85 ? 0.25 : 0;
          put(g, box(bw, bh, 0.3, cols[i % cols.length], 0.012), x + bw / 2, y + bh / 2, z, 0, 0, tilt);
          x += bw + 0.012 + tilt * 0.2;
        }
      }
      return g;
    },
  },
  lamp: {
    name: "Floor lamp", icon: "💡", w: 1, d: 1, color: "#ffd166", box: [0.4, 0.4], cat: "decor",
    glow: { y: 1.3, color: "#ffd59a", power: 4, dist: 6 },
    build(c) {
      const g = G();
      put(g, cyl(0.16, 0.19, 0.05, METAL), 0, 0.025, 0);
      put(g, cyl(0.025, 0.025, 1.4, METAL), 0, 0.72, 0);
      put(g, mesh(new THREE.CylinderGeometry(0.13, 0.26, 0.3, 18, 1, true), toon(c, THREE.DoubleSide)), 0, 1.5, 0);
      put(g, ball(0.08, glow("#fff3b0", 3)), 0, 1.42, 0);
      return g;
    },
  },
  tiki_torch: {
    name: "Tiki torch", icon: "🔥", w: 1, d: 1, color: "#b5854f", box: [0.25, 0.25], cat: "beach",
    glow: { y: 1.75, color: "#ffa257", power: 6, dist: 6.5, flicker: true },
    build(c) {
      const g = G();
      put(g, cyl(0.04, 0.055, 1.5, c, 8), 0, 0.75, 0);
      for (const y of [0.4, 0.9, 1.3]) put(g, cyl(0.06, 0.06, 0.04, shade(c, -0.35), 8), 0, y, 0);
      put(g, cyl(0.1, 0.07, 0.22, "#8a5a32", 10), 0, 1.58, 0);
      put(g, cyl(0.11, 0.11, 0.03, "#3a3350", 10), 0, 1.69, 0);
      const flame = put(g, G(), 0, 1.72, 0);
      put(flame, cone(0.085, 0.3, glow("#ff9a3c", 3.5), 8), 0, 0.15, 0);
      put(flame, cone(0.05, 0.2, glow("#ffe08a", 4), 8), 0, 0.11, 0.01);
      mergeInto(g, [flame]); // only the flame moves
      g.userData.tick = (t) => {
        const f = 1 + Math.sin(t * 17 + c.length) * 0.08 + Math.sin(t * 7.3) * 0.06;
        flame.scale.set(1 / f, f, 1 / f);
        flame.rotation.z = Math.sin(t * 5.1) * 0.08;
      };
      return g;
    },
  },
  bush: {
    name: "Bush", icon: "🌿", w: 1, d: 1, color: "#5cbf73", box: [0.7, 0.7], cat: "decor",
    build(c, it) {
      const g = G();
      const seed = (it.x || 0) * 3.1 + (it.z || 0) * 7.7;
      const lo = shade(c, -0.42), hi = shade(c, 0.32);
      const geos = [[0, 0.36, 0, 0.42], [0.26, 0.3, 0.12, 0.3], [-0.24, 0.28, -0.08, 0.3], [0.04, 0.6, -0.04, 0.28]]
        .map(([x, y, z, r], i) => placed(blobGeo(r, seed + i * 5.3, { lo, hi, detail: 2 }), x, y, z));
      put(g, mesh(mergeGeometries(geos), toonVC()), 0, 0, 0);
      geos.forEach((x) => x.dispose());
      // a few blossoms tucked into the leaves
      if (rnd(seed) > 0.4)
        for (let i = 0; i < 5; i++) {
          const a = rnd(seed + i) * Math.PI * 2, r = 0.3 + rnd(seed + i * 3) * 0.14;
          put(g, ball(0.045, ["#fff7e6", "#ffb3d1", "#ffd166"][i % 3], 6), Math.cos(a) * r, 0.42 + rnd(i + seed) * 0.25, Math.sin(a) * r);
        }
      return g;
    },
  },
  boulder: {
    name: "Mossy rock", icon: "🪨", w: 1, d: 1, color: "#a9a3b8", box: [0.8, 0.7], cat: "decor",
    build(c, it) {
      const g = G();
      const seed = (it.x || 0) * 5.3 + (it.z || 0) * 1.7;
      const rock = blobGeo(0.5, seed, { lo: shade(c, -0.3), hi: shade(c, 0.25), detail: 1, lump: 0.28, squash: 0.7 });
      const moss = blobGeo(0.42, seed + 2, { lo: "#4f9a5e", hi: "#9be07a", detail: 1, lump: 0.25, squash: 0.35 });
      put(g, mesh(mergeGeometries([placed(rock, 0, 0.26, 0), placed(moss, 0.04, 0.5, -0.02)]), toonVC()), 0, 0, 0, 0, rnd(seed) * 6, 0);
      rock.dispose();
      moss.dispose();
      return g;
    },
  },

  // ---------- lounge ----------
  sofa: {
    name: "Sofa", icon: "🛋️", w: 3, d: 1, color: "#ff9ecf", action: "sit", seat: 0.53, front: 0.43, cat: "lounge",
    build(c) {
      const g = G();
      put(g, box(2.8, 0.3, 0.85, c, 0.08), 0, 0.25, 0);
      for (const x of [-0.9, 0, 0.9]) put(g, box(0.86, 0.14, 0.62, shade(c, 0.2), 0.06), x, 0.46, 0.08);
      put(g, box(2.8, 0.55, 0.24, c, 0.08), 0, 0.62, -0.31);
      for (const s of [-1, 1]) put(g, box(0.2, 0.45, 0.85, c, 0.08), s * 1.32, 0.4, 0);
      put(g, box(0.34, 0.3, 0.1, "#ffd166", 0.08), -0.9, 0.66, -0.12, -0.2, 0, 0.2);
      return g;
    },
  },
  beanbag: {
    name: "Beanbag", icon: "🫘", w: 1, d: 1, color: "#6ec6b8", solid: false, action: "sit", seat: 0.5, front: 0.32, lounge: true, cat: "lounge", // you sink in and stretch your legs out
    build(c) {
      const g = G();
      put(g, ball(0.42, c, 24), 0, 0.26, 0).scale.set(1, 0.62, 1);
      put(g, ball(0.28, c, 20), 0, 0.42, -0.2).scale.set(1.1, 0.8, 0.6);
      return g;
    },
  },
  coffee_table: {
    name: "Coffee table", icon: "🍩", w: 1, d: 1, color: "#f4c989", box: [0.9, 0.9], cat: "lounge",
    build(c) {
      const g = G();
      put(g, cyl(0.25, 0.25, 0.03, METAL), 0, 0.015, 0);
      put(g, cyl(0.05, 0.05, 0.4, METAL), 0, 0.2, 0);
      put(g, cyl(0.45, 0.45, 0.06, c, 24), 0, 0.42, 0);
      put(g, mesh(new THREE.TorusGeometry(0.08, 0.04, 10, 18), "#ff9ecf"), 0.1, 0.49, 0, -Math.PI / 2);
      put(g, cyl(0.05, 0.045, 0.11, "#f4f1ea"), -0.15, 0.5, 0.1);
      return g;
    },
  },
  rug: {
    name: "Rug", icon: "🟣", w: 3, d: 3, color: "#b8c1ff", solid: false, cat: "lounge",
    build(c) {
      const g = G();
      put(g, mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.02, 40), c, false), 0, 0.01, 0);
      put(g, mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.022, 40), shade(c, 0.35), false), 0, 0.012, 0);
      put(g, mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.024, 40), c, false), 0, 0.014, 0);
      return g;
    },
  },
  plant: {
    name: "Plant", icon: "🪴", w: 1, d: 1, color: "#e98a6b", box: [0.5, 0.5], cat: "decor",
    build(c) {
      const g = G();
      put(g, cyl(0.21, 0.15, 0.36, c), 0, 0.18, 0);
      put(g, cyl(0.19, 0.19, 0.02, "#6e4527"), 0, 0.36, 0);
      put(g, box(0.44, 0.05, 0.44, shade(c, -0.15), 0.02), 0, 0.03, 0);
      for (let i = 0; i < 7; i++) {
        const stem = put(g, G(), 0, 0.38, 0, 0, (i / 7) * Math.PI * 2 + 0.3);
        const up = i % 2 ? 0.5 : 0.85;
        put(stem, cyl(0.012, 0.012, 0.3, "#4f9a5e", 6), 0, 0.13, 0.05, up * 0.5);
        put(stem, ball(0.17, i % 3 ? "#5cbf73" : "#7fd18b", 14), 0, 0.27, 0.16 + (1 - up) * 0.1, -up * 0.6).scale.set(0.75, 0.12, 1.1);
      }
      return g;
    },
  },
  tree: {
    name: "Tree", icon: "🌳", w: 1, d: 1, color: "#6cc56a", box: [0.4, 0.4], cat: "decor",
    // a big fluffy broadleaf: tapered trunk that forks into two limbs, crown of noisy leaf clumps
    build(c, it) {
      const g = G();
      const seed = (it.x || 0) * 2.3 + (it.z || 0) * 4.1, s = 0.9 + rnd(seed) * 0.35;
      const bark = "#9a6a44";
      put(g, cyl(0.13 * s, 0.22 * s, 1.5 * s, bark, 10), 0, 0.75 * s, 0);
      put(g, cyl(0.24 * s, 0.32 * s, 0.18, shade(bark, -0.15), 10), 0, 0.09, 0); // root flare
      for (const [rz, rx, l] of [[0.55, 0.1, 0.9], [-0.5, -0.15, 0.8], [0.1, 0.6, 0.7]])
        put(g, cyl(0.05 * s, 0.1 * s, l * s, bark, 8), Math.sin(rz) * 0.3 * s, 1.55 * s, Math.sin(rx) * 0.3 * s, rx, 0, -rz);
      const lo = shade(c, -0.45), hi = shade(c, 0.35);
      const clumps = [[0, 2.35, 0, 0.95], [0.75, 2.0, 0.2, 0.62], [-0.7, 2.05, -0.15, 0.66], [0.15, 2.05, 0.7, 0.6],
        [-0.15, 2.1, -0.72, 0.6], [0.35, 2.9, -0.1, 0.6], [-0.4, 2.75, 0.3, 0.5]];
      const geos = clumps.map(([x, y, z, r], i) => placed(blobGeo(r * s, seed + i * 3.7, { lo, hi, detail: 3 }), x * s, y * s, z * s));
      put(g, mesh(mergeGeometries(geos), toonVC()), 0, 0, 0);
      geos.forEach((x) => x.dispose());
      return g;
    },
  },
  pine: {
    name: "Fir tree", icon: "🌲", w: 1, d: 1, color: "#3d7f4c", box: [0.35, 0.35], cat: "decor",
    // procedural stand-in when the Blender model isn't loaded: stacked cones
    build(c) {
      const g = G();
      put(g, cyl(0.07, 0.14, 2.2, "#9a6a44"), 0, 1.1, 0);
      [[0.6, 1.0], [1.05, 0.8], [1.5, 0.6], [1.95, 0.42], [2.35, 0.26]].forEach(([y, r], i) => put(g, cone(r, 0.7, i % 2 ? c : shade(c, 0.15)), 0, y, 0));
      return g;
    },
  },
  palm: {
    name: "Palm tree", icon: "🌴", w: 1, d: 1, color: "#5cbf73", box: [0.35, 0.35], cat: "beach",
    build(c, it) {
      const g = G();
      const lean = (rnd(it.x * 7 + it.z) - 0.5) * 0.5;
      let x = 0, y = 0;
      for (let i = 0; i < 7; i++) {
        const r = 0.13 - i * 0.008;
        put(g, cyl(r, r + 0.02, 0.42, i % 2 ? "#c99a62" : "#b5854f", 10), x, y + 0.21, 0, 0, 0, -lean * 0.5);
        x += Math.sin(lean) * 0.42 * (0.4 + i * 0.12);
        y += 0.4;
      }
      for (let i = 0; i < 9; i++) {
        const len = 1.25 + rnd(i + it.x) * 0.35, droop = i % 2 ? 1.1 : 0.75;
        const f = put(g, mesh(frondGeo(len, droop), toon(i % 3 ? c : shade(c, -0.14), THREE.DoubleSide)), x, y, 0, 0, (i / 9) * Math.PI * 2 + lean, 0);
        f.rotation.order = "YXZ";
        f.rotation.x = -0.25 + (i % 2) * 0.2; // alternate fronds tilt up / out
      }
      put(g, ball(0.16, shade(c, -0.2), 12), x, y + 0.02, 0).scale.y = 0.6;
      for (const [dx, dz] of [[0.1, 0.08], [-0.1, 0.06], [0, -0.11]]) put(g, ball(0.08, "#7a5232", 10), x + dx, y - 0.08, dz);
      return g;
    },
  },
  umbrella: {
    name: "Beach umbrella", icon: "⛱️", w: 2, d: 2, color: "#ff8a7a", box: [0.24, 0.24, -0.2], cat: "beach", // only the pole is solid; walk under the shade
    build(c) {
      const g = G();
      put(g, cyl(0.03, 0.03, 2.1, "#ffffff"), 0, 1.05, -0.2, 0, 0, -0.08);
      const top = put(g, G(), 0.08, 2.1, -0.2, 0, 0, -0.08);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const seg = mesh(new THREE.ConeGeometry(1.05, 0.45, 2, 1, true, a, Math.PI / 4), toon(i % 2 ? "#ffffff" : c, THREE.DoubleSide));
        put(top, seg, 0, 0, 0);
      }
      put(top, ball(0.06, c, 10), 0, 0.25, 0);
      put(g, box(0.75, 0.03, 1.5, "#7fcfc9", 0.02), -0.15, 0.02, 0.15);
      for (const z of [-0.35, 0.15, 0.65]) put(g, box(0.75, 0.032, 0.14, "#ffffff", 0.02), -0.15, 0.022, z);
      put(g, box(0.4, 0.1, 0.22, "#ffffff", 0.05), -0.15, 0.07, -0.42);
      return g;
    },
  },
  surfboard: {
    name: "Surfboard", icon: "🏄", w: 1, d: 1, color: "#7b8cff", box: [0.5, 0.3], cat: "beach",
    build(c, it) {
      const g = G();
      const b = put(g, ball(0.5, c, 20), 0, 0.85, -0.1, -0.12, 0, (rnd(it.x + it.z * 3) - 0.5) * 0.3);
      b.scale.set(0.42, 1.7, 0.08);
      put(g, box(0.05, 1.5, 0.02, "#ffffff", 0.01), 0, 0.85, -0.055, -0.12);
      put(g, cone(0.08, 0.2, "#ffffff", 3), 0, 0.15, 0.01, -0.12);
      return g;
    },
  },
  dock: {
    name: "Fishing dock", icon: "🎣", w: 2, d: 6, color: "#c99a62", box: [0.6, 0.6, 2.5], solid: false, action: "fish", cat: "beach",
    build(c) {
      const g = G();
      for (let i = 0; i < 12; i++) put(g, box(1.9, 0.07, 0.44, i % 3 ? c : shade(c, -0.08), 0.02), (rnd(i) - 0.5) * 0.04, -0.035, -2.75 + i * 0.5);
      for (const z of [-2.8, -0.9, 1, 2.85])
        for (const x of [-0.92, 0.92]) put(g, cyl(0.07, 0.08, 1.5, shade(c, -0.25), 8), x, -0.55, z);
      for (const x of [-0.92, 0.92]) {
        put(g, cyl(0.07, 0.07, 0.4, shade(c, -0.25), 8), x, 0.2, 2.85);
        put(g, mesh(new THREE.TorusGeometry(0.09, 0.025, 6, 12), "#f4f1ea"), x, 0.32, 2.85, Math.PI / 2);
      }
      put(g, cyl(0.15, 0.12, 0.25, "#7b8cff", 12), 0.65, 0.125, 2.1);
      put(g, ball(0.06, "#ffb366", 8), 0.65, 0.27, 2.1).scale.set(1.6, 0.6, 0.8);
      // entrance arch over the walkway, readable from both sides
      for (const x of [-0.92, 0.92]) put(g, cyl(0.06, 0.07, 2.0, shade(c, -0.25), 8), x, 1.0, -2.8);
      put(g, box(1.95, 0.08, 0.1, shade(c, -0.25)), 0, 1.98, -2.8);
      put(g, box(1.4, 0.4, 0.08, "#ffd166", 0.04), 0, 1.72, -2.8);
      const sign = signMat("🎣 FISHING", "#ffd166", INK, 384, 110);
      put(g, plane(1.3, 0.36, sign), 0, 1.72, -2.755);
      put(g, plane(1.3, 0.36, sign), 0, 1.72, -2.845, 0, Math.PI);
      return g;
    },
  },
  boat: {
    name: "Rowboat", icon: "🚣", w: 1, d: 2, color: "#ff8a7a", box: [0.9, 1.8], solid: false, action: "boat", cat: "beach",
    build(c) {
      const g = G();
      const b = put(g, boatMesh(c), 0, -0.24, 0);
      g.userData.tick = (t) => {
        b.position.y = -0.24 + Math.sin(t * 1.5) * 0.04;
        b.rotation.z = Math.sin(t * 1.1) * 0.05;
        b.rotation.x = Math.sin(t * 0.8) * 0.03;
      };
      return g;
    },
  },
  coffee: {
    name: "Coffee bar", icon: "☕", w: 1, d: 1, color: "#b38cff", action: "coffee", cat: "lounge",
    build(c) {
      const g = G();
      put(g, box(0.9, 0.9, 0.8, c), 0, 0.45, 0);
      put(g, box(0.96, 0.05, 0.86, "#f4f1ea"), 0, 0.92, 0);
      put(g, box(0.45, 0.5, 0.4, "#3a3350"), -0.1, 1.2, -0.12);
      put(g, ball(0.03, flat("#ff5a5a"), 8), -0.1, 1.35, 0.09);
      put(g, cyl(0.06, 0.05, 0.12, "#ffffff"), 0.3, 1.0, 0.2);
      return g;
    },
  },
  arcade: {
    name: "Arcade", icon: "🕹️", w: 1, d: 1, color: "#ff8a7a", action: "arcade", cat: "lounge",
    build(c) {
      const g = G();
      put(g, box(0.75, 1.6, 0.7, c), 0, 0.8, -0.05);
      put(g, plane(0.55, 0.45, arcadeMat()), 0, 1.22, 0.31, -0.15);
      put(g, box(0.75, 0.1, 0.3, shade(c, -0.2)), 0, 0.95, 0.38, 0.3);
      put(g, ball(0.05, "#ff5a5a"), -0.15, 1.05, 0.4);
      for (const x of [0.08, 0.2]) put(g, ball(0.035, x > 0.1 ? "#ffd166" : "#7b8cff"), x, 1.0, 0.44);
      put(g, plane(0.65, 0.18, signMat("PORTO!", "#ffd166", INK, 256, 72)), 0, 1.5, 0.305);
      return g;
    },
  },
  cat: {
    name: "Office cat", icon: "🐈", w: 1, d: 1, color: "#ffb366", solid: false, action: "meow", cat: "decor",
    build(c) {
      const g = G();
      const body = put(g, ball(0.22, c), 0, 0.17, 0);
      body.scale.set(1.3, 0.75, 1);
      put(g, ball(0.16, c), 0, 0.3, 0.22);
      for (const s of [-1, 1]) {
        put(g, cone(0.06, 0.1, c, 4), s * 0.08, 0.44, 0.22, 0, Math.PI / 4, -s * 0.3);
        put(g, box(0.05, 0.012, 0.01, flat(INK)), s * 0.06, 0.32, 0.37);
      }
      const tail = put(g, mesh(new THREE.TorusGeometry(0.15, 0.035, 6, 12, Math.PI), c), 0.1, 0.12, -0.24, 0, 0, 0);
      g.userData.tick = (t) => {
        tail.rotation.y = Math.sin(t * 2) * 0.4;
        body.scale.y = 0.75 + Math.sin(t * 1.5) * 0.03;
      };
      return g;
    },
  },

  // ---------- portfolio stations ----------
  projects_board: {
    name: "Projects board", icon: "📌", w: 2, d: 1, color: "#ff9ecf", box: [1.9, 0.3, -0.3], action: "projects", cat: "portfolio",
    build(c) {
      const g = G();
      const z = -0.3;
      for (const x of [-0.85, 0.85]) put(g, cyl(0.04, 0.04, 2.1, c), x, 1.05, z);
      put(g, box(1.8, 1.2, 0.06, "#d9a066"), 0, 1.25, z);
      const cols = ["#b8c1ff", "#ffd6a5", "#caffbf", "#ffadad", "#9fd8ff", "#fdffb6"];
      cols.forEach((col, i) => {
        const x = -0.55 + (i % 3) * 0.55, y = 1.5 - Math.floor(i / 3) * 0.52, r = (rnd(i) - 0.5) * 0.3;
        const p = put(g, box(0.36, 0.42, 0.02, "#ffffff", 0.01), x, y, z + 0.05, 0, 0, r);
        put(p, plane(0.3, 0.28, flat(col)), 0, 0.04, 0.012);
        put(p, ball(0.025, flat("#ff5a5a"), 8), 0, 0.18, 0.02);
      });
      put(g, plane(1.4, 0.34, signMat("✨ PROJECTS ✨", "#ff9ecf")), 0, 2.1, z + 0.02);
      return g;
    },
  },
  trophy_shelf: {
    name: "Experience shelf", icon: "🏆", w: 3, d: 1, color: "#7b8cff", box: [2.8, 0.5, -0.2], action: "experience", cat: "portfolio",
    build(c) {
      const g = G();
      const z = -0.2;
      put(g, box(2.8, 0.9, 0.5, c), 0, 0.45, z);
      put(g, box(2.8, 1.1, 0.06, shade(c, 0.4)), 0, 1.45, z - 0.22);
      put(g, box(2.7, 0.05, 0.3, shade(c, -0.2)), 0, 1.45, z - 0.07);
      const cup = (x, y, s, col) => {
        put(g, box(0.16 * s, 0.06 * s, 0.16 * s, INK), x, y + 0.03 * s, z);
        put(g, cyl(0.03 * s, 0.03 * s, 0.1 * s, col), x, y + 0.11 * s, z);
        put(g, cyl(0.11 * s, 0.05 * s, 0.2 * s, col), x, y + 0.26 * s, z);
        for (const k of [-1, 1]) put(g, mesh(new THREE.TorusGeometry(0.05 * s, 0.015 * s, 6, 12), col), x + k * 0.11 * s, y + 0.28 * s, z);
      };
      cup(-0.9, 0.9, 1.2, "#ffd166");
      cup(0, 0.9, 1.5, "#ffd166");
      cup(0.9, 0.9, 1.1, "#d6dbe8");
      cup(-0.6, 1.475, 0.8, "#e0a070");
      cup(0.6, 1.475, 0.8, "#ffd166");
      put(g, plane(1.5, 0.32, signMat("🏆 EXPERIENCE", "#ffd166")), 0, 1.85, z - 0.18);
      return g;
    },
  },
  about_desk: {
    name: "About-me desk", icon: "👋", w: 2, d: 1, color: "#6ec6b8", action: "about", cat: "portfolio",
    build(c) {
      const g = G();
      put(g, box(1.9, 1.0, 0.7, c, 0.08), 0, 0.5, 0);
      put(g, box(2.0, 0.06, 0.8, shade(c, 0.5)), 0, 1.03, 0);
      put(g, plane(1.5, 0.38, signMat("ABOUT ME 👋", shade(c, 0.6))), 0, 0.6, 0.355);
      put(g, cyl(0.1, 0.12, 0.03, "#ffd166"), 0.6, 1.07, 0.1);
      put(g, ball(0.08, "#ffd166"), 0.6, 1.1, 0.1).scale.y = 0.8;
      put(g, box(0.5, 0.03, 0.34, "#d6dbe8"), -0.4, 1.07, 0);
      put(g, box(0.5, 0.32, 0.03, "#d6dbe8"), -0.4, 1.23, -0.17, -0.25);
      return g;
    },
  },
  mailbox: {
    name: "Contact mailbox", icon: "📮", w: 1, d: 1, color: "#7b8cff", box: [0.5, 0.5], action: "contact", cat: "portfolio",
    build(c) {
      const g = G();
      put(g, cyl(0.05, 0.05, 1, "#a8703f"), 0, 0.5, 0);
      put(g, box(0.4, 0.34, 0.55, c, 0.12), 0, 1.12, 0);
      put(g, plane(0.3, 0.1, signMat("CONTACT", "#fff7e6", INK, 256, 80)), 0, 1.12, 0.28);
      const flag = put(g, G(), 0.22, 1.1, -0.1);
      put(flag, box(0.03, 0.34, 0.03, "#ff5a5a"), 0, 0.12, 0);
      put(flag, box(0.03, 0.12, 0.16, "#ff5a5a"), 0, 0.24, 0.07);
      g.userData.tick = (t) => (flag.rotation.x = Math.sin(t * 3) * 0.15);
      return g;
    },
  },
  // ---------- people & labels ----------
  npc: {
    name: "Office buddy", icon: "🧑‍💼", w: 1, d: 1, color: "#7b8cff", box: [0.45, 0.45], action: "talk", text: true, cat: "decor",
    build(c, it) {
      const g = G();
      const n = [...String(it.id || "x")].reduce((a, ch) => a + ch.charCodeAt(0), 0);
      const who = buildCharacter({
        skin: LOOK.skin[n % LOOK.skin.length],
        hair: ["bun", "spiky", "long", "short", "ponytail", "cat"][n % 6],
        hairColor: LOOK.hairColor[(n >> 1) % LOOK.hairColor.length],
        shirt: c,
        pants: "#4a5a8a",
        extra: ["headphones", "glasses", "none", "sprout"][n % 4],
      });
      g.add(who.root);
      let last = 0;
      g.userData.tick = (t) => {
        who.update(last ? Math.min(t - last, 0.05) : 0, t, t < (g.userData.waveUntil || 0) ? "wave" : "idle");
        last = t;
      };
      return g;
    },
  },
  floor_label: {
    name: "Floor label", icon: "🏷️", w: 3, d: 1, color: "#5b4a8a", solid: false, text: true, cat: "decor",
    build(c, it) {
      const g = G();
      const mat = canvasMat(512, 128, (ctx, w, h) => {
        ctx.font = `64px 'Patrick Hand', ${FONT}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineWidth = 16;
        ctx.lineJoin = "round";
        ctx.strokeStyle = "#fff7e6";
        ctx.strokeText(it.text || "Room", w / 2, h / 2, w - 30);
        ctx.fillStyle = c;
        ctx.fillText(it.text || "Room", w / 2, h / 2, w - 30);
      });
      put(g, plane(2.9, 0.72, mat), 0, 0.012, 0, -Math.PI / 2);
      return g;
    },
  },
});

// ---------- Blender models ----------
// Each entry builds an item from its Blender model (tools/blender/assets) plus the game-drawn overlays
// (canvas screens, sign text, polaroids) and wires its moving parts. buildItem falls back to the
// procedural CATALOG builder when a model isn't loaded.
const tone = (c, d = -0.15, l = 0.3) => ({ Main: c, MainDark: shade(c, d), MainLight: shade(c, l) });
const special = { Glass: () => glassMat() };
const M = (name, c, extra) => model(name, { colors: c && tone(c), special, ...extra });
// a model inside a pivot group, so per-instance variety (spin, scale) doesn't fight the item's rotation
function varied(name, it, spin = true, sMin = 0.9, sMax = 1.15) {
  const g = G(), m = M(name);
  if (!m) return null;
  const k = rnd((it.x || 0) * 7.3 + (it.z || 0) * 3.1);
  if (spin) m.rotation.y = k * Math.PI * 2;
  m.scale.setScalar(sMin + rnd(k * 91) * (sMax - sMin));
  g.add(m);
  return g;
}
const FROM_MODEL = {
  wall: (c) => M("wall", c, { colors: { Main: c, MainDark: shade(c, -0.06) } }),
  window: (c) => M("window", c, { colors: { Main: c, MainDark: shade(c, -0.06) } }),
  post: (c) => M("post", c, { colors: { Main: c, MainDark: shade(c, -0.06) } }),
  double_door(c) {
    const g = M("double_door", c);
    if (!g) return null;
    const leaves = [g.getObjectByName("leaf_l"), g.getObjectByName("leaf_r")];
    if (!leaves[0] || !leaves[1]) return g;
    const v = new THREE.Vector3(), z = 0.4;
    let open = 0, last = 0, swing = 0;
    g.userData.tick = (t, people = []) => {
      const dt = last ? Math.min(t - last, 0.05) : 0;
      last = t;
      let side = 0, best = 1.7;
      for (const p of people) {
        g.worldToLocal(v.copy(p).setY(1));
        const dist = Math.hypot(v.x, v.z - z);
        if (dist < best && Math.abs(v.x) < 1.4) (best = dist), (side = v.z - z >= 0 ? 1 : -1);
      }
      if (side && !swing) swing = side;
      if (!side && Math.abs(open) < 0.05) swing = 0;
      open += ((side ? -swing * 1.5 : 0) - open) * (1 - Math.exp(-dt * (side ? 9 : 4)));
      leaves[0].rotation.y = -open;
      leaves[1].rotation.y = open;
    };
    return g;
  },
  sign(c, it) {
    const g = M("sign", c);
    if (g) put(g, plane(1.8, 0.5, signMat(it.text || PROFILE.officeName, shade(c, 0.6), INK, 512, 128, false)), 0, 1.5, 0.045);
    return g;
  },
  desk(c) {
    const g = M("desk", c);
    if (g) put(g, plane(0.64, 0.38, screenMat()), 0, 1.1, -0.172);
    return g;
  },
  chair: (c) => M("chair", c),
  whiteboard(c) {
    const g = M("whiteboard", c);
    if (g) put(g, plane(1.7, 1.02, boardMat()), 0, 1.25, -0.215);
    return g;
  },
  bookshelf: (c) => M("bookshelf", c),
  lamp: (c) => M("lamp", c),
  sofa: (c) => M("sofa", c),
  beanbag: (c) => M("beanbag", c),
  coffee_table: (c) => M("coffee_table", c),
  rug: (c) => M("rug", c, { colors: { Main: c, MainLight: shade(c, 0.35) } }),
  plant: (c) => M("plant", c),
  tree: (c, it) => varied("tree", it),
  pine: (c, it) => varied("pine", it, true, 0.85, 1.25),
  palm: (c, it) => varied("palm", it),
  bush: (c, it) => varied(["bush_a", "bush_b", "bush_c"][Math.floor(rnd((it.x || 0) + (it.z || 0) * 5) * 3)], it),
  boulder: (c, it) => varied("boulder", it, true, 0.85, 1.2),
  umbrella: (c) => M("umbrella", c),
  surfboard(c, it) {
    const g = M("surfboard", c);
    if (g) g.children.forEach((m) => (m.rotation.z += (rnd(it.x + it.z * 3) - 0.5) * 0.3));
    return g;
  },
  dock(c) {
    const g = M("dock", c, { colors: { Main: c, MainLight: shade(c, 0.12), MainDark: shade(c, -0.25) } });
    if (!g) return null;
    const sign = signMat("🎣 FISHING", "#ffd166", INK, 384, 110);
    put(g, plane(1.3, 0.36, sign), 0, 1.72, -2.755);
    put(g, plane(1.3, 0.36, sign), 0, 1.72, -2.845, 0, Math.PI);
    return g;
  },
  boat(c) {
    const g = G(), b = boatMesh(c);
    put(g, b, 0, -0.24, 0);
    g.userData.tick = (t) => {
      b.position.y = -0.24 + Math.sin(t * 1.5) * 0.04;
      b.rotation.z = Math.sin(t * 1.1) * 0.05;
      b.rotation.x = Math.sin(t * 0.8) * 0.03;
    };
    return g;
  },
  coffee: (c) => M("coffee", c),
  arcade(c) {
    const g = M("arcade", c, { colors: { Main: c, MainDark: shade(c, -0.2) } });
    if (!g) return null;
    put(g, plane(0.55, 0.45, arcadeMat()), 0, 1.22, 0.315, -0.15);
    put(g, plane(0.65, 0.18, signMat("PORTO!", "#ffd166", INK, 256, 72)), 0, 1.5, 0.315);
    return g;
  },
  cat(c) {
    const g = M("cat", c);
    const tail = g?.getObjectByName("tail");
    if (!g || !tail) return g;
    const body = g.getObjectByName("cat") || g.children[0];
    g.userData.tick = (t) => {
      tail.rotation.y = Math.sin(t * 2) * 0.4;
      body.scale.y = 1 + Math.sin(t * 1.5) * 0.03;
    };
    return g;
  },
  tiki_torch(c) {
    const g = M("tiki_torch", c, { colors: { Main: c, MainDark: shade(c, -0.35) } });
    const flame = g?.getObjectByName("flame");
    if (!g || !flame) return g;
    g.userData.tick = (t) => {
      const f = 1 + Math.sin(t * 17 + c.length) * 0.08 + Math.sin(t * 7.3) * 0.06;
      flame.scale.set(1 / f, f, 1 / f);
      flame.rotation.z = Math.sin(t * 5.1) * 0.08;
    };
    return g;
  },
  mailbox(c) {
    const g = M("mailbox", c, { colors: { Main: c, MainDark: shade(c, -0.2) } });
    if (!g) return null;
    put(g, plane(0.3, 0.1, signMat("CONTACT", "#fff7e6", INK, 256, 80)), 0, 1.12, 0.3);
    const flag = g.getObjectByName("flag");
    if (flag) g.userData.tick = (t) => (flag.rotation.x = Math.sin(t * 3) * 0.15);
    return g;
  },
  projects_board(c) {
    const g = M("projects_board", c);
    if (!g) return null;
    const z = -0.3, cols = ["#b8c1ff", "#ffd6a5", "#caffbf", "#ffadad", "#9fd8ff", "#fdffb6"];
    cols.forEach((col, i) => {
      const x = -0.55 + (i % 3) * 0.55, y = 1.5 - Math.floor(i / 3) * 0.52, r = (rnd(i) - 0.5) * 0.3;
      const p = put(g, box(0.36, 0.42, 0.02, "#ffffff", 0.01), x, y, z + 0.05, 0, 0, r);
      put(p, plane(0.3, 0.28, flat(col)), 0, 0.04, 0.012);
      put(p, ball(0.025, flat("#ff5a5a"), 8), 0, 0.18, 0.02);
    });
    put(g, plane(1.4, 0.34, signMat("✨ PROJECTS ✨", "#ff9ecf")), 0, 2.1, z + 0.02);
    return g;
  },
  trophy_shelf(c) {
    const g = M("trophy_shelf", c, { colors: { Main: c, MainLight: shade(c, 0.4), MainDark: shade(c, -0.2) } });
    if (g) put(g, plane(1.5, 0.32, signMat("🏆 EXPERIENCE", "#ffd166")), 0, 1.85, -0.38);
    return g;
  },
  about_desk(c) {
    const g = M("about_desk", c, { colors: { Main: c, MainLight: shade(c, 0.5) } });
    if (g) put(g, plane(1.5, 0.38, signMat("ABOUT ME 👋", shade(c, 0.6))), 0, 0.6, 0.355);
    return g;
  },
};

export const ACTION_LABEL = {
  projects: "View projects", experience: "View experience", about: "About me", contact: "Contact",
  sit: "Sit", coffee: "Grab coffee", arcade: "Play arcade", meow: "Pet the cat", talk: "Say hi",
  fish: "Go fishing 🎣", boat: "Hop in the boat 🚣",
};
// hand-drawn style icons for the badges (ink stroke, flat fill), same look as the rest of the office
const svg = (body) =>
  `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const ICON = {
  projects: svg(`<path d="M3 7.5a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="#ffd166"/><path d="M3 10.5h18"/><path d="M15.5 13.5l1 1.6 1.8.3-1.3 1.2.3 1.8-1.8-.9-1.6.9.3-1.8-1.3-1.2 1.8-.3z" fill="#fff" stroke-width="1.1"/>`),
  experience: svg(`<path d="M7.5 4h9v5a4.5 4.5 0 0 1-9 0z" fill="#ffd166"/><path d="M7.5 6H5a3 3 0 0 0 3 4.2M16.5 6H19a3 3 0 0 1-3 4.2"/><path d="M12 13.5V16M8.5 20.5h7l-1-4.5h-5z" fill="#ffb366"/>`),
  about: svg(`<rect x="3" y="5" width="18" height="14" rx="3" fill="#bdebe4"/><circle cx="9" cy="10.5" r="2.4" fill="#ffd6a5"/><path d="M5.3 17a3.7 3.7 0 0 1 7.4 0z" fill="#ff8fb1"/><path d="M14.5 9.5h3.5M14.5 13h2.5"/>`),
  contact: svg(`<rect x="3" y="6" width="18" height="13" rx="2.5" fill="#ff9ecf"/><path d="m3.6 7.6 8.4 6.2 8.4-6.2" fill="#ffd0e4"/>`),
  talk: svg(`<path d="M4 6.5a2.5 2.5 0 0 1 2.5-2.5h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 3.5V16A2.5 2.5 0 0 1 4 13.5z" fill="#fff"/><circle cx="8.5" cy="10" r="1" fill="${INK}" stroke="none"/><circle cx="12" cy="10" r="1" fill="${INK}" stroke="none"/><circle cx="15.5" cy="10" r="1" fill="${INK}" stroke="none"/>`),
  fish: svg(`<path d="M2.8 12c3-5 10.5-6 14.2 0-3.7 6-11.2 5-14.2 0z" fill="#7fd1ff"/><path d="m17 12 4.2-3.4v6.8z" fill="#7fd1ff"/><path d="M11 9.3c.8 1.7.8 3.7 0 5.4"/><circle cx="6.8" cy="11.2" r="1" fill="${INK}" stroke="none"/>`),
  boat: svg(`<path d="M12 3v12"/><path d="M12.6 4l6 10h-6z" fill="#fff"/><path d="M11.2 6.5 6 14h5.2z" fill="#ffd6a5"/><path d="M3 16h18l-2.8 4H5.8z" fill="#ff8a7a"/>`),
};
// floating badges above interactive stations
const MARKER = {
  projects: "Projects", experience: "Experience", about: "About me", contact: "Contact", fish: "Fishing", boat: "Boat", talk: "",
};

// tiles covered, center, and collision box (world space) for an item
export function geom(it) {
  const def = CATALOG[it.type];
  const odd = it.rot & 1;
  const w = odd ? def.d : def.w, d = odd ? def.w : def.d;
  const cx = it.x + w / 2, cz = it.z + d / 2;
  const [bw, bd, oz = 0] = def.box || [def.w - 0.1, def.d - 0.1];
  const [ox, oz2] = [[0, oz], [oz, 0], [0, -oz], [-oz, 0]][it.rot & 3];
  const hw = (odd ? bd : bw) / 2, hd = (odd ? bw : bd) / 2;
  return { w, d, cx, cz, minX: cx + ox - hw, maxX: cx + ox + hw, minZ: cz + oz2 - hd, maxZ: cz + oz2 + hd };
}

// One mesh per material instead of dozens of tiny ones: far fewer draw calls (x2 with outlines).
const KEEP = new Set(["position", "normal", "uv", "color"]); // color: painterly vertex-colored foliage
function mergeStatic(g) {
  g.updateMatrixWorld(true);
  const byMat = new Map();
  g.traverse((o) => o.isMesh && (byMat.get(o.material) ?? byMat.set(o.material, []).get(o.material)).push(o));
  const out = G();
  for (const [mat, meshes] of byMat) {
    const geos = meshes.map((m) => {
      const geo = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld);
      for (const k of Object.keys(geo.attributes)) if (!KEEP.has(k)) geo.deleteAttribute(k);
      if (!geo.attributes.uv && meshes.some((x) => x.geometry.attributes.uv)) geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
      m.geometry.dispose();
      return geo;
    });
    const merged = new THREE.Mesh(mergeGeometries(geos), mat);
    geos.forEach((x) => x.dispose());
    merged.castShadow = meshes.some((m) => m.castShadow);
    merged.receiveShadow = true;
    out.add(merged);
  }
  return out;
}

export function buildItem(it, ghost = false) {
  const def = CATALOG[it.type];
  const c = it.color || def.color;
  let g = FROM_MODEL[it.type]?.(c, it) || def.build(c, it);
  if (!g.userData.tick) g = mergeStatic(g); // animated items keep their moving parts
  const { cx, cz } = geom(it);
  g.position.set(cx, 0, cz);
  g.rotation.y = (it.rot & 3) * (Math.PI / 2);
  g.userData.item = it;
  if (def.fade)
    g.traverse((m) => {
      if (!m.material) return;
      m.material = m.material.clone();
      m.material.userData.own = true;
    });
  if (!ghost && def.action in MARKER) {
    const el = document.createElement("div");
    el.className = "marker" + (def.action === "talk" ? " small" : "");
    // CSS2DRenderer owns the outer transform; the inner .mk does the bobbing
    el.innerHTML = `<span class="mk"><b></b><i></i></span>`;
    el.firstChild.style.setProperty("--c", it.color || def.color);
    el.querySelector("b").textContent = MARKER[def.action];
    el.querySelector("i").innerHTML = ICON[def.action]; // trusted constant markup
    const y = { talk: 2.05, fish: 1.6, boat: 1.3, about: 1.9 }[def.action] ?? 2.6;
    // dock: badge over the fishing spot; about desk: off to the side so it doesn't cover the receptionist's
    put(g, new CSS2DObject(el), def.action === "about" ? -0.75 : 0, y, def.action === "fish" ? 2.5 : 0);
    g.userData.marker = el;
  }
  return g;
}

export function floorColor(x, z) {
  const k = (x + z) % 2;
  if (z <= 7 && x <= 12) return k ? "#dcf4ef" : "#c9ece6"; // project lab: seafoam
  if (z <= 7) return k ? "#ffe6da" : "#ffd8c8"; // hall of experience: coral
  return k ? "#fff6e6" : "#f8e8cc"; // lobby: sandstone
}

export function defaultLayout() {
  let n = 0;
  const items = [];
  const add = (type, x, z, rot = 0, extra = {}) => items.push({ id: "d" + n++, type, x, z, rot, ...extra });

  // outer walls (each wall hugs the inward edge of its tile; corner posts close the joints)
  for (let x = 1; x < W - 1; x++) add(x % 3 === 1 ? "window" : "wall", x, 0, 0);
  add("post", 0, 0, 0);
  add("post", W - 1, 0, 3);
  add("post", 0, D - 1, 1);
  add("post", W - 1, D - 1, 2);
  for (let z = 1; z < D - 1; z++) {
    add(z % 4 === 2 ? "window" : "wall", 0, z, 1);
    add(z % 4 === 2 ? "window" : "wall", W - 1, z, 3);
  }
  // front: mostly glass, a solid pier every third tile and beside the door
  for (let x = 1; x < W - 1; x++) if (x !== 11 && x !== 12) add(x % 3 === 0 || x === 10 || x === 13 ? "wall" : "window", x, D - 1, 2);
  // inner walls with doorways
  for (let z = 1; z <= 7; z++) add("wall", 12, z, 1);
  for (let x = 1; x < W - 1; x++) if (![5, 6, 20, 21].includes(x)) add("wall", x, 7, 0);
  add("double_door", 11, D - 1, 2);
  add("double_door", 5, 7, 0, { color: "#3a3350" });
  add("double_door", 20, 7, 0, { color: "#3a3350" });

  // project lab
  add("projects_board", 5, 1);
  add("whiteboard", 9, 1);
  add("plant", 1, 1);
  add("plant", 11, 1);
  for (const x of [2, 5, 9]) {
    add("desk", x, 3);
    add("chair", x, 4, 2);
  }
  add("lamp", 1, 6);
  add("beanbag", 3, 6, 2, { color: "#ffd166" });
  add("plant", 11, 6);

  // hall of experience
  add("bookshelf", 13, 1);
  add("trophy_shelf", 15, 1);
  add("bookshelf", 19, 1, 0, { color: "#8a6bd1" });
  add("plant", 22, 1);
  add("rug", 15, 3, 0, { color: "#ffd6a5" });
  add("sofa", 15, 6, 2, { color: "#7b8cff" });
  add("lamp", 22, 6);
  add("plant", 13, 6);

  // lobby
  add("sign", 11, 8, 0, { text: PROFILE.officeName });
  add("about_desk", 11, 10);
  add("mailbox", 14, 15, 2);
  add("plant", 10, 16);
  add("plant", 13, 16);
  add("coffee", 1, 9, 1);
  add("plant", 1, 8);
  add("rug", 3, 11);
  add("coffee_table", 4, 12);
  add("beanbag", 2, 12, 1);
  add("beanbag", 6, 12, 3, { color: "#ff8a7a" });
  add("sofa", 3, 14, 2);
  add("cat", 4, 10);
  add("lamp", 1, 16);
  add("arcade", 22, 9, 3);
  add("arcade", 22, 10, 3, { color: "#7b8cff" });
  for (const x of [16, 19]) {
    add("desk", x, 12);
    add("chair", x, 13, 2, { color: "#ff9ecf" });
  }
  add("plant", 22, 16);

  // room labels + office buddies
  add("floor_label", 5, 5, 0, { text: "Project Lab" });
  add("floor_label", 19, 4, 0, { text: "Experience Hall", color: "#b86e12" });
  add("floor_label", 11, 13, 0, { text: "✨ Lobby ✨", color: "#2f8a7c" });
  add("npc", 12, 9, 0, { text: `Welcome! I'm the receptionist (and part-time plant whisperer 🌱). ${PROFILE.name}'s story is on this desk 👉`, color: "#6ec6b8" });
  add("npc", 4, 2, 0, { text: "Psst… the projects board is right behind me 📌", color: "#ff8a7a" });

  // beach + garden (island: rx = W/2 + 16, rz = D/2 + 16, so the shore runs ~16 m out from the walls)
  for (const [x, z] of [[-3, 8], [-2, 14], [-1, 4], [26, 8], [27, 13], [25, 3], [4, 24], [21, 25], [9, 29], [26, 30], [-1, 19], [24, 20],
    [8, -2], [16, -2], [-10, 6], [-9, 16], [-7, 26], [34, 8], [33, 18], [31, 27], [4, -9], [20, -9], [-6, -4], [30, -4], [1, 31]])
    add("palm", x, z);
  add("umbrella", 4, 30);
  add("umbrella", 21, 31, 0, { color: "#7b8cff" });
  add("umbrella", -10, 10, 1, { color: "#ffd166" });
  add("surfboard", 14, 19);
  add("surfboard", 15, 19, 0, { color: "#ff9ecf" });
  add("surfboard", 33, 12, 3, { color: "#ffd166" });
  add("beanbag", 7, 31, 0, { color: "#ff8a7a" });
  add("cat", 11, 31);
  add("dock", 16, 34); // reaches out past the foam line so the far end and the boat float
  add("boat", 18, 38);
  // garden behind and beside the office: fluffy trees, mossy rocks; torches light the way to the dock
  for (const [x, z, color] of [[-4, 1], [28, 2, "#7fcf6a"], [3, -3], [20, -3, "#5fb874"], [-4, 13, "#7fcf6a"], [28, 16], [12, -4, "#8fd36e"],
    [-11, 0], [33, 1, "#7fcf6a"], [9, -10, "#5fb874"], [27, -9], [-12, 12, "#8fd36e"], [37, 14], [-9, 21, "#5fb874"]])
    add("tree", x, z, 0, color ? { color } : {});
  for (const [x, z] of [[-5, 6], [29, 10], [6, -4], [30, 22], [-3, 23], [-14, 7], [38, 21], [15, -11]]) add("boulder", x, z, (x + z) & 3);
  // a stand of firs behind the office, like the conifer woods in the reference
  for (const [x, z] of [[0, -6], [6, -7], [17, -6], [23, -6], [-8, -2], [32, -1], [-13, 4], [35, 6], [13, -8]]) add("pine", x, z);
  for (const [x, z] of [[10, 20], [14, 21], [12, 26], [17, 27], [14, 31], [19, 32], [3, 27], [24, 27]]) add("tiki_torch", x, z);

  // floor only inside the walls: the outer ring of tiles is beach (the front door keeps a doorstep)
  const floor = {};
  for (let x = 0; x < W; x++) for (let z = 0; z < D; z++)
    if ((x === 0 || z === 0 || x === W - 1 || z === D - 1) && !(z === D - 1 && (x === 11 || x === 12))) floor[`${x},${z}`] = "none";
  return { items, floor, size: [W, D] };
}
