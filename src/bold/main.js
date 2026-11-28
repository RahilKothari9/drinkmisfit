import './style.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { FLAVOURS, ABOUT, CONTACT, BRAND, formatPrice, flavourById } from '../shared/content.js';
import { logoSVG } from '../shared/logo.js';
import { cart } from '../shared/cart.js';
import { mountCartUI, mountVariantSwitcher } from '../shared/ui.js';
import { Stage, prefersReducedMotion } from '../shared/stage.js';

gsap.registerPlugin(ScrollTrigger);

const BASE = '../';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduced = prefersReducedMotion();
const icon = (id, cls = '') => `<svg class="${cls}" aria-hidden="true"><use href="#i-${id}"/></svg>`;

// Per-flavour hero palette: refined background, tone-on-tone word tint, contrasting badge.
const THEME = {
  lemon: { bg: '#f2de5c', pop: '#fffbe6', alt: '#ea638c' },
  guava: { bg: '#ea638c', pop: '#fff0f5', alt: '#f2de5c' },
};
const AUTOPLAY = 5; // seconds per flavour

// ------------------------------------------------------------------ shared UI
const ui = mountCartUI({ base: BASE });
mountVariantSwitcher('bold', BASE);

// ------------------------------------------------------------------ logos + copy
$$('[data-logo]').forEach((el) => {
  const k = el.dataset.logo;
  el.innerHTML = logoSVG({ strokeWidth: { nav: 2.2, sticker: 2.6, about: 2, footer: 2.2 }[k] ?? 2 });
  if (k !== 'nav' && k !== 'footer') el.querySelector('svg').setAttribute('aria-hidden', 'true');
});

$('[data-about-title]').textContent = ABOUT.title;
{
  // "Lemonade got boring. So we broke it." -> second sentence becomes a sticker
  const [first, ...rest] = ABOUT.lead.split(/(?<=\.)\s+/);
  const lead = $('[data-about-lead]');
  lead.textContent = first + ' ';
  if (rest.length) {
    const tag = document.createElement('span');
    tag.className = 'tag tag--ink';
    tag.textContent = rest.join(' ');
    lead.append(tag);
  }
}
$('[data-about-body]').innerHTML = ABOUT.body.map((p) => `<p>${p}</p>`).join('');
$('[data-contact-title]').textContent = CONTACT.title;
$('[data-contact-lead]').textContent = CONTACT.lead;
$$('[data-email-link]').forEach((a) => {
  a.href = `mailto:${BRAND.email}`;
  a.textContent = BRAND.email;
});
$('[data-year]').textContent = new Date().getFullYear();

// ------------------------------------------------------------------ 3D stage
const stage = new Stage({ zIndex: 20 });
document.documentElement.classList.add(stage.ok ? 'webgl' : 'no-webgl');

// ------------------------------------------------------------------ smooth scroll
let lenis = null;
if (!reduced) {
  lenis = new Lenis({
    autoRaf: false,
    lerp: 0.12,
    prevent: (node) => !!node.closest?.('.cart-drawer, .menu'),
  });
  lenis.on('scroll', ScrollTrigger.update);
  // drive Lenis from the stage loop so DOM scroll and the WebGL scissor rects update in the same frame
  if (stage.ok) stage.onFrame(() => lenis.raf(performance.now()));
  else gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  // freeze page scroll while the cart drawer is open
  new MutationObserver(() => {
    const open = document.documentElement.classList.contains('cart-open') || document.documentElement.classList.contains('menu-open');
    open ? lenis.stop() : lenis.start();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
}
const scrollToTarget = (hash) => {
  const target = hash === '#top' ? 0 : $(hash);
  if (target === null) return;
  if (lenis) lenis.scrollTo(target, { duration: 1.4 });
  else if (target === 0) window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
  else target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
};

// ------------------------------------------------------------------ nav + menu
const menu = $('#menu');
const burger = $('.nav-burger');
const setMenu = (open) => {
  document.documentElement.classList.toggle('menu-open', open);
  burger.setAttribute('aria-expanded', String(open));
  burger.setAttribute('aria-label', open ? 'Close menu' : 'Menu');
  menu.hidden = !open;
  if (open) menu.querySelector('a').focus();
};
burger.addEventListener('click', () => setMenu(menu.hidden));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !menu.hidden) {
    setMenu(false);
    burger.focus();
  }
});
$$('a[data-nav]').forEach((a) =>
  a.addEventListener('click', (e) => {
    const hash = a.getAttribute('href');
    e.preventDefault();
    if (!menu.hidden) setMenu(false);
    scrollToTarget(hash);
    history.replaceState(null, '', hash === '#top' ? location.pathname : hash);
  })
);
// highlight the section in view
{
  const links = $$('.nav-links a');
  const sections = [
    ['#top', $('[data-hero]')],
    ['#manifesto', $('#manifesto')],
    ['#shop', $('#shop')],
    ['#about', $('#about')],
    ['#contact', $('#contact')],
  ];
  const syncNav = () => {
    const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 40;
    let active = '#top';
    if (atBottom) {
      active = '#contact';
    } else {
      const cut = window.innerHeight * 0.42;
      for (const [href, el] of sections) {
        if (el.getBoundingClientRect().top <= cut) active = href;
      }
    }
    links.forEach((l) => l.setAttribute('aria-current', String(l.getAttribute('href') === active)));
  };
  window.addEventListener('scroll', syncNav, { passive: true });
  syncNav();
}

