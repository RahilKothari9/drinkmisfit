// Drink Mischif · Combined Main Site
// Classic dark 2-can Hero (with yellow/pink accents) + Bold full-bleed flavour Buying Showcase
// + Dark-Bold Ticker, Founders & BTS Teaser (linking to ./about/), Contact & Footer.
import './style.css';
import { gsap } from 'gsap';
import { FLAVOURS, ABOUT, CONTACT, BRAND, formatPrice } from '../shared/content.js';
import { logoSVG } from '../shared/logo.js';
import { cart } from '../shared/cart.js';
import { mountCartUI } from '../shared/ui.js';
import { Stage, prefersReducedMotion } from '../shared/stage.js';

const BASE = '';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const reduced = prefersReducedMotion();
const icon = (id) => `<svg aria-hidden="true"><use href="#i-${id}"/></svg>`;

// Per-flavour Bold buying showcase palette
// Per-flavour buying-section palette, built from content.js so new flavours just work
const THEME = Object.fromEntries(
  FLAVOURS.map((f, i) => [f.id, { bg: f.colour, pop: f.tint, alt: FLAVOURS[(i + 1) % FLAVOURS.length].colour }])
);
const AUTOPLAY = 6; // seconds per flavour

// ---------- logos ----------
$$('[data-logo]').forEach((el) => {
  const kind = el.dataset.logo;
  el.innerHTML = logoSVG({ strokeWidth: kind === 'nav' || kind === 'footer' ? 1.8 : kind === 'hero' ? 2.2 : 2.6 });
  el.querySelectorAll('path').forEach((p) => p.style.setProperty('--len', Math.ceil(p.getTotalLength()) + 1));
});

// ---------- intro ----------
const intro = $('.intro');
const seen = sessionStorage.getItem('mischif-intro');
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
  sessionStorage.setItem('mischif-intro', '1');
  intro.addEventListener('click', finishIntro);
}

// ---------- static copy ----------
$('[data-about-teaser]').innerHTML = ABOUT.teaser;
$('[data-year]').textContent = new Date().getFullYear();
$$('[data-email-link]').forEach((a) => {
  a.href = `mailto:${BRAND.email}`;
  a.textContent = BRAND.email;
});

// ---------- shared UI ----------
const ui = mountCartUI({ base: BASE });
const toast = ui.toast;

// ---------- HERO: built from FLAVOURS (one can + one colour field per flavour) ----------
const heroEl = $('#home');
const FN = FLAVOURS.length;
{
  heroEl.dataset.count = FN;
  heroEl.style.setProperty('--n', FN);
  const step = 100 / FN;
  const fig = (f) => `
    <figure class="hero-can" style="--glow:${f.glow};--c:${f.colour}">
      <div class="can-view" data-can="${f.id}" data-goto="${f.id}" role="button" tabindex="0" aria-label="${f.name}: drag to spin, click to view">
        <img class="can-fallback" src="${BASE}${f.image}" alt="${f.name} can" draggable="false" />
      </div>
      <figcaption><i class="cap-dot" aria-hidden="true"></i>${f.name}</figcaption>
    </figure>`;
  const mark = $('.hero-mark', heroEl);
  const half = Math.ceil(FN / 2);
  mark.insertAdjacentHTML('beforebegin', FLAVOURS.slice(0, half).map(fig).join(''));
  mark.insertAdjacentHTML('afterend', FLAVOURS.slice(half).map(fig).join(''));

  // straight diagonal colour fields (used when ?hero=split / ?split is active)
  const stops = FLAVOURS.map((f, i) => `${f.colour} ${i * step}% ${(i + 1) * step}%`).join(', ');
  heroEl.style.setProperty('--hero-stops', stops);

  // #<flavour-id> deep-link anchors in the shop section
  $('[data-buy-stage]').insertAdjacentHTML('afterbegin', FLAVOURS.map((f) => `<span class="anchor" id="${f.id}"></span>`).join(''));
}

