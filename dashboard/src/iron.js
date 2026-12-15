// Industrial equipment is illustrative. Rail positions and service windows come from the replay.
import * as T from 'three';
import { liftWindows, railPose } from './motion.js';

const slate = 0x253549,
  steel = 0x92a8ba,
  gray = 0x556b82,
  ochre = 0xf5a725,
  cream = 0xe8eff4;
const pi = Math.PI;
function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}
function cone(parent, color, x, y, z, top, bottom, h, glow = false) {
  const material = glow
    ? new T.MeshBasicMaterial({ color })
    : new T.MeshStandardMaterial({ color, metalness: 0.32, roughness: 0.59 });
  const object = new T.Mesh(new T.CylinderGeometry(top, bottom, h, 24), material);
  object.position.set(x, y, z);
  object.castShadow = !glow;
  parent.add(object);
  return object;
}
function mean(points) {
  return points.reduce(([u, v], [x, z]) => [u + x / points.length, v + z / points.length], [0, 0]);
}
const ease = (p, a, b) => {
  const u = T.MathUtils.clamp((p - a) / (b - a), 0, 1);
  return u * u * (3 - 2 * u);
};
const mix = T.MathUtils.lerp;

export function ladle(parent, Assembly) {
  const node = group(parent);
  const p = new Assembly(node);
  p.pipe(0x907365, 0, 0, 0, 1.22, 2.06);
  for (const y of [-0.96, 0.59, 1.02]) p.pipe(slate, 0, y, 0, 1.31, 0.18);
  for (const s of [-1, 1]) {
    p.box(ochre, s * 1.18, 0, 0, 0.25, 1.75, 0.62);
    p.pipe(steel, s * 1.36, 0.15, 0, 0.22, 0.52, 'x');
  }
  p.finish();
  const heat = group(node);
  cone(heat, 0xff430b, 0, 1.12, 0, 1.17, 1.17, 0.08, true);
  cone(heat, 0xffc02f, 0, 1.17, 0, 0.96, 0.96, 0.05, true);
  return { node, heat };
}