// ------------------------------------------------------------------ cart helpers
const bumpCount = () =>
  $$('[data-cart-count]').forEach((el) => {
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
  });
function addToCart(id, n, btn) {
  cart.add(id, n);
  ui.toast(`${n} × ${flavourById(id).name} in the bag. Good call.`);
  bumpCount();
  if (btn) {
    const label = btn.innerHTML;
    btn.classList.add('is-added');
    btn.innerHTML = 'Added!';
    clearTimeout(btn._t);
    btn._t = setTimeout(() => {
      btn.classList.remove('is-added');
      btn.innerHTML = label;
    }, 1400);
  }
}

// ================================================================== HERO SLIDER
const hero = $('[data-hero]');
const heroBg = $('[data-hero-bg]');
const flood = $('[data-hero-flood]');
const wordsEl = $('[data-hero-words]');
const heroCan = $('[data-hero-can]');
const heroFallback = $('[data-hero-fallback]');
const heroText = $('[data-hero-text]');
const heroInfo = $('[data-hero-info]');
const heroPrice = $('[data-hero-price]');
const dotsEl = $('[data-dots]');
const badge = $('[data-badge]');
const toggleBtn = $('[data-toggle]');
const themeMeta = $('meta[name="theme-color"]');

wordsEl.innerHTML = FLAVOURS.map(
  (f) => `<span class="hero-word" data-word="${f.id}" style="--fill:${THEME[f.id].pop}">${f.short.toUpperCase()}</span>`
).join('');
dotsEl.innerHTML = FLAVOURS.map(
  (f, i) => `<button class="dot" type="button" data-dot="${i}" style="--c:${f.accent}" aria-label="${f.name}">${f.short}</button>`
).join('');
const words = $$('.hero-word', wordsEl);
const dots = $$('.dot', dotsEl);
const infoHTML = (f) => `<p class="hi-name">${f.name}</p><p class="hi-blurb">${f.blurb}</p>`;

let index = 0;
let animating = false;
let progress = 0;
let userPaused = reduced; // reduced motion: never autoplay
let hoverPause = false;
let focusPause = false;
let heroInView = true;
let clockStarted = !stage.ok; // start counting after the first rendered frame

function applyTheme(f) {
  const t = THEME[f.id];
  hero.style.setProperty('--bg', t.bg);
  hero.style.setProperty('--pop', t.pop);
  hero.style.setProperty('--alt', t.alt);
  themeMeta.setAttribute('content', t.bg);
}
function setStatic(i) {
  const f = FLAVOURS[i];
  heroBg.style.background = THEME[f.id].bg;
  applyTheme(f);
  words.forEach((w, k) => {
    w.classList.toggle('is-active', k === i);
    gsap.set(w, { xPercent: 0, skewX: 0 });
  });
  heroText.innerHTML = infoHTML(f);
  heroPrice.textContent = `· ${formatPrice(f.price)}`;
  heroFallback.src = BASE + f.image;
  heroFallback.alt = `${f.name} can`;
  heroCan.setAttribute('aria-label', `${f.name} can, drag to spin`);
  dots.forEach((d, k) => d.setAttribute('aria-pressed', String(k === i)));
}

