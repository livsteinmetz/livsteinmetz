// The looks: the bead under the pills, the big name, the phone menu, the sketchbook marks, and the die that
// throws itself into the middle of the page and opens a new look from where it lands.
import { marks } from './ink.js';

const root = document.documentElement;
const LOOKS = ['', 'paper', 'wall'];
const trends = location.pathname.startsWith('/listening/trends');
const current = () => LOOKS.find((l) => l && root.classList.contains(`t-${l}`)) || '';
// Motion follows the switch (which starts from the device's reduce-motion setting).
const still = () => root.classList.contains('calm');

// The bead slides to whichever pill you point at, and fades when you leave the group.
document.querySelectorAll('.masthead nav, .masthead .toggles').forEach((g) => {
  const bead = g.querySelector('.bead');
  if (!bead) return;
  g.querySelectorAll('a, .tog').forEach((p) => p.addEventListener('pointerenter', () => {
    Object.assign(bead.style, { width: `${p.offsetWidth}px`, height: `${p.offsetHeight}px`, transform: `translate(${p.offsetLeft}px,${p.offsetTop}px)`, opacity: 1 });
  }));
  g.addEventListener('pointerleave', () => { bead.style.opacity = 0; });
});

// The big name fills the width of the page. Once it scrolls away, a small one shows in the bar.
const bar = document.querySelector('.masthead'), big = document.querySelector('.bigname');
// The name runs most of the way across the page, a step short of edge to edge so it isn't too loud.
const NAME_SCALE = 0.8;
const sizeFor = (el) => {
  const span = el.querySelector('span'), cs = getComputedStyle(el);
  el.style.fontSize = '100px';
  const room = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  return (100 * room) / span.scrollWidth;
};
// A page's word across the top (About, Double Bass) is never bigger than the name on the home page.
let ruler;
const nameSize = () => {
  if (!ruler) {
    ruler = Object.assign(document.createElement('p'), { className: 'bigname', innerHTML: '<span>Olivia Steinmetz</span>' });
    ruler.setAttribute('aria-hidden', 'true');
    Object.assign(ruler.style, { position: 'absolute', left: '0', right: '0', top: '0', visibility: 'hidden', pointerEvents: 'none', display: 'block', overflow: 'hidden', height: '0' });
    document.body.append(ruler);
  }
  return ruler.offsetParent ? sizeFor(ruler) * NAME_SCALE : Infinity;
};
const fit = () => {
  if (big?.offsetParent) big.style.fontSize = `${sizeFor(big) * NAME_SCALE}px`;
  const words = [...document.querySelectorAll('.bigword')].filter((el) => el.offsetParent);
  const cap = nameSize();
  // Every other big heading reads this too, so nothing on a page outgrows the name.
  if (cap !== Infinity) document.documentElement.style.setProperty('--name-size', `${cap.toFixed(1)}px`);
  words.forEach((el) => { el.style.fontSize = `${Math.min(sizeFor(el), cap)}px`; });
};
const tuck = () => bar?.classList.toggle('small', !big || !big.offsetParent || big.getBoundingClientRect().bottom < bar.offsetHeight);

// The name opens big across the page, then settles into its spot at the top left of the bar, before any scrolling,
// and the work moves up to meet it. Once a visit (or right away with motion off) it simply starts in the bar.
let named = false;
const land = (animate) => {
  if (named) return;
  named = true;
  const span = big?.querySelector('span'), mark = bar?.querySelector('.mark');
  if (!big || !span || !mark || !big.offsetParent || !animate) { root.classList.add('named'); return; }
  const r = span.getBoundingClientRect(), m = mark.getBoundingClientRect(), mc = getComputedStyle(mark);
  const s = (parseFloat(mc.fontSize) * 1.08) / parseFloat(getComputedStyle(big).fontSize);
  const dx = m.left + parseFloat(mc.paddingLeft) - r.left, dy = m.top + parseFloat(mc.paddingTop) - r.top;
  const h = big.offsetHeight, ease = 'cubic-bezier(.65,0,.25,1)', ms = 900;
  span.style.transformOrigin = '0 0';
  span.animate([{ transform: 'none' }, { transform: `translate(${dx}px,${dy}px) scale(${s})` }], { duration: ms, easing: ease, fill: 'forwards' });
  big.style.overflow = 'visible';
  big.animate([{ height: `${h}px`, paddingTop: getComputedStyle(big).paddingTop }, { height: '0px', paddingTop: '0px' }], { duration: ms, easing: ease, fill: 'forwards' })
    .finished.then(() => { root.classList.add('named'); span.getAnimations().forEach((a) => a.cancel()); big.getAnimations().forEach((a) => a.cancel()); });
};
const settle = () => { fit(); };
let seen = false;
try { seen = sessionStorage.getItem('named') === '1'; sessionStorage.setItem('named', '1'); } catch (e) { /* every visit animates */ }
document.fonts.ready.then(() => { fit(); if (still() || seen || !big?.offsetParent) land(false); else setTimeout(() => land(true), 450); });
// Scrolling or tapping before it lands just finishes it.
addEventListener('scroll', () => { if (!named && scrollY > 4) land(false); }, { passive: true });
addEventListener('resize', settle);

