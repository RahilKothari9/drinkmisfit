// One WebGL renderer, many "views". Each view is tied to a DOM element and is drawn
// into that element's rectangle (scissor), so a page can have several 3D cans for the
// cost of a single canvas/context.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Can, CanRig, addStudioLights } from './can.js';
import { flavourById, FLAVOURS } from './content.js';
import { getLabelTexture } from './label.js';

export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && c.getContext('webgl2'));
  } catch {
    return false;
  }
}

export class Stage {
  constructor({ zIndex = 5, maxDpr = 2 } = {}) {
    this.ok = webglAvailable();
    this.views = [];
    this.hooks = new Set();
    if (!this.ok) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'stage-canvas';
    Object.assign(canvas.style, {
      position: 'fixed', top: '0', left: '0', width: '100vw', height: '100vh', pointerEvents: 'none', zIndex: String(zIndex),
    });
    document.body.appendChild(canvas);
    this.canvas = canvas;
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.75 : maxDpr));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.setClearColor(0x000000, 0);
    this.renderer = r;
    const pmrem = new THREE.PMREMGenerator(r);
    this.env = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    this.reduced = prefersReducedMotion();
    this.last = performance.now();
    this.mobile = window.matchMedia('(max-width: 768px)').matches;
    this.labelSize = this.mobile ? { W: 2048, H: 1280 } : { W: 4096, H: 2560 };
    this._loop = this._loop.bind(this);
    this.resize();
    window.addEventListener('resize', () => this.resize());
    requestAnimationFrame(this._loop);
  }
  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.size = { w, h };
  }
  /**
   * @param {HTMLElement} el   element whose box the can is drawn into
   * @param {object} opts      { flavour, fov, distance, rig: {...}, drag, lights }
   */
  addView(el, opts = {}) {
    if (!this.ok) return null;
    const { flavour = 'lemon', fov = 26, distance, rig: rigOpts = {}, drag = true, droplets = true } = opts;
    const scene = new THREE.Scene();
    scene.environment = this.env;
    const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 200);
    const can = new Can(this.renderer, { flavour, droplets, labelSize: this.labelSize });
    const rig = new CanRig(can, rigOpts);
    scene.add(rig);
    const lights = addStudioLights(scene, flavourById(flavour)?.accent);
    const view = {
      el, scene, camera, can, rig, lights, visible: false, enabled: true,
      fit: opts.fit ?? 1, // fraction of the element height the can should fill
      distance,
      autoCamera: opts.autoCamera ?? true, // false = you position view.camera yourself
      shown: false, // becomes true once label + shaders are ready (then it scales in)
      reveal: 0,
      setFlavour: (id) => {
        can.setFlavour(id);
        lights.setAccent(flavourById(id)?.accent || '#fff');
      },
    };
    // Don't draw until the label exists and shaders are compiled off the main thread;
    // this avoids a white, untextured can and a long first-frame stall.
    view.ready = (async () => {
      await can.ready;
      await new Promise((r) => requestAnimationFrame(r));
      if (can.bodyMat.map) this.renderer.initTexture(can.bodyMat.map);
      try {
        await this.renderer.compileAsync(scene, camera);
      } catch {}
      view.shown = true;
      el.classList.add('can-ready');
    })();
    if (drag) rig.bindDrag(el);
    this.views.push(view);
    this._scheduleWarmup();
    return view;
  }
  /** Resolves when every current view is ready (or after `timeout` ms). */
  ready(timeout = 6000) {
    return Promise.race([Promise.all(this.views.map((v) => v.ready)), new Promise((r) => setTimeout(r, timeout))]);
  }
  _scheduleWarmup() {
    if (this._warm) return;
    this._warm = true;
    // once visible cans are ready, pre-build the other flavour labels so swaps don't hitch
    setTimeout(async () => {
      await this.ready();
      const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 200));
      for (const f of FLAVOURS) {
        await new Promise((r) => idle(r));
        const tex = await getLabelTexture(this.renderer, f.id, this.labelSize);
        this.renderer.initTexture(tex);
      }
    }, 0);
  }
  removeView(view) {
    this.views = this.views.filter((v) => v !== view);
  }
  onFrame(fn) {
    this.hooks.add(fn);
    return () => this.hooks.delete(fn);
  }
  _loop(now = performance.now()) {
    requestAnimationFrame(this._loop);
    const dt = Math.min((now - this.last) / 1000, 0.05);
    this.last = now;
    this.hooks.forEach((fn) => fn(dt));
    const r = this.renderer;
    const { w, h } = this.size;
    r.setScissorTest(false);
    r.clear();
    r.setScissorTest(true);
    for (const v of this.views) {
      if (!v.enabled) continue;
      const b = v.el.getBoundingClientRect();
      v.visible = b.bottom > 0 && b.top < h && b.right > 0 && b.left < w && b.width > 0;
      if (!v.visible || !v.shown) continue;
      v.rig.update(dt, this.reduced);
      if (v.reveal < 1) {
        v.reveal = this.reduced ? 1 : Math.min(1, v.reveal + dt / 0.9);
        const e = 1 - Math.pow(1 - v.reveal, 3);
        v.rig.spin.scale.setScalar(0.86 + 0.14 * e);
        v.rig.spin.position.y = -1.2 * (1 - e);
      }
      const cam = v.camera;
      cam.aspect = b.width / b.height;
      if (v.autoCamera !== false) {
        // distance so the can (≈14.8 tall, plus float room) fills `fit` of the element height
        const d = v.distance ?? (17 / v.fit) / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)));
        cam.position.set(0, 0, d);
        cam.lookAt(0, 0, 0);
      }
      cam.updateProjectionMatrix();
      r.setViewport(b.left, h - b.bottom, b.width, b.height);
      r.setScissor(b.left, h - b.bottom, b.width, b.height);
      r.render(v.scene, cam);
    }
  }
}