// hero can view
let heroView = null;
if (stage.ok) {
  heroView = stage.addView(heroCan, { flavour: FLAVOURS[0].id, fit: 0.94, rig: { idleSpeed: 0.45 } });
  heroView.rig.spin.rotation.y = -0.5;
  // start the autoplay clock once the cans are actually on screen
  if (typeof stage.ready === 'function') stage.ready(4500).then(() => (clockStarted = true), () => (clockStarted = true));
  else {
    const off = stage.onFrame(() => {
      clockStarted = true;
      off();
    });
  }
}

function go(next, { dir, user = false } = {}) {
  next = (next + FLAVOURS.length) % FLAVOURS.length;
  if (next === index || animating) return;
  const from = FLAVOURS[index];
  const to = FLAVOURS[next];
  dir = dir ?? (next > index ? 1 : -1);
  progress = 0;
  heroInfo.setAttribute('aria-live', user ? 'polite' : 'off');
  dots.forEach((d, k) => d.setAttribute('aria-pressed', String(k === next)));
  heroPrice.textContent = `· ${formatPrice(to.price)}`;
  const prevIndex = index;
  index = next;

  if (reduced) {
    setStatic(next);
    heroView?.setFlavour(to.id);
    return;
  }

  animating = true;
  const hb = hero.getBoundingClientRect();
  const cb = heroCan.getBoundingClientRect();
  const cx = cb.left + cb.width / 2 - hb.left;
  const cy = cb.top + cb.height / 2 - hb.top;
  const R = Math.hypot(Math.max(cx, hb.width - cx), Math.max(cy, hb.height - cy)) + 20;
  const wFrom = words[prevIndex];
  const wTo = words[next];

  flood.style.background = THEME[to.id].bg;
  wTo.classList.add('is-active');

  const tl = gsap.timeline({
    onComplete: () => {
      heroBg.style.background = THEME[to.id].bg;
      gsap.set(flood, { clipPath: `circle(0px at ${cx}px ${cy}px)` });
      wFrom.classList.remove('is-active');
      animating = false;
    },
  });
  // colour flood bursting out of the can
  tl.fromTo(
    flood,
    { clipPath: `circle(0px at ${cx}px ${cy}px)` },
    { clipPath: `circle(${R}px at ${cx}px ${cy}px)`, duration: 1.05, ease: 'expo.inOut' },
    0
  );
  // giant words slide horizontally
  tl.to(wFrom, { xPercent: -125 * dir, skewX: 14 * dir, duration: 0.95, ease: 'power4.inOut' }, 0);
  tl.fromTo(wTo, { xPercent: 125 * dir, skewX: 14 * dir }, { xPercent: 0, skewX: 0, duration: 1.05, ease: 'power4.inOut' }, 0.1);
  // the can: squash, whip-spin, label swap mid-spin, pop back
  if (heroView) {
    const { rig } = heroView;
    rig.kick(26 * dir);
    tl.to(rig.scale, { x: 0.8, y: 0.8, z: 0.8, duration: 0.42, ease: 'power2.in' }, 0)
      .to(rig.scale, { x: 1, y: 1, z: 1, duration: 0.8, ease: 'back.out(2.4)' }, 0.42)
      .to(rig.rotation, { z: -0.22 * dir, duration: 0.42, ease: 'power2.in' }, 0)
      .to(rig.rotation, { z: 0, duration: 0.9, ease: 'elastic.out(1, 0.45)' }, 0.42)
      .call(() => heroView.setFlavour(to.id), null, 0.38);
  }
  tl.call(() => (heroFallback.src = BASE + to.image), null, 0.4);
  tl.call(() => applyTheme(to), null, 0.5);
  // badge flips
  tl.fromTo(badge, { rotate: 0, scale: 1 }, { rotate: 360 * dir, duration: 1, ease: 'power3.inOut' }, 0);
  tl.to(badge, { scale: 1.18, duration: 0.3, ease: 'power2.out', yoyo: true, repeat: 1 }, 0.3);
  // info copy swap
  tl.to(heroText.children, { yPercent: -110, opacity: 0, duration: 0.3, stagger: 0.04, ease: 'power2.in' }, 0);
  tl.call(
    () => {
      heroText.innerHTML = infoHTML(to);
      heroFallback.alt = `${to.name} can`;
      heroCan.setAttribute('aria-label', `${to.name} can, drag to spin`);
      gsap.fromTo(heroText.children, { yPercent: 80, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.6, stagger: 0.06, ease: 'power3.out' });
    },
    null,
    0.45
  );
}