// The phone menu. Its buttons press the real ones in the bar and copy what they say.
const menuBtn = document.getElementById('site-menu-btn'), menu = document.getElementById('site-menu');
const syncTools = () => menu?.querySelectorAll('[data-proxy]').forEach((b) => {
  const real = document.getElementById(b.dataset.proxy);
  if (real && b.dataset.proxy !== 'roll' && b.dataset.proxy !== 'mode') { b.textContent = real.textContent; b.setAttribute('aria-pressed', real.getAttribute('aria-pressed')); }
});
const setMenu = (open) => {
  if (!menu) return;
  menu.hidden = !open; menuBtn.setAttribute('aria-expanded', String(open));
  // While the menu is open the page behind it is out of reach, so Tab stays inside the menu.
  [...document.body.children].forEach((el) => { if (el !== menu && !el.contains(menuBtn) && el.tagName !== 'SCRIPT') el.inert = open; });
  document.body.style.overflow = open ? 'hidden' : '';
  if (open) { syncTools(); menu.querySelector('a').focus({ preventScroll: true }); }
};
menuBtn?.addEventListener('click', () => setMenu(menu.hidden));
menu?.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu && !menu.hidden) { setMenu(false); menuBtn.focus(); } });
menu?.querySelectorAll('[data-proxy]').forEach((b) => b.addEventListener('click', () => {
  if (b.dataset.proxy === 'roll') { setMenu(false); roll(menuBtn); return; }
  document.getElementById(b.dataset.proxy)?.click(); syncTools();
}));
matchMedia('(min-width: 701px)').addEventListener('change', (e) => { if (e.matches) setMenu(false); });

// Ink marks belong to the wall look.
const apply = (look, keep) => {
  LOOKS.forEach((l) => l && root.classList.toggle(`t-${l}`, l === look));
  if (!keep) { try { if (look) localStorage.setItem('theme', look); else localStorage.removeItem('theme'); } catch (e) { /* storage blocked, the look lasts for this page */ } }
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(document.body).backgroundColor);
  marks(root.classList.contains('t-wall'));
  dispatchEvent(new Event('looks'));
  // Listening trends draws its charts once in the page's colors, so it redraws by reloading.
  if (location.pathname.startsWith('/listening/trends') && document.getElementById('deck') && !document.getElementById('deck').hidden) setTimeout(() => { try { sessionStorage.setItem('trends-y', String(scrollY)); } catch (e) { /* starts at the top */ } location.reload(); }, 900);
  requestAnimationFrame(settle);
};
marks(root.classList.contains('t-wall'));

const toast = (text) => {
  document.querySelector('.die-toast')?.remove();
  const t = Object.assign(document.createElement('p'), { className: 'die-toast', textContent: text });
  t.setAttribute('role', 'status');
  document.body.append(t);
  setTimeout(() => t.classList.add('gone'), 2600);
  setTimeout(() => t.remove(), 3200);
};

// Pips for each face of the die, on a three by three grid.
const PIPS = [[5], [1, 9], [1, 5, 9], [1, 3, 7, 9], [1, 3, 5, 7, 9], [1, 3, 4, 6, 7, 9]];
const face = (n) => `<i>${Array.from({ length: 9 }, (_, k) => (PIPS[n - 1].includes(k + 1) ? `<b style="grid-area:${Math.floor(k / 3) + 1}/${(k % 3) + 1}"></b>` : '')).join('')}</i>`;
// Which way the cube faces when each number lands on top, toward the viewer.
const REST = { 1: [0, 0], 2: [90, 0], 3: [0, -90], 4: [0, 90], 5: [-90, 0], 6: [0, 180] };

