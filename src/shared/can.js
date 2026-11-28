// Procedural aluminium can: lathe-turned body, rolled rim, ringed lid, pull tab.
import * as THREE from 'three';
import { getLabelTexture, makeDroplets } from './label.js';

const R = 3.3;
const v2 = (x, y) => new THREE.Vector2(x, y);
const LIFT = 1.5; // extra wall height: slimmer, taller can like the product shots
const up = (pts) => pts.map((p) => v2(p.x, p.y + LIFT));

// printed body (bottom taper -> wall -> neck); label wraps all of this
const BODY = [
  v2(2.6, 0.32), v2(2.78, 0.46), v2(2.98, 0.62), v2(3.15, 0.8), v2(3.25, 0.93), v2(R, 1.08),
  v2(R, 6),
  ...up([v2(R, 11.55),
  v2(3.29, 11.78), v2(3.24, 12.0), v2(3.14, 12.24), v2(3.0, 12.48), v2(2.88, 12.68), v2(2.8, 12.84)]),
];
// bare metal: bottom dome + standing ring
const BOTTOM = [
  v2(0.001, 0.95), v2(0.8, 0.9), v2(1.5, 0.74), v2(2.0, 0.48), v2(2.28, 0.16), v2(2.4, 0.03), v2(2.5, 0.0),
  v2(2.58, 0.08), v2(2.6, 0.32),
];
// rim + lid (with two pressed rings)
const TOP = up([
  v2(2.8, 12.84), v2(2.8, 13.02), v2(2.84, 13.16), v2(2.83, 13.27), v2(2.76, 13.31), v2(2.69, 13.26),
  v2(2.64, 13.1), v2(2.56, 12.98), v2(2.48, 12.97), v2(2.4, 12.99), v2(2.3, 12.99), v2(2.25, 12.95),
  v2(2.2, 12.99), v2(1.15, 12.99), v2(1.1, 12.96), v2(1.05, 12.99), v2(0.001, 13.0),
]);
export const CAN_HEIGHT = 13.31 + LIFT;
export const CAN_RADIUS = R;

function arcLengthUV(geo, pts, segments) {
  const lens = [0];
  for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const total = lens[lens.length - 1];
  const uv = geo.attributes.uv;
  for (let i = 0; i <= segments; i++)
    for (let j = 0; j < pts.length; j++) uv.setY(i * pts.length + j, lens[j] / total);
  uv.needsUpdate = true;
  return total;
}

function makeTab(mat) {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  // keyhole-ish tab outline (local units, long axis = y)
  s.moveTo(-0.55, -0.55);
  s.quadraticCurveTo(-0.7, 0.4, -0.45, 1.05);
  s.quadraticCurveTo(0, 1.35, 0.45, 1.05);
  s.quadraticCurveTo(0.7, 0.4, 0.55, -0.55);
  s.quadraticCurveTo(0, -0.85, -0.55, -0.55);
  const finger = new THREE.Path();
  finger.absellipse(0, 0.62, 0.32, 0.28, 0, Math.PI * 2, true);
  const rivetHole = new THREE.Path();
  rivetHole.absellipse(0, -0.28, 0.16, 0.13, 0, Math.PI * 2, true);
  s.holes.push(finger, rivetHole);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.03, bevelSegments: 2, curveSegments: 24 });
  geo.rotateX(-Math.PI / 2);
  const tab = new THREE.Mesh(geo, mat);
  tab.position.set(0, 13.05 + LIFT, 0.28);
  tab.rotation.y = Math.PI; // finger hole toward the rim

  // scored drink opening + central rivet so lid close-ups read like a real can
  const dark = new THREE.MeshPhysicalMaterial({ color: 0x62666d, metalness: 0.9, roughness: 0.45 });
  const score = new THREE.Mesh(new THREE.RingGeometry(0.68, 0.74, 40), dark);
  score.rotation.x = -Math.PI / 2;
  score.scale.set(0.88, 1.12, 1);
  score.position.set(0, 13.012 + LIFT, 1.12);
  const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.12, 24), mat);
  rivet.position.set(0, 13.08 + LIFT, 0.56);
  // subtle drop shadow under the tab so the finger-hole cutout has depth
  const shadow = new THREE.Mesh(
    new THREE.ShapeGeometry(s, 20).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28 })
  );
  shadow.position.set(0.03, 13.015 + LIFT, 0.31);
  shadow.rotation.y = Math.PI;
  g.add(score, shadow, tab, rivet);
  return g;
}

