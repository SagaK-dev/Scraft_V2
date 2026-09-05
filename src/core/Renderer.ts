import {
  BoxGeometry, Color, DirectionalLight, Fog, GridHelper, HemisphereLight,
  Mesh, MeshLambertMaterial, PerspectiveCamera, PlaneGeometry, Scene, WebGLRenderer,
} from 'three';

export class Renderer {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(75, 1, 0.05, 220);
  readonly gl: WebGLRenderer;
  private readonly observer: ResizeObserver;
  private readonly abort = new AbortController();
  private readonly resources: Array<{ dispose(): void }> = [];

  constructor(readonly canvas: HTMLCanvasElement, onContextLost: () => void) {
    const context = canvas.getContext('webgl2', { antialias: true, alpha: false });
    if (!context) throw new Error('WebGL2を使用できません。対応ブラウザとハードウェアアクセラレーションをご確認ください。');
    this.gl = new WebGLRenderer({ canvas, context, antialias: true });
    this.scene.background = new Color('#9fcbd1');
    this.scene.fog = new Fog('#9fcbd1', 45, 130);
    this.scene.add(new HemisphereLight('#e2f5ff', '#506b36', 2.6));
    const sun = new DirectionalLight('#fff1cf', 2.2);
    sun.position.set(-30, 45, 20);
    this.scene.add(sun);

    const floorGeometry = new PlaneGeometry(128, 128);
    const floorMaterial = new MeshLambertMaterial({ color: '#588365' });
    const floor = new Mesh(floorGeometry, floorMaterial);
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);
    const grid = new GridHelper(128, 64, '#b8c79c', '#739479');
    grid.position.y = 0.002;
    this.scene.add(grid);
    this.resources.push(floorGeometry, floorMaterial, grid.geometry);
    if (Array.isArray(grid.material)) this.resources.push(...grid.material);
    else this.resources.push(grid.material);

    // A camera-attached original hand provides orientation without copied assets.
    const handGeometry = new BoxGeometry(0.14, 0.18, 0.38);
    const handMaterial = new MeshLambertMaterial({ color: '#d9ad7c' });
    const hand = new Mesh(handGeometry, handMaterial);
    hand.position.set(0.3, -0.27, -0.48);
    hand.rotation.set(-0.12, -0.12, -0.1);
    hand.renderOrder = 1;
    this.camera.add(hand);
    this.scene.add(this.camera);
    this.resources.push(handGeometry, handMaterial);

    const resize = (): void => {
      const width = Math.max(1, canvas.clientWidth);
      const height = Math.max(1, canvas.clientHeight);
      this.gl.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.gl.setSize(width, height, false);
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
    };
    this.observer = new ResizeObserver(resize);
    this.observer.observe(canvas);
    window.addEventListener('resize', resize, { signal: this.abort.signal });
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      onContextLost();
    }, { signal: this.abort.signal });
    resize();
  }
  draw(): void { this.gl.render(this.scene, this.camera); }
  dispose(): void {
    this.abort.abort();
    this.observer.disconnect();
    this.scene.clear();
    for (const resource of this.resources) resource.dispose();
    this.gl.dispose();
  }
}
