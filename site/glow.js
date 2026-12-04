// The display toggles, the glow behind the home page, and the small cues that say there's more to see.
const root = document.documentElement;
const reduce = { get matches() { return document.documentElement.classList.contains('calm'); } };
const calm = () => root.classList.contains('calm');

// Motion and high contrast, remembered for the next visit.
const save = (k, v) => { try { const p = JSON.parse(localStorage.getItem('display') || '{}'); p[k] = v; localStorage.setItem('display', JSON.stringify(p)); } catch (e) { /* storage blocked, the choice lasts for this page */ } };
const mBtn = document.getElementById('motion'), cBtn = document.getElementById('contrast');
const showToggles = () => {
  if (mBtn) { mBtn.setAttribute('aria-pressed', String(!calm())); mBtn.textContent = calm() ? 'Motion off' : 'Motion on'; }
  if (cBtn) cBtn.setAttribute('aria-pressed', String(root.classList.contains('hc')));
};
mBtn?.addEventListener('click', () => { root.classList.toggle('calm'); window.track?.('motion_toggle', { motion: calm() ? 'off' : 'on' }); save('motion', !calm()); showToggles(); if (!calm()) requestAnimationFrame(frame); });
cBtn?.addEventListener('click', () => { root.classList.toggle('hc'); window.track?.('contrast_toggle', { contrast: root.classList.contains('hc') ? 'on' : 'off' }); save('contrast', root.classList.contains('hc')); showToggles(); });
showToggles();

// The glow: a low-resolution heat map, blurred, in stepped bands. Each set runs from the page's charcoal to
// one pale tone, always getting lighter, with neighboring hues only, so it reads as light and not as a rainbow.
// Its shape changes as you scroll (rings, a corner
// sweep, a swirl from the side, drifting spots). While paintings or covers fill the screen, it fades to a haze
// at the edges so the art has the screen to itself.
const cv = document.getElementById('field');
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const SETS = [
  ['#1c1c1c', '#221f3d', '#2e2558', '#392d80', '#5147cd', '#6685d0', '#4a97f5', '#70d7e3', '#a6ecea', '#d4f7f3'],
  ['#1c1c1c', '#2e1c1e', '#5e2528', '#8f393a', '#c53528', '#d4604a', '#e0806a', '#e8a48a', '#f5c9b5', '#fde4d8'],
].map((set) => set.map(hex));
// In light mode the glow starts from chalk paper and stays in pale tints, so words on it still read.
const LIGHT = [
  ['#f4f1ea', '#e9e4f2', '#dcd3f4', '#cabff4', '#b4a9f2', '#9e95ee', '#93b0f2', '#8fc7f0', '#a8dceb', '#c8ecea'],
  ['#f4f1ea', '#f4e2da', '#f2cfc0', '#efb9a5', '#eba38b', '#e88f74', '#ec9f83', '#f0b096', '#f4c4ae', '#f8d9c8'],
].map((set) => set.map(hex));
const sets = () => (document.documentElement.classList.contains('m-light') ? LIGHT : SETS);
let steps = SETS[0].map((c) => c.slice()), target = SETS[0];

