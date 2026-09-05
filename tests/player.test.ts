import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { PlayerController } from '../src/player/PlayerController.ts';
import type { InputManager } from '../src/core/InputManager.ts';

function input(...keys: string[]): InputManager {
  return { down: (...codes: string[]) => codes.some(code => keys.includes(code)) } as InputManager;
}
const settings = { fov: 75, sensitivity: 1, viewBob: false };
test('diagonal movement is normalized and forward follows yaw', () => {
  const straight = new PlayerController();
  const diagonal = new PlayerController();
  const turned = new PlayerController();
  turned.yaw = Math.PI / 2;
  for (let i = 0; i < 60; i++) {
    straight.update(1 / 60, input('KeyW'));
    diagonal.update(1 / 60, input('KeyW', 'KeyD'));
    turned.update(1 / 60, input('KeyW'));
  }
  assert.ok(Math.abs(straight.position.z - 3.7) < 1e-9);
  assert.ok(Math.abs(Math.hypot(diagonal.position.x, diagonal.position.z - 8) - 4.3) < 1e-9);
  assert.ok(Math.abs(turned.position.x + 4.3) < 1e-9);
});
test('jump returns to floor and holding space does not auto-jump', () => {
  const p = new PlayerController();
  p.update(1 / 60, input('Space'));
  assert.ok(p.position.y > 0);
  for (let i = 0; i < 180; i++) p.update(1 / 60, input('Space'));
  assert.equal(p.position.y, 0);
  p.update(1 / 60, input());
  p.update(1 / 60, input('Space'));
  assert.ok(p.position.y > 0);
});
test('crouch takes precedence over sprint and floor bounds remain valid', () => {
  const p = new PlayerController();
  for (let i = 0; i < 60; i++) p.update(1 / 60, input('KeyW', 'ControlLeft', 'ShiftLeft'));
  assert.ok(Math.abs(p.position.z - 6) < 1e-9);
  for (let i = 0; i < 2400; i++) p.update(1 / 60, input('KeyW', 'ControlLeft'));
  assert.equal(p.position.z, -63);
  assert.equal(p.position.y, 0);
});
test('look clamps pitch and rendering never changes simulation position', () => {
  const p = new PlayerController();
  p.look(100000, -100000, 3);
  assert.ok(p.pitch < Math.PI / 2);
  assert.ok(Math.abs(p.yaw) < Math.PI * 2);
  p.update(1 / 60, input('KeyW'));
  const before = p.position.clone();
  const camera = new PerspectiveCamera();
  p.render(camera, 0.5, 1 / 60, settings, true);
  assert.ok(p.position.equals(before));
  p.sync();
  p.render(camera, 0, 1 / 60, settings, false);
  assert.equal(camera.position.x, p.position.x);
  assert.equal(camera.position.z, p.position.z);
  assert.ok(Math.abs(camera.position.y - p.position.y - 1.62) < 1e-9);
});