let shared;
function sharedResources(renderer) {
  if (shared) return shared;
  const drops = makeDroplets();
  const dn = new THREE.CanvasTexture(drops.normal);
  dn.wrapS = THREE.RepeatWrapping;
  dn.colorSpace = THREE.NoColorSpace;
  const dm = new THREE.CanvasTexture(drops.mask);
  dm.wrapS = THREE.RepeatWrapping;
  dm.colorSpace = THREE.NoColorSpace;
  [dn, dm].forEach((t) => (t.anisotropy = renderer.capabilities.getMaxAnisotropy()));

  const pts = [...BODY];
  const bodyGeo = new THREE.LatheGeometry(pts, 160, -Math.PI, Math.PI * 2);
  arcLengthUV(bodyGeo, pts, 160);
  shared = {
    bodyGeo,
    bottomGeo: new THREE.LatheGeometry(BOTTOM, 96),
    topGeo: new THREE.LatheGeometry(TOP, 96),
    dropNormal: dn,
    dropMask: dm,
    metal: new THREE.MeshPhysicalMaterial({ color: 0xd4d7dc, metalness: 1, roughness: 0.26, envMapIntensity: 1.1 }),
    tabMetal: new THREE.MeshPhysicalMaterial({ color: 0xc9ccd1, metalness: 1, roughness: 0.3 }),
  };
  return shared;
}

/** A can mesh with a swappable label. */
export class Can extends THREE.Group {
  constructor(renderer, { flavour = 'lemon', droplets = true, labelSize } = {}) {
    super();
    const res = sharedResources(renderer);
    this.renderer = renderer;
    this.labelSize = labelSize;
    this.bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0.45,
      roughness: 0.5,
      clearcoat: droplets ? 1 : 0.25,
      clearcoatRoughness: 0.08,
      clearcoatMap: droplets ? res.dropMask : null,
      clearcoatNormalMap: droplets ? res.dropNormal : null,
      clearcoatNormalScale: new THREE.Vector2(1.6, 1.6),
      normalMap: droplets ? res.dropNormal : null,
      normalScale: new THREE.Vector2(0.55, 0.55),
      envMapIntensity: 0.9,
    });
    const body = new THREE.Mesh(res.bodyGeo, this.bodyMat);
    const bottom = new THREE.Mesh(res.bottomGeo, res.metal);
    const top = new THREE.Mesh(res.topGeo, res.metal);
    const tab = makeTab(res.tabMetal);
    const inner = new THREE.Group();
    inner.add(body, bottom, top, tab);
    inner.position.y = -CAN_HEIGHT / 2; // pivot at the centre
    this.inner = inner;
    this.add(inner);
    this.flavour = null;
    this.ready = this.setFlavour(flavour);
  }

  async setFlavour(id) {
    if (this.flavour === id) return;
    this.flavour = id;
    const tex = await getLabelTexture(this.renderer, id, this.labelSize);
    if (this.flavour !== id) return;
    this.bodyMat.map = tex;
    this.bodyMat.needsUpdate = true;
  }
}

