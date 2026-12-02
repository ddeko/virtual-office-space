// Hand-drawn UI icons: ink outline + flat pastel fill, same look as the station pins. Replaces emoji everywhere in the UI.
import { INK } from "./kit.js";

const Y = "#ffd166", P = "#ff8fb1", B = "#7fd1ff", M = "#bdebe4", O = "#ffb366", V = "#b38cff", G = "#7fd18b", R = "#ff8a7a", W = "#fff", T = "#c98b5e", S = "#ffd6a5";
const dot = (x, y, r = 1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}" stroke="none"/>`;
const rays = (cx, cy, r1, r2, n = 8) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    return `M${(cx + c * r1).toFixed(1)} ${(cy + s * r1).toFixed(1)}L${(cx + c * r2).toFixed(1)} ${(cy + s * r2).toFixed(1)}`;
  }).join("");
const sun = (cx, cy, r) => `<path d="${rays(cx, cy, r + 1.6, r + 3.4)}"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="${Y}"/>`;
const cloud = `<path d="M7 19a3.5 3.5 0 0 1 .4-7 5 5 0 0 1 9.4 1.2A3 3 0 0 1 17 19z" fill="${W}"/>`;
const hill = `<path d="M2.5 19.5h19"/>`;

const ICONS = {
  // ----- toolbar and panels
  door: `<path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21z" fill="${O}"/><path d="M3.5 21h17"/><circle cx="15" cy="12.5" r="1" fill="${INK}" stroke="none"/>`,
  island: `<path d="M2.500 20c2.500-6 16.500-6 19 0z" fill="${Y}"/><path d="M12 15c0-3 .2-5 1-7" fill="none" stroke-width="2.200"/><path d="M13 8C11 5 8 5 6 7c3-.5 5 .2 7 1zM13 8c1.500-3 4.500-3.500 6.500-1.500C16.500 6 15 6.800 13 8z" fill="${G}"/>`,
  folder: `<path d="M3 7.5a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="${Y}"/><path d="M3 10.5h18"/>`,
  shirt: `<path d="M8.5 4 3.5 7l2 4 2.5-1.2V20h8V9.8L18.5 11l2-4-5-3c-.5 1.5-1.8 2.3-3.5 2.3S9 5.5 8.5 4z" fill="${B}"/>`,
  camera: `<path d="M3 8.5A1.5 1.5 0 0 1 4.5 7h2L8 5h5l1.5 2h5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z" fill="${V}"/><circle cx="12" cy="12.5" r="3.3" fill="${W}"/>`,
  hammer: `<path d="M13 9 4.5 17.5a1.8 1.8 0 0 0 2.5 2.5L15.5 11.5z" fill="${T}"/><path d="M11 5.5 15 3l5.5 5.5-2.5 4-2.5-2.5-3.5-3.5z" fill="${B}"/>`,
  link: `<path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3L12 6.3" fill="none"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1" fill="none"/><path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3L12 6.3M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1" stroke="${P}" stroke-width="4.4" fill="none"/><path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3L12 6.3M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1" fill="none"/>`,
  sparkle: `<path d="M12 3c.8 4.6 2.4 6.2 7 7-4.6.8-6.2 2.4-7 7-.8-4.6-2.4-6.2-7-7 4.6-.8 6.2-2.4 7-7z" fill="${Y}"/><path d="M19 15.5c.3 1.6.9 2.2 2.5 2.5-1.6.3-2.2.9-2.5 2.5-.3-1.6-.9-2.2-2.5-2.5 1.6-.3 2.2-.9 2.5-2.5z" fill="${P}" stroke-width="1.2"/>`,
  wave: `<path d="M8 12.5V6.5a1.4 1.4 0 0 1 2.8 0V11m0-5.5V4.5a1.4 1.4 0 0 1 2.8 0V11m0-4.5a1.4 1.4 0 0 1 2.8 0V12m0-3.2a1.4 1.4 0 0 1 2.8 0v5.2c0 4-2.7 6.5-6.2 6.5-3 0-4.6-1.6-6-4l-2-3.6a1.4 1.4 0 0 1 2.4-1.4L8 13.5" fill="${S}"/>`,
  dance: `<circle cx="12" cy="5" r="2.6" fill="${S}"/><path d="M12 8.5 8 17h8z" fill="${P}"/><path d="M9.5 11 6 7.500M14.500 11 18 7.500M10 17l-1 4M14 17l1 4" fill="none"/>`,
  jump: `<path d="M12 20V6M6 11.5 12 5l6 6.5" fill="none"/><path d="M12 5l-6 6.5h12z" fill="${Y}"/><path d="M12 11.5V20" />`,
  dice: `<rect x="4" y="4" width="16" height="16" rx="4" fill="${W}"/>${dot(9, 9)}${dot(15, 9)}${dot(12, 12)}${dot(9, 15)}${dot(15, 15)}`,
  check: `<path d="M4.5 12.5 9.5 17.5 19.5 6.5" stroke="${G}" stroke-width="5" fill="none"/><path d="M4.5 12.5 9.5 17.5 19.5 6.5" fill="none"/>`,
  hand: `<path d="M7 12V6a1.4 1.4 0 0 1 2.8 0v4.5m0-6a1.4 1.4 0 0 1 2.8 0V11m0-5a1.4 1.4 0 0 1 2.8 0v5.5m0-3.2a1.4 1.4 0 0 1 2.8 0v5.2c0 4-2.7 6.5-6.2 6.5-3 0-4.6-1.6-6-4l-1.7-3.2a1.4 1.4 0 0 1 2.4-1.4L7 13" fill="${S}"/>`,
  pointer: `<path d="M9 4.5a1.5 1.5 0 0 1 3 0V11l5.2 1.5a2 2 0 0 1 1.3 2.7L17 19.5a2.5 2.5 0 0 1-2.3 1.5H11a3 3 0 0 1-2.4-1.2L5.5 15.5a1.4 1.4 0 0 1 2.2-1.7L9 15z" fill="${S}"/>`,
  palette: `<path d="M12 3.5C6.8 3.5 3 7 3 11.5c0 4.5 3.5 8 8 8 1.8 0 2.2-1.4 1.3-2.6-.9-1.2-.2-2.9 1.4-2.9H17c2.2 0 4-1.5 4-3.5C21 6.5 17 3.5 12 3.5z" fill="${Y}"/>${dot(7.5, 11, 1.3).replace(INK, P)}${dot(10.5, 7.5, 1.3).replace(INK, B)}${dot(15, 8, 1.3).replace(INK, G)}`,
  brick: `<rect x="3" y="5" width="18" height="14" rx="2" fill="${R}"/><path d="M3 9.7h18M3 14.3h18M9 5v4.7M15 9.7v4.6M9 14.3V19"/>`,
  house: `<path d="M4.5 11 12 4l7.5 7v8.5h-15z" fill="${Y}"/><path d="M3 11.5 12 3.5l9 8" fill="none"/><path d="M10 19.5v-5h4v5" fill="${R}"/>`,
  trash: `<path d="M6 8h12l-1 11.5a1.5 1.5 0 0 1-1.5 1.3h-7A1.5 1.5 0 0 1 7 19.5z" fill="${B}"/><path d="M4.5 8h15M9.5 8V5.5h5V8M10 11.5v5M14 11.5v5"/>`,
  window: `<rect x="4" y="4" width="16" height="16" rx="2" fill="${B}"/><path d="M12 4v16M4 12h16"/>`,
  ruler: `<path d="M3.5 15.5 15.5 3.5 20.5 8.5 8.5 20.5z" fill="${Y}"/><path d="m7 12 2.5 2.5M10 9l2 2M13 6l2.5 2.5"/>`,
  save: `<path d="M4.5 4.5h12l3 3v12h-15z" fill="${B}"/><path d="M8 4.5V9h7V4.5M7.5 19.5v-6h9v6" fill="${W}"/>`,
  undo: `<path d="M9 6 4.5 10.5 9 15" fill="none"/><path d="M5 10.5h9a5 5 0 0 1 0 10h-3" fill="none"/>`,
  broom: `<path d="m19.5 3.5-8 8" /><path d="M10 10.5 14 14.5 10.5 20.5h-6l1-4z" fill="${Y}"/><path d="M7 17l1.5-1.5M9.5 18.5 11 17"/>`,
  pin: `<path d="M14.5 3.5 20.5 9.5l-3 1-3 4-2.5-2.5-6 6M9 12 14.5 3.5" fill="none"/><path d="M14.5 3.5 20.5 9.5l-3 1-3 4-5.5-5.5 4-3z" fill="${R}"/><path d="m8.5 15-5 5.5"/>`,
  trophy: `<path d="M7.5 4h9v5a4.5 4.5 0 0 1-9 0z" fill="${Y}"/><path d="M7.5 6H5a3 3 0 0 0 3 4.2M16.5 6H19a3 3 0 0 1-3 4.2"/><path d="M12 13.5V16M8.5 20.5h7l-1-4.5h-5z" fill="${O}"/>`,
  mailbox: `<path d="M5 20.5V12a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v8.5z" fill="${B}"/><path d="M12 7V4h4v3M9 20.5v-6h6v6" /><rect x="9" y="12" width="6" height="2.5" rx="1" fill="${W}"/>`,
  sprout: `<path d="M12 21v-9" /><path d="M12 12C12 8 9.5 6 5 6c0 4 2.5 6 7 6zM12 14c0-3 2-5 6-5 0 3-2 5-6 5z" fill="${G}"/>`,
  refresh: `<path d="M19 12a7 7 0 0 1-12.5 4.3M5 12a7 7 0 0 1 12.5-4.3" fill="none"/><path d="M18.5 3.5v5h-5M5.5 20.5v-5h5" fill="none"/>`,
  monitor: `<rect x="3" y="4.5" width="18" height="12" rx="2" fill="${B}"/><path d="M9 20h6M12 16.5V20"/><path d="M6.5 8.5h6M6.5 11.5h4" stroke-width="1.4"/>`,
  sofa: `<path d="M5 11V8.5A2.5 2.5 0 0 1 7.5 6h9A2.5 2.5 0 0 1 19 8.5V11" fill="${P}"/><path d="M3 12.5a2 2 0 0 1 4 0V14h10v-1.5a2 2 0 0 1 4 0v5H3z" fill="${P}"/><path d="M5.5 18.5v2M18.5 18.5v2"/>`,
  plant: `<path d="M7.5 14h9l-1.2 6.5h-6.6z" fill="${R}"/><path d="M12 14V9" /><path d="M12 10C12 6.5 9.5 5 6 5.5c.3 3.5 2.8 5 6 4.5zM12 8.5c0-3 2-5 5.5-4.5-.3 3-2.5 4.800-5.500 4.500z" fill="${G}"/>`,
  beach: `<path d="M3 19.5c3-1.800 15-1.800 18 0" fill="${Y}"/><path d="M12 18V8"/><path d="M4.500 11a8 7 0 0 1 15 0z" fill="${R}"/><path d="M12 11c-1.500-2.200-1.500-4.800 0-7.500M12 11c1.500-2.200 1.500-4.800 0-7.500" stroke-width="1.2"/>`,
  // ----- time of day
  sun: `${sun(12, 12, 4.5)}`,
  sunrise: `<path d="M12 4v3M5 8.500l2 2M19 8.500l-2 2M2.500 17h19M6 17a6 6 0 0 1 12 0z"/><path d="M6 17a6 6 0 0 1 12 0z" fill="${O}"/><path d="M4 20.500h16"/>`,
  sunset: `<path d="M12 5v3M5 9.500l2 2M19 9.500l-2 2M2.500 18h19"/><path d="M6 18a6 6 0 0 1 12 0z" fill="${R}"/><path d="M6 21h12"/>`,
  moon: `<path d="M19 14.500A8 8 0 0 1 9.500 5 8 8 0 1 0 19 14.500z" fill="${Y}"/>${dot(14.500, 14, .9)}`,
  suncloud: `${sun(9, 9, 3.500)}${cloud.replace("M7 19", "M9 21").replace("a3.5 3.5 0 0 1 .4-7 5 5 0 0 1 9.4 1.2A3 3 0 0 1 17 19z", "a3.5 3.5 0 0 1 .4-7 5 5 0 0 1 9.4 1.2A3 3 0 0 1 19 21z")}`,
  // ----- catalog
  post: `<rect x="9" y="4" width="6" height="16" rx="1.500" fill="${W}"/>`,
  sign: `<rect x="3.500" y="4.500" width="17" height="9" rx="2" fill="${Y}"/><path d="M12 13.500V20.500M9 20.500h6"/><path d="M7 8h10M7 10.800h6" stroke-width="1.400"/>`,
  desk: `<rect x="3" y="9" width="18" height="3" rx="1" fill="${Y}"/><path d="M5 12v8M19 12v8"/><rect x="8" y="3.500" width="8" height="5.500" rx="1" fill="${B}"/>`,
  chair: `<path d="M7 4h10v7H7z" fill="${V}"/><path d="M6 11h12v3H6z" fill="${V}"/><path d="M8 14l-1 6M16 14l1 6"/>`,
  board: `<rect x="3.500" y="4.500" width="17" height="12" rx="1.500" fill="${W}"/><path d="M6.500 12.500c2-4 4 1 6-2.500M15 8h3M15 11h2" stroke-width="1.500"/><path d="M8 20.500l1.500-4M16 20.500l-1.500-4"/>`,
  books: `<rect x="4" y="4" width="4.500" height="16" rx="1" fill="${R}"/><rect x="9.500" y="6" width="4.500" height="14" rx="1" fill="${B}"/><path d="M15.500 20 18 5.500l3.500.8-2.400 14.200z" fill="${Y}"/>`,
  lamp: `<path d="M12 12v8M8.500 20.500h7" /><path d="M7 12 9 4.500h6L17 12z" fill="${Y}"/>`,
  torch: `<path d="M10.500 11 11.200 21h1.600L13.500 11z" fill="${T}"/><path d="M12 3c3 3 4 5 4 6.500a4 4 0 0 1-8 0C8 8 9 6.500 12 3z" fill="${O}"/><path d="M12 8c1.300 1.500 1.800 2.500 1.800 3.300a1.800 1.800 0 0 1-3.600 0c0-.800.500-1.800 1.800-3.300z" fill="${Y}" stroke-width="1.200"/>`,
  bush: `<path d="M3 19a4 4 0 0 1 2-7 4.500 4.500 0 0 1 7-3.500 4.500 4.500 0 0 1 7 3.500 4 4 0 0 1 2 7z" fill="${G}"/><path d="M8 15.500c1-.8 2-.8 3 0" stroke-width="1.300"/>`,
  rock: `<path d="M3.500 19 6 11l4-4.500 5 1.500 4.500 5L21 19z" fill="#c4bfd2"/><path d="M10 6.500 11 12l-5 -1M14.500 12 13.500 19" stroke-width="1.300"/>`,
  bean: `<path d="M5 14c0-5 4-9 9-9 3.500 0 5.500 2.500 5 6-.5 5.500-5 9-9.500 9C6.500 20 5 17.500 5 14z" fill="${G}"/><path d="M9 11c2.500.5 3.500 3 3.500 5.500" stroke-width="1.400"/>`,
  donut: `<circle cx="12" cy="12" r="8.500" fill="${P}"/><circle cx="12" cy="12" r="2.800" fill="${W}"/><path d="M7 7.500l1 1.500M16 6.500l-1 1.800M17.500 14l-1.800.5M8 16.500l1.500-1" stroke="${W}" stroke-width="1.500"/>`,
  rug: `<ellipse cx="12" cy="12" rx="9" ry="6.500" fill="${V}"/><ellipse cx="12" cy="12" rx="5" ry="3.200" fill="${M}" stroke-width="1.300"/>`,
  tree: `<path d="M12 21v-6" stroke-width="2.200"/><path d="M5 13a4.500 4.500 0 0 1 1.500-8 5.500 5.500 0 0 1 11 0A4.500 4.500 0 0 1 19 13c0 2-3 3-7 3s-7-1-7-3z" fill="${G}"/>`,
  fir: `<path d="M12 21v-3"/><path d="M12 3 6.500 10h3L5 15.500h4L4.500 19h15L15 15.500h4L14.500 10h3z" fill="#5cbf73"/>`,
  palm: `<path d="M12.500 21c.5-4 .5-7-.5-11" fill="none" stroke-width="2.200"/><path d="M12 10C9.500 6 6 6 3.500 8.500 7 8 9 8.800 12 10zM12 10c2.500-4 6-4 8.500-1.500C17 8 15 8.800 12 10zM12 10C11 6.500 11.500 4.500 13 3 13.500 6 13 8 12 10z" fill="${G}"/>`,
  umbrella: `<path d="M12 11V21"/><path d="M3 11a9 8 0 0 1 18 0z" fill="${R}"/><path d="M9 11c0-4 1-6.500 3-8M15 11c0-4-1-6.500-3-8" stroke-width="1.300"/>`,
  surf: `<path d="M12 2.500c3.500 3.500 4.500 12 0 19-4.500-7-3.500-15.500 0-19z" fill="${B}"/><path d="M12 6v12" stroke-width="1.400"/>`,
  rod: `<path d="M3.500 20.500 16.500 4" /><path d="M16.500 4c3.500-.5 5 2.500 4.500 6" fill="none"/><circle cx="20.500" cy="14.500" r="2" fill="${R}"/><path d="M20.800 10v2.500"/><path d="M5.500 18l1.500 1.500" stroke="${Y}" stroke-width="3"/>`,
  boat: `<path d="M12 3v12"/><path d="M12.600 4l6 10h-6z" fill="${W}"/><path d="M11.200 6.500 6 14h5.200z" fill="${S}"/><path d="M3 16h18l-2.800 4H5.800z" fill="${R}"/>`,
  coffee: `<path d="M5 9h11v6a4.500 4.500 0 0 1-4.500 4.500h-2A4.500 4.500 0 0 1 5 15z" fill="${V}"/><path d="M16 10.500h1.500a2.500 2.500 0 0 1 0 5H16" /><path d="M8 3.500c-.8 1.200.8 2 0 3.200M12 3.500c-.8 1.200.8 2 0 3.200" stroke-width="1.400"/>`,
  joystick: `<rect x="4" y="13" width="16" height="7" rx="2" fill="${R}"/><path d="M12 13V8" /><circle cx="12" cy="6" r="2.800" fill="${Y}"/><circle cx="8" cy="16.500" r="1" fill="${INK}" stroke="none"/><circle cx="16.500" cy="16.500" r="1" fill="${INK}" stroke="none"/>`,
  cat: `<path d="M5 20V11l-1.500-6.500 5 2.500h7l5-2.500L19 11v9z" fill="${O}"/><circle cx="9.500" cy="12.500" r="1" fill="${INK}" stroke="none"/><circle cx="14.500" cy="12.500" r="1" fill="${INK}" stroke="none"/><path d="M11 15l1 1 1-1M12 16v1.500"  stroke-width="1.200"/>`,
  person: `<circle cx="12" cy="7.500" r="3.800" fill="${S}"/><path d="M4.500 20.500a7.500 6.500 0 0 1 15 0z" fill="${B}"/>`,
  tag: `<path d="M3.500 12.500V4.500a1 1 0 0 1 1-1h8l8 8a1.500 1.500 0 0 1 0 2.100l-6 6a1.500 1.500 0 0 1-2.100 0z" fill="${Y}"/>${dot(8, 8, 1.300)}`,
  // ----- portfolio
  doc: `<path d="M6 3.500h8l4.500 4.500V20.500H6z" fill="${W}"/><path d="M14 3.500V8h4.500M8.500 12.500h7M8.500 15.500h7" stroke-width="1.400"/>`,
  scales: `<path d="M12 4v16M7.500 20.500h9M5 7h14"/><path d="M5 7 2.500 13.500a3 3 0 0 0 5 0zM19 7l-2.500 6.500a3 3 0 0 0 5 0z" fill="${Y}"/>`,
  box: `<path d="M3.500 8 12 4l8.500 4v9L12 21l-8.500-4z" fill="${T}"/><path d="M3.500 8 12 12l8.500-4M12 12v9"/><path d="M7.500 6l8.500 4" stroke-width="1.300"/>`,
  leaf: `<path d="M4.500 19.500C4 11 9 5 20 4.500 20 15 14.500 20 4.500 19.500z" fill="${G}"/><path d="M4.500 19.500C9 15 12 11.500 15.500 8.500"/>`,
  steth: `<path d="M6 3.500v6a4 4 0 0 0 8 0v-6" fill="none"/><path d="M10 13.500v1.500a4.500 4.500 0 0 0 9 0v-1.800" fill="none"/><circle cx="19" cy="11.500" r="2.200" fill="${Y}"/>`,
  briefcase: `<rect x="3" y="7.500" width="18" height="12" rx="2.500" fill="${T}"/><path d="M9 7.500V5.500a1.500 1.500 0 0 1 1.500-1.500h3A1.500 1.500 0 0 1 15 5.500v2M3 13h18M11 13v2h2v-2" />`,
  octopus: `<path d="M5 12a7 7 0 0 1 14 0v3.500c0 1.500-1.500 1.500-2 .5s-1.500-1-1.700.5c-.2 1.800-1.800 2-2.300.5-.5 1.500-2.200 1.300-2.500-.5-.3 1.500-1.800 1.300-2.200.5-.5 1-1.800.8-2.300-.5-.5 1-2 .8-2-.5z" fill="${V}"/><circle cx="9.500" cy="11.500" r="1.200" fill="${INK}" stroke="none"/><circle cx="14.500" cy="11.500" r="1.200" fill="${INK}" stroke="none"/>`,
  coder: `<circle cx="12" cy="6.500" r="3.500" fill="${S}"/><path d="M8.500 6c0-3 7-3 7 0" fill="${T}"/><rect x="5" y="12.500" width="14" height="8" rx="1.500" fill="${B}"/><path d="M3 20.500h18"/>${dot(12,16.500,1.200).replace(INK,W)}`,
  letter: `<rect x="3" y="6" width="18" height="13" rx="2.500" fill="${P}"/><path d="m3.600 7.600 8.400 6.200 8.400-6.200" fill="${W}"/>`,
};

