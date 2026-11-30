// Drink Misfit · CINEMATIC variant
// 4 tight editorial chapters: Hero (1 star 3D can) -> Horizontal Flavour Lineup (2-col studio split
// on desktop, horizontal tab/swipe carousel on narrow/mobile) -> Pure Typographic Story -> Contact.
// Single-loop Lenis + Stage rAF for ultra-smooth scroll & live interactive drag-to-spin 3D cans.
import './style.css';
import gsap from 'gsap';
import Lenis from 'lenis';
import { FLAVOURS, ABOUT, CONTACT, BRAND, formatPrice, flavourById } from '../shared/content.js';
import { logoSVG } from '../shared/logo.js';
import { cart } from '../shared/cart.js';
import { mountCartUI, mountVariantSwitcher } from '../shared/ui.js';
import { Stage, prefersReducedMotion } from '../shared/stage.js';

const BASE = '../';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = document.documentElement;
const reduced = prefersReducedMotion();
const carouselMQ = window.matchMedia('(max-width: 899px)');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const docTop = (el) => el.getBoundingClientRect().top + window.scrollY;

// ---------------------------------------------------------------- logos + copy
$$('[data-logo]').forEach((el) => {
  const kind = el.dataset.logo;
  el.innerHTML = logoSVG({ strokeWidth: kind === 'intro' ? 2.4 : 1.6 });
  el.querySelectorAll('path').forEach((p) => p.style.setProperty('--len', Math.ceil(p.getTotalLength()) + 1));
});

$('[data-about-lead]').textContent = ABOUT.lead;
$('[data-about-body]').innerHTML = ABOUT.body.map((p) => `<p>${p}</p>`).join('');
$('[data-contact-title]').textContent = CONTACT.title;
$('[data-contact-lead]').textContent = CONTACT.lead;
$('[data-year]').textContent = new Date().getFullYear();
$$('[data-email-link]').forEach((a) => {
  a.href = `mailto:${BRAND.email}`;
  a.textContent = BRAND.email;
});

// ---------------------------------------------------------------- horizontal flavours markup
const ACCENTS = { lemon: '245 217 10', guava: '255 61 127' };
const pad = (n) => String(n).padStart(2, '0');
const track = $('[data-track]');
track.innerHTML = FLAVOURS.map((f, i) => {
  const [first, ...rest] = f.name.split(' ');
  return `
  <article class="fl-panel" data-fl-panel="${f.id}" style="--accent:${f.accent};--accent-2:${f.accentDeep}" aria-label="${f.name}">
    <div class="fl-can-stage" data-slot-can="${f.id}" role="img" aria-label="${f.name} 3D can. Drag to spin.">
      <img class="fallback" src="${BASE}${f.image}" alt="${f.name} can" width="400" height="940" loading="lazy" draggable="false" />
      <p class="fl-spin-hint" aria-hidden="true">Drag to spin</p>
    </div>
    <div class="fl-body">
      <div class="fl-top">
        <div>
          <p class="fl-num">${pad(i + 1)} / ${pad(FLAVOURS.length)}</p>
          <h3 class="fl-name">${first} <em>${rest.join(' ')}</em></h3>
        </div>
        <p class="fl-price"><strong>${formatPrice(f.price)}</strong><span>per can</span></p>
      </div>
      <p class="fl-desc">${f.description}</p>
      <dl class="fl-specs">${f.specs.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
      <div class="fl-buy">
        <div class="qty" role="group" aria-label="Quantity of ${f.name}">
          <button type="button" data-q="-1" aria-label="Decrease quantity">−</button>
          <output aria-live="polite">1</output>
          <button type="button" data-q="1" aria-label="Increase quantity">+</button>
        </div>
        <button type="button" class="btn btn--accent" data-add="${f.id}"><span>Add to cart</span></button>
      </div>
    </div>
  </article>`;
}).join('');

const tabsWrap = $('[data-fl-tabs]');
tabsWrap.innerHTML = FLAVOURS.map(
  (f, i) => `<button type="button" class="fl-tab${i === 0 ? ' is-active' : ''}" role="tab" aria-selected="${i === 0}" data-fl-tab="${i}" style="--c:${f.accent}">${pad(i + 1)} ${f.short}</button>`
).join('');
const tabBtns = $$('[data-fl-tab]', tabsWrap);
const panels = $$('[data-fl-panel]', track);

