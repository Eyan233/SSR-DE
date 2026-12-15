import * as T from 'three';
import { ladle, makeWorks } from './iron.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { center, colors, unit, pad, point, station } from './motion.js';

const metal = 0x708599,
  dark = 0x213248,
  steel = 0xb0c3d5,
  black = 0x111e2e,
  yellow = 0xffb717,
  gold = 0xf38a06,
  white = 0xe3f0ff,
  teal = 0x23bad2,
  red = 0xeb552a,
  PI = Math.PI;
const vec = (...args) => new T.Vector3(...args);
function group(p, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.position.set(x, y, z);
  p.add(g);
  return g;
}
// Batch repeated steelwork by geometry within each moving assembly.
class Assembly {
  constructor(parent) {
    this.node = group(parent);
    this.bins = new Map();
  }
  put(kind, c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz));
    m.scale(vec(w, h, d));
    m.setPosition(x, y, z);
    if (!this.bins.has(kind)) this.bins.set(kind, []);
    this.bins.get(kind).push([m, c]);
  }
  box(...args) {
    this.put('box', ...args);
  }
  pipe(c, x, y, z, r, h, axis = 'y') {
    this.put('cyl', c, x, y, z, r, h, r, axis === 'z' ? PI / 2 : 0, 0, axis === 'x' ? PI / 2 : 0);
  }
  beam(c, x, y, z, X, Y, Z, sz = 0.14) {
    const delta = vec(X - x, Y - y, Z - z);
    this.box(
      c,
      (x + X) / 2,
      (y + Y) / 2,
      (z + Z) / 2,
      sz,
      Math.hypot(delta.x, delta.y, delta.z),
      sz,
      Math.atan2(delta.z, delta.y),
      0,
      -Math.atan2(delta.x, Math.hypot(delta.z, delta.y)),
    );
  }
  finish() {
    for (const [k, rows] of this.bins) {
      const geom = k === 'cyl' ? new T.CylinderGeometry(1, 1, 1, 20) : new T.BoxGeometry();
      const m = new T.InstancedMesh(
        geom,
        new T.MeshStandardMaterial({ roughness: 0.62, metalness: 0.19 }),
        rows.length,
      );
      rows.forEach(([matrix, col], i) => {
        m.setMatrixAt(i, matrix);
        m.setColorAt(i, new T.Color(col));
      });
      m.castShadow = m.receiveShadow = true;
      this.node.add(m);
    }
    this.bins.clear();
    return this.node;
  }
}
function plate(parent, text, x, y, z, w, h, ground = false, bg = '#152a43', color = '#f4f9ff') {
  const can = document.createElement('canvas');
  can.height = 96;
  can.width = Math.ceil((96 * w) / h);
  const ctx = can.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, can.width, 96);
  ctx.font = '800 75px Arial';
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.fillText(text, can.width / 2, 75);
  const tex = new T.CanvasTexture(can);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex }));
  m.position.set(x, y, z);
  if (ground) m.rotation.x = -PI / 2;
  parent.add(m);
}
function deck(p, w, d, ground = 0x596e84) {
  p.box(black, 0, -0.96, 0, w + 0.8, 1.6, d + 0.8);
  p.box(ground, 0, -0.18, 0, w, 0.45, d);
  for (const s of [-1, 1]) {
    p.box(steel, 0, 0, (s * d) / 2, w, 0.14, 0.28);
    p.box(steel, (s * w) / 2, 0, 0, 0.28, 0.14, d);
    for (let x = -w / 2 + 1; x < w / 2 - 1; x += 4) {
      p.box(0x30445b, x, -0.8, s * (d / 2 + 0.48), 2.8, 0.95, 0.22);
      p.box(0x98c2e2, x, -0.6, s * (d / 2 + 0.61), 1.95, 0.13, 0.06);
    }
    for (let z = -d / 2 + 1; z < d / 2 - 1; z += 4)
      p.box(0x435a70, s * (w / 2 + 0.42), -0.7, z, 0.23, 0.9, 2.7);
  }
  for (let x = -w / 2; x < w / 2; x += 5) p.box(0x475c72, x, 0.055, 0, 0.06, 0.02, d);
  for (let z = -d / 2; z < d / 2; z += 5) p.box(0x475c72, 0, 0.055, z, w, 0.02, 0.06);
}
function coil(p, x, y, z) {
  p.pipe(0x6d8398, x, y, z, 1.43, 2.9, 'z');
  for (const s of [-1, 1]) {
    p.pipe(steel, x, y, z + s * 1.39, 1.44, 0.15, 'z');
    p.pipe(metal, x, y, z + s * 1.48, 1.23, 0.06, 'z');
    p.pipe(dark, x, y, z + s * 1.53, 0.62, 0.08, 'z');
    p.pipe(black, x, y, z + s * 1.59, 0.42, 0.06, 'z');
    p.pipe(0x233d57, x, y, z + s * 0.75, 1.46, 0.11, 'z');
  }
}
function chevron(p, x, y, z, dir) {
  for (let i = -2; i <= 2; i++) p.box(black, x + i * 0.76, y, z, 0.33, 1.06, 0.06, 0, 0, dir * -0.48);
}
function shop(p, n) {
  const len = n * 25 + 6;
  deck(p, len, 37);
  for (let x = -len / 2 + 1; x < len / 2 - 1; x += 3) {
    p.box(white, x, 0.08, 0, 1.52, 0.03, 0.09);
    for (const s of [-1, 1]) p.box(0xa9bacc, x, 0.08, s * 14.3, 1.5, 0.04, 0.14);
  }
  for (const s of [-1, 1]) {
    const z = s * 12.6;
    p.box(yellow, 0, 0.08, s * 2.63, len, 0.04, 0.17);
    p.box(0x45586d, 0, 0.09, s * 8, len, 0.05, 8);
    for (let i = 0; i <= n * 2; i++) {
      const x = (i - n) * 12.5;
      p.box(dark, x, 0.33, z, 1.45, 0.64, 1.6);
      p.box(metal, x, 4.35, z, 0.58, 8.15, 0.67);
      for (const f of [-1, 1]) p.box(steel, x + f * 0.38, 4.35, z, 0.18, 8.1, 0.85);
      p.box(yellow, x, 1.45, z, 0.99, 1.6, 0.99);
      for (let v = 0; v < 3; v++) p.box(black, x, 0.94 + 0.52 * v, z, 1.02, 0.21, 1.02);
      if (i > 0) p.beam(metal, x, 5.6, z, x - 2.4, 8.5, z, 0.36);
      if (i < n * 2) p.beam(metal, x, 5.6, z, x + 2.4, 8.5, z, 0.36);
    }
    p.box(dark, 0, 8.54, z, len, 1.13, 0.96);
    for (const h of [8, 9.14]) p.box(0x99adc1, 0, h, z, len, 0.18, 1.35);
    p.box(steel, 0, 9.36, z, len, 0.32, 0.34);
    for (let x = 1 - len / 2; x < len / 2; x += 2.5) {
      p.box(0x556880, x, 8.56, z, 0.13, 0.99, 1.02);
      p.box(yellow, x, 0.1, s * 16, 0.29, 0.04, 1.4, 0, 0.45);
    }
  }
  for (let i = 0; i < n; i++) {
    const base = center(i, n, false);
    // Recessed roller beds and material staging racks
    for (let k = 0; k < 6; k++) {
      const [x, z] = point(i, k, n, false);
      p.box(black, x, 0.18, z, 6, 0.22, 6.3);
      for (const s of [-1, 1]) {
        p.box(yellow, x + s * 2.94, 0.32, z, 0.13, 0.17, 6.1);
        p.box(metal, x, 0.41, z + s * 2.25, 5.6, 0.46, 0.38);
        p.box(0x94a5b6, x, 0.13, z + s * 3.14, 5.94, 0.06, 0.15);
      }
      for (let h = -2.4; h < 2.5; h += 0.61) p.pipe(steel, x + h, 0.64, z, 0.23, 4.4, 'z');

      plate(p.node, station(i, k, false), x, 0.12, z + (k < 3 ? 4.01 : -4.01), 3.2, 1.3, true);
    }
    for (let a = 0; a < 2; a++) {
      const x = base - 8 + a * 6;
      p.box(0x465b72, x, 1.27, -16.25, 4.7, 2.6, 2.55);
      p.box(steel, x, 2.6, -16.25, 4.8, 0.17, 2.68);
      for (let j = 0; j < 6; j++) p.box(dark, x - 1.84 + j * 0.76, 1.3, -14.95, 0.46, 1.9, 0.11);
    }
    for (let j = 0; j < 3; j++) {
      p.box(0x23394c, base + j * 3, 0.3, 16, 2.74, 0.47, 2.95);
      for (let h = 0; h < 3; h++)
        p.box(h === 2 ? steel : metal, base + j * 3, 0.61 + h * 0.28, 16, 2.55, 0.22, 2.5);
    }
    plate(p.node, pad(i + 1), base, 8.54, 13.13, 2.62, 1.06);
    for (let j = 0; j < 5; j++)
      p.box(j % 2 ? black : yellow, base - 9 + j * 0.6, 0.62, 16, 0.61, 1, 1.1);
  }
}
function bridge(parent, i) {
  const a = new Assembly(parent);
  for (const s of [-1, 1]) {
    a.box(gold, 0, 10.12, s * 12.6, 6, 1.09, 1.48);
    for (const u of [-1, 1]) a.pipe(black, u * 2.12, 9.84, s * 12.6, 0.55, 1.52, 'z');
    a.box(yellow, s * 1.52, 11.19, 0, 1.35, 1.85, 27.4);
    a.box(gold, s * 1.52, 10.29, 0, 1.56, 0.24, 27.6);
    a.box(steel, s * 1.52, 12.2, 0, 0.42, 0.23, 27.4);
    a.box(yellow, s * 2.83, 12.9, 0, 0.12, 0.13, 26.8);
    a.box(gold, s * 2.83, 11.79, 0, 1.18, 0.17, 27.2);
    for (let z = -13; z < 14; z += 2) {
      a.box(gold, s * 2.82, 12.37, z, 0.12, 1.16, 0.12);
      a.box(gold, s * 2.21, 11.19, z, 0.15, 1.67, 0.16);
    }
  }
  a.box(yellow, 0, 11.04, 13.55, 5.72, 1.63, 0.45);
  chevron(a, 0, 11.04, 13.8, 1);
  a.box(0xf6a812, -1.3, 8.65, 10.53, 2.68, 3.4, 2.38);
  a.box(dark, -1.3, 9.1, 10.53, 2.79, 1.77, 2.5);
  a.box(0x5082a2, -1.3, 9.1, 11.82, 2.32, 1.4, 0.08);
  a.box(gold, -1.3, 10.15, 10.53, 2.91, 0.29, 2.63);
  const gantry = a.finish();
  const trolley = new Assembly(gantry);
  trolley.box(black, 0, 12.54, 0, 4.37, 0.61, 4.37);
  trolley.box(yellow, 0, 13.1, 0, 4.18, 0.84, 4.01);
  trolley.pipe(metal, -0.45, 13.94, 0, 0.72, 2.82, 'z');
  for (const s of [-1, 1]) trolley.pipe(dark, -0.45, 13.94, 1.35 * s, 0.79, 0.23, 'z');
  trolley.box(yellow, 1.17, 13.94, 0, 1.25, 0.94, 3.52);
  trolley.pipe(red, 1.23, 14.72, 1, 0.23, 0.62);
  const top = trolley.finish();
  const wires = new Assembly(top);
  for (const s of [-1, 1])
    for (const a of [-1, 1]) wires.box(black, 0.67 * s, -0.5, 0.61 * a, 0.11, 1, 0.11);
  const cables = wires.finish();
  cables.position.y = 12;
  const hook = new Assembly(top);
  hook.box(gold, 0, 2.17, 0, 2.16, 0.63, 2.04);
  hook.box(black, 0, 1.8, 0, 2, 0.27, 1.75);
  for (const s of [-1, 1]) hook.box(yellow, 0, 0.98, s * 1.78, 0.56, 2.17, 0.32);
  const lift = hook.finish();
  const item = new Assembly(lift);
  coil(item, 0, 0, 0);
  return { node: gantry, top, cables, lift, load: item.finish(), i };
}
// The route marker follows the same workstation coordinates as the decoder.
function indicator(parent, color) {
  const aim = group(parent);
  const ring = new T.Mesh(
    new T.RingGeometry(2.55, 2.81, 44),
    new T.MeshBasicMaterial({ color, transparent: true, side: T.DoubleSide, depthWrite: false }),
  );
  ring.rotation.x = -PI / 2;
  aim.add(ring);
  const border = new T.Mesh(
    new T.RingGeometry(3, 3.08, 44),
    new T.MeshBasicMaterial({
      color: 0xdceeff,
      transparent: true,
      opacity: 0.75,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  );
  border.rotation.x = -PI / 2;
  aim.add(border);
  const path = new T.Line(
    new T.BufferGeometry().setFromPoints([vec(), vec()]),
    new T.LineDashedMaterial({
      color: 0xa2f1ff,
      dashSize: 0.76,
      gapSize: 0.56,
      transparent: true,
      opacity: 0.96,
    }),
  );
  parent.add(path);
  const patch = new T.Mesh(
    new T.PlaneGeometry(5.5, 5.5),
    new T.MeshBasicMaterial({ color: 0x006afb, transparent: true, opacity: 0.13, depthWrite: false }),
  );
  patch.rotation.x = -PI / 2;
  aim.add(patch);
  return { aim, path };
}

function yard(p, n) {
  const d = n * 16 + 4;
  deck(p, 120, d);
  for (let i = 0; i < n; i++) {
    const z = center(i, n, true);
    p.box(0x334659, 0, 0.11, z, 119, 0.1, 4.8);
    for (let x = -58; x <= 58; x += 1.37) p.box(0x1f2c3c, x, 0.25, z, 0.57, 0.23, 3.85);
    for (const s of [-1, 1]) {
      p.box(steel, 0, 0.49, z + s * 1.24, 119, 0.26, 0.28);
      p.box(yellow, 0, 0.1, z + s * 2.85, 119, 0.04, 0.11);
      for (let x = -52; x < 53; x += 7) p.box(white, x, 0.12, z + s * 3.4, 2.78, 0.045, 0.095);
      // Furnace towers on the left, receiving bays on the right
      const x = s * 37;
      p.box(dark, x, 0.42, z - 5.78, 26, 0.82, 4.3);
      p.box(steel, x, 0.92, z - 5.78, 26, 0.22, 4.39);
      for (const e of [-1, 0, 1]) {
        const u = x + 8 * e;
        if (s < 0) {
          p.pipe(dark, u, 3.8, z - 6, 2.06, 5.62);
          p.pipe(0xc6753c, u, 5.1, z - 6, 1.82, 6.62);
          for (let q = 2; q <= 8; q += 2) p.pipe(metal, u, q, z - 6, 2.19, 0.41);
          p.pipe(steel, u, 9.6, z - 6, 1.04, 3);
          p.pipe(dark, u, 11, z - 6, 1.24, 0.3);
          p.box(gold, u, 3, z - 3.4, 1.34, 1.22, 2.38);
          p.box(0xff4617, u, 3, z - 2.14, 1.16, 0.76, 0.23);
          p.pipe(0xc0d1db, u + 1.92, 7, z - 4.55, 0.36, 6.24);
        } else {
          p.box(0x859cb2, u, 3.69, z - 5.83, 7.82, 6, 4.24);
          p.box(0x396080, u, 6.81, z - 5.83, 7.94, 0.53, 4.48);
          p.box(black, u, 2.41, z - 3.68, 4.4, 3.5, 0.15);
          for (let j = -2; j < 3; j++)
            p.box(0xbce3fe, u + j * 1.32, 5.32, z - 3.66, 0.97, 1.19, 0.16);
          p.pipe(metal, u - 2.4, 8.22, z - 6.22, 0.41, 3.35);
        }
      }
      for (let k = 0; k < 3; k++) {
        const idx = k + (s < 0 ? 0 : 3);
        plate(
          p.node,
          station(i, idx, true),
          point(i, idx, n, true)[0],
          0.13,
          z + 4.92,
          5.02,
          1.85,
          true,
        );
      }
      p.pipe(steel, s * 15, 3.01, z - 6, 0.23, 6.02);
      p.box(black, s * 15, 6, z - 6, 0.84, 2.3, 1);
      p.pipe(0x2dfab4, s * 15, 6.43, z - 5.47, 0.32, 0.22, 'z');
    }
    for (let k = 0; k < 6; k++) {
      p.box(0x394f68, -9 + k * 3, 0.71, z - 6, 2.55, 1.35, 2.2);
      p.box(k % 2 ? steel : teal, -9 + k * 3, 1.43, z - 6, 2.6, 0.21, 2.3);
    }
  }
}
function engine(parent, i, bare = false) {
  const v = new Assembly(parent);
  for (const x of bare ? [0] : [-9, 0, 9]) {
    v.box(black, x, 1.86, 0, 8.92, 0.66, 3.79);
    for (const sign of [-1, 1])
      for (const s of [-1, 1]) {
        v.pipe(black, x + sign * 2.48, 1.21, s * 1.33, 0.76, 0.47, 'z');
        v.pipe(metal, x + sign * 2.48, 1.21, s * 1.56, 0.43, 0.17, 'z');
      }
    if (x !== 0) {
      v.pipe(0x8a7f73, x, 3.67, 0, 1.93, 3.14);
      for (const h of [2.5, 4.4, 5.14]) v.pipe(dark, x, h, 0, 2.07, 0.34);
      for (const u of [-1, 1]) {
        v.box(gold, x, 2.71, u * 1.84, 0.65, 2.41, 0.42);
        v.pipe(steel, x, 3.94, u * 2.05, 0.48, 0.68, 'z');
      }
    }
  }
  v.box(bare ? colors[i] : 0x115ab4, 0, 3.43, 0, 8.7, 2.76, 3.54);
  v.box(white, 0, 2.87, 0, 8.81, 0.48, 3.63);
  v.box(yellow, 1.6, 4.78, 0, 3.61, 4.2, 3.65);
  v.box(black, 1.6, 5.68, 0, 3.67, 1.64, 3.75);
  v.box(steel, 1.6, 6.72, 0, 3.98, 0.28, 3.95);
  for (const s of [-1, 1]) {
    for (let j = 0; j < 4; j++) v.box(dark, -3.72 + j * 0.81, 3.97, 1.81 * s, 0.54, 1, 0.22);
    v.box(0x6a9fc3, 1.6, 5.75, s * 1.91, 2.94, 1.11, 0.08);
    v.pipe(white, 4.42, 3.69, s * 0.99, 0.34, 0.27, 'x');
  }
  const train = v.finish();
  const load = new Assembly(train);
  for (const x of bare ? [] : [-9, 9]) {
    load.pipe(0xfa4015, x, 5.35, 0, 1.79, 0.09);
    load.pipe(0xffae12, x, 5.41, 0, 1.42, 0.09);
  }
  return { node: train, load: load.finish(), i };
}

// All geometry uses the same metric frame, including the switches, rolling stock and station markers.
function buildNetwork(model, deckParts, labels, data) {
  const { nodes, tracks, stations, carriages, agents } = data.network;
  const coords = Object.values(nodes);
  const bounds = [0, 1].map((i) => [
    Math.min(...coords.map((p) => p[i])),
    Math.max(...coords.map((p) => p[i])),
  ]);
  const [[x0, x1], [y0, y1]] = bounds;
  const scale = 112 / Math.max(x1 - x0, y1 - y0);
  const w = (x1 - x0) * scale + 7,
    depth = (y1 - y0) * scale + 7;
  const project = ([x, y]) => [(x - (x0 + x1) / 2) * scale, ((y0 + y1) / 2 - y) * scale];
  deck(deckParts, w, depth, 0x3a5067);
  const p = new Assembly(model);
  p.node.scale.setScalar(scale);
  p.node.position.y = 0.08;
  const metric = (xy) => project(xy).map((v) => v / scale);
  const degree = {};
  const markers = [];
  // Two track IDs may deliberately share both end points. Draw the shared bed only once.
  const beds = new Set();
  for (const [a, b] of Object.values(tracks)) {
    const key = [a, b].sort().join('/');
    if (beds.has(key)) continue;
    beds.add(key);
    for (const id of [a, b]) degree[id] = (degree[id] || 0) + 1;
    const [x, z] = metric(nodes[a]),
      [X, Z] = metric(nodes[b]);
    const len = Math.hypot(X - x, Z - z),
      yaw = -Math.atan2(Z - z, X - x);
    const dx = (X - x) / len,
      dz = (Z - z) / len;
    const strip = (c, y, h, d, off = 0) =>
      p.box(c, (x + X) / 2 - off * dz, y, (z + Z) / 2 + off * dx, len, h, d, 0, yaw);
    strip(0x283648, 0.14, 0.26, 4.4);
    for (let s = 0.55; s < len; s += 1.45)
      p.box(0x718494, x + s * dx, 0.32, z + s * dz, 0.36, 0.15, 3.15, 0, yaw);
    for (const side of [-1, 1]) strip(0xd2dfed, 0.55, 0.28, 0.28, side * 0.86);
  }
  for (const [id, xy] of Object.entries(nodes)) {
    const [x, z] = metric(xy);
    const isTurn = degree[id] > 2;
    p.pipe(isTurn ? 0xeab35d : 0x9cb4c5, x, 0.65, z, isTurn ? 1.25 : 0.75, 0.2);
    if (isTurn) p.pipe(0x223444, x, 0.8, z, 0.66, 0.15);
    if (degree[id] === 1) {
      const [a, b] = Object.values(tracks).find((pair) => pair.includes(id));
      const [xx, zz] = metric(nodes[a === id ? b : a]);
      const yaw = -Math.atan2(zz - z, xx - x);
      p.box(0xdd5d3a, x, 1.05, z, 0.55, 1.6, 3.9, 0, yaw);
    }
  }
  for (const site of stations) {
    const [x, z] = metric(site.xy);
    const [a, b] = tracks[site.track],
      [xx, zz] = metric(nodes[a]),
      [X, Z] = metric(nodes[b]);
    const yaw = -Math.atan2(Z - zz, X - xx);
    const pickup = site.kind === 'pickup_point';
    const c = pickup ? 0xffae43 : 0x55def8;
    for (const sign of [-1, 1]) {
      const off = 2.42 * sign;
      p.box(c, x + off * Math.sin(yaw), 0.45, z + off * Math.cos(yaw), 12, 0.55, 0.58, 0, yaw);
    }
    const tag = document.createElement('span');
    tag.className = 'waypoint';
    tag.textContent = site.id;
    tag.style.setProperty('--site', pickup ? '#ffc069' : '#77e5ff');
    labels.append(tag);
    markers.push({ xy: project(site.xy), tag, pickup, id: site.id });
  }
  p.finish();
  const wagons = carriages.map((car) => {
    const body = new Assembly(model);
    body.box(0x233449, 0, 0.98, 0, car.length_m - 0.02, 0.6, car.width_m);
    body.box(0xd99935, 0, 1.4, 0, car.length_m - 0.12, 0.24, car.width_m);
    for (const s of [-1, 1]) {
      body.pipe(black, s * 2.02, 0.56, 0, 0.57, 2.36, 'z');
      body.box(0xe89a36, s * 1.53, 2.25, 0, 0.34, 1.65, 1.9);
    }

    const node = body.finish();
    node.scale.setScalar(scale);
    const pot = ladle(node, Assembly);
    pot.node.position.y = 2.6;
    return { node, pot: pot.node, load: pot.heat };
  });
  const works = makeWorks(model, Assembly, metric, scale, data, wagons);
  const place = (item, m) => {
    const [x, z] = project(m.xyz);
    item.node.position.set(x, 0.08 + 0.69 * scale, z);
    item.node.rotation.y = m.angle;
    item.load.visible = m.loaded;
    return [x, z];
  };
  const paths = agents.map(({ id }, i) => {
    const geometry = new T.BufferGeometry();
    const points = data.paths[id].flatMap((r) =>
      [project([r[2], r[3]]), project([r[4], r[5]])].map(([x, z]) => vec(x, 0.08 + scale * 1.1, z)),
    );
    geometry.setFromPoints(points);
    const line = new T.LineSegments(geometry, new T.LineBasicMaterial({ color: colors[i] }));
    model.add(line);
    return line;
  });
  function update(state) {
    wagons.forEach((wagon, i) => place(wagon, state.carriages[i]));
    works.update(state.time);
    paths.forEach((path, i) => {
      const { index, current } = state[i],
        rows = data.paths[agents[i].id];
      let end = index;
      if (current) while (end < rows.length && rows[end][0] < current.end - 0.00001) end++;
      path.geometry.setDrawRange(index * 2, 2 * (end - index));
    });
  }
  const edges = Object.entries(tracks).map(([k, [a, b]]) => {
    const ids = Object.entries(tracks)
      .filter(([, ends]) => ends.includes(a) && ends.includes(b))
      .map(([id]) => id);
    const length = Math.hypot(nodes[a][0] - nodes[b][0], nodes[a][1] - nodes[b][1]);
    return {
      a: project(nodes[a]),
      b: project(nodes[b]),
      label: `${ids.join(' / ')}  ·  ${a} ↔ ${b}  ·  ${length.toFixed(2)} m`,
    };
  });
  return {
    w,
    depth,
    scale,
    project,
    markers,
    place,
    update,
    agents,
    edges,
    works,
    mapTwo: data.network.layout === 'plant2',
  };
}

function stationLabels(markers, camera, w, h, used) {
  const compact = w < 540;
  for (const {
    xy: [x, z],
    tag,
    id,
    pickup,
  } of markers) {
    const v = vec(x, 0.28, z).project(camera);
    const px = ((v.x + 1) * w) / 2,
      py = ((1 - v.y) * h) / 2;
    tag.hidden = px < 0 || px > w || py < 0 || py > h;
    if (tag.hidden) continue;
    const tw = pickup ? (compact ? 51 : 61) : 36,
      th = compact ? 16 : 19;
    const dir = id.endsWith('L') || id.endsWith('1') ? -1 : 1;
    const offsets = pickup
      ? [
          [id.includes('-A-') ? -57 : 57, dir * -21],
          [id.includes('-A-') ? -77 : 77, dir * -25],
          [dir * 42, 25],
          [dir * 48, id.includes('-A-') ? 49 : -42],
          [dir * 50, 0],
          [dir * 54, 54],
        ]
      : [
          [dir * 39, dir * 25],
          [dir * 32, 30],
          [dir * 32, -33],
        ];
    for (const d of [50, 80, 110])
      for (const side of [dir, -dir])
        for (const dy of [0, -24, 24, -52, 52]) offsets.push([d * side, dy]);
    let cx, cy;
    for (const [dx, dy] of offsets) {
      cx = T.MathUtils.clamp(px + dx, tw / 2 + 4, w - tw / 2 - 5);
      cy = T.MathUtils.clamp(py + dy, 54, h - 15);
      if (
        !used.some(
          ([u, v, width = 50]) =>
            Math.abs(u - cx) < (width + tw) * 0.5 + 4 && Math.abs(v + 10 - cy) < 23,
        )
      )
        break;
    }
    used.push([cx, cy - th / 2, tw]);
    tag.style.width = tw + 'px';
    tag.style.height = th + 'px';
    tag.style.transform = `translate3d(${cx - tw / 2}px,${cy - th / 2}px,0)`;
    tag.style.setProperty('--len', Math.hypot(px - cx, py - cy) + 'px');
    tag.style.setProperty('--rot', Math.atan2(py - cy, px - cx) + 'rad');
  }
}

function dispose(root) {
  root.traverse((obj) => {
    if (obj.isInstancedMesh) obj.dispose();
    obj.geometry?.dispose();
    obj.material?.map?.dispose();
    obj.material?.dispose();
  });
}
export function createScene(host, onUnit) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  host.append(renderer.domElement);
  const world = new T.Scene();
  const camera = new T.OrthographicCamera(-60, 60, 40, -40, 0.1, 650);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = false;
  controls.maxPolarAngle = 1.49;
  controls.minZoom = 0.48;
  controls.maxZoom = 4;
  controls.enablePan = true;
  controls.zoomSpeed = 0.7;
  controls.rotateSpeed = 0.68;
  const sun = new T.DirectionalLight(0xfff4da, 2.5);
  sun.position.set(-45, 95, 48);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { near: 1, far: 270, top: 79, bottom: -79, left: -85, right: 85 });
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.055;
  sun.shadow.bias = -0.00024;
  world.add(sun, new T.HemisphereLight(0xddecff, 0x919cbb, 1.94));
  const rim = new T.DirectionalLight(0x75b7ff, 1.4);
  rim.position.set(10, 30, -50);
  world.add(rim);
  const grid = new T.GridHelper(700, 140, 0x6589b5, 0x56759b);
  grid.material.transparent = true;
  grid.material.opacity = 0.19;
  grid.position.y = -1.95;
  world.add(grid);
  const padShadow = new T.Mesh(
    new T.PlaneGeometry(200, 160),
    new T.ShadowMaterial({ color: 0x060c18, opacity: 0.6 }),
  );
  padShadow.rotation.x = -PI / 2;
  padShadow.position.y = -1.88;
  padShadow.receiveShadow = true;
  world.add(padShadow);
  let plant,
    follow = -1,
    preset = 'iso',
    model,
    vehicles = [],
    rail = false,
    n = 0,
    last,
    dirty = true,
    angle = 0;
  const labels = document.querySelector('#markers');
  const axes = document.querySelector('#axis');
  let size = [1, 1];
  // The inset uses the same world, with a second orthographic camera. Never cover tracks.
  const inset = document.createElement('div');
  inset.className = 'cabView';
  inset.hidden = true;
  const summary = document.createElement('span');
  const focusButtons = [0, 1, 2, 3].map((i) => {
    const b = document.createElement('button');
    b.textContent = ['L01', 'L02', 'BF', 'IL'][i];
    b.style.setProperty('--tint', colors[i]);
    b.onclick = () => {
      closeUp = i;
      dirty = true;
    };
    return b;
  });
  inset.append(...focusButtons, summary);
  host.append(inset);
  let closeUp = 0;
  const closeCamera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 650);
  const hover = document.createElement('div');
  hover.hidden = true;
  hover.className = 'trackTip';
  host.append(hover);
  function px(pos) {
    const v = vec(pos[0], 0.21, pos[1]).project(camera);
    return [(1 + v.x) * size[0] * 0.5, (1 - v.y) * size[1] * 0.5];
  }
  const hideHover = () => {
    hover.hidden = true;
  };
  renderer.domElement.addEventListener('pointerleave', hideHover);
  renderer.domElement.addEventListener('pointerdown', hideHover);
  renderer.domElement.addEventListener('pointermove', (e) => {
    if (!plant || e.buttons || e.pointerType === 'touch') return hideHover();
    const u = e.offsetX,
      v = e.offsetY;
    let hit = '',
      distance = 10;
    for (const edge of plant.edges) {
      const [x, y] = px(edge.a),
        [X, Y] = px(edge.b);
      const dx = X - x,
        dy = Y - y;
      const q = T.MathUtils.clamp(((u - x) * dx + (v - y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      const gap = Math.hypot(x + dx * q - u, y + dy * q - v);
      if (gap < distance) {
        distance = gap;
        hit = edge.label;
      }
    }
    if (!hit) return hideHover();
    hover.textContent = hit;
    hover.hidden = false;
    hover.style.left = T.MathUtils.clamp(u - 90, 6, size[0] - hover.offsetWidth - 8) + 'px';
    hover.style.top = (v < 55 ? v + 20 : v - 38) + 'px';
  });
  controls.addEventListener('change', hideHover);
  function showCloseUp(state, w, h) {
    if (
      !plant ||
      !['iso', 'top'].includes(preset) ||
      follow >= 0 ||
      camera.zoom > 1.3 ||
      w < 455 ||
      h < 235 ||
      Math.abs(controls.getAzimuthalAngle()) > 0.18
    ) {
      inset.hidden = true;
      return;
    }
    const width = Math.round(Math.min(w * (plant.mapTwo ? 0.27 : 0.36), 2.1 * h * 0.36, 375)),
      height = Math.round(width / 2.15);
    const left = Math.round(w * (plant.mapTwo ? 0.282 : 0.67) - width / 2);
    const top = Math.round(Math.max(h * (plant.mapTwo ? 0.14 : 0.23), 54));
    const blocked = plant.edges.some((edge) => {
      const [x, y] = px(edge.a),
        [X, Y] = px(edge.b);
      return (
        Math.min(x, X) < left + width + 11 &&
        Math.max(x, X) > left - 11 &&
        Math.min(y, Y) < top + height + 10 &&
        Math.max(y, Y) > top - 11
      );
    });
    inset.hidden = blocked;
    if (blocked) return;
    inset.style.cssText = `width:${width}px;height:${height}px;top:${top}px;left:${left}px`;
    focusButtons.forEach((b, i) => b.classList.toggle('on', i === closeUp));
    const selected = state[closeUp];
    const equipment = closeUp === 2 ? plant.works.bf : closeUp === 3 ? plant.works.il : null;
    const caption = equipment ? equipment.active?.site || '—' : selected.track;
    if (summary.textContent !== caption) summary.textContent = caption;
    const centre = equipment ? equipment.center.clone() : vehicles[closeUp].node.position.clone();
    const span = plant.scale * (closeUp === 2 ? 61 : closeUp === 3 ? 44 : 19.5);
    centre.y += (equipment ? 4 : 1.2) * plant.scale;
    closeCamera.position.copy(centre).add(closeUp === 2 ? vec(44, 63, 129) : vec(-45, 77, 105));
    closeCamera.lookAt(centre);
    Object.assign(closeCamera, {
      left: -span,
      right: span,
      top: (span * height) / width,
      bottom: (-span * height) / width,
    });
    closeCamera.updateProjectionMatrix();
    renderer.setScissorTest(true);
    renderer.setViewport(left, h - top - height, width, height);
    renderer.setScissor(left, h - top - height, width, height);
    renderer.shadowMap.autoUpdate = false;
    renderer.render(world, closeCamera);
    renderer.shadowMap.autoUpdate = true;
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, w, h);
  }

  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    size = [w, h];
    renderer.setSize(w, h);
    const aspect = w / h;
    const len = rail ? 120 : n * 25 + 6;
    const depth = rail ? n * 16 + 4 : 37;
    const wide = plant
      ? Math.max(
          plant.w + (preset === 'iso' ? plant.depth * 0.13 : 0) + 6,
          (plant.depth * (preset === 'top' ? 1 : preset === 'front' ? 0.4 : 0.72) +
            (preset === 'iso' ? plant.w * 0.115 : 0) +
            10) *
            aspect,
        )
      : Math.max(len * 0.98 + depth * 0.29, (depth * 0.56 + len * 0.18 + 14) * aspect * 1.025) *
        1.066;
    Object.assign(camera, {
      left: -wide / 2,
      right: wide / 2,
      top: wide / (2 * aspect),
      bottom: -wide / (2 * aspect),
    });
    camera.updateProjectionMatrix();
    dirty = true;
  }
  new ResizeObserver(resize).observe(host);
  controls.addEventListener('change', () => {
    dirty = true;
  });
  function view(name) {
    follow = name.startsWith('follow') ? Number(name.slice(6)) : -1;
    preset = follow >= 0 ? 'iso' : name;
    const equipment = plant?.works[name];
    controls.target.set(0, plant ? 0 : rail ? 3.8 : 5.6, 0);
    camera.position.set(
      ...{
        bf: [44, 64, 128],
        il: plant?.mapTwo ? [87, 70, 135] : [-120, 62, 53],
        iso: plant ? [-24, 168, 178] : [-61, 128, 185],
        top: [0, 209, 0.01],
        front: [0, 42, 190],
      }[preset],
    );
    if (plant) resize();
    if (equipment) {
      camera.position.add(equipment.center);
      controls.target.copy(equipment.center);
    }
    camera.zoom = equipment
      ? Math.min(
          (camera.right - camera.left) / (plant.scale * 86),
          (camera.top - camera.bottom) / (plant.scale * (name === 'bf' ? 67 : 55)),
        )
      : follow >= 0
        ? 6
        : 1;
    camera.updateProjectionMatrix();
    controls.update();
    dirty = true;
  }
  function configure(data) {
    if (model) {
      dispose(model);
      world.remove(model);
    }
    model = group(world);
    n = data.count;
    rail = data.domain === 'rail';
    const platform = new Assembly(model);
    labels.replaceChildren();
    hideHover();
    closeUp = 0;
    plant = data.network ? buildNetwork(model, platform, labels, data) : null;
    controls.maxZoom = plant ? 18 : 4;
    if (!plant) {
      if (rail) yard(platform, n);
      else shop(platform, n);
    }
    platform.finish();
    vehicles = Array.from({ length: n }, (_, i) => {
      const item = rail ? engine(model, i, !!plant) : bridge(model, i);
      if (plant) {
        const body = plant.agents[i];
        item.node.scale.set(
          (plant.scale * body.length_m) / 8.92,
          plant.scale * 0.76,
          (plant.scale * body.width_m) / 3.79,
        );
      } else Object.assign(item, indicator(model, colors[i]));
      if (!rail)
        item.stock = Array.from({ length: 6 }, (_, k) => {
          const [x, z] = point(i, k, n, false),
            s = new Assembly(model);
          coil(s, x, 2.32, z);
          return s.finish();
        });
      const tag = document.createElement('button');
      tag.style.setProperty('--tint', colors[i]);
      tag.textContent = unit(i, rail);
      tag.onclick = () => onUnit(i);
      labels.append(tag);
      item.tag = tag;
      return item;
    });
    last = null;
    resize();
    view('iso');
  }
  function render(state) {
    if (!model || (!dirty && last === state)) return;
    last = state;
    const [w, h] = size;
    if (plant) {
      plant.update(state);
      if (follow >= 0) {
        const [x, z] = plant.project(state[follow].xyz);
        const delta = vec(x, 0, z).sub(controls.target);
        controls.target.add(delta);
        camera.position.add(delta);
        controls.update();
      }
    }
    camera.updateMatrixWorld();
    const used = [];
    vehicles.forEach(({ node, top, load, lift, cables, tag, stock }, i) => {
      const m = state[i],
        [x, z] = plant ? plant.place(vehicles[i], m) : m.xyz;
      if (!plant) {
        const { aim, path } = vehicles[i];
        const toPickup = m.phase === 'empty' || m.phase === 'load';
        const [X, Z] = point(i, toPickup ? m.current.source : m.current.target, n, rail);
        const level = rail ? 0.81 : 1;
        aim.position.set(X, level, Z);
        aim.visible = m.phase !== 'idle';
        path.visible = m.phase === 'empty' || m.phase === 'travel';
        if (path.visible) {
          const attr = path.geometry.attributes.position;
          attr.setXYZ(0, x, level, z);
          attr.setXYZ(1, X, level, Z);
          attr.needsUpdate = true;
          path.frustumCulled = false;
          const geo = path.geometry;
          if (!geo.attributes.lineDistance)
            geo.setAttribute('lineDistance', new T.Float32BufferAttribute([0, 0], 1));
          geo.attributes.lineDistance.setX(1, Math.hypot(x - X, z - Z));
          geo.attributes.lineDistance.needsUpdate = true;
        }
        node.position.x = x;
        load.visible = m.loaded;
        if (rail) node.position.z = z;
        else {
          top.position.z = z;
          lift.position.y = 6.94 - 4.62 * m.lower;
          cables.scale.y = 12 - lift.position.y - 2.1;
          const { source, target } = m.current;
          stock.forEach(
            (o, k) =>
              (o.visible =
                k === source
                  ? !m.loaded && ['empty', 'load'].includes(m.phase)
                  : k === target
                    ? !m.loaded && ['unload', 'idle'].includes(m.phase)
                    : (i + k) % 3 === 0),
          );
        }
      }
      const a = vec(x, plant ? 0.08 + 6 * plant.scale : rail ? 7.35 : 14.9, rail ? z : -7).project(
        camera,
      );
      let left = ((1 + a.x) * w) / 2;
      const topY = ((1 - a.y) * h) / 2;
      tag.hidden = plant && (left < 0 || left > w || topY < 0 || topY > h);
      tag.style.display = tag.hidden ? 'none' : 'flex';
      let ty = topY - (rail ? 30 : 35);
      const initialX = left;
      if (preset === 'il' && plant) {
        left += 65;
        ty += 6;
      }
      const compact = w < 510;
      const tw = compact ? 39 : 50;
      tag.style.width = tw + 'px';
      tag.style.height = (compact ? 19 : 23) + 'px';
      if (ty < 48 && topY > 0) ty = 48;
      for (
        let iter = 0;
        iter < 6 &&
        used.some(([u, v]) => Math.abs(left - u) < tw + 4 && Math.abs(ty - v) < (compact ? 21 : 25));
        iter++
      ) {
        left = initialX + (iter % 2 ? -1 : 1) * Math.ceil((iter + 1) / 2) * (tw + 4);
      }
      if (plant) left = T.MathUtils.clamp(left, tw / 2 + 3, w - tw / 2 - 3);
      if (!tag.hidden) used.push([left, ty]);
      tag.style.transform =
        'translate3d(' + Math.round(left - tw / 2) + 'px,' + Math.round(ty) + 'px,0)';
      tag.title = unit(i, rail) + ' · ' + Math.round(m.metres) + ' m';
      const offset = topY - ty - (compact ? 19 : 23);
      tag.style.setProperty('--stem', Math.hypot(initialX - left, offset) + 'px');
      tag.style.setProperty('--turn', Math.atan2(left - initialX, offset) + 'rad');
    });
    if (plant) {
      stationLabels(plant.markers, camera, w, h, used);
      const hint = document.querySelector('#processLabel');
      const item = plant.works[preset];
      const text = item?.active ? item.active.site + ' · ' + item.active.car : '';
      if (hint.textContent !== text) hint.textContent = text;
    }
    if (dirty) {
      angle = controls.getAzimuthalAngle();
      const tilt = Math.cos(controls.getPolarAngle());
      axes.innerHTML =
        '<svg width="68" height="64">' +
        [
          ['X', '#f98481', Math.cos(angle), Math.sin(angle) * tilt],
          ['Y', '#61dfb6', 0, -1],
          ['Z', '#61a7ff', -Math.sin(angle), Math.cos(angle) * tilt],
        ]
          .map(
            ([v, c, x, y]) =>
              '<path stroke="' +
              c +
              '" stroke-width="1.8" d="M34 34l' +
              20 * x +
              ' ' +
              20 * y +
              '"/><text text-anchor="middle" x="' +
              (34 + 27 * x) +
              '" y="' +
              (37 + 27 * y) +
              '" fill="' +
              c +
              '">' +
              v +
              '</text>',
          )
          .join('') +
        '<circle cx="34" cy="34" r="3" fill="white"/></svg>';
    }
    renderer.render(world, camera);
    showCloseUp(state, w, h);
    dirty = false;
  }
  return {
    configure,
    view,
    render,
    zoom(factor) {
      camera.zoom = T.MathUtils.clamp(camera.zoom * factor, controls.minZoom, controls.maxZoom);
      camera.updateProjectionMatrix();
      dirty = true;
    },
  };
}
