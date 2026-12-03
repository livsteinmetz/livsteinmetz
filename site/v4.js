// v4 motion: the bead under the pills, the name that fills the page and then tucks into the bar,
// the filters, the line that lights up word by word, and the die.
const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const calm = () => root.classList.contains('calm') || reduce.matches;

// The bead slides to the pill you point at, and fades when you leave the group.
document.querySelectorAll('.group').forEach((g) => {
  const bead = g.querySelector('.bead');
  g.querySelectorAll('.pill').forEach((p) => p.addEventListener('pointerenter', () => {
    bead.style.width = `${p.offsetWidth}px`; bead.style.height = `${p.offsetHeight}px`;
    bead.style.transform = `translate(${p.offsetLeft}px,${p.offsetTop}px)`;
    bead.style.opacity = 1;
  }));
  g.addEventListener('pointerleave', () => { bead.style.opacity = 0; });
});

// The name is sized to the full width of the page. Once it scrolls away, a small one appears in the bar.
const word = document.querySelector('.word'), span = word?.querySelector('span'), bar = document.querySelector('.bar');
const fitWord = () => {
  if (!word) return;
  word.style.fontSize = '100px';
  const w = span.scrollWidth, room = word.clientWidth - parseFloat(getComputedStyle(word).paddingLeft) * 2;
  word.style.fontSize = `${(100 * room) / w}px`;
};
document.fonts.ready.then(fitWord);
addEventListener('resize', fitWord);
const onScroll = () => {
  if (!word) return;
  const r = word.getBoundingClientRect();
  bar.classList.toggle('small', r.bottom < bar.offsetHeight);
  if (!calm()) span.style.transform = `scale(${Math.max(0.85, 1 - Math.max(0, -r.top) / 1200)})`;
};
addEventListener('scroll', () => requestAnimationFrame(onScroll), { passive: true });

// Filters show all the work, just projects, or just writing.
const tiles = [...document.querySelectorAll('.tile')];
document.querySelectorAll('.f').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.f').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
  tiles.forEach((t) => { t.hidden = b.dataset.f !== 'all' && t.dataset.kind !== b.dataset.f; });
}));

// The headline lights up a word at a time as its section scrolls past.
const lit = document.querySelector('.lit'), lw = lit ? [...lit.querySelectorAll('.w')] : [];
const light = () => {
  if (!lit) return;
  const r = lit.getBoundingClientRect(), p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
  const n = Math.round(p * lw.length * 1.15);
  lw.forEach((w, i) => w.classList.toggle('on', i < n));
};
addEventListener('scroll', () => requestAnimationFrame(light), { passive: true });
light();

// Sections and cards rise in once.
const rise = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('up'); rise.unobserve(e.target); } }), { threshold: 0.15 });
document.querySelectorAll('.intro, .tiles > li, .head, .cards > li, .hello').forEach((el) => { el.classList.add('rise'); rise.observe(el); });

// The chip says which version this is, then gets out of the way.
const chip = document.querySelector('.v4-chip');
if (chip) setTimeout(() => chip.classList.add('gone'), 5000);

// The die: spin, then another version, remembered for next time.
document.getElementById('roll')?.addEventListener('click', (e) => {
  const next = Math.random() < 0.5 ? 'v2' : 'v3';
  try { localStorage.setItem('version', next); } catch (err) { /* storage blocked, the roll still works once */ }
  const go = () => { location.href = next === 'v2' ? '/v2/' : '/'; };
  if (calm()) return go();
  e.currentTarget.animate([{ transform: 'rotate(0) scale(1)' }, { transform: 'rotate(380deg) scale(1.3)' }, { transform: 'rotate(720deg) scale(1)' }], { duration: 750, easing: 'cubic-bezier(.2,.8,.2,1)' }).finished.then(go);
});
