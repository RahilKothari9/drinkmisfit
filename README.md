# Drink Misfit: website

Zero-sugar lemonade for people who never fit the mould. One codebase, three design directions, one real-time 3D can.

| URL | Direction |
| --- | --- |
| `/` | **Classic**: faithful to the original mockups (black, minimal, Montserrat), polished |
| `/cinematic/` | **Cinematic**: one hero can travels through a scroll-driven story |
| `/bold/` | **Bold**: full-screen flavour colour, loud type, sticker energy |

A small "Design" pill (bottom-left) switches between them for review. Remove `mountVariantSwitcher(...)` from each `main.js` before launch.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static site in dist/
```

Deploys automatically to GitHub Pages on every push to `main` (`.github/workflows/deploy.yml`).
In the repo settings: **Settings → Pages → Source: GitHub Actions**.

## How the 3D can works

No Blender file is needed. The can is generated in code with Three.js:

- `src/shared/can.js`: lathe-turned aluminium body, rolled rim, ringed lid, pull tab, studio lighting with flavour-coloured rim lights, and drag-to-spin inertia.
- `src/shared/label.js`: the **label artwork is drawn procedurally** (fonts, neon fruit line-art, back panel, barcode) plus a condensation-droplet normal map.
  When the real flat print file arrives, replace `drawLabel()` with a `TextureLoader` call. The front of the label is centred at `x = 50%` of the texture.
- `src/shared/stage.js`: one WebGL canvas renders any number of cans into DOM elements (scissor viewports), so the page stays at a single GPU context.

## Where to edit things

- **All copy** (flavours, prices, about, contact email): `src/shared/content.js`
- **Cart / checkout**: `src/shared/cart.js`. `cart.checkout()` is the single hook for Shopify or Stripe.
- Logo (vector, traced from the brand file): `src/shared/logo.js`

Copy marked `DRAFT` and the ingredients on the back of the can are placeholders. Get them confirmed by the brand.