const ring = (d, t, sp) => Math.max(0, 1 - d * 2.3) * (0.55 + 0.45 * Math.sin(d * 30 - t * sp));
const shapes = [
  (x, y, t) => ring(Math.hypot(x * 0.42, y + 0.07), t, 1.6) + ring(Math.hypot(x * 0.42, 1.07 - y), t, 1.4),
  (x, y, t) => { const d = (x * 0.5 + (1 - y)) * 0.62 + 0.03 * Math.sin(t * 0.5 + y * 6); return Math.max(0, 1 - d * 1.5) * (0.55 + 0.45 * Math.sin(d * 26 - t * 1.3)); },
  (x, y, t) => { const dx = x - 1.1, dy = (y - 0.45) * 1.7, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx); return Math.max(0, 1 - r * 1.1) * (0.55 + 0.45 * Math.sin(r * 22 + a * 2 - t * 1.2)); },
  (x, y, t) => { let v = 0; [[-1, 0.1, 0.2], [0.9, 0.25, 1.3], [-0.8, 0.9, 2.4], [0.7, 0.95, 3.1]].forEach(([bx, by, p]) => { const px = bx + 0.2 * Math.sin(t * 0.3 + p), py = by + 0.06 * Math.cos(t * 0.25 + p); v += Math.max(0, 1 - Math.hypot(x - px, (y - py) * 1.8) * 1.6); }); return v * 1.1; },
];
let frame = () => {};
if (cv) {
  const cx = cv.getContext('2d'), FW = 96, FH = 160;
  cv.width = FW; cv.height = FH;
  const img = cx.createImageData(FW, FH);
  const sections = [...document.querySelectorAll('#story > header, #story > section, #deck > section')];
  const art = [...document.querySelectorAll('.shelf')];
  let dim = 1;
  let t0 = performance.now(), t = 0, queued = false;
  const aim = () => {
    let best = 0, bd = Infinity;
    sections.forEach((sec, i) => { const r = sec.getBoundingClientRect(), d = Math.abs((r.top + r.bottom) / 2 - innerHeight / 2); if (d < bd) { bd = d; best = i; } });
    target = sets()[best % SETS.length];
    steps = steps.map((c, i) => c.map((v, j) => v + (target[i][j] - v) * 0.06));
  };
  frame = (now = performance.now()) => {
    queued = false;
    // Other looks have no glow, so it rests until the die brings it back.
    if (root.classList.contains('t-paper') || root.classList.contains('t-wall')) { setTimeout(() => requestAnimationFrame(frame), 600); return; }
    // A touch quicker than walking pace, so it reads as moving without pulling focus.
    if (!calm()) t = ((now - t0) / 1000) * 1.6; else t0 = now - (t / 1.6) * 1000;
    const h = root, prog = (h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight)) * (shapes.length - 1);
    const i0 = Math.min(shapes.length - 1, Math.floor(prog)), i1 = Math.min(shapes.length - 1, i0 + 1), mix = prog - i0;
    aim();
    const asp = innerWidth / innerHeight;
    for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
      const nx = (x / FW - 0.5) * asp * 1.8, ny = y / FH;
      const v = Math.max(0, Math.min(0.999, (shapes[i0](nx, ny, t) * (1 - mix) + shapes[i1](nx, ny, t) * mix) * 1.2));
      const c = steps[Math.floor(v * steps.length)], k = (y * FW + x) * 4;
      img.data[k] = c[0]; img.data[k + 1] = c[1]; img.data[k + 2] = c[2]; img.data[k + 3] = 255;
    }
    cx.putImageData(img, 0, 0);
    // How much of the middle of the screen is art right now.
    const busy = art.some((el) => { const r = el.getBoundingClientRect(); return r.bottom > innerHeight * 0.3 && r.top < innerHeight * 0.7; });
    const rest = root.classList.contains('m-light') ? 0.5 : 0.28;
    dim += ((busy ? rest : 1) - dim) * (calm() ? 1 : 0.12);
    cv.style.opacity = dim.toFixed(3);
    // About 20 frames a second is plenty for something this soft, and it stops when the tab is hidden.
    if (!calm() && !document.hidden) setTimeout(() => requestAnimationFrame(frame), 50);
  };
  const nudge = () => { if (calm() && !queued) { queued = true; requestAnimationFrame(frame); } };
  addEventListener('scroll', nudge, { passive: true });
  addEventListener('resize', nudge);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !calm()) requestAnimationFrame(frame); });
  requestAnimationFrame(frame);
}

