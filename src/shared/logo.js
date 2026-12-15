// DM monogram, traced from the brand artwork (drinkmisfit_web.pdf) into clean stroke paths.
// Paths are stroke-only so they can be "drawn on" with stroke-dashoffset.
export const LOGO_PATHS = [
  // left diamond (the "D" frame)
  'M137 92 Q146 82 160 89 L249 161 L248 417 L27 221 Z',
  // the D bowl
  'M109 191 H198 Q225 195 225 224 Q223 256 195 260 H110 Z',
  // the zig-zag M
  'M355 93 L373 272 L378 271 L394 108 L489 212 L492 221 L443 268 L426 166 L412 294 L342 355 L324 189 L304 388 L269 418 L267 416 L271 162 Z',
];

export const LOGO_VIEWBOX = '18 76 480 350';

export function logoSVG({ className = '', strokeWidth = 6, title = 'Drink Mischif' } = {}) {
  return `<svg class="${className}" viewBox="${LOGO_VIEWBOX}" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linejoin="miter" stroke-miterlimit="12" role="img" aria-label="${title}">${LOGO_PATHS.map(
    (d) => `<path d="${d}" vector-effect="non-scaling-stroke"/>`
  ).join('')}</svg>`;
}

/** Draw the monogram on a 2D canvas context (used for the can label). */
export function drawLogo(ctx, x, y, width, { stroke = '#fff', lineWidth = 3 } = {}) {
  const [vx, vy, vw] = LOGO_VIEWBOX.split(' ').map(Number);
  const s = width / vw;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.translate(-vx, -vy);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth / s;
  ctx.lineJoin = 'miter';
  ctx.miterLimit = 12;
  for (const d of LOGO_PATHS) ctx.stroke(new Path2D(d));
  ctx.restore();
}
