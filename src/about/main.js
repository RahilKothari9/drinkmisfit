import './style.css';
import { ABOUT, BRAND, FLAVOURS } from '../shared/content.js';
import { logoSVG } from '../shared/logo.js';
import { mountCartUI } from '../shared/ui.js';

const BASE = '../';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

$$('[data-logo]').forEach((el) => (el.innerHTML = logoSVG({ strokeWidth: 1.8 })));

// Founders (portrait placeholders until photos arrive)
$('[data-founders]').innerHTML = ABOUT.founders
  .map(
    (f) => `
  <figure class="founder founder--${f.accent}">
    <div class="founder-photo"><span class="founder-initials" aria-hidden="true">${f.initials}</span></div>
    <figcaption><span class="founder-name">${f.name}</span><span class="founder-study">${f.study}</span></figcaption>
  </figure>`
  )
  .join('');

$('[data-about-body]').innerHTML = ABOUT.body.map((p) => `<p>${p}</p>`).join('');
// One button per flavour (from content.js)
$('[data-flavour-ctas]').innerHTML = FLAVOURS.map(
  (f) => `<a class="btn" style="background:${f.colour};color:#121214" href="../#${f.id}">${f.name} <svg aria-hidden="true"><use href="#i-arrow"/></svg></a>`
).join('');
$('[data-year]').textContent = new Date().getFullYear();
$$('[data-email-link]').forEach((a) => {
  a.href = `mailto:${BRAND.email}`;
  a.textContent = BRAND.email;
});

// Mobile menu
const burger = $('.nav-burger');
burger.addEventListener('click', () => {
  const open = document.documentElement.classList.toggle('menu-open');
  burger.setAttribute('aria-expanded', String(open));
});
$$('.nav-links a').forEach((a) =>
  a.addEventListener('click', () => {
    document.documentElement.classList.remove('menu-open');
    burger.setAttribute('aria-expanded', 'false');
  })
);

// Gentle scroll reveals
const io = new IntersectionObserver(
  (entries) => entries.forEach((en) => en.isIntersecting && (en.target.classList.add('in'), io.unobserve(en.target))),
  { threshold: 0.12 }
);
$$('.founder, .ab-story-grid > *, .ab-bts-head, .bts-tile, .ab-cta-inner > *').forEach((el) => {
  el.classList.add('rv');
  io.observe(el);
});

mountCartUI({ base: BASE });
