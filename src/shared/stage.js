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
  constructor({ zIndex = 5, maxDpr = 1.5 } = {}) {
    this.ok = webglAvailable();
    this.views = [];
    this.hooks = new Set();
    this._hadContent = false;
    if (!this.ok) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'stage-canvas';
    Object.assign(canvas.style, {
      position: 'fixed', top: '0', left: '0', width: '100vw', height: '100vh', pointerEvents: 'none', zIndex: String(zIndex),
    });
    document.body.appendChild(canvas);
    this.canvas = canvas;
    this.mobile = window.matchMedia('(max-width: 768px)').matches;
    const r = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      stencil: false,
      powerPreference: 'high-performance',
    });
    const gl = r.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    const isSoft = /swiftshader|llvmpipe|software|basic render/i.test(gpu);
    const cap = isSoft ? 1 : this.mobile ? 1.25 : maxDpr;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.08;
    r.setClearColor(0x000000, 0);
    this.renderer = r;
    const pmrem = new THREE.PMREMGenerator(r);
    const room = new RoomEnvironment();
    this.env = pmrem.fromScene(room, 0.04).texture;
    room.dispose();
    pmrem.dispose();
    this.reduced = prefersReducedMotion();
    this.last = performance.now();
    this.labelSize = this.mobile || isSoft ? { W: 1024, H: 640 } : { W: 2048, H: 1280 };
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
   * @param {object} opts      { flavour, fov, distance, rig: {...}, drag, lights, fixed }
   */
  addView(el, opts = {}) {
    if (!this.ok) return null;
    const { flavour = 'lemon', fov = 26, distance, rig: rigOpts = {}, drag = true, droplets = true, fixed = false } = opts;
    const scene = new THREE.Scene();
    scene.environment = this.env;
    const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 200);
    const can = new Can(this.renderer, { flavour, droplets, labelSize: this.labelSize });
    const rig = new CanRig(can, rigOpts);
    scene.add(rig);
    const lights = addStudioLights(scene, flavourById(flavour)?.accent);
    const view = {
      el, scene, camera, can, rig, lights, visible: false, enabled: true, fixed,
      fit: opts.fit ?? 1,
      distance,
      autoCamera: opts.autoCamera ?? true,
      shown: false,
      reveal: 0,
      _aspect: 0,
      setFlavour: (id) => {
        can.setFlavour(id);
        lights.setAccent(flavourById(id)?.accent || '#fff');
      },
    };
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
  ready(timeout = 6000) {
    return Promise.race([Promise.all(this.views.map((v) => v.ready)), new Promise((r) => setTimeout(r, timeout))]);
  }
  _scheduleWarmup() {
    if (this._warm) return;
    this._warm = true;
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
    if (document.hidden) {
      this.last = now;
      return;
    }
    const dt = Math.min((now - this.last) / 1000, 0.05);
    this.last = now;
    const { w, h } = this.size;

    // Run hooks first (scroll / Lenis / choreography)
    this.hooks.forEach((fn) => fn(dt));

    // Measure non-fixed view rects in one pass (avoids read/write interleaving)
    const active = [];
    for (const v of this.views) {
      if (!v.enabled || !v.shown) {
        v.visible = false;
        continue;
      }
      const b = v.fixed
        ? { left: 0, top: 0, right: w, bottom: h, width: w, height: h }
        : v.el.getBoundingClientRect();
      v.visible = b.bottom > 0 && b.top < h && b.right > 0 && b.left < w && b.width > 0 && b.height > 0;
      if (v.visible) active.push([v, b]);
    }

    const r = this.renderer;
    if (!active.length) {
      // Clear once when all cans scroll off-screen; don't re-clear & re-composite an empty full-screen canvas every frame
      if (this._hadContent) {
        r.setScissorTest(false);
        r.clear();
        this._hadContent = false;
      }
      return;
    }

    this._hadContent = true;
    r.setScissorTest(false);
    r.clear();
    r.setScissorTest(true);
    for (const [v, b] of active) {
      v.rig.update(dt, this.reduced);
      if (v.reveal < 1) {
        v.reveal = this.reduced ? 1 : Math.min(1, v.reveal + dt / 0.85);
        const e = 1 - Math.pow(1 - v.reveal, 3);
        v.rig.spin.scale.setScalar(0.86 + 0.14 * e);
        v.rig.spin.position.y = -1.2 * (1 - e);
      }
      const cam = v.camera;
      const aspect = b.width / b.height;
      if (Math.abs(aspect - v._aspect) > 0.0005) {
        v._aspect = aspect;
        cam.aspect = aspect;
        cam.updateProjectionMatrix();
      }
      if (v.autoCamera !== false) {
        const tanY = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
        const dY = (17 / v.fit) / (2 * tanY);
        const dX = (9.6 / v.fit) / (2 * tanY * Math.max(aspect, 0.25));
        const d = v.distance ?? Math.max(dY, dX);
        if (cam.position.z !== d) {
          cam.position.set(0, 0, d);
          cam.lookAt(0, 0, 0);
        }
      }
      r.setViewport(b.left, h - b.bottom, b.width, b.height);
      r.setScissor(b.left, h - b.bottom, b.width, b.height);
      r.render(v.scene, cam);
    }
  }
}