// ---------- 3D stage (z-index: 10 sits ABOVE .buy-words [3] and BELOW .buy-bar [25] & .nav [60]) ----------
const stage = new Stage({ zIndex: 10 });
const heroViews = [];
let buyView = null;
// Split hero flag (?hero=split or ?split): cans lean in towards the logo
const heroTilt = document.documentElement.dataset.hero === 'split' ? 0.2 : 0;
if (stage.ok) {
  document.documentElement.classList.add('webgl');
  $$('.hero [data-can]').forEach((el, i) => {
    const v = stage.addView(el, {
      flavour: el.dataset.can,
      fit: heroTilt ? 0.8 : 0.86,
      rig: { idleSpeed: 0.4 },
    });
    // cans lean in towards the centre: outermost lean most, a middle can stays upright
    const k = FN > 1 ? (i - (FN - 1) / 2) / ((FN - 1) / 2) : 0;
    // start angled slightly right of centre so idle +y spin sweeps straight across the front label
    v.rig.spin.rotation.y = i % 2 ? -0.35 : -0.15;
    v.rig.rotation.z = k * heroTilt;
    heroViews.push(v);
  });
}


// ---------- BOLD-STYLE BUYING SHOWCASE ----------
const buyStage = $('[data-buy-stage]');
const buyBg = $('[data-buy-bg]');
const flood = $('[data-buy-flood]');
const wordsEl = $('[data-buy-words]');
const buyCan = $('[data-buy-can]');
const buyFallback = $('[data-buy-fallback]');
const buyText = $('[data-buy-text]');
const buyInfo = $('[data-buy-info]');
const buyPrice = $('[data-buy-price]');
const qtyOut = $('[data-qty-out]');
const minusBtn = $('.stepper [data-q="-1"]');
const plusBtn = $('.stepper [data-q="1"]');
const dotsEl = $('[data-dots]');
const badge = $('[data-badge]');

wordsEl.innerHTML = FLAVOURS.map(
  (f) => `<span class="buy-word" data-word="${f.id}" style="--fill:${THEME[f.id].pop}">${f.short.toUpperCase()}</span>`
).join('');
dotsEl.innerHTML = FLAVOURS.map(
  (f, i) => `<button class="dot" type="button" data-dot="${i}" style="--c:${f.accent}" aria-label="${f.name}">${f.short}</button>`
).join('');
const words = $$('.buy-word', wordsEl);
const dots = $$('.dot', dotsEl);

const infoHTML = (f) => `
  <p class="bi-meta">Zero sugar · 330 ml</p>
  <h2 class="bi-name">${f.name}</h2>
  <p class="bi-desc">${f.description}</p>`;

let index = 0;
let qty = 1;
let animating = false;
let progress = 0;
let hoverPause = false;
let focusPause = false;
let buyInView = false;
let clockStarted = !stage.ok;

function syncPrice() {
  const f = FLAVOURS[index];
  qtyOut.textContent = String(qty);
  minusBtn.disabled = qty <= 1;
  plusBtn.disabled = qty >= 24;
  buyPrice.textContent = `· ${formatPrice(f.price * qty)}`;
}

function applyTheme(f) {
  const t = THEME[f.id];
  buyStage.style.setProperty('--bg', t.bg);
  buyStage.style.setProperty('--pop', t.pop);
  buyStage.style.setProperty('--alt', t.alt);
}

function setStatic(i) {
  index = (i + FLAVOURS.length) % FLAVOURS.length;
  const f = FLAVOURS[index];
  buyBg.style.background = THEME[f.id].bg;
  applyTheme(f);
  words.forEach((w, k) => {
    w.classList.toggle('is-active', k === index);
    gsap.set(w, { xPercent: 0, skewX: 0 });
  });
  buyText.innerHTML = infoHTML(f);
  qty = 1;
  syncPrice();
  buyFallback.src = BASE + f.image;
  buyFallback.alt = `${f.name} can`;
  buyCan.setAttribute('aria-label', `${f.name} can, drag to spin`);
  dots.forEach((d, k) => d.setAttribute('aria-pressed', String(k === index)));
}

if (stage.ok) {
  buyView = stage.addView(buyCan, { flavour: FLAVOURS[0].id, fit: 0.94, rig: { idleSpeed: 0.42 } });
  buyView.rig.spin.rotation.y = -0.45;
  stage.ready(4500).then(
    () => (clockStarted = true),
    () => (clockStarted = true)
  );
}

