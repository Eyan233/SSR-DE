// Shared, seekable motion model. Only the moving phases accumulate distance.
export const colors = ['#3275f7', '#0bb49c', '#fa9529', '#8b62ea'];
export const clock = (seconds) => {
  const v = Math.max(0, Math.floor(seconds));
  return [Math.floor(v / 3600), Math.floor(v / 60) % 60, v % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
};
export const pad = (n) => String(n).padStart(2, '0');
export const task = (j) => 'T' + String(j.id).padStart(3, '0');
export const unit = (i, rail) => (rail ? 'L' : 'C') + pad(i + 1);
export const station = (i, k, rail) =>
  (rail ? (k < 3 ? 'BF' : 'LD') : k < 3 ? 'A' : 'B') + pad(i * 3 + (k % 3) + 1);
export const route = (j, rail) =>
  j.stops
    ? j.stops.map(([, site]) => site || 'P').join(' → ')
    : station(j.unit, j.source, rail) + ' → ' + station(j.unit, j.target, rail);
export const center = (i, n, rail) => (i - (n - 1) / 2) * (rail ? 16 : 25);
export function point(i, k, n, rail) {
  return rail
    ? [[-42, -34, -26, 26, 34, 42][k], center(i, n, true)]
    : [center(i, n, false) + ((k % 3) - 1) * 8, k < 3 ? -8 : 8];
}
const ratio = (t, a, b) => (t >= b ? 1 : t <= a ? 0 : (t - a) / (b - a));
// Constant acceleration and deceleration over equal fractions of each leg.
// Quadratic Bezier segments in the trajectory chart use the same profile.
export const ramp = 0.15;
const rampDistance = ramp / (2 * (1 - ramp));
function displacement(u) {
  if (u < ramp) return (u * u) / (2 * ramp * (1 - ramp));
  if (u > 1 - ramp) return 1 - (1 - u) ** 2 / (2 * ramp * (1 - ramp));
  return (u - ramp / 2) / (1 - ramp);
}
export function legPath(x0, y0, x1, y1) {
  const dx = x1 - x0,
    dy = y1 - y0;
  if (!dx || !dy) return `L${x1} ${y1} `;
  return `Q${x0 + (dx * ramp) / 2} ${y0} ${x0 + dx * ramp} ${y0 + dy * rampDistance} L${x1 - dx * ramp} ${y1 - dy * rampDistance} Q${x1 - (dx * ramp) / 2} ${y1} ${x1} ${y1} `;
}
export function motion(j, time, n, rail) {
  const { unit: i, origin, source, target, start, pick, depart, drop, end, empty, full } = j;
  const a = point(i, origin, n, rail),
    b = point(i, source, n, rail),
    c = point(i, target, n, rail);
  const u = displacement(ratio(time, start, pick)),
    v = displacement(ratio(time, depart, drop));
  const xyz = a.map((x, i) => x + (b[i] - x) * u + (c[i] - b[i]) * v);
  const phase =
    time < start || time >= end
      ? 'idle'
      : time < pick
        ? 'empty'
        : time < depart
          ? 'load'
          : time < drop
            ? 'travel'
            : 'unload';
  const l = ratio(time, pick, depart),
    d = ratio(time, drop, end);
  const lower = Math.sin(Math.PI * (l + d)) ** 2;
  return {
    xyz,
    phase,
    lower,
    loaded: l >= 0.5 && d < 0.5,
    metres: u * empty + v * full,
    carried: v * full,
  };
}
// Geometry in metres, time in seconds. Interpolate body axes like the simulator's audit.
export function railPose(path, t) {
  let lo = 0,
    hi = path.length;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (path[mid][0] <= t) lo = mid;
    else hi = mid;
  }
  const [start, end, x, y, X, Y, a, b, base, ds, haul, hot, track, units] = path[lo];
  const f = ratio(t, start, end);
  return {
    xyz: [x + (X - x) * f, y + (Y - y) * f],
    angle: Math.atan2(
      Math.sin(a) * (1 - f) + Math.sin(b) * f,
      Math.cos(a) * (1 - f) + Math.cos(b) * f,
    ),
    metres: base + f * ds,
    carried: haul + f * ds * hot,
    loaded: !!hot,
    track,
    units,
    index: lo,
    moving: ds > 0 && t < end,
  };
}

function replayFrame(data, t) {
  const frame = data.network.agents.map(({ id }, i) => {
    const pose = railPose(data.paths[id], t);
    const jobs = data.jobs.filter((j) => j.unit === i);
    const current = jobs.findLast((j) => j.start <= t && t < j.end);
    const phase = pose.moving ? (pose.loaded ? 'travel' : 'empty') : current ? 'waiting' : 'idle';
    return { ...pose, current, phase, done: jobs.filter((j) => j.end <= t).length };
  });
  frame.time = t;
  // Match the simulator's carrier state even when parked, shunted or being filled.
  const loaded = new Set();
  for (const e of data.timeline)
    if (e.time <= t) {
      if (e.type === 'fill_start') loaded.add(e.car);
      if (e.type === 'service_end') loaded.delete(e.car);
    }
  frame.carriages = data.network.carriages.map(({ id }) => ({
    ...railPose(data.paths[id], t),
    loaded: loaded.has(id),
  }));
  return frame;
}
// The case specifies service windows, not hoist paths. Split overlapping windows
// around their midpoints for a single illustrative bridge, without moving any events.
export function liftWindows(timeline) {
  const ends = new Map(timeline.filter((e) => e.type === 'service_end').map((e) => [e.lot, e.time]));
  const items = timeline
    .filter((e) => e.type === 'service_start' && ends.has(e.lot))
    .map((e) => ({
      ...e,
      end: ends.get(e.lot),
      mid: (e.time + ends.get(e.lot)) / 2,
    }))
    .sort((a, b) => a.mid - b.mid);
  return items.map((e, i) => ({
    ...e,
    from: i ? Math.max(e.time, (items[i - 1].mid + e.mid) / 2) : e.time,
    to: i + 1 < items.length ? Math.min(e.end, (items[i + 1].mid + e.mid) / 2) : e.end,
  }));
}
export function status(data, t) {
  if (data.network) return replayFrame(data, t);
  const rail = data.domain === 'rail',
    n = data.count;
  return Array.from({ length: n }, (_, i) => {
    const jobs = data.jobs.filter((j) => j.unit === i);
    const current = jobs.filter((j) => j.start <= t).at(-1) || jobs[0];
    const m = motion(current, t, n, rail);
    const result = { ...m, current, metres: 0, carried: 0, done: 0 };
    for (const j of jobs) {
      if (j.start > t) break;
      if (j.end <= t) result.done++;
      const p = j === current ? m : motion(j, t, n, rail);
      result.metres += p.metres;
      result.carried += p.carried;
    }
    return result;
  });
}
export function events(data) {
  if (data.network)
    return data.timeline
      .map((e, i) => ({ ...e, order: i, job: e.id ? data.jobs[e.id - 1] : null }))
      .sort((a, b) => b.time - a.time || b.order - a.order);
  return data.jobs
    .flatMap((job) =>
      ['release', 'start', 'pick', 'depart', 'drop', 'end'].map((type, order) => ({
        job,
        type,
        time: job[type],
        order,
      })),
    )
    .sort((a, b) => b.time - a.time || b.order - a.order || b.job.unit - a.job.unit);
}