function furnace(root, Assembly, lines, metric, timeline) {
  const [cx, cz] = mean(lines.map((s) => metric(s.xy)));
  const plant = group(root, cx, 0, cz);
  const p = new Assembly(plant);
  p.box(slate, 0, 0.52, 0, 23, 0.8, 20);
  p.box(gray, 0, 1.02, 0, 22, 0.3, 19);
  // Hearth, bosh, stack and throat
  for (const [y, rt, rb, h, c] of [
    [4.6, 5.9, 5.9, 7.1, 0x674d40],
    [10, 7.8, 5.9, 4, 0x99644c],
    [13, 7.8, 7.8, 2, 0x826055],
    [21.5, 4.4, 7.8, 15, 0x986d5a],
    [30.5, 4.4, 4.4, 3, slate],
    [33, 2.3, 4.35, 2.2, steel],
    [35, 2.3, 2.3, 2, gray],
  ]) {
    cone(plant, c, 0, y, 0, rt, rb, h);
  }
  for (const [y, r] of [
    [3, 6],
    [6.7, 6],
    [10.8, 7.6],
    [13.9, 8],
    [17, 7.4],
    [20, 6.7],
    [23, 5.98],
    [26, 5.33],
    [29, 4.64],
    [32, 4.6],
  ]) {
    p.pipe(slate, 0, y, 0, r, 0.46);
  }
  for (let j = 0; j < 16; j++) {
    const a = (pi * j) / 8,
      x = Math.cos(a),
      z = Math.sin(a);
    p.pipe(gray, x * 6.7, 7, z * 6.7, 0.32, 2.5);
    p.beam(steel, x * 6.8, 8.3, z * 6.8, x * 5.55, 6, z * 5.55, 0.55);
  }
  for (const s of [-1, 1])
    for (const q of [-1, 1]) {
      p.box(steel, 8.6 * s, 17.4, q * 7.8, 0.68, 33, 0.68);
      for (const base of [1.2, 12.2, 23.2]) {
        p.beam(gray, 8.6 * s, base, q * 7.8, 8.6 * s, base + 10.8, 0, 0.31);
      }
      // Four uptakes converge above the charging platform.
      p.pipe(steel, 3.8 * s, 33, q * 2.5, 0.85, 7.9);
      p.beam(steel, 3.8 * s, 37, q * 2.5, 0, 41.5, 0, 1.5);
    }
  for (const y of [12.2, 23.2, 33.7]) {
    for (const s of [-1, 1]) {
      p.box(gray, s * 8.55, y, 0, 1.6, 0.55, 17.6);
      p.box(gray, 0, y, s * 8.4, 16.2, 0.55, 1.4);
      p.box(ochre, s * 9.25, y + 1.2, 0, 0.14, 0.14, 17.6);
      p.box(ochre, 0, y + 1.2, s * 8.8, 18.6, 0.14, 0.14);
      for (let i = -8; i <= 8; i += 2) p.box(ochre, i, y + 0.6, s * 8.8, 0.12, 1.2, 0.12);
    }
  }
  p.pipe(slate, 0, 41.2, 0, 1.87, 2.6);
  p.beam(steel, 0, 41.5, 0, 10.6, 33.4, -4, 2.36);
  p.pipe(steel, 10.6, 22.5, -4, 1.2, 22.8);
  for (let i = 0; i < 2; i++) {
    const x = -8 + i * 4.1;
    p.pipe(gray, x, 11.2, -12, 1.85, 21);
    p.pipe(steel, x, 22.2, -12, 1.55, 1.6);
    p.pipe(0xcc503d, x, 24.8, -12, 0.94, 4.6);
    p.pipe(cream, x, 25.5, -12, 0.96, 0.83);
    p.pipe(slate, x, 27, -12, 0.98, 0.3);
  }
  const spouts = lines.map((site) => {
    const [sx, sz] = metric(site.xy);
    const x = sx - cx,
      z = sz - cz;
    const a = Math.atan2(z, x),
      c = Math.cos(a),
      s = Math.sin(a),
      r = Math.hypot(x, z);
    const beam = (off, y, h, d, color, parent) => {
      parent.box(
        color,
        (c * (r + 5)) / 2 - s * off,
        y,
        (s * (r + 5)) / 2 + c * off,
        r - 5,
        h,
        d,
        0,
        -a,
      );
    };
    for (const off of [-0.64, 0.64]) beam(off, 7.65, 0.9, 0.25, slate, p);
    beam(0, 7.21, 0.44, 1.35, gray, p);
    p.box(slate, x, 7.08, z, 1.55, 0.58, 1.6, 0, -a);
    const stream = new Assembly(plant);
    beam(0, 7.85, 0.2, 1.1, 0xff8811, stream);
    const flow = stream.finish();
    const jet = cone(flow, 0xffb22d, x, 5.83, z, 0.32, 0.21, 3.54, true);
    const light = new T.PointLight(0xff6a19, 26, 6);
    light.position.set(x, 5.25, z);
    flow.add(light);
    return { flow, jet, id: site.id };
  });
  p.finish();
  const ends = new Map(timeline.filter((e) => e.type === 'fill_end').map((e) => [e.lot, e.time]));
  const fills = timeline
    .filter((e) => e.type === 'fill_start')
    .map((e) => ({ ...e, end: ends.get(e.lot) }));
  return {
    target: [cx, 16, cz],
    update(t) {
      const active = fills.filter((e) => e.time <= t && t < e.end);
      for (const { id, flow, jet } of spouts) {
        flow.visible = active.some((e) => e.site === id);
        jet.scale.x = jet.scale.z = 1 + 0.09 * Math.sin(t * 2);
      }
      return active[0];
    },
  };
}

