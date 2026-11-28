import './style.css';
import { FLAVOURS, ABOUT, CONTACT, BRAND, formatPrice, flavourById } from '../shared/content.js';
import { logoSVG } from '../shared/logo.js';
import { cart } from '../shared/cart.js';
import { mountCartUI, mountVariantSwitcher } from '../shared/ui.js';
import { Stage, prefersReducedMotion } from '../shared/stage.js';

const BASE = '';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduced = prefersReducedMotion();

// ---------- logos ----------
$$('[data-logo]').forEach((el) => {
  const kind = el.dataset.logo;
  el.innerHTML = logoSVG({ strokeWidth: kind === 'nav' || kind === 'footer' ? 1.6 : kind === 'hero' ? 2.2 : 2.6 });
  // expose path length for draw-on animations
  el.querySelectorAll('path').forEach((p) => p.style.setProperty('--len', Math.ceil(p.getTotalLength()) + 1));
});

// ---------- intro ----------
const intro = $('.intro');
const seen = sessionStorage.getItem('misfit-intro');
let introDone = false;
const finishIntro = () => {
  if (introDone) return;
  introDone = true;
  intro.classList.add('done');
  document.body.classList.add('ready');
};
const playIntro = !(seen || reduced);
if (!playIntro) {
  document.documentElement.classList.add('no-intro');
  document.body.classList.add('ready');
} else {
  sessionStorage.setItem('misfit-intro', '1');
  intro.addEventListener('click', finishIntro);
}

// ---------- static copy ----------
$('[data-about-title]').textContent = ABOUT.title;
$('[data-about-lead]').textContent = ABOUT.lead;
$('[data-about-body]').innerHTML = ABOUT.body.map((p) => `<p>${p}</p>`).join('');
$('[data-contact-title]').textContent = CONTACT.title;
$('[data-contact-lead]').textContent = CONTACT.lead;
$('[data-year]').textContent = new Date().getFullYear();
const mail = $('[data-email-link]');
mail.href = `mailto:${BRAND.email}`;
mail.textContent = BRAND.email;

// ---------- carousel slides ----------
const track = $('[data-track]');
track.innerHTML = FLAVOURS.map(
  (f, i) => `
  <article class="slide" id="slide-${f.id}" style="--accent:${f.accent};--glow:${f.glow}" aria-roledescription="slide" aria-label="${i + 1} of ${FLAVOURS.length}: ${f.name}">
    <div class="slide-stage">
      <div class="slide-glow"></div>
      <div class="can-view" data-can="${f.id}" aria-label="${f.name} can, drag to spin">
        <img class="can-fallback" src="${BASE}${f.image}" alt="${f.name} can" draggable="false" />
      </div>
      <p class="slide-name">${f.name}</p>
      <p class="slide-hint">Drag to spin</p>
    </div>
    <div class="slide-info">
      <span class="chip">Zero sugar</span>
      <h2 class="slide-title">${f.name}</h2>
      <p class="slide-blurb">${f.blurb}</p>
      <p class="slide-desc">${f.description}</p>
      <dl class="specs">${f.specs.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
      <ul class="notes" aria-label="Tasting notes">${f.notes.map((n) => `<li>${n}</li>`).join('')}</ul>
      <p class="price">Price <strong>${formatPrice(f.price)}</strong></p>
      <div class="buy">
        <div class="qty" role="group" aria-label="Quantity">
          <span class="qty-label">Quantity</span>
          <button type="button" data-q="-1" aria-label="Decrease quantity">−</button>
          <output aria-live="polite">1</output>
          <button type="button" data-q="1" aria-label="Increase quantity">+</button>
        </div>
        <button class="btn-outline" data-add="${f.id}">Add to cart</button>
      </div>
      <p class="also">Also try <button data-goto-slide="${(i + 1) % FLAVOURS.length}">${FLAVOURS[(i + 1) % FLAVOURS.length].name}</button></p>
    </div>
  </article>`
).join('');

