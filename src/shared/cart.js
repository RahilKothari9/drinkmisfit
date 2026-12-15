// Tiny cart store persisted to localStorage.
// `checkout()` is the single integration point for Shopify / Stripe later.
import { FLAVOURS, flavourById, formatPrice } from './content.js';

const KEY = 'mischif-cart-v1';
const listeners = new Set();
let items = load();

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    return Object.fromEntries(Object.entries(raw).filter(([id, q]) => flavourById(id) && q > 0));
  } catch {
    return {};
  }
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
  } catch {}
  listeners.forEach((fn) => fn(cart));
}

export const cart = {
  get items() {
    return FLAVOURS.filter((f) => items[f.id]).map((f) => ({ ...f, qty: items[f.id] }));
  },
  get count() {
    return Object.values(items).reduce((a, b) => a + b, 0);
  },
  get subtotal() {
    return this.items.reduce((a, it) => a + it.qty * it.price, 0);
  },
  add(id, qty = 1) {
    items[id] = Math.min(99, (items[id] || 0) + qty);
    save();
  },
  set(id, qty) {
    if (qty <= 0) delete items[id];
    else items[id] = Math.min(99, qty);
    save();
  },
  remove(id) {
    delete items[id];
    save();
  },
  clear() {
    items = {};
    save();
  },
  subscribe(fn) {
    listeners.add(fn);
    fn(cart);
    return () => listeners.delete(fn);
  },
  /**
   * Swap this out for a real provider:
   *  - Shopify: build a cart permalink  https://<shop>.myshopify.com/cart/<variantId>:<qty>,...
   *  - Stripe:  redirect to a Payment Link / Checkout Session created server-side
   */
  async checkout() {
    return { ok: false, reason: 'demo' };
  },
};

window.addEventListener('storage', (e) => {
  if (e.key === KEY) {
    items = load();
    listeners.forEach((fn) => fn(cart));
  }
});

export { formatPrice };