let activeFlavour = 0;
function setAccent(id) {
  root.style.setProperty('--acc', ACCENTS[id] || ACCENTS.lemon);
}
function setSlide(idx) {
  activeFlavour = (idx + FLAVOURS.length) % FLAVOURS.length;
  tabBtns.forEach((b, i) => {
    const on = i === activeFlavour;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-selected', String(on));
  });
  if (carouselMQ.matches) {
    track.style.transform = `translate3d(${-activeFlavour * 50}%,0,0)`;
    setAccent(FLAVOURS[activeFlavour].id);
  } else {
    track.style.transform = '';
  }
}

tabsWrap.addEventListener('click', (e) => {
  const b = e.target.closest('[data-fl-tab]');
  if (b) setSlide(Number(b.dataset.flTab));
});
$('[data-fl-prev]').addEventListener('click', () => setSlide(activeFlavour - 1));
$('[data-fl-next]').addEventListener('click', () => setSlide(activeFlavour + 1));

// Desktop hover subtly shifts global studio accent to hovered flavour
panels.forEach((p) => {
  p.addEventListener('mouseenter', () => !carouselMQ.matches && setAccent(p.dataset.flPanel));
});

// Touch swipe on flavour copy area (below the 3D can so can drag-to-spin never conflicts)
const viewportEl = $('[data-fl-viewport]');
let swipeX = 0;
let swipeY = 0;
let swiping = false;
viewportEl.addEventListener(
  'touchstart',
  (e) => {
    if (!carouselMQ.matches || e.target.closest('.fl-can-stage')) return;
    swipeX = e.touches[0].clientX;
    swipeY = e.touches[0].clientY;
    swiping = true;
  },
  { passive: true }
);
viewportEl.addEventListener(
  'touchend',
  (e) => {
    if (!swiping) return;
    swiping = false;
    const dx = e.changedTouches[0].clientX - swipeX;
    const dy = e.changedTouches[0].clientY - swipeY;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      setSlide(activeFlavour + (dx < 0 ? 1 : -1));
    }
  },
  { passive: true }
);

// ---------------------------------------------------------------- smooth scroll (single rAF owner = Stage)
let lenis = null;
if (!reduced) {
  lenis = new Lenis({
    autoRaf: false,
    lerp: 0.12,
    wheelMultiplier: 1.0,
    smoothWheel: true,
    syncTouch: false,
    prevent: (node) => !!node.closest?.('.cart-drawer, .menu'),
  });
  new MutationObserver(() => {
    const open = root.classList.contains('cart-open') || root.classList.contains('menu-open') || root.classList.contains('intro-on');
    open ? lenis.stop() : lenis.start();
  }).observe(root, { attributes: true, attributeFilter: ['class'] });
}
const scrollToY = (y, { immediate = false, duration = 0.95 } = {}) => {
  if (lenis) {
    if (lenis.isStopped) lenis.start();
    lenis.scrollTo(y, { immediate, duration, force: true });
  } else {
    window.scrollTo({ top: y, behavior: immediate || reduced ? 'auto' : 'smooth' });
  }
};

// ---------------------------------------------------------------- 3D stage (only 3 views: Hero + 2 Flavours, scissor-culled)
const stage = new Stage({ zIndex: 2 });
const viewsByFlavour = new Map();
let heroView = null;
if (stage.ok) {
  root.classList.add('webgl');
  const heroSlot = $('[data-hero-can]');
  heroView = stage.addView(heroSlot, {
    flavour: 'lemon',
    fit: 0.92,
    drag: true,
    droplets: true,
    rig: { idleSpeed: 0.36, tiltAmt: 0.55 },
  });
  $$('[data-slot-can]').forEach((el) => {
    const v = stage.addView(el, {
      flavour: el.dataset.slotCan,
      fit: 0.9,
      drag: true,
      droplets: true,
      rig: { idleSpeed: 0.32, tiltAmt: 0.45 },
    });
    viewsByFlavour.set(el.dataset.slotCan, v);
  });
} else {
  root.classList.add('no-webgl');
}

// ---------------------------------------------------------------- per-frame synchronized progress, hero parallax & chapter HUD
const heroEl = $('#home');
const heroWords = $('[data-hero-words]');
const progressEl = $('.progress');
const hudNum = $('[data-hud-num]');
const hudName = $('[data-hud-name]');
const navLinks = $$('.nav-links a');
const chapterEls = $$('[data-chapter]');

let chapterTops = [];
let heroHeight = 800;
let maxScroll = 1;
let lastProg = -1;
let lastHeroP = -1;
let lastChapter = -1;