// Story segments across the top: one per section, filling as you scroll through it.
const bar = document.querySelector('.segments');
if (bar) {
  // Sections can appear later (Listening trends opens its scenes after the gate), so the bar rebuilds when they do.
  let parts = [], fills = [];
  const build = () => {
    const now = [...document.querySelectorAll('#story > header, section.side, #deck > section, #story > section.scene')].filter((el) => el.offsetParent);
    if (now.length === parts.length && now.every((el, i) => el === parts[i])) return;
    parts = now;
    bar.innerHTML = parts.map(() => '<i><b></b></i>').join('');
    fills = [...bar.querySelectorAll('b')];
  };
  const paint = () => (build(), parts).forEach((p, i) => {
    const r = p.getBoundingClientRect(), f = Math.max(0, Math.min(1, (innerHeight * 0.5 - r.top) / Math.max(1, r.height)));
    fills[i].style.transform = `scaleX(${f})`;
  });
  addEventListener('scroll', () => requestAnimationFrame(paint), { passive: true });
  addEventListener('resize', paint);
  paint();
}

// Keep scrolling sits at the bottom of the screen and steps to the next section, then steps aside at the end.
const next = document.getElementById('next');
if (next) {
  const stops = [...document.querySelectorAll('#story > section, #deck > section, #story > .scene')];
  const ahead = () => stops.find((el) => el.getBoundingClientRect().top > innerHeight * 0.25);
  const check = () => { next.classList.toggle('done', !ahead() || innerHeight + scrollY >= document.documentElement.scrollHeight - 40); };
  next.addEventListener('click', () => { ahead()?.scrollIntoView({ behavior: calm() || reduce.matches ? 'auto' : 'smooth', block: 'start' }); });
  addEventListener('scroll', () => requestAnimationFrame(check), { passive: true });
  check();
}

// Swipe hint and dots, only on shelves that run past the screen.
document.querySelectorAll('section.side').forEach((sec) => {
  const shelf = sec.querySelector('.shelf'), hint = sec.querySelector('.hint'), dots = sec.querySelector('.dots');
  if (!shelf) return;
  const setup = () => {
    const over = shelf.scrollWidth > shelf.clientWidth + 8;
    if (hint) hint.hidden = !over;
    if (!dots) return;
    const n = over ? Math.min(8, Math.ceil(shelf.scrollWidth / shelf.clientWidth) + 1) : 0;
    if (dots.children.length !== n) dots.innerHTML = '<i></i>'.repeat(n);
    mark();
  };
  const mark = () => {
    const n = dots?.children.length;
    if (!n) return;
    const i = Math.round((shelf.scrollLeft / Math.max(1, shelf.scrollWidth - shelf.clientWidth)) * (n - 1));
    [...dots.children].forEach((d, j) => d.classList.toggle('on', j === i));
  };
  shelf.addEventListener('scroll', () => { mark(); if (hint && shelf.scrollLeft > 40) hint.classList.add('gone'); }, { passive: true });
  addEventListener('resize', setup);
  document.fonts.ready.then(setup);
  setup();
});

// Lines rise in once, as they come into view.
const rise = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('up'); rise.unobserve(e.target); } }), { threshold: 0.4 });
document.querySelectorAll('.rise, .hero .line').forEach((el) => rise.observe(el));

// Hints under a shelf wait until someone lingers on it, stay a few seconds, then fade, once per visit.
document.querySelectorAll('.howto').forEach((tip) => {
  const sec = tip.closest('section'), shelf = sec?.querySelector('.shelf');
  if (!shelf) return;
  let wait, done = false;
  const hide = () => { tip.classList.remove('show'); done = true; clearTimeout(wait); };
  new IntersectionObserver(([e]) => {
    clearTimeout(wait);
    if (done || !e.isIntersecting) return;
    wait = setTimeout(() => { tip.classList.add('show'); setTimeout(hide, 4500); }, 1400);
  }, { threshold: 0.7 }).observe(shelf);
  shelf.addEventListener('pointerdown', hide);
});