const dots = $('[data-dots]');
dots.innerHTML = FLAVOURS.map(
  (f, i) => `<button class="dot" role="tab" style="--c:${f.accent}" data-goto-slide="${i}" aria-label="${f.name}">${f.short}</button>`
).join('');

const slides = $$('.slide', track);
let index = 0;
let progress = 0;
const AUTOPLAY = 7; // seconds per flavour
let paused = false;
let inView = false;

function go(i, { user = false } = {}) {
  index = (i + slides.length) % slides.length;
  track.style.transform = `translateX(${-index * 100}%)`;
  slides.forEach((s, k) => {
    s.classList.toggle('is-active', k === index);
    s.toggleAttribute('inert', k !== index);
  });
  $$('.dot', dots).forEach((d, k) => d.setAttribute('aria-selected', String(k === index)));
  progress = 0;
  views.forEach((v) => v.slide === index && v.rig.kick(user ? 10 : 6));
  $$('.nav-links a').forEach((a) => a.removeAttribute('aria-current'));
}

document.addEventListener('click', (e) => {
  const g = e.target.closest('[data-goto-slide]');
  if (g) go(Number(g.dataset.gotoSlide), { user: true });
});
$('[data-prev]').onclick = () => go(index - 1, { user: true });
$('[data-next]').onclick = () => go(index + 1, { user: true });

const carousel = $('[data-carousel]');
const flavoursSec = $('#flavours');
flavoursSec.addEventListener('pointerenter', () => (paused = true));
flavoursSec.addEventListener('pointerleave', () => (paused = false));
flavoursSec.addEventListener('focusin', () => (paused = true));
flavoursSec.addEventListener('focusout', () => (paused = false));
new IntersectionObserver(([e]) => (inView = e.isIntersecting), { threshold: 0.35 }).observe(carousel);

// swipe on the info side (the can itself is drag-to-spin)
let sx = null;
carousel.addEventListener('pointerdown', (e) => {
  if (e.target.closest('.can-view, button, input')) return;
  sx = e.clientX;
});
carousel.addEventListener('pointerup', (e) => {
  if (sx === null) return;
  const dx = e.clientX - sx;
  if (Math.abs(dx) > 60) go(index + (dx < 0 ? 1 : -1), { user: true });
  sx = null;
});
carousel.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') go(index + 1, { user: true });
  if (e.key === 'ArrowLeft') go(index - 1, { user: true });
});

// quantity + add to cart
let toast = () => {};
track.addEventListener('click', (e) => {
  const q = e.target.closest('[data-q]');
  if (q) {
    const out = q.parentElement.querySelector('output');
    out.textContent = Math.max(1, Math.min(24, Number(out.textContent) + Number(q.dataset.q)));
  }
  const add = e.target.closest('[data-add]');
  if (add) {
    const out = add.closest('.buy').querySelector('output');
    const n = Number(out.textContent);
    cart.add(add.dataset.add, n);
    toast(`${n} × ${flavourById(add.dataset.add).name} added to cart`);
    add.classList.add('added');
    add.textContent = 'Added ✓';
    $$('[data-cart-count]').forEach((el) => {
      el.classList.remove('bump');
      void el.offsetWidth;
      el.classList.add('bump');
    });
    setTimeout(() => {
      add.classList.remove('added');
      add.textContent = 'Add to cart';
      out.textContent = '1';
    }, 1600);
    views.forEach((v) => v.slide === index && v.rig.kick(14));
  }
});

// ---------- 3D ----------
const stage = new Stage({ zIndex: 5 });
const views = [];
if (stage.ok) {
  document.documentElement.classList.add('webgl');
  $$('[data-can]').forEach((el) => {
    const inSlide = el.closest('.slide');
    const v = stage.addView(el, {
      flavour: el.dataset.can,
      fit: inSlide ? 0.9 : 0.86,
      rig: { idleSpeed: inSlide ? 0.28 : 0.4 },
    });
    v.slide = inSlide ? slides.indexOf(inSlide) : -1;
    // stagger the hero cans so they don't spin in lockstep
    v.rig.spin.rotation.y = el.dataset.can === 'guava' ? -0.6 : 0.6;
    views.push(v);
  });
}
// the intro holds until the cans are textured + compiled (min 2.3s, max ~5s)
if (playIntro) {
  Promise.all([new Promise((r) => setTimeout(r, 2300)), stage.ok ? stage.ready(4500) : null]).then(finishIntro);
}