/** Studio lighting for a black can on a black page: soft env + coloured rim lights. */
export function addStudioLights(scene, accent = '#f5d90a') {
  const g = new THREE.Group();
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(-6, 8, 10);
  const fill = new THREE.DirectionalLight(0xffffff, 0.35);
  fill.position.set(8, 2, 6);
  const rimL = new THREE.DirectionalLight(accent, 2.2);
  rimL.position.set(-7, 4, -11);
  const rimR = new THREE.DirectionalLight(accent, 1.6);
  rimR.position.set(8, -2, -10);
  const top = new THREE.DirectionalLight(0xffffff, 0.8);
  top.position.set(0, 12, 2);
  g.add(key, fill, rimL, rimR, top);
  g.userData = { rimL, rimR, key };
  g.setAccent = (c) => {
    rimL.color.set(c);
    rimR.color.set(c);
  };
  scene.add(g);
  return g;
}

/**
 * Interaction wrapper: idle spin, drag-to-spin with inertia, pointer tilt, float.
 * Animate `rig.position` / `rig.rotation` directly for scripted (GSAP) motion.
 */
export class CanRig extends THREE.Group {
  constructor(can, { idleSpeed = 0.35, float = true, tilt = true } = {}) {
    super();
    this.can = can;
    this.spin = new THREE.Group(); // y-rotation from idle + drag
    this.spin.add(can);
    this.add(this.spin);
    this.idleSpeed = idleSpeed;
    this.floatAmt = float ? 1 : 0;
    this.tiltAmt = tilt ? 1 : 0;
    this.vel = 0;
    this.dragging = false;
    this.pointer = new THREE.Vector2();
    this.t = Math.random() * 10;
    this.hover = 0;
    this.hoverTarget = 0;
  }
  bindDrag(el) {
    let lastX = 0;
    let lastT = 0;
    el.querySelectorAll('img').forEach((img) => {
      img.draggable = false;
      img.style.pointerEvents = 'none';
    });
    const down = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      this.dragging = true;
      lastX = e.clientX;
      lastT = performance.now();
      el.setPointerCapture?.(e.pointerId);
      el.classList.add('is-dragging');
    };
    const move = (e) => {
      const r = el.getBoundingClientRect();
      this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      if (!this.dragging) return;
      const now = performance.now();
      const dx = e.clientX - lastX;
      const dt = Math.max(1, now - lastT) / 1000;
      const dAng = (dx / r.width) * Math.PI * 2.2;
      this.spin.rotation.y += dAng;
      this.vel = dAng / dt;
      lastX = e.clientX;
      lastT = now;
    };
    const up = () => {
      this.dragging = false;
      el.classList.remove('is-dragging');
    };
    el.addEventListener('dragstart', (e) => e.preventDefault());
    el.addEventListener('mousedown', (e) => e.preventDefault());
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
    el.addEventListener('pointerenter', () => (this.hoverTarget = 1));
    el.addEventListener('pointerleave', () => {
      this.hoverTarget = 0;
      this.pointer.set(0, 0);
    });
    el.style.touchAction = 'pan-y';
    el.style.userSelect = 'none';
    return this;
  }
  /** Give it a flick (e.g. on hover or flavour change). */
  kick(v = 8) {
    this.vel += v;
  }
  update(dt, reduced = false) {
    this.t += dt;
    this.hover += (this.hoverTarget - this.hover) * Math.min(1, dt * 6);
    if (!this.dragging) {
      this.vel *= Math.pow(0.04, dt); // inertia decay
      const idle = reduced ? 0 : this.idleSpeed * (1 + this.hover * 0.6);
      this.spin.rotation.y += (idle + this.vel) * dt;
    }
    const f = reduced ? 0 : this.floatAmt;
    this.can.position.y = Math.sin(this.t * 1.1) * 0.12 * f;
    const tx = this.pointer.y * 0.18 * this.tiltAmt;
    const tz = -this.pointer.x * 0.12 * this.tiltAmt;
    this.can.rotation.x += (tx + Math.sin(this.t * 0.7) * 0.03 * f - this.can.rotation.x) * Math.min(1, dt * 4);
    this.can.rotation.z += (tz + Math.cos(this.t * 0.6) * 0.025 * f - this.can.rotation.z) * Math.min(1, dt * 4);
  }
}