setStatic(0);
$('[data-prev]').addEventListener('click', () => go(index - 1, { dir: -1, user: true }));
$('[data-next]').addEventListener('click', () => go(index + 1, { dir: 1, user: true }));
dotsEl.addEventListener('click', (e) => {
  const d = e.target.closest('[data-dot]');
  if (d) go(Number(d.dataset.dot), { user: true });
});
const setPaused = (p) => {
  userPaused = p;
  toggleBtn.setAttribute('aria-label', p ? 'Play autoplay' : 'Pause autoplay');
  $('[data-toggle-icon] use').setAttribute('href', p ? '#i-play' : '#i-pause');
};
setPaused(userPaused);
toggleBtn.addEventListener('click', () => setPaused(!userPaused));

// pause while hovering the can / controls, or while keyboard focus is inside the slider
[heroCan, $('.hero-controls'), heroInfo].forEach((el) => {
  el.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && (hoverPause = true));
  el.addEventListener('pointerleave', () => (hoverPause = false));
});
hero.addEventListener('focusin', (e) => (focusPause = e.target.matches(':focus-visible')));
hero.addEventListener('focusout', () => (focusPause = false));
hero.addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea')) return;
  if (e.key === 'ArrowRight') go(index + 1, { dir: 1, user: true });
  if (e.key === 'ArrowLeft') go(index - 1, { dir: -1, user: true });
});
new IntersectionObserver(
  ([e]) => {
    heroInView = e.isIntersecting;
    hero.classList.toggle('is-paused', !heroInView);
  },
  { threshold: 0.1 }
).observe(hero);

// swipe anywhere except the can (which drag-spins) and controls
{
  let sx = null;
  let sy = 0;
  hero.addEventListener('pointerdown', (e) => {
    if (e.target.closest('[data-hero-can], button, a')) return;
    sx = e.clientX;
    sy = e.clientY;
  });
  hero.addEventListener('pointerup', (e) => {
    if (sx === null) return;
    const dx = e.clientX - sx;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - sy)) go(index + (dx < 0 ? 1 : -1), { dir: dx < 0 ? 1 : -1, user: true });
    sx = null;
  });
  hero.addEventListener('pointercancel', () => (sx = null));
}
// the can leans toward the cursor anywhere in the hero
if (heroView) {
  hero.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const b = hero.getBoundingClientRect();
    heroView.rig.pointer.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
  });
  hero.addEventListener('pointerleave', () => heroView.rig.pointer.set(0, 0));
}
$('[data-hero-add]').addEventListener('click', (e) => {
  addToCart(FLAVOURS[index].id, 1, e.currentTarget);
  heroView?.rig.kick(14);
});

// autoplay clock (dt clamped so shader-compile hitches don't skip slides)
gsap.ticker.add((time, deltaMs) => {
  const dt = Math.min(deltaMs / 1000, 0.1);
  const dragging = heroView?.rig.dragging;
  if (clockStarted && !userPaused && !hoverPause && !focusPause && heroInView && !document.hidden && !animating && !dragging) {
    progress += dt / AUTOPLAY;
    if (progress >= 1) go(index + 1, { dir: 1 });
  }
  dots.forEach((d, k) => d.style.setProperty('--p', k === index ? (userPaused ? 0 : Math.min(progress, 1)) : 0));
});
if (heroView) heroCan.addEventListener('pointerdown', () => (progress = Math.min(progress, 0.4)));

