// Procedural can label artwork, rebuilt from the product photos + Pacdora wrap.
// Swap `drawLabel` for a real print file later: just load the flat artwork into a texture.
import * as THREE from 'three';
import { drawLogo } from './logo.js';
import { FLAVOURS } from './content.js';

// PLACEHOLDER legal text: the real copy must come from the brand's print file.
const BACK_COPY = {
  lemon:
    'INGREDIENTS: CARBONATED WATER, LEMON JUICE FROM CONCENTRATE, CITRIC ACID, NATURAL LEMON FLAVOUR, SWEETENER (STEVIOL GLYCOSIDES), MAGNESIUM, POTASSIUM, VITAMIN C. STORE IN A COOL DRY PLACE. BEST SERVED ICE COLD.',
  guava:
    'INGREDIENTS: CARBONATED WATER, GUAVA PUREE, LEMON JUICE FROM CONCENTRATE, CITRIC ACID, NATURAL FLAVOURS, CHILLI EXTRACT, SWEETENER (STEVIOL GLYCOSIDES), MAGNESIUM, POTASSIUM, VITAMIN C. BEST SERVED ICE COLD.',
};

let fontsReady;
export function loadLabelFonts() {
  if (!fontsReady) {
    fontsReady = Promise.all([
      document.fonts.load("400 120px 'Archivo Black'"),
      document.fonts.load("800 120px 'Archivo Variable'"),
      document.fonts.load("600 120px 'Archivo Variable'"),
    ]).catch(() => {});
  }
  return fontsReady;
}

function fitText(ctx, text, x, y, width, font, { stroke = false, align = 'left' } = {}) {
  ctx.save();
  ctx.font = font;
  const m = ctx.measureText(text);
  const sx = width / m.width;
  ctx.translate(x, y);
  ctx.scale(sx, 1);
  ctx.textAlign = align;
  if (stroke) ctx.strokeText(text, 0, 0);
  else ctx.fillText(text, 0, 0);
  ctx.restore();
}

function wrapText(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && line) {
      ctx.fillText(line, x, y);
      line = w;
      y += lineH;
    } else line = t;
  }
  if (line) ctx.fillText(line, x, y);
  return y + lineH;
}

/** Fast faux-neon stroke (avoids slow CPU shadowBlur on large canvases). */
function glowStroke(ctx, drawPath, color, width, glowColor) {
  ctx.save();
  ctx.strokeStyle = glowColor;
  ctx.lineWidth = width * 2.8;
  drawPath();
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  drawPath();
  ctx.stroke();
  ctx.restore();
}