// Six faces, six looks: each look in light and dark.
const FACES = { 1: ['', 'dark'], 2: ['', 'light'], 3: ['paper', 'light'], 4: ['paper', 'dark'], 5: ['wall', 'light'], 6: ['wall', 'dark'] };
const curMode = () => (root.classList.contains('m-dark') ? 'dark' : 'light');
let busy = false;
async function roll(from) {
  if (busy) return;
  try { localStorage.setItem('rolled', '1'); } catch (e) { /* fine */ }
  const n = 1 + Math.floor(Math.random() * 6), [look, mode] = FACES[n];
  const same = look === current() && mode === curMode();
  const words = same ? `You rolled a ${n} again.` : `You rolled a ${n}.`;
  window.track?.('die_roll', { face: n, to_look: look === 'wall' ? 'sketchbook' : look || 'glow', to_mode: mode, again: same, from: from === menuBtn ? 'menu' : 'button', after_tip: !!document.querySelector('.die-tip') });
  document.querySelector('.die-tip')?.remove();
  const applyRoll = () => {
    root.classList.toggle('m-dark', mode === 'dark'); root.classList.toggle('m-light', mode === 'light');
    try { localStorage.setItem('mode', mode); } catch (e) { /* this visit only */ }
    showMode(); apply(look);
  };
  if (same) {
    if (still()) { toast(words); return; }
  }
  // With motion off there's no throw, just a soft crossfade to the new look, so the change still reads.
  if (still()) {
    const veil = Object.assign(document.createElement('div'), { className: 'die-veil' });
    veil.style.background = getComputedStyle(document.body).backgroundColor;
    document.body.append(veil); applyRoll();
    veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {}).then(() => veil.remove());
    toast(words); return;
  }
  busy = true;

  const r = from.getBoundingClientRect(), size = 72;
  const sx = r.left + r.width / 2 - size / 2, sy = r.top + r.height / 2 - size / 2;
  const ex = innerWidth / 2 - size / 2, ey = innerHeight / 2 - size / 2;
  const wrap = document.createElement('div');
  wrap.className = 'die-throw'; wrap.setAttribute('aria-hidden', 'true');
  wrap.innerHTML = `<div class="die-cube">${[1, 6, 3, 4, 5, 2].map(face).join('')}</div>`;
  const shadow = Object.assign(document.createElement('div'), { className: 'die-shadow' });
  document.body.append(shadow, wrap);
  const cube = wrap.firstChild;

  // An arc from the button to the middle: up, over, two bounces, then still.
  const lift = Math.min(innerHeight * 0.28, 220);
  const path = [0, 0.45, 0.72, 0.86, 1].map((t, i) => {
    const x = sx + (ex - sx) * Math.min(1, t * 1.05), drop = [0, -lift, -lift * 0.22, -lift * 0.06, 0][i];
    const y = sy + (ey - sy) * t + drop;
    return { transform: `translate(${x}px,${y}px) scale(${[0.5, 1.35, 1.15, 1.1, 1.1][i]})`, offset: t };
  });
  const flight = wrap.animate(path, { duration: 1100, easing: 'cubic-bezier(.25,.6,.35,1)', fill: 'forwards' });
  cube.animate([
    { transform: 'rotateX(0deg) rotateY(0deg) rotateZ(0deg)' },
    { transform: `rotateX(${720 + REST[n][0] + 25}deg) rotateY(${720 + REST[n][1] + 30}deg) rotateZ(40deg)`, offset: 0.7 },
    { transform: `rotateX(${720 + REST[n][0]}deg) rotateY(${720 + REST[n][1]}deg) rotateZ(0deg)` },
  ], { duration: 1100, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' });
  shadow.animate([
    { opacity: 0, transform: `translate(${ex - 4}px,${ey + size * 0.95}px) scale(.3)` },
    { opacity: 0.15, transform: `translate(${ex - 4}px,${ey + size * 0.95}px) scale(.6)`, offset: 0.45 },
    { opacity: 0.5, transform: `translate(${ex - 4}px,${ey + size * 0.95}px) scale(1)` },
  ], { duration: 1100, fill: 'forwards' });
  await flight.finished;
  await new Promise((res) => setTimeout(res, 220));

  // The new look opens in a circle from the die, and the die goes with the old one.
  // Browsers without view transitions get a quick fade from the die instead of the circle.
  if (same) {
    await wrap.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, delay: 250, fill: 'forwards' }).finished.catch(() => {});
    wrap.remove(); shadow.remove(); busy = false; toast(words); return;
  }
  if (!document.startViewTransition) {
    applyRoll();
    const veil = Object.assign(document.createElement('div'), { className: 'die-veil' });
    document.body.append(veil);
    wrap.animate([{ opacity: 1 }, { opacity: 0, transform: getComputedStyle(wrap).transform + ' scale(1.6)' }], { duration: 400, fill: 'forwards' });
    await veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {});
    veil.remove(); wrap.remove(); shadow.remove();
    busy = false; toast(words); return;
  }
  root.classList.add('vt-die');
  const t = document.startViewTransition(() => { wrap.remove(); shadow.remove(); applyRoll(); });
  await t.ready;
  const cx = innerWidth / 2, cy = innerHeight / 2, rad = Math.hypot(cx, cy);
  const open = root.animate({ clipPath: [`circle(0px at ${cx}px ${cy}px)`, `circle(${rad}px at ${cx}px ${cy}px)`] }, { duration: 850, easing: 'cubic-bezier(.6,0,.2,1)', pseudoElement: '::view-transition-new(root)' });
  await open.finished.catch(() => {});
  await t.finished.catch(() => {});
  root.classList.remove('vt-die');
  busy = false;
  toast(words);
}
document.getElementById('roll')?.addEventListener('click', (e) => roll(e.currentTarget));