if (playIntro) {
  Promise.all([new Promise((r) => setTimeout(r, 2100)), stage.ok ? stage.ready(4500) : null]).then(finishIntro);
}

function go(next, { dir, user = false } = {}) {
  next = (next + FLAVOURS.length) % FLAVOURS.length;
  if (next === index || animating) return;
  const to = FLAVOURS[next];
  dir = dir ?? (next > index ? 1 : -1);
  progress = 0;
  buyInfo.setAttribute('aria-live', user ? 'polite' : 'off');
  dots.forEach((d, k) => d.setAttribute('aria-pressed', String(k === next)));
  const prevIndex = index;
  index = next;
  qty = 1;
  syncPrice();

  if (reduced) {
    setStatic(next);
    buyView?.setFlavour(to.id);
    return;
  }

  animating = true;
  const hb = buyStage.getBoundingClientRect();
  const cb = buyCan.getBoundingClientRect();
  const cx = cb.left + cb.width / 2 - hb.left;
  const cy = cb.top + cb.height / 2 - hb.top;
  const R = Math.hypot(Math.max(cx, hb.width - cx), Math.max(cy, hb.height - cy)) + 20;
  const wFrom = words[prevIndex];
  const wTo = words[next];

  flood.style.background = THEME[to.id].bg;
  wTo.classList.add('is-active');

  const tl = gsap.timeline({
    onComplete: () => {
      buyBg.style.background = THEME[to.id].bg;
      gsap.set(flood, { clipPath: `circle(0px at ${cx}px ${cy}px)` });
      wFrom.classList.remove('is-active');
      animating = false;
    },
  });

  tl.fromTo(
    flood,
    { clipPath: `circle(0px at ${cx}px ${cy}px)` },
    { clipPath: `circle(${R}px at ${cx}px ${cy}px)`, duration: 1.0, ease: 'expo.inOut' },
    0
  );
  tl.to(wFrom, { xPercent: -125 * dir, skewX: 14 * dir, duration: 0.9, ease: 'power4.inOut' }, 0);
  tl.fromTo(wTo, { xPercent: 125 * dir, skewX: 14 * dir }, { xPercent: 0, skewX: 0, duration: 1.0, ease: 'power4.inOut' }, 0.08);
  if (buyView) {
    const { rig } = buyView;
    rig.kick(26 * dir);
    tl.to(rig.scale, { x: 0.8, y: 0.8, z: 0.8, duration: 0.4, ease: 'power2.in' }, 0)
      .to(rig.scale, { x: 1, y: 1, z: 1, duration: 0.78, ease: 'back.out(2.4)' }, 0.4)
      .to(rig.rotation, { z: -0.2 * dir, duration: 0.4, ease: 'power2.in' }, 0)
      .to(rig.rotation, { z: 0, duration: 0.85, ease: 'elastic.out(1, 0.45)' }, 0.4)
      .call(() => buyView.setFlavour(to.id), null, 0.36);
  }
  tl.call(() => (buyFallback.src = BASE + to.image), null, 0.38);
  tl.call(() => applyTheme(to), null, 0.48);
  tl.fromTo(badge, { rotate: 0, scale: 1 }, { rotate: 360 * dir, duration: 0.95, ease: 'power3.inOut' }, 0);
  tl.to(badge, { scale: 1.16, duration: 0.28, ease: 'power2.out', yoyo: true, repeat: 1 }, 0.28);
  tl.to(buyText.children, { yPercent: -80, opacity: 0, duration: 0.28, stagger: 0.03, ease: 'power2.in' }, 0);
  tl.call(
    () => {
      buyText.innerHTML = infoHTML(to);
      buyFallback.alt = `${to.name} can`;
      buyCan.setAttribute('aria-label', `${to.name} can, drag to spin`);
      gsap.fromTo(buyText.children, { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.55, stagger: 0.05, ease: 'power3.out' });
    },
    null,
    0.42
  );
}

setStatic(0);

