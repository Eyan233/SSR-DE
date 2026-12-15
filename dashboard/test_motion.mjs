import assert from 'node:assert/strict';
import { test } from 'node:test';
import { motion, status, events, railPose, liftWindows } from './src/motion.js';
const j = {
  id: 1,
  unit: 0,
  start: 0,
  release: 0,
  origin: 0,
  source: 1,
  target: 4,
  pick: 10,
  depart: 20,
  drop: 50,
  end: 60,
  empty: 8,
  full: 16,
};

test('load, move and deliver without distance jumps', () => {
  const at = (t) => motion(j, t, 1, false);
  assert.deepEqual(at(0).xyz, [-8, -8]);
  assert.deepEqual(at(10).xyz, [0, -8]);
  assert.equal(at(15).lower, 1);
  assert.equal(at(13).loaded, false);
  assert.equal(at(16).loaded, true);
  assert.deepEqual(at(35).xyz, [0, 0]);
  assert.equal(at(35).metres, 16);
  assert.equal(at(55).loaded, false);
  assert.equal(at(60).metres, 24);
});
test('replay and seek derive the same metrics from absolute time', () => {
  const next = {
    ...j,
    id: 2,
    origin: 4,
    start: 70,
    pick: 90,
    depart: 100,
    drop: 120,
    end: 130,
    empty: 16,
  };
  const data = { domain: 'crane', count: 1, jobs: [j, next] };
  assert.equal(status(data, 65)[0].phase, 'idle');
  assert.equal(status(data, 125)[0].done, 1);
  assert.equal(status(data, 130)[0].metres, 56);
  assert.equal(status(data, 5)[0].metres, 4);
  assert.equal(events(data).length, 12);
});
test('rail model converts coordinates to metres', () => {
  const trip = { ...j, empty: 80, full: 680 };
  const a = motion(trip, 35, 2, true);
  assert.deepEqual(a.xyz, [0, -8]);
  assert.equal(a.metres, 420);
  assert.equal(a.carried, 340);
});
test('recorded rail poses use the selected segment and arc distance after a seek', () => {
  const path = [
    [0, 4, 5, 5, 5, 5, 0, 0, 0, 0, 0, 0, 'first', []],
    [4, 8, 5, 5, 9, 5, 0, 0, 0, 4, 0, 1, 'first', ['pot']],
    [8, 10, 9, 5, 9, 8, 0, Math.PI / 2, 4, 3.1, 4, 0, 'second', []],
  ];
  const turn = railPose(path, 9);
  assert.deepEqual(turn.xyz, [9, 6.5]);
  assert.equal(turn.metres, 5.55);
  assert.equal(turn.carried, 4);
  assert.ok(Math.abs(turn.angle - Math.PI / 4) < 1e-8);
  assert.equal(railPose(path, 10).metres, 7.1);
  assert.equal(railPose(path, 8).track, 'second');
  assert.equal(railPose(path, 1).metres, 0);
  assert.deepEqual(railPose(path, 6).units, ['pot']);
});
test('overlapping services share one illustrative bridge inside their original windows', () => {
  const times = [
    ['a', 5, 21],
    ['b', 16, 27],
    ['c', 29, 44],
  ];
  const timeline = times.flatMap(([lot, time, end]) => [
    { type: 'service_start', lot, time },
    { type: 'service_end', lot, time: end },
  ]);
  const intervals = liftWindows(timeline);
  assert.equal(intervals.length, 3);
  intervals.forEach(({ from, to, time, end }, i) => {
    assert.ok(time <= from && from < to && to <= end);
    if (i) assert.ok(intervals[i - 1].to <= from);
  });
  assert.equal(timeline[1].time, 21);
});