// Light and dark. Each look has both; the switch shows the sun in dark mode and the moon in light mode.
const modeBtn = document.getElementById('mode');
const showMode = () => {
  const dark = root.classList.contains('m-dark'), label = dark ? 'Switch to light mode' : 'Switch to dark mode';
  document.querySelectorAll('#mode, [data-proxy=mode]').forEach((b) => { b.setAttribute('aria-label', label); b.title = label; });
};
const setMode = (m) => {
  root.classList.toggle('m-dark', m === 'dark'); root.classList.toggle('m-light', m === 'light');
  try { localStorage.setItem('mode', m); } catch (e) { /* this visit only */ }
  showMode(); marks(root.classList.contains('t-wall')); apply(current(), true);
};
modeBtn?.addEventListener('click', () => {
  const next = root.classList.contains('m-dark') ? 'light' : 'dark';
  window.track?.('mode_switch', { to_mode: next });
  if (!still() && document.startViewTransition) document.startViewTransition(() => setMode(next)); else setMode(next);
});
// Until someone picks, follow the device as it changes (sunset, a system switch).
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
  let m = ''; try { m = localStorage.getItem('mode') || ''; } catch (err) { /* follow the device */ }
  if (!m) { root.classList.toggle('m-dark', e.matches); root.classList.toggle('m-light', !e.matches); showMode(); marks(root.classList.contains('t-wall')); }
});
showMode();

// After someone has spent a little while on the site without ever rolling, a small note points at the die, once a visit.
(() => {
  let rolled = false, shown = false, spent = 0;
  try { rolled = localStorage.getItem('rolled') === '1'; shown = sessionStorage.getItem('die-tip') === '1'; spent = +(sessionStorage.getItem('spent') || 0); } catch (e) { return; }
  if (rolled || shown) return;
  const tick = setInterval(() => {
    if (document.hidden) return;
    spent += 5; try { sessionStorage.setItem('spent', String(spent)); } catch (e) { /* fine */ }
    if (spent < 45 || busy || (menu && !menu.hidden)) return;
    clearInterval(tick);
    const phone = !matchMedia('(min-width: 701px)').matches;
    const target = phone ? menuBtn : document.getElementById('roll');
    if (!target || !target.offsetParent) return;
    try { sessionStorage.setItem('die-tip', '1'); } catch (e) { /* fine */ }
    const tip = Object.assign(document.createElement('p'), { className: 'die-tip', textContent: phone ? 'There’s a die in here.' : 'Psst. Roll me.' });
    window.track?.('die_tip_shown');
    tip.setAttribute('role', 'status');
    document.body.append(tip);
    const r = target.getBoundingClientRect();
    tip.style.top = `${r.bottom + 12}px`;
    tip.style.right = `${Math.max(12, innerWidth - r.right - 6)}px`;
    tip.style.setProperty('--tail', `${Math.max(14, innerWidth - r.right + r.width / 2 - Math.max(12, innerWidth - r.right - 6) - 7)}px`);
    const bye = () => { tip.classList.add('gone'); setTimeout(() => tip.remove(), 400); removeEventListener('scroll', bye); };
    setTimeout(bye, 7000);
    tip.addEventListener('click', bye);
    target.addEventListener('click', bye, { once: true });
  }, 5000);
})();

// Show me more: the Looking shelf holds three sets of twelve paintings and steps to the next set, back to the first after the last.
(() => {
  const btn = document.querySelector('.shuffle'), shelf = document.querySelector('#on-the-wall .shelf'), status = document.getElementById('wall-status');
  if (!btn || !shelf) return;
  const items = [...shelf.children], sets = new Set(items.map((li) => li.dataset.set)).size;
  let at = 0;
  const swap = () => {
    at = (at + 1) % sets;
    items.forEach((li) => { li.hidden = li.dataset.set !== String(at); });
    shelf.scrollLeft = 0;
    if (status) status.textContent = `Showing ${items.filter((li) => !li.hidden).length} more paintings.`;
    dispatchEvent(new Event('resize'));
  };
  btn.addEventListener('click', () => {
    window.track?.('shuffle_paintings', { set: (at + 1) % sets + 1 });
    if (still() || !shelf.animate) { swap(); return; }
    const out = shelf.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: 'ease-in', fill: 'forwards' });
    out.finished.then(() => {
      swap();
      out.cancel();
      shelf.animate([{ opacity: 0, translate: '24px 0' }, { opacity: 1, translate: '0 0' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
  });
})();