function measure() {
  heroHeight = Math.max(1, heroEl.offsetHeight);
  maxScroll = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  chapterTops = chapterEls.map((el) => docTop(el));
  setSlide(activeFlavour);
}

function update() {
  if (lenis) lenis.raf(performance.now());
  const sy = lenis ? lenis.animatedScroll : window.scrollY;

  // Progress bar
  const prog = Math.round(clamp(sy / maxScroll) * 1000) / 1000;
  if (prog !== lastProg) {
    lastProg = prog;
    progressEl.style.transform = `scaleX(${prog})`;
  }

  // Subtle hero typography parallax as user scrolls into Flavours
  if (!reduced) {
    const hp = Math.round(clamp(sy / heroHeight) * 1000) / 1000;
    if (hp !== lastHeroP) {
      lastHeroP = hp;
      heroWords.style.opacity = (1 - hp * 0.85).toFixed(3);
      heroWords.style.transform = `translate3d(0,${(-hp * 12).toFixed(2)}vh,0) scale(${(1 - hp * 0.05).toFixed(4)})`;
    }
  }

  // Active chapter HUD & nav highlight
  const probe = sy + innerHeight * 0.4;
  let active = 0;
  for (let i = 0; i < chapterTops.length; i++) {
    if (probe >= chapterTops[i]) active = i;
  }
  if (active !== lastChapter) {
    lastChapter = active;
    const sec = chapterEls[active];
    if (sec) {
      hudNum.textContent = sec.dataset.chapter;
      hudName.textContent = sec.dataset.chapterName;
      navLinks.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === `#${sec.id}`));
      if (sec.id === 'home' || sec.id === 'about') setAccent('lemon');
    }
  }
}

if (stage.ok) {
  stage.onFrame(update);
} else {
  const loop = () => {
    update();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

// ---------------------------------------------------------------- intro + hero entrance
const intro = $('.intro');
let heroDone = false;
function heroIn() {
  if (heroDone) return;
  heroDone = true;
  root.classList.add('ready');
  if (reduced) return;
  gsap.from('.bd-word span', { yPercent: 105, duration: 1.15, ease: 'expo.out', stagger: 0.1 });
  gsap.from('.nav, .hero-meta, .scroll-cue', { autoAlpha: 0, duration: 0.85, ease: 'power2.out', stagger: 0.05, delay: 0.2 });
}
function endIntro() {
  root.classList.remove('intro-on');
  intro.remove();
  lenis?.start();
}
if (root.classList.contains('intro-on')) {
  sessionStorage.setItem('misfit-intro', '1');
  lenis?.stop();
  const paths = $$('.intro-logo path');
  const tl = gsap.timeline({ onComplete: endIntro });
  let canReady = !stage.ok;
  tl.fromTo(paths, { strokeDashoffset: (i, el) => el.style.getPropertyValue('--len') }, { strokeDashoffset: 0, duration: 1.3, ease: 'power2.inOut', stagger: 0.1 })
    .to('.intro-logo', { '--glow': 1, duration: 0.3 }, '-=0.2')
    .call(() => !canReady && tl.pause())
    .to('.intro-hint', { autoAlpha: 0, duration: 0.2 })
    .to('.intro-logo', { scale: 8, autoAlpha: 0, duration: 0.8, ease: 'expo.in' }, '+=0.05')
    .to(intro, { autoAlpha: 0, duration: 0.45, ease: 'power1.inOut' }, '-=0.35')
    .add(heroIn, '-=0.55');
  if (stage.ok)
    stage.ready(4500).then(() => {
      canReady = true;
      if (tl.paused() && intro.isConnected) tl.play();
    });
  const skip = () => {
    if (!intro.isConnected) return;
    tl.kill();
    gsap.to(intro, { autoAlpha: 0, duration: 0.3, onComplete: endIntro });
    heroIn();
  };
  intro.addEventListener('click', skip);
  window.addEventListener('keydown', skip, { once: true });
} else {
  intro.remove();
  heroIn();
}

// ---------------------------------------------------------------- fast reveal for Story/Contact/Footer
const io = new IntersectionObserver(
  (entries) => entries.forEach((en) => en.isIntersecting && (en.target.classList.add('in'), io.unobserve(en.target))),
  { threshold: 0.01, rootMargin: '0px 0px 80px 0px' }
);
$$('.about-headline > *, .about-copy > *, .contact-head > *, .contact-form, .footer-mark').forEach((el) => {
  el.classList.add('rv');
  io.observe(el);
});

// ---------------------------------------------------------------- navigation
function targetY(hash) {
  if (hash === '#home' || !hash || hash.length <= 1) return 0;
  const fIdx = FLAVOURS.findIndex((f) => `#${f.id}` === hash);
  if (fIdx >= 0) {
    setSlide(fIdx);
    setAccent(FLAVOURS[fIdx].id);
    return docTop($('#flavours'));
  }
  const el = document.getElementById(hash.slice(1));
  if (!el) return 0;
  return docTop(el);
}

const menu = $('#menu');
const menuBtn = $('.nav-menu');
const setMenu = (open) => {
  menu.hidden = !open;
  root.classList.toggle('menu-open', open);
  menuBtn.setAttribute('aria-expanded', String(open));
  if (lenis) open ? lenis.stop() : lenis.start();
};
menuBtn.addEventListener('click', () => setMenu(menu.hidden));
document.addEventListener('keydown', (e) => e.key === 'Escape' && !menu.hidden && (setMenu(false), menuBtn.focus()));
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  const hash = a.getAttribute('href');
  e.preventDefault();
  if (!menu.hidden) setMenu(false);
  scrollToY(targetY(hash), { duration: 0.95 });
  history.replaceState(null, '', hash === '#home' ? location.pathname : hash);
});