// emoji → icon name, so existing data (catalog, portfolio) can keep an emoji key and still render hand-drawn art
const BY_EMOJI = {
  "🧱": "brick", "🪟": "window", "◾": "post", "🚪": "door", "🪧": "sign", "🖥️": "desk", "🪑": "chair", "📋": "board", "📚": "books",
  "💡": "lamp", "🔥": "torch", "🌿": "bush", "🪨": "rock", "🛋️": "sofa", "🫘": "bean", "🍩": "donut", "🟣": "rug", "🪴": "plant",
  "🌳": "tree", "🌲": "fir", "🌴": "palm", "⛱️": "umbrella", "🏄": "surf", "🎣": "rod", "🚣": "boat", "☕": "coffee", "🕹️": "joystick",
  "🐈": "cat", "📌": "pin", "🏆": "trophy", "👋": "wave", "📮": "mailbox", "🧑‍💼": "person", "🏷️": "tag",
  "🏝️": "island", "📄": "doc", "⚖️": "scales", "🏡": "house", "📦": "box", "🏠": "house", "🥬": "leaf", "🩺": "steth", "💼": "briefcase",
  "🐙": "octopus", "💌": "letter", "🧑‍💻": "coder", "📁": "folder", "🏖️": "beach", "🔄": "refresh", "🌅": "sunrise", "☀️": "sun", "🌇": "sunset",
  "🌆": "sunset", "🌙": "moon", "🌤️": "suncloud", "🌞": "sun", "🌱": "sprout", "🔨": "hammer", "✨": "sparkle",
};

export const ico = (name) => {
  const body = ICONS[name] ?? ICONS[BY_EMOJI[name]];
  return body
    ? `<span class="ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${body}</svg></span>`
    : name;
};

// static HTML: <i data-i="folder"></i> becomes the icon
export const hydrate = (root = document) => root.querySelectorAll("[data-i]").forEach((el) => (el.outerHTML = ico(el.dataset.i)));
