import { Vector3 } from 'three';
import type { PerspectiveCamera } from 'three';
import type { InputManager } from '../core/InputManager';
import type { Settings } from '../core/Settings';

/** Phase 1 test floor only; voxel AABB collision is introduced in Phase 4. */
export class PlayerController {
  readonly position = new Vector3(0, 0, 8);
  private readonly previous = this.position.clone();
  private readonly interpolated = new Vector3();
  yaw = 0;
  pitch = 0;
  private velocityY = 0;
  private previousJump = false;
  private eyeHeight = 1.62;
  private walkTime = 0;
  private moving = false;
  private sprinting = false;
  private grounded = true;

  look(dx: number, dy: number, sensitivity: number): void {
    this.yaw = (this.yaw - dx * 0.002 * sensitivity) % (Math.PI * 2);
    this.pitch = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, this.pitch - dy * 0.002 * sensitivity));
  }
  update(dt: number, input: InputManager): void {
    this.previous.copy(this.position);
    let x = Number(input.down('KeyD')) - Number(input.down('KeyA'));
    let z = Number(input.down('KeyS')) - Number(input.down('KeyW'));
    const length = Math.hypot(x, z);
    if (length > 1) { x /= length; z /= length; }
    this.moving = length > 0;
    const crouching = input.down('ShiftLeft', 'ShiftRight');
    this.sprinting = this.moving && !crouching && input.down('ControlLeft', 'ControlRight');
    const speed = crouching ? 2 : this.sprinting ? 7 : 4.3;
    this.position.x += (x * Math.cos(this.yaw) + z * Math.sin(this.yaw)) * speed * dt;
    this.position.z += (-x * Math.sin(this.yaw) + z * Math.cos(this.yaw)) * speed * dt;
    // Keep the foundation test within its rendered floor, without invisible freefall.
    this.position.x = Math.max(-63, Math.min(63, this.position.x));
    this.position.z = Math.max(-63, Math.min(63, this.position.z));
    const jump = input.down('Space');
    if (jump && !this.previousJump && this.grounded) { this.velocityY = 7.2; this.grounded = false; }
    this.previousJump = jump;
    this.velocityY -= 22 * dt;
    this.position.y += this.velocityY * dt;
    if (this.position.y <= 0) { this.position.y = 0; this.velocityY = 0; this.grounded = true; }
    this.eyeHeight += ((crouching ? 1.25 : 1.62) - this.eyeHeight) * Math.min(1, dt * 15);
    this.walkTime += this.moving && this.grounded ? dt * speed * 2.2 : 0;
  }
  render(camera: PerspectiveCamera, alpha: number, delta: number, settings: Settings, active: boolean): void {
    this.interpolated.lerpVectors(this.previous, this.position, alpha);
    const bob = settings.viewBob && active && this.moving && this.grounded ? Math.sin(this.walkTime) * 0.035 : 0;
    camera.position.copy(this.interpolated);
    camera.position.y += this.eyeHeight + bob;
    camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    const targetFov = settings.fov + (active && this.sprinting ? 5 : 0);
    const fov = camera.fov + (targetFov - camera.fov) * Math.min(1, delta * 10);
    if (Math.abs(fov - camera.fov) > 0.001) { camera.fov = fov; camera.updateProjectionMatrix(); }
  }
  sync(): void { this.previous.copy(this.position); this.previousJump = false; }
}