// ---------------------------------------------------------------- cart
let toast = () => {};
track.addEventListener('click', (e) => {
  const q = e.target.closest('[data-q]');
  if (q) {
    const out = q.parentElement.querySelector('output');
    out.textContent = Math.max(1, Math.min(24, Number(out.textContent) + Number(q.dataset.q)));
  }
  const add = e.target.closest('[data-add]');
  if (add && !add.classList.contains('added')) {
    const out = add.closest('.fl-buy').querySelector('output');
    const n = Number(out.textContent);
    const f = flavourById(add.dataset.add);
    cart.add(f.id, n);
    toast(`${n} × ${f.name} added to cart`);
    add.classList.add('added');
    add.firstElementChild.textContent = 'Added ✓';
    $$('[data-cart-count]').forEach((el) => {
      el.classList.remove('bump');
      void el.offsetWidth;
      el.classList.add('bump');
    });
    if (!reduced) {
      viewsByFlavour.get(f.id)?.rig.kick(14);
    }
    setTimeout(() => {
      add.classList.remove('added');
      add.firstElementChild.textContent = 'Add to cart';
      out.textContent = '1';
    }, 1600);
  }
});

// ---------------------------------------------------------------- contact form
$('[data-contact-form]').addEventListener('submit', (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  let ok = true;
  $$('input, textarea', form).forEach((el) => {
    const bad = !el.value.trim() || (el.type === 'email' && !/^\S+@\S+\.\S+$/.test(el.value));
    el.classList.toggle('invalid', bad);
    el.setAttribute('aria-invalid', String(bad));
    ok &&= !bad;
  });
  if (!ok) return toast('Please fill in every field.');
  const d = Object.fromEntries(new FormData(form));
  location.href = `mailto:${BRAND.email}?subject=${encodeURIComponent('Hello from ' + d.name)}&body=${encodeURIComponent(d.message + '\n\n' + d.name + ' · ' + d.email)}`;
  form.outerHTML = `<p class="form-done" role="status">Thanks ${d.name.split(' ')[0]}! Your email app should open. We read everything.</p>`;
});

const ui = mountCartUI({ base: BASE });
toast = ui.toast;
mountVariantSwitcher('cinematic', BASE);

// ---------------------------------------------------------------- boot & resize
function applyHash(hash, scroll = false, immediate = true) {
  if (!hash || hash.length <= 1) return;
  const fIdx = FLAVOURS.findIndex((f) => `#${f.id}` === hash);
  if (fIdx >= 0) {
    setSlide(fIdx);
    setAccent(FLAVOURS[fIdx].id);
  }
  if (scroll) scrollToY(targetY(hash), { immediate, duration: 0.7 });
}

measure();
applyHash(location.hash, false);
update();
window.addEventListener('resize', measure);
carouselMQ.addEventListener('change', measure);
window.addEventListener('hashchange', () => applyHash(location.hash, true, false));
document.fonts.ready.then(() => {
  measure();
  if (location.hash.length > 1) requestAnimationFrame(() => applyHash(location.hash, true, true));
});
window.addEventListener('load', () => {
  measure();
  if (location.hash.length > 1) applyHash(location.hash, true, true);
});
