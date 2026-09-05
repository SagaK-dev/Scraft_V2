export class InputManager {
  private readonly controller = new AbortController();
  private readonly keys = new Set<string>();
  private mouseX = 0;
  private mouseY = 0;
  locked = false;
  onLockChange: (locked: boolean) => void = () => undefined;
  onError: (message: string) => void = () => undefined;
  onDebugToggle: () => void = () => undefined;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const options = { signal: this.controller.signal };
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      this.clear();
      this.onLockChange(this.locked);
    }, options);
    document.addEventListener('pointerlockerror', () => {
      this.onError('マウス操作を開始できません。もう一度開始ボタンを押してください。');
    }, options);
    document.addEventListener('keydown', event => {
      if (event.code === 'F3') {
        event.preventDefault();
        if (!event.repeat) this.onDebugToggle();
      }
      if (!this.locked) return;
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight', 'ControlLeft', 'ControlRight'].includes(event.code)) {
        event.preventDefault();
        this.keys.add(event.code);
      }
    }, options);
    document.addEventListener('keyup', event => this.keys.delete(event.code), options);
    document.addEventListener('mousemove', event => {
      if (this.locked) { this.mouseX += event.movementX; this.mouseY += event.movementY; }
    }, options);
    canvas.addEventListener('contextmenu', event => event.preventDefault(), options);
    window.addEventListener('blur', () => this.pause(), options);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause();
    }, options);
  }
  async lock(): Promise<void> {
    try { await this.canvas.requestPointerLock(); }
    catch { this.onError('マウス操作を開始できません。ブラウザの許可設定をご確認ください。'); }
  }
  down(...codes: string[]): boolean { return codes.some(code => this.keys.has(code)); }
  takeMouse(): [number, number] {
    const result: [number, number] = [this.mouseX, this.mouseY];
    this.mouseX = 0; this.mouseY = 0;
    return result;
  }
  clear(): void { this.keys.clear(); this.mouseX = 0; this.mouseY = 0; }
  pause(): void {
    this.clear();
    this.locked = false;
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this.onLockChange(false);
  }
  dispose(): void { this.pause(); this.controller.abort(); }
}