// Keep the giant LEMON / GUAVA backdrop vertically centred on the can
const alignWords = () => {
  const hb = buyStage.getBoundingClientRect();
  const cb = buyCan.getBoundingClientRect();
  buyStage.style.setProperty('--cy', `${(cb.top - hb.top + cb.height / 2).toFixed(1)}px`);
};
alignWords();
new ResizeObserver(alignWords).observe(buyStage);
new ResizeObserver(alignWords).observe(buyCan);
document.fonts.ready.then(alignWords);

$('[data-prev]').addEventListener('click', () => go(index - 1, { dir: -1, user: true }));
$('[data-next]').addEventListener('click', () => go(index + 1, { dir: 1, user: true }));
dotsEl.addEventListener('click', (e) => {
  const d = e.target.closest('[data-dot]');
  if (d) go(Number(d.dataset.dot), { user: true });
});

buyStage.addEventListener('click', (e) => {
  const q = e.target.closest('[data-q]');
  if (q) {
    qty = Math.max(1, Math.min(24, qty + Number(q.dataset.q)));
    syncPrice();
    return;
  }
  const add = e.target.closest('[data-buy-add]');
  if (add) {
    const f = FLAVOURS[index];
    cart.add(f.id, qty);
    toast(`${qty} × ${f.name} added to cart`);
    $$('[data-cart-count]').forEach((el) => {
      el.classList.remove('bump');
      void el.offsetWidth;
      el.classList.add('bump');
    });
    buyView?.rig.kick(16);
    add.classList.add('is-added');
    add.firstChild.textContent = 'Added ✓ ';
    clearTimeout(add._t);
    qty = 1;
    syncPrice();
    add._t = setTimeout(() => {
      add.classList.remove('is-added');
      add.firstChild.textContent = 'Add to cart ';
    }, 1500);
  }
});

[buyCan, $('.buy-controls'), buyInfo].forEach((el) => {
  el.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && (hoverPause = true));
  el.addEventListener('pointerleave', () => (hoverPause = false));
});
buyStage.addEventListener('focusin', (e) => (focusPause = e.target.matches(':focus-visible')));
buyStage.addEventListener('focusout', () => (focusPause = false));
buyStage.addEventListener('keydown', (e) => {
  if (e.target.closest('input, textarea')) return;
  if (e.key === 'ArrowRight') go(index + 1, { dir: 1, user: true });
  if (e.key === 'ArrowLeft') go(index - 1, { dir: -1, user: true });
});
new IntersectionObserver(
  ([e]) => {
    buyInView = e.isIntersecting;
    buyStage.classList.toggle('is-paused', !buyInView);
  },
  { threshold: 0.25 }
).observe(buyStage);

{
  let sx = null;
  let sy = 0;
  buyStage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('[data-buy-can], button, a')) return;
    sx = e.clientX;
    sy = e.clientY;
  });
  buyStage.addEventListener('pointerup', (e) => {
    if (sx === null) return;
    const dx = e.clientX - sx;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - sy)) {
      go(index + (dx < 0 ? 1 : -1), { dir: dx < 0 ? 1 : -1, user: true });
    }
    sx = null;
  });
  buyStage.addEventListener('pointercancel', () => (sx = null));
}

if (buyView) {
  buyStage.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const b = buyStage.getBoundingClientRect();
    buyView.rig.pointer.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
  });
  buyStage.addEventListener('pointerleave', () => buyView.rig.pointer.set(0, 0));
  buyCan.addEventListener('pointerdown', () => (progress = Math.min(progress, 0.35)));
}