// A shared travelling bridge is visualised across the two receiving lines.
// Neither crane motion nor pouring geometry feeds back into the rail solver.
function receivingBay(root, Assembly, lines, metric, data, wagons) {
  const { network, paths } = data;
  const [cx, cz] = mean(lines.map((s) => metric(s.xy)));
  const [a, b] = network.tracks[lines[0].track].map((k) => metric(network.nodes[k]));
  const yaw = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const bay = group(root, cx, 0, cz);
  bay.rotation.y = -yaw;
  const local = (xy) => {
    const [x, z] = metric(xy);
    return [(x - cx) * c + (z - cz) * s, (z - cz) * c - (x - cx) * s];
  };
  const lifts = liftWindows(data.timeline).map((e) => {
    const wagon = network.carriages.findIndex((car) => car.id === e.car);
    const [x, z] = local(railPose(paths[e.car], e.time).xyz);
    return { ...e, x, z, wagon };
  });
  const side = Math.max(...lines.map((line) => Math.abs(local(line.xy)[1])));
  const compact = network.layout === 'plant2';
  const lo = -side - 5,
    hi = side + (compact ? 13 : 18),
    span = hi - lo,
    mid = (hi + lo) / 2;
  const far = Math.max(31, ...lifts.map((e) => e.x + 5)),
    near = Math.min(-7, ...lifts.map((e) => e.x - 5));
  const receiver = side + (compact ? 6.5 : 11);
  const p = new Assembly(bay);
  for (const z of [lo, hi]) {
    p.box(slate, (near + far) / 2, 14.4, z, far - near + 1, 1.1, 1.15);
    p.box(steel, (near + far) / 2, 15.05, z, far - near + 1, 0.25, 0.65);
    for (let j = 0; j < 4; j++) {
      const x = mix(near, far, j / 3);
      p.box(gray, x, 0.43, z, 2.4, 0.81, 2.4);
      p.box(steel, x, 7.3, z, 0.92, 13.5, 0.95);
      p.box(ochre, x, 2.1, z, 1, 2.4, 1);
      for (const sign of [-1, 1]) p.beam(gray, x, 10.9, z, x + sign * 2.8, 14.2, z, 0.44);
    }
  }
  p.box(slate, 12, 0.63, receiver + 1, 11, 1.1, 9);
  cone(bay, 0x775745, 12, 2.47, receiver + 1, 3.1, 2.3, 3.74);
  p.pipe(slate, 12, 4.24, receiver + 1, 3.33, 0.48);
  cone(bay, 0xe15b24, 12, 4.49, receiver + 1, 2.85, 2.85, 0.08, true);
  p.finish();
  const bridge = group(bay);
  const beam = new Assembly(bridge);
  for (const dx of [-1.68, 1.68]) {
    beam.box(ochre, dx, 16.22, mid, 0.99, 1.65, span + 2.2);
    beam.box(0xffda68, dx, 17.09, mid, 1.18, 0.22, span + 2.2);
    beam.box(slate, dx, 17.31, mid, 0.24, 0.2, span + 2.2);
    for (const z of [lo, hi]) beam.pipe(slate, dx, 15.48, z, 0.42, 0.93, 'z');
  }
  for (const z of [lo, hi]) beam.box(ochre, 0, 16.25, z, 5, 1.14, 1.51);
  beam.box(ochre, 1.72, 14.3, hi - 2.6, 2.31, 2.8, 2.81);
  beam.box(0x1e3f59, 1.72, 14.6, hi - 2.6, 2.42, 1.37, 2.92);
  beam.finish();
  const trolley = group(bridge);
  const roof = new Assembly(trolley);
  roof.box(slate, 0, 17.57, 0, 4.86, 0.58, 4.1);
  roof.box(ochre, 0, 18.25, 0, 3.95, 1.05, 3.31);
  roof.pipe(steel, 0, 19.08, 0, 0.58, 3.25, 'x');
  roof.finish();
  const cables = new Assembly(trolley);
  for (const sign of [-1, 1])
    for (const k of [-1, 1]) cables.pipe(slate, sign * 0.91, 0.5, k * 0.54, 0.065, 1);
  const ropes = cables.finish();
  const hook = new Assembly(trolley);
  hook.box(ochre, 0, 2.04, 0, 3.7, 0.55, 1.37);
  for (let i = -2; i <= 2; i++) hook.box(slate, i * 0.66, 2.04, 0, 0.26, 0.58, 1.4, 0, 0, -0.33);
  for (const sign of [-1, 1]) {
    hook.box(slate, sign * 1.55, 1.06, 0, 0.26, 1.99, 0.49);
    hook.pipe(steel, sign * 1.51, 0.15, 0, 0.36, 0.48, 'x');
  }
  const grab = hook.finish();
  const suspended = ladle(trolley, Assembly);
  const stream = cone(bay, 0xffad25, 12, 6.1, receiver + 1.1, 0.32, 0.24, 3.63, true);
  const centerX = 12,
    high = 9.6,
    low = 3.29;
  function update(t) {
    for (const wagon of wagons) wagon.pot.visible = true;
    const i = lifts.findLastIndex((e) => e.from <= t);
    const active = lifts[i],
      previous = lifts[i - 1];
    const startX = previous?.x ?? centerX,
      startZ = previous?.z ?? receiver;
    let x = active?.x ?? centerX,
      z = active?.z ?? receiver,
      y = high;
    suspended.node.visible = stream.visible = false;
    if (active && t < active.to) {
      const q = (t - active.from) / (active.to - active.from);
      const travel = ease(q, 0, 0.11);
      x = mix(startX, active.x, travel);
      z = mix(startZ, active.z, travel);
      const transfer = ease(q, 0.31, 0.49) - ease(q, 0.65, 0.83);
      x = mix(x, centerX, transfer);
      z = mix(z, receiver, transfer);
      const lower = ease(q, 0.11, 0.2) - ease(q, 0.22, 0.31) + ease(q, 0.83, 0.9) - ease(q, 0.92, 1);
      y = mix(high, low, lower);
      const lifting = q >= 0.21 && q < 0.91;
      wagons[active.wagon].pot.visible = !lifting;
      suspended.node.visible = lifting;
      suspended.node.position.y = y;
      suspended.node.rotation.x = 1.54 * (ease(q, 0.49, 0.55) - ease(q, 0.59, 0.65));
      suspended.heat.visible = q < 0.585;
      stream.visible = q > 0.536 && q < 0.599;
      stream.position.y = 6.94;
      stream.scale.y = 1.4;
    }
    bridge.position.x = x;
    trolley.position.z = z;
    grab.position.y = y;
    ropes.position.y = y + 2.16;
    ropes.scale.y = 17.44 - ropes.position.y;
    return active && t < active.to ? active : null;
  }
  return { target: [cx + 12 * c - mid * s, 8, cz + 12 * s + mid * c], update };
}

export function makeWorks(model, Assembly, metric, scale, data, wagons) {
  const root = group(model, 0, 0.08, 0);
  root.scale.setScalar(scale);
  const lines = data.network.stations;
  const bf = furnace(
    root,
    Assembly,
    lines.filter((site) => site.kind === 'pickup_point'),
    metric,
    data.timeline,
  );
  const il = receivingBay(
    root,
    Assembly,
    lines.filter((site) => site.kind === 'dropoff_point'),
    metric,
    data,
    wagons,
  );
  for (const equipment of [bf, il])
    equipment.center = new T.Vector3(...equipment.target).multiplyScalar(scale);
  return {
    bf,
    il,
    update(t) {
      bf.active = bf.update(t);
      il.active = il.update(t);
    },
  };
}
