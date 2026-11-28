// Shared cart drawer, toast and variant switcher. Styled via CSS variables in ui.css,
// so each design variant can re-skin it.
import { cart, formatPrice } from './cart.js';
import { BRAND } from './content.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function mountCartUI({ base = '' } = {}) {
  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <div class="cart-scrim" data-cart-close hidden></div>
    <aside class="cart-drawer" role="dialog" aria-modal="true" aria-label="Your cart" aria-hidden="true" inert>
      <header class="cart-head"><h2>Your cart</h2><button class="cart-x" data-cart-close aria-label="Close cart">×</button></header>
      <div class="cart-body"></div>
      <footer class="cart-foot">
        <div class="cart-sub"><span>Subtotal</span><strong data-cart-subtotal>$0.00</strong></div>
        <p class="cart-note">Shipping & taxes calculated at checkout.</p>
        <button class="cart-checkout" data-checkout>Checkout</button>
      </footer>
    </aside>
    <div class="toast" role="status" aria-live="polite"></div>`;
  document.body.append(...wrap.children);
  const drawer = document.querySelector('.cart-drawer');
  const scrim = document.querySelector('.cart-scrim');
  const body = drawer.querySelector('.cart-body');
  const toastEl = document.querySelector('.toast');
  let lastFocus;

  const open = () => {
    lastFocus = document.activeElement;
    scrim.hidden = false;
    requestAnimationFrame(() => document.documentElement.classList.add('cart-open'));
    drawer.removeAttribute('inert');
    drawer.setAttribute('aria-hidden', 'false');
    drawer.querySelector('.cart-x').focus();
  };
  const close = () => {
    document.documentElement.classList.remove('cart-open');
    drawer.setAttribute('inert', '');
    drawer.setAttribute('aria-hidden', 'true');
    setTimeout(() => (scrim.hidden = true), 400);
    lastFocus?.focus?.();
  };

  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-cart-open]')) {
      e.preventDefault();
      open();
    } else if (e.target.closest('[data-cart-close]')) close();
    const q = e.target.closest('[data-cart-qty]');
    if (q) {
      const { id, d } = q.dataset;
      const it = cart.items.find((x) => x.id === id);
      cart.set(id, (it?.qty || 0) + Number(d));
    }
    const rm = e.target.closest('[data-cart-remove]');
    if (rm) cart.remove(rm.dataset.id);
    if (e.target.closest('[data-checkout]')) {
      cart.checkout().then((r) => {
        if (!r.ok) toast(cart.count ? 'Checkout opens soon. This is a demo store.' : 'Your cart is empty.');
      });
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.documentElement.classList.contains('cart-open')) close();
  });

  cart.subscribe((c) => {
    document.querySelectorAll('[data-cart-count]').forEach((el) => {
      el.textContent = c.count;
      el.classList.toggle('has-items', c.count > 0);
    });
    drawer.querySelector('[data-cart-subtotal]').textContent = formatPrice(c.subtotal);
    body.innerHTML = c.items.length
      ? `<ul class="cart-list">${c.items
          .map(
            (it) => `<li class="cart-item" style="--accent:${it.accent}">
          <img src="${base}${it.image}" alt="" width="40" height="94" loading="lazy">
          <div class="cart-meta"><strong>${esc(it.name)}</strong><span>${formatPrice(it.price)} · 330 ml</span>
            <div class="cart-stepper"><button data-cart-qty data-id="${it.id}" data-d="-1" aria-label="Decrease">−</button><span>${it.qty}</span><button data-cart-qty data-id="${it.id}" data-d="1" aria-label="Increase">+</button></div>
          </div>
          <div class="cart-line"><strong>${formatPrice(it.qty * it.price)}</strong><button data-cart-remove data-id="${it.id}">Remove</button></div>
        </li>`
          )
          .join('')}</ul>`
      : `<div class="cart-empty"><p>Your cart is empty.</p><p class="cart-empty-sub">Go on, be a misfit.</p></div>`;
  });

  let tt;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(tt);
    tt = setTimeout(() => toastEl.classList.remove('show'), 2600);
  }
  return { open, close, toast };
}

/** Small floating pill to jump between the three design directions (for review). */
export function mountVariantSwitcher(current, base) {
  const v = [
    ['classic', 'Classic', base],
    ['cinematic', 'Cinematic', base + 'cinematic/'],
    ['bold', 'Bold', base + 'bold/'],
  ];
  const nav = document.createElement('nav');
  nav.className = 'variant-switch';
  nav.setAttribute('aria-label', 'Design variants');
  nav.innerHTML = `<span>Design</span>${v
    .map(([id, label, href]) => `<a href="${href}"${id === current ? ' aria-current="page"' : ''}>${label}</a>`)
    .join('')}<button aria-label="Hide design switcher">×</button>`;
  nav.querySelector('button').onclick = () => nav.remove();
  document.body.appendChild(nav);
}

export { BRAND };
