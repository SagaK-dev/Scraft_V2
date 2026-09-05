import type { Settings } from '../core/Settings';

export class HUD {
  readonly canvas: HTMLCanvasElement;
  private readonly menu: HTMLElement;
  private readonly start: HTMLButtonElement;
  private readonly message: HTMLElement;
  private readonly debug: HTMLElement;
  private readonly crosshair: HTMLElement;
  private readonly abort = new AbortController();
  private started = false;
  private debugVisible = false;

  constructor(root: HTMLElement, settings: Settings, onSettings: (settings: Settings) => void) {
    root.innerHTML = `
      <canvas id="world" aria-label="Scraft V2 3Dゲーム画面"></canvas>
      <div class="brand">SCRAFT <span>V2</span></div>
      <div id="crosshair" hidden aria-hidden="true">+</div>
      <pre id="debug" hidden></pre>
      <div class="hint">WASD 移動 · Space ジャンプ · Shift しゃがむ · Ctrl ダッシュ · Esc メニュー · F3 情報</div>
      <section id="menu" aria-label="ゲームメニュー">
        <div class="panel">
          <p class="eyebrow">DEVELOPMENT / 0.1</p>
          <h1>Scraft <span>V2</span></h1>
          <p class="intro">世界づくりは、ここから。</p>
          <p class="notice">Phase 1 操作テスト<br>平面上を歩いて視点操作を確認できます。<br>採掘・建築・サバイバル・セーブは未実装です。</p>
          <button id="start" type="button">操作を開始</button>
          <p id="message" role="status" aria-live="polite">開始するとマウスで視点を動かせます。Escで解除。</p>
          <details>
            <summary>画面と操作の設定</summary>
            <label>視野角 <output id="fov-value"></output><input id="fov" type="range" min="50" max="110" step="1"></label>
            <label>マウス感度 <output id="sensitivity-value"></output><input id="sensitivity" type="range" min="0.2" max="3" step="0.1"></label>
            <label class="check"><input id="bob" type="checkbox">歩行時のカメラの揺れ</label>
            <button id="fullscreen" type="button" class="secondary">全画面切り替え</button>
          </details>
        </div>
      </section>`;
    const get = <T extends HTMLElement>(id: string): T => {
      const element = root.querySelector<T>(`#${id}`);
      if (!element) throw new Error(`Missing UI element: ${id}`);
      return element;
    };
    this.canvas = get<HTMLCanvasElement>('world');
    this.menu = get('menu');
    this.start = get<HTMLButtonElement>('start');
    this.message = get('message');
    this.debug = get('debug');
    this.crosshair = get('crosshair');
    const fov = get<HTMLInputElement>('fov');
    const sensitivity = get<HTMLInputElement>('sensitivity');
    const bob = get<HTMLInputElement>('bob');
    fov.value = String(settings.fov);
    sensitivity.value = String(settings.sensitivity);
    bob.checked = settings.viewBob;
    const labels = (): void => {
      get('fov-value').textContent = `${fov.value}°`;
      get('sensitivity-value').textContent = `${Number(sensitivity.value).toFixed(1)}×`;
    };
    const options = { signal: this.abort.signal };
    for (const control of [fov, sensitivity, bob]) control.addEventListener('input', () => {
      labels();
      onSettings({ fov: Number(fov.value), sensitivity: Number(sensitivity.value), viewBob: bob.checked });
    }, options);
    labels();
    get('fullscreen').addEventListener('click', () => {
      const action = document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen?.();
      if (!action) { this.showMessage('このブラウザでは全画面表示を利用できません。'); return; }
      void action.catch(() => this.showMessage('全画面表示を許可できませんでした。'));
    }, options);
  }
  onStart(callback: () => void): void { this.start.addEventListener('click', callback, { signal: this.abort.signal }); }
  setPlaying(playing: boolean): void {
    this.menu.hidden = playing;
    this.crosshair.hidden = !playing;
    if (playing) this.started = true;
    else { this.start.textContent = this.started ? '操作を再開' : '操作を開始'; this.start.focus(); }
  }
  showMessage(message: string): void { this.message.textContent = message; }
  fatal(message: string): void {
    this.setPlaying(false);
    this.start.disabled = true;
    this.showMessage(message);
  }
  toggleDebug(): void { this.debugVisible = !this.debugVisible; this.debug.hidden = !this.debugVisible; }
  updateDebug(text: string): void { if (this.debugVisible) this.debug.textContent = text; }
  dispose(): void { this.abort.abort(); }
}