/** Half citrus slice; uses custom accent tint for new flavours until custom fruit art is added. */
function drawLemon(ctx, cx, cy, r, ang, H, tint = null) {
  const yellow = tint || '#ffe11a';
  const gold = tint || '#c79a00';
  const glow = tint ? `${tint}38` : 'rgba(255,225,26,0.22)';
  const flesh = tint ? `${tint}26` : 'rgba(199,154,0,0.16)';
  const segFill = tint ? `${tint}20` : 'rgba(255,225,26,0.13)';
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(ang);
  const lw = H * 0.006;
  const grad = ctx.createLinearGradient(-r, 0, r, 0);
  grad.addColorStop(0, gold);
  grad.addColorStop(0.5, yellow);
  grad.addColorStop(1, tint ? '#ffffff' : '#fff27a');
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // flesh tint
  ctx.fillStyle = flesh;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.84, 0, Math.PI);
  ctx.closePath();
  ctx.fill();

  glowStroke(ctx, () => {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI);
    ctx.closePath();
  }, grad, lw * 1.6, glow);

  ctx.strokeStyle = grad;
  ctx.lineWidth = lw;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.9, 0, Math.PI);
  ctx.stroke();

  // dotted pith ring
  ctx.fillStyle = yellow;
  const dots = 26;
  for (let i = 1; i < dots; i++) {
    const a = (i / dots) * Math.PI;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.955, Math.sin(a) * r * 0.955, lw * 0.75, 0, Math.PI * 2);
    ctx.fill();
  }

  // segments (rounded wedges radiating from centre)
  const n = 6;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI + 0.045;
    const a1 = ((i + 1) / n) * Math.PI - 0.045;
    const am = (a0 + a1) / 2;
    const r0 = r * 0.12;
    const r1 = r * 0.8;
    const wedge = () => {
      ctx.beginPath();
      ctx.moveTo(Math.cos(am) * r0, Math.sin(am) * r0);
      ctx.lineTo(Math.cos(a0) * r1 * 0.92, Math.sin(a0) * r1 * 0.92);
      ctx.quadraticCurveTo(Math.cos(am) * r1 * 1.06, Math.sin(am) * r1 * 1.06, Math.cos(a1) * r1 * 0.92, Math.sin(a1) * r1 * 0.92);
      ctx.closePath();
    };
    wedge();
    ctx.fillStyle = segFill;
    ctx.fill();
    glowStroke(ctx, wedge, grad, lw, glow);
    // juice vesicle lines
    ctx.strokeStyle = grad;
    ctx.lineWidth = lw * 0.55;
    for (let k = -1; k <= 1; k++) {
      const ak = am + k * (a1 - a0) * 0.22;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ak) * r * 0.3, Math.sin(ak) * r * 0.3);
      ctx.lineTo(Math.cos(ak) * r * (k ? 0.6 : 0.7), Math.sin(ak) * r * (k ? 0.6 : 0.7));
      ctx.stroke();
    }
    if (i % 2 === 0) {
      ctx.beginPath();
      ctx.ellipse(Math.cos(am) * r * 0.42, Math.sin(am) * r * 0.42, r * 0.035, r * 0.016, am, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** Half guava cross-section: green skin rings, pink flesh, seed dots. */
function drawGuava(ctx, cx, cy, r, ang, H) {
  const pink = '#ff3d7f';
  const pinkGlow = 'rgba(255,61,127,0.24)';
  const green = '#9fdc4c';
  const lw = H * 0.006;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(ang);
  ctx.lineCap = 'round';

  glowStroke(ctx, () => {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0.02, Math.PI - 0.02);
  }, green, lw * 1.3, 'rgba(159,220,76,0.22)');

  ctx.strokeStyle = '#d9ef5c';
  ctx.lineWidth = lw * 0.8;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.94, 0.03, Math.PI - 0.03);
  ctx.stroke();

  // flesh
  ctx.fillStyle = 'rgba(255,61,127,0.14)';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.86, 0, Math.PI);
  ctx.closePath();
  ctx.fill();

  glowStroke(ctx, () => {
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.86, 0, Math.PI);
  }, pink, lw * 1.7, pinkGlow);

  // diameter line
  glowStroke(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-r * 1.02, 0);
    ctx.lineTo(r * 1.02, 0);
  }, pink, lw * 1.7, pinkGlow);

  // seed cavity (wavy inner boundary) + seeds
  ctx.strokeStyle = pink;
  ctx.lineWidth = lw * 0.7;
  ctx.beginPath();
  const cav = r * 0.6;
  for (let i = 0; i <= 60; i++) {
    const a = (i / 60) * Math.PI;
    const rr = cav * (1 + 0.04 * Math.sin(a * 14));
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.stroke();

  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 70; i++) {
    const a = 0.12 + rnd() * (Math.PI - 0.24);
    const rr = Math.sqrt(rnd()) * cav * 0.88 + cav * 0.06;
    const sx = Math.cos(a) * rr;
    const sy = Math.sin(a) * rr;
    const sr = lw * (0.7 + rnd() * 0.6);
    ctx.fillStyle = pinkGlow;
    ctx.beginPath();
    ctx.arc(sx, sy, sr * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pink;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBarcode(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = '#e8e8e8';
  ctx.fillRect(x - w * 0.06, y - h * 0.06, w * 1.12, h * 1.25);
  ctx.fillStyle = '#111';
  let seed = 3;
  const rnd = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  let cx = x;
  while (cx < x + w) {
    const bw = (rnd() < 0.6 ? 1 : rnd() < 0.5 ? 2 : 3) * (w / 95);
    if (rnd() > 0.45) ctx.fillRect(cx, y, bw, h);
    cx += bw + w / 95;
  }
  ctx.restore();
}

let grainTile;
function getGrainTile() {
  if (grainTile) return grainTile;
  const gc = document.createElement('canvas');
  gc.width = gc.height = 128;
  const gctx = gc.getContext('2d');
  const img = gctx.createImageData(128, 128);
  let s = 19;
  for (let i = 0; i < img.data.length; i += 4) {
    s = (s * 16807) % 2147483647;
    const v = 14 + (s % 7);
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  gctx.putImageData(img, 0, 0);
  grainTile = gc;
  return gc;
}

/**
 * Draws the full 360° wrap. The front panel is centred at x = W/2.
 * @returns HTMLCanvasElement
 */
export function drawLabel(flavour, W, H) {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  // matte black print with subtle cached grain
  ctx.fillStyle = '#0e0e10';
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = ctx.createPattern(getGrainTile(), 'repeat');
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;

  const front = W / 2;
  const panelL = front - W * 0.155;
  const textW = W * 0.29;

  // DRINK / MISCHIF outline
  ctx.strokeStyle = '#8a8a8e';
  ctx.lineWidth = H * 0.0032;
  ctx.lineJoin = 'round';
  const big = `400 ${Math.round(H * 0.14)}px 'Archivo Black'`;
  fitText(ctx, 'DRINK', panelL, H * 0.265, textW, big, { stroke: true });
  fitText(ctx, 'MISCHIF', panelL, H * 0.39, textW, big, { stroke: true });

  // flavour name
  ctx.fillStyle = '#c4c4c8';
  ctx.font = `800 ${Math.round(H * 0.052)}px 'Archivo Variable'`;
  const [l1, l2] = flavour.lines;
  ctx.fillText(l1, panelL + W * 0.004, H * 0.465);
  ctx.fillText(l2, panelL + W * 0.004, H * 0.523);
  ctx.fillStyle = '#9d9da2';
  ctx.font = `800 ${Math.round(H * 0.032)}px 'Archivo Variable'`;
  ctx.fillText('ZERO SUGAR', panelL + W * 0.004, H * 0.575);

  ctx.font = `800 ${Math.round(H * 0.028)}px 'Archivo Variable'`;
  ctx.fillStyle = '#b8b8bc';
  ctx.fillText('330 ML', panelL + W * 0.004, H * 0.915);

  // fruit: half-slice whose flat edge runs diagonally across the lower right
  const p1 = { x: front - W * 0.09, y: H * 0.985 };
  const p2 = { x: front + W * 0.24, y: H * 0.5 };
  const cx = (p1.x + p2.x) / 2;
  const cy = (p1.y + p2.y) / 2;
  const r = Math.hypot(p2.x - p1.x, p2.y - p1.y) / 2;
  const ang = Math.atan2(p2.y - p1.y, p2.x - p1.x) + Math.PI;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, H * 0.985);
  ctx.clip();
  if (flavour.id === 'guava') drawGuava(ctx, cx, cy, r, ang + Math.PI, H);
  else drawLemon(ctx, cx, cy, r, ang + Math.PI, H, flavour.id === 'lemon' ? null : flavour.accent);
  ctx.restore();

  // vertical benefit strip (left of the front)
  ctx.save();
  ctx.translate(panelL - W * 0.035, H * 0.86);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#bdbdc2';
  ctx.font = `600 ${Math.round(H * 0.03)}px 'Archivo Variable'`;
  ctx.fillText('REAL FRUIT   |   VITAMINS   |   ELECTROLYTES', 0, 0);
  ctx.restore();

  // back panel: monogram + copy
  const backL = W * 0.06;
  const backW = W * 0.2;
  drawLogo(ctx, backL + backW * 0.18, H * 0.11, backW * 0.62, { stroke: '#d9d9de', lineWidth: H * 0.0035 });
  ctx.fillStyle = '#a5a5aa';
  ctx.font = `600 ${Math.round(H * 0.016)}px 'Archivo Variable'`;
  let y = wrapText(ctx, BACK_COPY[flavour.id] || BACK_COPY.lemon, backL, H * 0.42, backW, H * 0.024);
  y += H * 0.02;
  ctx.fillStyle = '#d0d0d4';
  ctx.font = `800 ${Math.round(H * 0.022)}px 'Archivo Variable'`;
  ctx.fillText('NEVER FIT THE MOULD.', backL, y);
  ctx.fillStyle = '#8f8f94';
  ctx.font = `600 ${Math.round(H * 0.015)}px 'Archivo Variable'`;
  ctx.fillText('DRINKMISCHIF.COM   ·   PLEASE RECYCLE', backL, y + H * 0.04);

  // barcode on the far side, rotated
  ctx.save();
  ctx.translate(W * 0.955, H * 0.6);
  ctx.rotate(-Math.PI / 2);
  drawBarcode(ctx, 0, 0, H * 0.14, W * 0.016);
  ctx.restore();

  return c;
}

/**
 * Normal map + roughness map for condensation droplets.
 * Uses a single fast MeshStandardMaterial pass (matte background ~0.58, wet glossy droplets ~0.07).
 */
export function makeDroplets(W = 1024, H = 640, count = 900) {
  const sprite = document.createElement('canvas');
  const S = 32;
  sprite.width = sprite.height = S;
  const sctx = sprite.getContext('2d');
  const img = sctx.createImageData(S, S);
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const nx = ((x + 0.5) / S) * 2 - 1;
      const ny = ((y + 0.5) / S) * 2 - 1;
      const d = nx * nx + ny * ny;
      const i = (y * S + x) * 4;
      if (d > 1) {
        img.data[i + 3] = 0;
        continue;
      }
      const nz = Math.sqrt(1 - d);
      img.data[i] = (nx * 0.5 + 0.5) * 255;
      img.data[i + 1] = (-ny * 0.5 + 0.5) * 255;
      img.data[i + 2] = (nz * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  sctx.putImageData(img, 0, 0);

  const n = document.createElement('canvas');
  n.width = W;
  n.height = H;
  const nctx = n.getContext('2d');
  nctx.fillStyle = 'rgb(128,128,255)';
  nctx.fillRect(0, 0, W, H);

  const r = document.createElement('canvas');
  r.width = W;
  r.height = H;
  const rctx = r.getContext('2d');
  rctx.fillStyle = 'rgb(148,148,148)'; // ~0.58 matte label roughness
  rctx.fillRect(0, 0, W, H);
  rctx.fillStyle = 'rgb(16,16,16)'; // ~0.06 glossy wet water droplets

  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < count; i++) {
    const big = rnd() < 0.14;
    const rx = (big ? 3.2 + rnd() * 4.4 : 0.9 + rnd() * 2.2) * (W / 1024);
    const ry = rx * (big ? 1.15 + rnd() * 0.35 : 1 + rnd() * 0.15);
    const x = rnd() * W;
    const y = rnd() * H;
    for (const ox of [0, x + rx > W ? -W : x - rx < 0 ? W : null]) {
      if (ox === null) continue;
      nctx.drawImage(sprite, x + ox - rx, y - ry, rx * 2, ry * 2);
      rctx.beginPath();
      rctx.ellipse(x + ox, y, rx, ry, 0, 0, Math.PI * 2);
      rctx.fill();
    }
  }
  return { normal: n, roughness: r };
}

const cache = new Map();
export async function getLabelTexture(renderer, flavourId, { W = 2048, H = 1280 } = {}) {
  const key = `${flavourId}-${W}`;
  if (cache.has(key)) return cache.get(key);
  const p = loadLabelFonts().then(async () => {
    await new Promise((r) => setTimeout(r, 0));
    const f = FLAVOURS.find((x) => x.id === flavourId) || FLAVOURS[0];
    const tex = new THREE.CanvasTexture(drawLabel(f, W, H));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    tex.wrapS = THREE.RepeatWrapping;
    tex.needsUpdate = true;
    return tex;
  });
  cache.set(key, p);
  return p;
}
