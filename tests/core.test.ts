import test from 'node:test';
import assert from 'node:assert/strict';
import { FixedStep } from '../src/core/FixedStep.ts';
import { normalizeSettings } from '../src/core/Settings.ts';
import { splitCoordinate, blockIndex } from '../src/world/coordinates.ts';

test('fixed updates cover one second independently of display refresh', () => {
  for (const fps of [30, 60, 120, 144]) {
    const clock = new FixedStep();
    let updates = 0;
    for (let i = 0; i < fps; i++) clock.advance(1 / fps, () => updates++);
    assert.equal(updates, 60, `${fps} FPS`);
  }
});
test('suspend gaps are bounded and pause clears residual simulation time', () => {
  const clock = new FixedStep();
  let updates = 0;
  clock.advance(60, () => updates++);
  assert.equal(updates, 6);
  clock.advance(0.008, () => updates++);
  clock.reset();
  clock.advance(0.009, () => updates++);
  assert.equal(updates, 6);
  clock.advance(NaN, () => updates++);
  clock.advance(Infinity, () => updates++);
  clock.advance(-1, () => updates++);
  assert.equal(updates, 6);
});
test('negative world coordinates map to the adjacent chunk without negative local indices', () => {
  for (let n = -513; n <= 513; n++) {
    const { chunk, local } = splitCoordinate(n);
    assert.ok(local >= 0 && local < 16);
    assert.equal(chunk * 16 + local, n);
  }
  assert.deepEqual(splitCoordinate(-0.1), { chunk: -1, local: 15 });
  assert.deepEqual(splitCoordinate(-16), { chunk: -1, local: 0 });
  assert.deepEqual(splitCoordinate(-17), { chunk: -2, local: 15 });
});
test('chunk storage index covers every cell once and rejects out-of-range writes', () => {
  const indices = new Set<number>();
  for (let y = 0; y < 128; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) indices.add(blockIndex(x, y, z));
  assert.equal(indices.size, 32768);
  assert.equal(Math.max(...indices), 32767);
  assert.throws(() => blockIndex(-1, 0, 0), RangeError);
  assert.throws(() => blockIndex(0, 128, 0), RangeError);
  assert.throws(() => blockIndex(0.5, 0, 0), RangeError);
});
test('corrupt or obsolete settings cannot introduce NaN or unusable sensitivity', () => {
  assert.deepEqual(normalizeSettings(null), { fov: 75, sensitivity: 1, viewBob: true });
  assert.deepEqual(normalizeSettings({ fov: Infinity, sensitivity: -8, viewBob: 'false' }), { fov: 75, sensitivity: 0.2, viewBob: true });
  assert.deepEqual(normalizeSettings({ fov: 300, sensitivity: 2, viewBob: false }), { fov: 110, sensitivity: 2, viewBob: false });
});