let lastDotP = -1;
const updateAutoplay = (dt) => {
  if (!buyInView || reduced || document.hidden || !clockStarted) return;
  const dragging = buyView?.rig.dragging;
  if (!hoverPause && !focusPause && !animating && !dragging) {
    progress += Math.min(dt, 0.1) / AUTOPLAY;
    if (progress >= 1) go(index + 1, { dir: 1 });
  }
  const p = Math.round(Math.min(progress, 1) * 200) / 200;
  if (p !== lastDotP) {
    lastDotP = p;
    dots.forEach((d, k) => d.style.setProperty('--p', k === index ? p : 0));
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

// ---------- Dark-Bold Ticker ----------
{
  const lemon = icon('lemon');
  const guava = icon('guava');
  const items = ['High electrolytes', 'High vitamins', 'Zero sugar', 'Real fruit concentrate', '7 kcal', 'Drink Mischif'];
  const seq = items.map((t, i) => `<span class="ticker-item">${t}${i % 2 === 0 ? lemon : guava}</span>`).join('');
  const track = $('[data-ticker]');
  track.innerHTML = `<div class="ticker-seq">${seq}${seq}</div><div class="ticker-seq">${seq}${seq}</div>`;
  if (!reduced) {
    const tween = gsap.fromTo(track, { xPercent: 0 }, { xPercent: -50, duration: 42, ease: 'none', repeat: -1 });
    new IntersectionObserver(([e]) => (e.isIntersecting ? tween.resume() : tween.pause())).observe($('.tickers'));
  }
}

// ---------- Hero cans: click (not drag) jumps down to that flavour ----------
$$('.hero [data-goto]').forEach((el) => {
  let downX = 0;
  el.addEventListener('pointerdown', (e) => (downX = e.clientX));
  const goFlavour = () => {
    const i = FLAVOURS.findIndex((f) => f.id === el.dataset.goto);
    if (i >= 0) go(i, { user: true });
    $('#flavours').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
  };
  el.addEventListener('click', (e) => Math.abs(e.clientX - downX) < 6 && goFlavour());
  el.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), goFlavour()));
});

// ---------- Nav & deep links (#lemon / #guava) ----------
function handleHash(scroll = true) {
  const i = FLAVOURS.findIndex((f) => `#${f.id}` === location.hash);
  if (i >= 0) {
    if (i !== index) {
      setStatic(i);
      buyView?.setFlavour(FLAVOURS[i].id);
    }
    if (scroll) requestAnimationFrame(() => $('#flavours').scrollIntoView({ behavior: 'auto' }));
  }
}
$$('.nav-links a').forEach((a) =>
  a.addEventListener('click', (e) => {
    const href = a.getAttribute('href') || '';
    document.documentElement.classList.remove('menu-open');
    $('.nav-burger').setAttribute('aria-expanded', 'false');
    if (!href.startsWith('#')) return;
    const id = href.slice(1);
    const i = FLAVOURS.findIndex((f) => f.id === id);
    if (i >= 0) {
      e.preventDefault();
      go(i, { user: true });
      history.replaceState(null, '', `#${id}`);
      $('#flavours').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    }
  })
);
window.addEventListener('hashchange', () => handleHash(true));

$('.nav-burger').addEventListener('click', (e) => {
  const open = document.documentElement.classList.toggle('menu-open');
  e.currentTarget.setAttribute('aria-expanded', String(open));
});

const io = new IntersectionObserver(
  (entries) => entries.forEach((en) => en.isIntersecting && (en.target.classList.add('in'), io.unobserve(en.target))),
  { threshold: 0.12 }
);
$$('.reveal').forEach((el) => io.observe(el));

// ---------- Contact form (opens the visitor's mail app) ----------
const contactForm = $('[data-contact-form]');
$$('.cf-input', contactForm).forEach((el) =>
  el.addEventListener('input', () => el.value.trim() && el.classList.remove('invalid'))
);
contactForm.addEventListener('submit', (e) => {
  e.preventDefault();
  let firstBad = null;
  $$('.cf-input', contactForm).forEach((el) => {
    const v = el.value.trim();
    const bad = !v || (el.type === 'email' && !/^\S+@\S+\.\S+$/.test(v));
    el.classList.toggle('invalid', bad);
    el.setAttribute('aria-invalid', String(bad));
    if (bad && !firstBad) firstBad = el;
  });
  if (firstBad) {
    firstBad.focus();
    return toast('Please fill in every field.');
  }
  const d = Object.fromEntries(new FormData(contactForm));
  location.href = `mailto:${BRAND.email}?subject=${encodeURIComponent('Hello from ' + d.name)}&body=${encodeURIComponent(
    `${d.message}\n\n${d.name} · ${d.email}`
  )}`;
  const done = document.createElement('p');
  done.className = 'form-done';
  done.setAttribute('role', 'status');
  done.textContent = `Thanks, ${d.name.trim().split(' ')[0]}! We'll be in touch.`;
  contactForm.replaceWith(done);
});

handleHash(true);
