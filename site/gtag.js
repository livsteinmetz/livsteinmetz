window.dataLayer = window.dataLayer || [];
function gtag() { dataLayer.push(arguments); }
gtag('js', new Date());

// Visiting any page with ?me=1 marks this browser as mine, so GA can filter my own visits out. ?me=0 undoes it.
let me = false;
try {
  const q = new URLSearchParams(location.search).get('me');
  if (q === '1') localStorage.setItem('me', '1');
  if (q === '0') localStorage.removeItem('me');
  me = localStorage.getItem('me') === '1';
} catch (e) { /* counts as a visitor */ }

// Group pages so reports can compare projects, writing, listening and the rest.
const p = location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
const lost = document.title.startsWith('Page not found');
const group = lost ? 'not found' : p === '/' ? 'home' : p.startsWith('/work/') ? 'project' : p === '/listening/trends' ? 'listening trends' : p.startsWith('/listening') ? 'listening' : p.slice(1);
const look = () => { const c = document.documentElement.classList; return c.contains('t-paper') ? 'paper' : c.contains('t-wall') ? 'sketchbook' : 'glow'; };

gtag('set', 'user_properties', { look: look(), mode: document.documentElement.classList.contains('m-dark') ? 'dark' : 'light' });
gtag('config', 'G-WZM6YLSHQY', { content_group: group, ...(me ? { traffic_type: 'internal' } : {}) });

if (lost) gtag('event', 'page_not_found', { path: p });

// One helper the rest of the site calls, so nothing breaks if the tag is blocked.
window.track = (name, params = {}) => { try { gtag('event', name, { look: look(), ...params }); } catch (e) { /* fine */ } };

// Clicks to my profiles and my email.
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href]'); if (!a) return;
  const h = a.getAttribute('href');
  if (h.startsWith('mailto:') || a.hasAttribute('data-mail')) return window.track('email_click', { page: p });
  const site = /linkedin\.com/.test(h) ? 'LinkedIn' : /medium\.com/.test(h) ? 'Medium' : /github\.com/.test(h) ? 'GitHub' : /goodreads\.com/.test(h) ? 'Goodreads' : '';
  if (site) window.track('profile_click', { site, page: p });
}, true);
