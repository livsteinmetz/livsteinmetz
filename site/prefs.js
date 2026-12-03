// Display choices are applied before the page paints, so it never flashes the wrong way.
// Motion follows the system setting until someone picks; high contrast follows prefers-contrast the same way.
(() => {
  const root = document.documentElement;
  let p = {};
  try { p = JSON.parse(localStorage.getItem('display') || '{}'); } catch (e) { /* storage blocked, use system settings */ }
  const still = p.motion === undefined ? matchMedia('(prefers-reduced-motion: reduce)').matches : !p.motion;
  const hc = p.contrast === undefined ? matchMedia('(prefers-contrast: more)').matches : p.contrast;
  root.classList.toggle('calm', still);
  root.classList.toggle('hc', hc);
  // Someone who rolled the die lands on the version they rolled, until they roll again.
  let v = '';
  try { v = localStorage.getItem('version') || ''; } catch (e) { /* storage blocked, stay on this version */ }
  const path = location.pathname;
  if (v === 'v2' && !path.startsWith('/v2')) location.replace(`/v2${path === '/' ? '/' : path}`);
  if (v === 'v4' && path === '/') location.replace('/v4/');
})();