// hero cans: click (not drag) jumps to that flavour
$$('.hero [data-goto]').forEach((el) => {
  let downX = 0;
  el.addEventListener('pointerdown', (e) => (downX = e.clientX));
  const goFlavour = () => {
    go(FLAVOURS.findIndex((f) => f.id === el.dataset.goto), { user: true });
    $('#flavours').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  };
  el.addEventListener('click', (e) => Math.abs(e.clientX - downX) < 6 && goFlavour());
  el.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), goFlavour()));
});

// autoplay progress (only touches DOM while carousel is in view)
const dotEls = $$('.dot', dots);
let lastDotP = -1;
const updateAutoplay = (dt) => {
  if (!inView || reduced || document.hidden) return;
  if (!paused) {
    progress += Math.min(dt, 0.1) / AUTOPLAY;
    if (progress >= 1) go(index + 1);
  }
  const p = Math.round(progress * 200) / 200;
  if (p !== lastDotP) {
    lastDotP = p;
    dotEls.forEach((el, k) => el.style.setProperty('--p', k === index ? p : 0));
  }
};
if (stage.ok) {
  stage.onFrame(updateAutoplay);
} else {
  let last = performance.now();
  const tick = (now) => {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    updateAutoplay(dt);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
if (reduced) dotEls.forEach((el, k) => el.style.setProperty('--p', k === index ? 1 : 0));

// deep links (#lemon / #guava) select the right slide
function handleHash() {
  const i = FLAVOURS.findIndex((f) => `#${f.id}` === location.hash);
  if (i >= 0) {
    go(i, { user: true });
    requestAnimationFrame(() => $('#flavours').scrollIntoView({ behavior: 'auto' }));
  }
}
$$('.nav-links a').forEach((a) =>
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href').slice(1);
    const i = FLAVOURS.findIndex((f) => f.id === id);
    document.documentElement.classList.remove('menu-open');
    $('.nav-burger').setAttribute('aria-expanded', 'false');
    if (i >= 0) {
      e.preventDefault();
      go(i, { user: true });
      history.replaceState(null, '', `#${id}`);
      $('#flavours').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    }
  })
);
window.addEventListener('hashchange', handleHash);

// mobile menu
$('.nav-burger').addEventListener('click', (e) => {
  const open = document.documentElement.classList.toggle('menu-open');
  e.currentTarget.setAttribute('aria-expanded', String(open));
});

// reveal on scroll
const io = new IntersectionObserver(
  (entries) => entries.forEach((en) => en.isIntersecting && (en.target.classList.add('in'), io.unobserve(en.target))),
  { threshold: 0.2 }
);
$$('.reveal').forEach((el) => io.observe(el));
new IntersectionObserver(([e]) => e.target.classList.toggle('in-view', e.isIntersecting)).observe($('.about'));

// contact form (demo: opens the mail client with the message)
$('[data-contact-form]').addEventListener('submit', (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  let ok = true;
  $$('input, textarea', form).forEach((el) => {
    const bad = !el.value.trim() || (el.type === 'email' && !/^\S+@\S+\.\S+$/.test(el.value));
    el.classList.toggle('invalid', bad);
    ok &&= !bad;
  });
  if (!ok) return toast('Please fill in every field.');
  const d = Object.fromEntries(new FormData(form));
  location.href = `mailto:${BRAND.email}?subject=${encodeURIComponent('Hello from ' + d.name)}&body=${encodeURIComponent(d.message + '\n\n' + d.name + ' · ' + d.email)}`;
  form.outerHTML = `<p class="form-done">Thanks ${d.name.split(' ')[0]}! Your email app should open. We read everything.</p>`;
});

const ui = mountCartUI({ base: BASE });
toast = ui.toast;
mountVariantSwitcher('classic', './');
go(0);
handleHash();