// scroll-out: words drift, can tips back as the hero leaves
if (!reduced) {
  gsap.to(wordsEl, { yPercent: 18, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
  if (heroView) {
    gsap.to(heroView.rig.rotation, { x: 0.45, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to(heroView.rig.position, { y: -1.5, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
  }
}

// ================================================================== TICKERS
{
  const star = icon('star');
  const items = ['Zero sugar', 'Real fruit', 'Never fit the mould', 'Classic Lemonade', 'All attitude', 'Spicy Guava'];
  const seq = items.map((t) => `<span class="ticker-item">${t}${star}</span>`).join('');
  const tweens = [];
  $$('[data-ticker]').forEach((track) => {
    track.innerHTML = `<div class="ticker-seq">${seq}${seq}</div><div class="ticker-seq">${seq}${seq}</div>`;
    if (reduced) return;
    const dir = Number(track.dataset.ticker);
    tweens.push(
      gsap.fromTo(track, { xPercent: dir < 0 ? 0 : -50 }, { xPercent: dir < 0 ? -50 : 0, duration: 48, ease: 'none', repeat: -1 })
    );
  });
  if (!reduced) {
    let tickerInView = true;
    let boost = 1;
    new IntersectionObserver(([e]) => {
      tickerInView = e.isIntersecting;
      tweens.forEach((t) => (tickerInView ? t.resume() : t.pause()));
    }).observe($('.tickers'));
    ScrollTrigger.create({
      onUpdate: (self) => {
        if (tickerInView) boost = Math.max(boost, 1 + Math.min(Math.abs(self.getVelocity()) / 280, 5));
      },
    });
    gsap.ticker.add(() => {
      if (!tickerInView || boost <= 1.005) return;
      boost = Math.max(1, boost + (1 - boost) * 0.08);
      tweens.forEach((t) => t.timeScale(boost));
    });
  }
}

// ================================================================== MANIFESTO
{
  const lines = $$('.mf-line');
  const colours = ['#f2de5c', '#ea638c', '#a8d96c', '#f7f4ec', '#f7f4ec'];
  if (reduced) {
    $('.manifesto').classList.add('mf-static');
  } else {
    // GPU-composited clip-path colour sweep (zero per-character text repaint on scroll)
    lines.forEach((line, i) => {
      const fill = document.createElement('span');
      fill.className = 'mf-fill';
      fill.setAttribute('aria-hidden', 'true');
      fill.style.setProperty('--c', colours[i]);
      fill.textContent = line.textContent;
      line.appendChild(fill);
      gsap.fromTo(
        fill,
        { clipPath: 'inset(0 100% 0 0)' },
        {
          clipPath: 'inset(0 0% 0 0)',
          ease: 'none',
          scrollTrigger: { trigger: line, start: 'top 86%', end: 'top 38%', scrub: true },
        }
      );
      const dir = i % 2 ? -1 : 1;
      gsap.fromTo(
        line,
        { xPercent: 8 * dir },
        { xPercent: -5 * dir, ease: 'none', scrollTrigger: { trigger: '.manifesto', start: 'top bottom', end: 'bottom top', scrub: true } }
      );
    });
    gsap.fromTo('.mf-sticker', { rotate: -30 }, { rotate: 40, ease: 'none', scrollTrigger: { trigger: '.mf-foot', start: 'top bottom', end: 'bottom top', scrub: true } });
    document.fonts.ready.then(() => ScrollTrigger.refresh());
  }
}

// ================================================================== SHOP
const cardsEl = $('[data-cards]');
cardsEl.innerHTML = FLAVOURS.map(
  (f) => `
  <article class="card" id="${f.id}" style="--c:${f.accent}" aria-labelledby="card-${f.id}">
    <div class="card-stage">
      <span class="card-ghost" aria-hidden="true">${f.short.toUpperCase()}</span>
      <div class="price-pill" aria-hidden="true">${formatPrice(f.price)}</div>
      <div class="card-view" data-card-can="${f.id}" role="img" aria-label="${f.name} can, drag to spin">
        <img class="can-fallback" src="${BASE}${f.image}" alt="" loading="lazy" draggable="false" />
      </div>
      <span class="card-hint" aria-hidden="true">Drag to spin</span>
    </div>
    <div class="card-body">
      <h3 class="card-name" id="card-${f.id}">${f.name}</h3>
      <p class="card-blurb">${f.blurb}</p>
      <p class="card-desc">${f.description}</p>
      <ul class="notes" aria-label="Tasting notes">${f.notes.map((n) => `<li class="chip">${n}</li>`).join('')}</ul>
      <dl class="specs">${f.specs.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
      <div class="buy">
        <div class="stepper" role="group" aria-label="Quantity of ${f.name}">
          <button type="button" data-q="-1" aria-label="Decrease quantity" disabled>${icon('minus')}</button>
          <output aria-live="polite">1</output>
          <button type="button" data-q="1" aria-label="Increase quantity">${icon('plus')}</button>
        </div>
        <button class="btn btn--ink" type="button" data-add="${f.id}">Add to cart · ${formatPrice(f.price)}</button>
      </div>
    </div>
  </article>`
).join('');

const cardViews = [];
if (stage.ok) {
  $$('[data-card-can]').forEach((el, i) => {
    const v = stage.addView(el, { flavour: el.dataset.cardCan, fit: 0.8, rig: { idleSpeed: 0.55 } });
    v.rig.spin.rotation.y = i ? 0.9 : -0.4;
    cardViews.push(v);
    el.closest('.card').addEventListener('pointerenter', () => v.rig.kick(5));
  });
}
cardsEl.addEventListener('click', (e) => {
  const q = e.target.closest('[data-q]');
  if (q) {
    const box = q.parentElement;
    const out = box.querySelector('output');
    const n = Math.max(1, Math.min(24, Number(out.textContent) + Number(q.dataset.q)));
    out.textContent = n;
    box.querySelector('[data-q="-1"]').disabled = n <= 1;
    box.querySelector('[data-q="1"]').disabled = n >= 24;
  }
  const add = e.target.closest('[data-add]');
  if (add) {
    const card = add.closest('.card');
    const out = card.querySelector('output');
    addToCart(add.dataset.add, Number(out.textContent), add);
    out.textContent = '1';
    card.querySelector('[data-q="-1"]').disabled = true;
    card.querySelector('[data-q="1"]').disabled = false;
    cardViews[FLAVOURS.findIndex((f) => f.id === add.dataset.add)]?.rig.kick(18);
  }
});

// ================================================================== SCROLL MOMENTS
if (!reduced) {
  gsap.from('.shop-title .tag', {
    scale: 0, rotate: -40, duration: 0.8, ease: 'back.out(2.5)',
    scrollTrigger: { trigger: '.shop-head', start: 'top 80%', once: true },
  });
  $$('.card').forEach((card) =>
    gsap.from(card, {
      y: 50, opacity: 0, duration: 0.9, ease: 'expo.out',
      scrollTrigger: { trigger: card, start: 'top 90%', once: true },
    })
  );
  gsap.fromTo('.about-logo', { rotate: -14 }, { rotate: 14, ease: 'none', scrollTrigger: { trigger: '.about', start: 'top bottom', end: 'bottom top', scrub: true } });
  gsap.from('.about-lead .tag', {
    scale: 0.4, rotate: 12, opacity: 0, duration: 0.7, ease: 'back.out(2)',
    scrollTrigger: { trigger: '.about-lead', start: 'top 80%', once: true },
  });
  gsap.from('.footer-word', {
    yPercent: 40, duration: 1.2, ease: 'expo.out',
    scrollTrigger: { trigger: '.footer', start: 'top 85%', once: true },
  });
}

// ================================================================== CONTACT
$('[data-contact-form]').addEventListener('submit', (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  let firstBad = null;
  $$('.field', form).forEach((field) => {
    const el = $('input, textarea', field);
    const v = el.value.trim();
    const bad = !v || (el.type === 'email' && !/^\S+@\S+\.\S+$/.test(v));
    field.classList.toggle('invalid', bad);
    el.setAttribute('aria-invalid', String(bad));
    if (bad && !firstBad) firstBad = el;
  });
  if (firstBad) {
    firstBad.focus();
    ui.toast('Almost. Fix the highlighted fields.');
    return;
  }
  const d = Object.fromEntries(new FormData(form));
  location.href = `mailto:${BRAND.email}?subject=${encodeURIComponent('Hello from ' + d.name)}&body=${encodeURIComponent(
    d.message + '\n\n' + d.name + ' · ' + d.email
  )}`;
  const done = document.createElement('p');
  done.className = 'form-done';
  done.setAttribute('role', 'status');
  done.textContent = `Cheers, ${d.name.split(' ')[0]}! Your email app should pop open. We read everything.`;
  form.replaceWith(done);
});
$$('.field input, .field textarea').forEach((el) =>
  el.addEventListener('input', () => {
    const f = el.closest('.field');
    if (f.classList.contains('invalid') && el.value.trim()) {
      f.classList.remove('invalid');
      el.setAttribute('aria-invalid', 'false');
    }
  })
);

// deep links (#lemon / #guava) select the right slide
{
  const i = FLAVOURS.findIndex((f) => `#${f.id}` === location.hash);
  if (i > 0) setStatic(i), (index = i), heroView?.setFlavour(FLAVOURS[i].id);
}
window.addEventListener('load', () => ScrollTrigger.refresh());
