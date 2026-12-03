// v4 motion: the bead under the pills, the name that fills the page and tucks into the bar,
// the display toggles, cards rising in, and the die.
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

// Motion and high contrast, shared with v3 and remembered for the next visit.
const save = (k, v) => { try { const p = JSON.parse(localStorage.getItem('display') || '{}'); p[k] = v; localStorage.setItem('display', JSON.stringify(p)); } catch (e) { /* storage blocked, the choice lasts for this page */ } };
const mBtn = document.getElementById('motion'), cBtn = document.getElementById('contrast');
const showToggles = () => {
  const still = root.classList.contains('calm');
  mBtn.setAttribute('aria-pressed', String(!still)); mBtn.textContent = still ? 'Motion off' : 'Motion on';
  cBtn.setAttribute('aria-pressed', String(root.classList.contains('hc')));
};
mBtn.addEventListener('click', () => { root.classList.toggle('calm'); save('motion', !root.classList.contains('calm')); showToggles(); });
cBtn.addEventListener('click', () => { root.classList.toggle('hc'); save('contrast', root.classList.contains('hc')); showToggles(); });
showToggles();

// The name is sized to the full width of the page. Once it scrolls away, a small one appears in the bar.
const word = document.querySelector('.word'), span = word.querySelector('span'), bar = document.querySelector('.bar');
const fitWord = () => {
  word.style.fontSize = '100px';
  const room = word.clientWidth - parseFloat(getComputedStyle(word).paddingLeft) * 2;
  word.style.fontSize = `${(100 * room) / span.scrollWidth}px`;
};
document.fonts.ready.then(fitWord);
addEventListener('resize', fitWord);
fitWord();
addEventListener('scroll', () => requestAnimationFrame(() => bar.classList.toggle('small', word.getBoundingClientRect().bottom < bar.offsetHeight)), { passive: true });

// Cards rise in once.
const rise = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('up'); rise.unobserve(e.target); } }), { threshold: 0.1 });
document.querySelectorAll('.cards > li').forEach((el) => { el.classList.add('rise'); rise.observe(el); });

// The chip says which version this is, then gets out of the way.
const chip = document.querySelector('.v4-chip');
if (chip) setTimeout(() => chip.classList.add('gone'), 5000);

// The die: spin, then another version, remembered for next time.
document.getElementById('roll').addEventListener('click', (e) => {
  const next = Math.random() < 0.5 ? 'v2' : 'v3';
  try { localStorage.setItem('version', next); } catch (err) { /* storage blocked, the roll still works once */ }
  const go = () => { location.href = next === 'v2' ? '/v2/' : '/'; };
  if (calm()) return go();
  e.currentTarget.animate([{ transform: 'rotate(0) scale(1)' }, { transform: 'rotate(380deg) scale(1.3)' }, { transform: 'rotate(720deg) scale(1)' }], { duration: 750, easing: 'cubic-bezier(.2,.8,.2,1)' }).finished.then(go);
});

// The phone menu: one big list over the page. Its tool pills press the real buttons in the bar.
const menuBtn = document.getElementById('menu-btn'), menu = document.getElementById('menu');
const setMenu = (open) => {
  menu.hidden = !open; menuBtn.setAttribute('aria-expanded', String(open));
  document.body.style.overflow = open ? 'hidden' : '';
  if (open) menu.querySelector('a').focus({ preventScroll: true });
};
menuBtn.addEventListener('click', () => setMenu(menu.hidden));
menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); menuBtn.focus(); } });
const syncTools = () => menu.querySelectorAll('[data-proxy]').forEach((b) => { const real = document.getElementById(b.dataset.proxy); if (b.dataset.proxy !== 'roll') { b.textContent = real.textContent; b.setAttribute('aria-pressed', real.getAttribute('aria-pressed')); } });
menu.querySelectorAll('[data-proxy]').forEach((b) => b.addEventListener('click', () => { document.getElementById(b.dataset.proxy).click(); syncTools(); }));
syncTools();
