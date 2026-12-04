// Display choices are applied before the page paints, so it never flashes the wrong way.
(() => {
  const root = document.documentElement;
  let p = {};
  try { p = JSON.parse(localStorage.getItem('display') || '{}'); } catch (e) { /* storage blocked, use system settings */ }
  // Motion starts on and high contrast starts off for everyone; the switches in the bar change them and are remembered.
  const still = p.motion === undefined ? false : !p.motion;
  const hc = p.contrast === undefined ? false : p.contrast;
  root.classList.toggle('calm', still);
  root.classList.toggle('hc', hc);
  // The look someone rolled with the die, kept for their next visit.
  let t = '';
  try { t = localStorage.getItem('theme') || ''; } catch (e) { /* storage blocked, use the default look */ }
  if ((t === 'paper' || t === 'wall')) root.classList.add(`t-${t}`);
  // Light or dark, from the sun and moon switch, or the visitor's device until they use it.
  let m = '';
  try { m = localStorage.getItem('mode') || ''; } catch (e) { /* storage blocked, follow the device */ }
  if (m !== 'light' && m !== 'dark') m = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  root.classList.add(`m-${m}`);
})();
