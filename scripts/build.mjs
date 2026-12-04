import { createHash } from 'node:crypto';
// Builds the site into build/. Plain Node, no dependencies.
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, readdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { contrast } from './contrast.mjs';

const read = (f) => JSON.parse(readFileSync(`content/${f}.json`, 'utf8'));
const settings = read('settings'), type = read('type'), wall = read('wall'), trends = read('trends'), library = read('library'), diary = read('diary'), previews = read('previews'), history = (() => { try { return read('listening-history'); } catch { return null; } })(), weatherHistory = read('weather-history'), world = read('world'), picks = read('weather-picks'), reading = read('reading');
const work = read('work'), music = read('music'), myPlaylists = read('my-playlists'), playlists = [...read('playlists'), ...settings.playlists.map((p) => myPlaylists.find((m) => m.id === (p.id || p))).filter(Boolean)], art = read('art');
const projects = read('projects');
// Hand-written notes in the margin. Only the wall look shows them. Values are trusted HTML she wrote.
const margin = read('margin');
const mnote = (k, to = '') => (margin[k] ? `<aside class="mnote${to ? ' points' : ''}" aria-label="Margin note"${to ? ` data-ink-point="${to}"` : ''}><span>${margin[k]}</span></aside>` : '');
let sendLists = {}, songLinks = {};
try { sendLists = read('playlist-tracks'); songLinks = read('links'); } catch { /* none yet */ }
const feed = read('notes.feed'), seed = read('notes');
const notes = [...feed, ...seed.filter((s) => !feed.some((f) => f.url === s.url))].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

const SITE = 'https://livsteinmetz.com';
// The address is put together in the browser, so scrapers reading the HTML don't get it.
const mail = (label, subject = '') => `<a href="/about" data-mail="olivia.r.steinmetz|gmail.com"${subject ? ` data-subject="${subject}"` : ''}>${label}</a>`;
// Instrument Serif for headlines, Instrument Sans for everything else and the titles on the paintings, Space Mono for receipts.
const FONTS = 'https://fonts.googleapis.com/css2?family=Instrument+Sans:wdth,wght@75..100,400..700&family=Instrument+Serif:ital@0;1&family=Space+Mono:wght@400;700&display=swap';
const V = Date.now().toString(36);
const HEADLINE = "Designing and building at the intersection of the arts and tech. Also a double bassist.";
const STATEMENT = "I lead digital product, experience, and strategy for cultural organizations, designing and building at the intersection of the arts and tech. Also a double bassist.";
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmt = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

// The covers in Writing rotate through the paintings; a daily build moves them along.
const day = Math.floor(Date.now() / 864e5);
const pool = ['annunciation', 'dancers', 'goldfish', 'boat'];
const rotating = (i) => pool[(day + i) % pool.length];
const noteArt = { 'how-we-build-digital-products-for-mission-and-revenue': 'flowers', 'scaling-the-visual-experience-platform': 'dancers', 'one-codebase-two-brands': 'goldfish', 'designing-and-building-a-platform-for-close-looking': 'boat', 'digital-product-as-institutional-practice-at-the-barnes-foundation': 'annunciation', 'why-were-writing-about-digital-work-again-at-the-barnes': 'annunciation' };

const noteMat = { 'scaling-the-visual-experience-platform': '#ffffff', 'one-codebase-two-brands': '#ffffff', 'designing-and-building-a-platform-for-close-looking': '#ffffff', 'why-were-writing-about-digital-work-again-at-the-barnes': '#ffffff' };
const noteStyles = [['soft', '#efb4f7', 'center'], ['compressed', '#d9534a', 'left'], ['didone', '#66c4ff', 'left'], ['geo', '#efa090', 'center']];
const side = {
  a: work.map((w) => ({ ...w, href: `/work/${w.slug}` })),
  b: [
    ...notes.map((n, i) => ({ slug: n.slug || `note-${i}`, title: n.title, tag: 'a field note', date: n.date ? fmt(n.date) : 'Note', art: noteArt[n.slug] || rotating(i), font: noteStyles[i % 4][0], mat: noteMat[n.slug] || noteStyles[i % 4][1], align: noteStyles[i % 4][2], long: true, lines: [n.title], href: n.html ? `/notes/${n.slug}` : n.url })),
    { slug: 'double-bass', title: 'Double Bass', tag: '', date: 'Available', art: 'bassist', font: 'gothic', mat: '#ffffff', align: 'center', width: .7, lines: ['Double', 'Bass'], color: '#ffffff', href: '/bass' },
    { slug: 'playlists', title: 'Listening', tag: 'on repeat lately', date: 'Playlists', art: 'feminine', font: 'gothic', mat: '#ffffff', align: 'center', width: .7, lines: ['Listening'], color: '#ffffff', href: '/listening' },
    { slug: 'reading', title: 'Reading', tag: 'on my nightstand', date: 'Books', art: 'magdalen', font: 'gothic', mat: '#ffffff', align: 'center', width: .7, lines: ['Reading'], color: '#ffffff', href: '/#reading' },
  ],
};
const covers = [...side.a, ...side.b];

// Flat covers are checked here. Covers on paintings are measured from real pixels in .ci/shots.mjs.
for (const c of covers.filter((x) => x.flat)) if (contrast(c.color, c.flat) < 3) throw new Error(`Contrast on "${c.title}"`);

function cropEl(key, alt, crop) {
  const a = art[key];
  if (a.image) return `<div class="crop fill"><img src="${a.image}" alt="${esc(alt)}" width="600" height="800"></div>`;
  return `<div class="crop" role="img" aria-label="${esc(alt)}" data-barnes="${a.barnes || a.tiles}" data-w="${a.w}" data-h="${a.h}" data-crop="${crop || a.crop}"></div>`;
}
// A cover is a square crop of a painting with its title set on it in the accent color, like a book jacket.
// In high contrast mode the title sits on solid black. A cover without a painting is a flat color, checked above.
function cover(c, tag = 'a') {
  const a = c.art && art[c.art];
  const alt = a ? `Close crop of ${a.title} by ${a.artist}` : '';
  const body = `<figure role="group" aria-label="media">${a ? cropEl(c.art, alt) : ''}<figcaption><h3 class="jt ${a ? a.edge || 'bottom' : 'top'}"${a ? '' : ` style="--tc:${c.color}"`}><span>${esc(c.title)}</span></h3></figcaption></figure>`;
  const attrs = `class="cover ${a ? 'has-art' : 'flat'}" style="${c.flat ? `--flat:${c.flat};` : ''}view-transition-name:cover-${c.slug}"`;
  return tag === 'a' ? `<a href="${c.href}" ${attrs}>${body}</a>` : `<div ${attrs} data-slug="${c.slug}">${body}</div>`;
}
// Everything that turns over shares one card: a front that's a button, and a back that reads like a receipt.
const flipCard = (label, front, back) => `<div class="cc"><button type="button" class="cc-a" aria-expanded="false" aria-label="${esc(label)}">${front}</button><div class="cc-b" inert>${back}<button type="button" class="r-back">Turn back</button></div></div>`;

const jsonLd = (o) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...o }).replace(/</g, '\\u003c')}</script>`;
const PERSON = { '@type': 'Person', '@id': `${SITE}/#person`, name: 'Olivia Steinmetz', alumniOf: { '@type': 'CollegeOrUniversity', name: 'Vanderbilt University' }, alternateName: ['Liv Steinmetz', 'Olivia R. Steinmetz'], url: SITE, description: 'Digital product, experience, and strategy for cultural organizations, and a double bassist.', knowsAbout: ['Digital product strategy', 'Museum technology', 'User experience design', 'Front-end development', 'IIIF', 'Double bass'], jobTitle: 'Product Manager, Digital Initiatives', worksFor: { '@type': 'Organization', name: 'Barnes Foundation', url: 'https://www.barnesfoundation.org/' }, sameAs: ['https://www.linkedin.com/in/livsteinmetz/', 'https://github.com/livsteinmetz', 'https://medium.com/@osteinmetz'] };

function shell({ path, title, description, body, canonical, ld = [], type = 'website', meta = '', light = false, fonts = '', cls = '' }) {
  const full = title ? `${title} | Olivia Steinmetz` : 'Olivia Steinmetz | Digital product, experience, and strategy';
  const nav = [['/about', 'About']].map(([h, t]) => `<a href="${h}"${path === h ? ' aria-current="page"' : ''}>${t}</a>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(full)}</title><meta name="description" content="${esc(description)}"><meta name="theme-color" content="${light ? '#ffffff' : '#16161a'}"><script src="/prefs.js?v=${V}"></script>
${[PERSON, ...ld].map(jsonLd).join('')}<link rel="canonical" href="${canonical || SITE + path}"><script src="/go.js?v=${V}"></script><link rel="icon" href="/favicon-48.png?v=${V}" sizes="48x48" type="image/png"><link rel="icon" href="/favicon-32.png?v=${V}" sizes="32x32" type="image/png"><link rel="apple-touch-icon" href="/icon-180.png?v=${V}"><link rel="manifest" href="/site.webmanifest">${process.env.PREVIEW || path === '/404' || path.startsWith('/listening/send/') ? '<meta name="robots" content="noindex">' : '<meta name="robots" content="index,follow,max-image-preview:large">'}
<meta property="og:title" content="${esc(full)}"><meta property="og:description" content="${esc(description)}"><meta property="og:type" content="${type}">${meta}<meta property="og:url" content="${SITE}${path}"><meta property="og:site_name" content="Olivia Steinmetz"><meta property="og:image" content="${SITE}/media/og-home.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Olivia Steinmetz, designing and building at the intersection of the arts and tech, over a row of paintings from the Barnes Foundation"><meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="${FONTS.replace(/&/g, '&amp;')}">${fonts ? `<link rel="stylesheet" href="${fonts.replace(/&/g, '&amp;')}">` : ''}<link rel="stylesheet" href="/styles.css?v=${V}"><link rel="stylesheet" href="/themes.css?v=${V}">
${process.env.PREVIEW ? '' : `<script async src="https://www.googletagmanager.com/gtag/js?id=G-WZM6YLSHQY"></script><script src="/gtag.js?v=${V}"></script>`}
</head><body${light ? ' class="light"' : cls ? ` class="${cls}"` : ''}><a class="skip" href="#site-content">Skip to content</a>${path === '/' || path === '/listening/trends' ? '<canvas id="field" aria-hidden="true"></canvas><div class="grain" aria-hidden="true"></div><div class="segments" aria-hidden="true"></div>' : ''}
<header class="masthead"><a class="mark" href="/">Olivia Steinmetz</a><nav aria-label="Main">${nav}<span class="bead" aria-hidden="true"></span></nav>${light ? '' : `<div class="toggles" role="group" aria-label="Display"><button type="button" class="tog" id="motion" aria-pressed="true">Motion on</button><button type="button" class="tog" id="contrast" aria-pressed="false">High contrast</button><button type="button" class="tog die mode" id="mode" aria-label="Switch to dark mode" title="Switch to dark mode"><svg class="i-moon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" fill="currentColor"/></svg><svg class="i-sun" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button><button type="button" class="tog die" id="roll" aria-label="Roll the die for a new look" title="Roll the die for a new look"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="4" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="8" cy="8" r="1.6" fill="currentColor"/><circle cx="16" cy="16" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="16" cy="8" r="1.6" fill="currentColor"/><circle cx="8" cy="16" r="1.6" fill="currentColor"/></svg></button><span class="bead" aria-hidden="true"></span></div><button type="button" class="site-menu-btn" id="site-menu-btn" aria-expanded="false" aria-controls="site-menu" aria-label="Menu"><span></span><span></span><span></span></button>`}</header>
${light ? '' : `<nav class="site-menu" id="site-menu" aria-label="Menu" hidden><ol>${[['/about', 'About'], ['/#writing', 'Writing'], ['/#working', 'Working'], ['/#on-the-wall', 'Looking'], ['/#listening', 'Listening'], ['/#reading', 'Reading'], ['/#playing', 'Playing']].map(([h, t], i) => `<li style="--i:${i}"><a href="${h}">${t}<svg viewBox="0 0 28 14" width="28" height="14" aria-hidden="true"><path d="M0 7h26M20 1l6 6-6 6" fill="none" stroke="currentColor" stroke-width="1.4"/></svg></a></li>`).join('')}</ol><div class="menu-tools"><button type="button" class="tog" data-proxy="motion">Motion on</button><button type="button" class="tog" data-proxy="contrast">High contrast</button><button type="button" class="tog die mode" data-proxy="mode" aria-label="Switch between light and dark"><svg class="i-moon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" fill="currentColor"/></svg><svg class="i-sun" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button><button type="button" class="tog die" data-proxy="roll" aria-label="Roll the die for a new look"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="4" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="8" cy="8" r="1.6" fill="currentColor"/><circle cx="16" cy="16" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="16" cy="8" r="1.6" fill="currentColor"/><circle cx="8" cy="16" r="1.6" fill="currentColor"/></svg></button></div></nav>`}
<main id="site-content">${body}</main>
<footer class="credit"><p>${mail('Email')}<a href="https://www.linkedin.com/in/livsteinmetz/">LinkedIn</a><a href="https://github.com/livsteinmetz">GitHub</a><a href="https://medium.com/@osteinmetz">Medium</a></p>
<p style="margin-top:8px">© ${new Date().getFullYear()} Olivia Steinmetz. Opinions are my own. <a href="/colophon" style="margin:0">About this site</a></p></footer>
${path === '/' || path === '/listening/trends' ? '<button type="button" class="next" id="next"><span class="arrow" aria-hidden="true"></span>Keep scrolling</button>' : ''}<script type="module" src="/art.js?v=${V}"></script>${light ? '' : `<script type="module" src="/glow.js?v=${V}"></script><script type="module" src="/themes.js?v=${V}"></script>`}</body></html>`;
}

const shown = (key) => !settings.hidden.includes(key);
const isMusic = (c) => ['double-bass', 'playlists'].includes(c.slug);
// Each shelf has a heading and, when it runs past the screen, a swipe hint and dots that glow.js fills in.
const SIDE_NOTE = { 'on-the-wall': 'H4', listening: 'H5', reading: 'H6' };
const head = (id, label, extra = '') => `<div class="sidehead"><h2 id="${id}-title" class="rise"><span class="ink-u">${label}</span>${extra}</h2>${mnote(SIDE_NOTE[id])}<p class="hint" hidden>Swipe for more</p></div>`;
const dots = '<div class="dots" aria-hidden="true"></div>';
// Every card carries small tags and a caption. Each theme decides which of them to show.
const tg = (...ts) => `<span class="tags" aria-hidden="true">${ts.filter(Boolean).map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</span>`;
const readMin = (title) => { const n = notes.find((x) => x.title === title); return n?.html ? `${Math.max(1, Math.round(n.html.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length / 230))} minutes` : ''; };
const tagsFor = (id, c) => (id === 'working' ? tg('Project') : id === 'writing' ? tg('Article', readMin(c.title)) : '');
const cap4 = (t, sub) => `<p class="cap4"><b>${esc(t)}</b>${sub ? ` <span>${esc(sub)}</span>` : ''}</p>`;
const capFor = (id, c) => `<p class="cap4"><b>${esc(c.title)}</b>${id === 'working' && c.short ? ` <span>${esc(c.short)}</span>` : id === 'playing' ? ' <span>Available for gigs</span>' : ''}</p>`;
// Small instructions under a shelf, the way a story tells you to tap or swipe.
const howLook = '<p class="howto"><span class="on-hover">Hover to look closer. Click and hold to see the whole painting.</span><span class="on-touch">Touch and hold a cover to see the whole painting.</span></p>';
const howFlip = '<p class="howto"><span>Tap a cover to turn it over.</span></p>';
const shelf = (items, label, id) => `<section class="side" id="${id}" aria-labelledby="${id}-title">${head(id, label)}<ol class="shelf">${items.filter((c) => shown(`${id}:${c.slug}`)).map((c) => `<li class="frame" data-item="${id}:${c.slug}"${c.reads ? ` data-reads="${c.reads.map((r) => r.slug).join(' ')}"` : ''}>${tagsFor(id, c)}${cover(c)}${capFor(id, c)}</li>`).join('')}</ol>${dots}${id === 'playing' ? '' : howLook}</section>`;
const wallShown = wall.filter((w) => shown(`looking:${w.id}`));
const WALL_SET = 12, wallSets = Math.max(1, Math.floor(wallShown.length / WALL_SET));
const shuffleBtn = wallSets > 1 ? ' <button class="shuffle" type="button" aria-label="Show me more paintings" title="Show me more paintings"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M3 7h3.5c2 0 3.2 1 4.3 2.6l2.4 3.8c1.1 1.6 2.3 2.6 4.3 2.6H21M3 17h3.5c2 0 3.2-1 4.3-2.6M13.2 9.6c1.1-1.6 2.3-2.6 4.3-2.6H21M18 4l3 3-3 3M18 14l3 3-3 3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' : '';
const wallShelf = wall.length ? `<section class="side" id="on-the-wall" aria-labelledby="on-the-wall-title">${head('on-the-wall', 'Looking', shuffleBtn)}<p class="vh" aria-live="polite" id="wall-status"></p><ol class="shelf">${wallShown.slice(0, wallSets * WALL_SET).map((w, i) => `<li class="frame" data-item="looking:${w.id}" data-set="${Math.floor(i / WALL_SET)}"${i >= WALL_SET ? ' hidden' : ''}>${tg(w.museum)}<a class="hang look" href="${w.web}" data-caption="${esc(w.title)}, ${esc(w.artist)}. ${esc(w.museum)}"${w.zoom ? ` data-zoom="${esc(JSON.stringify(w.zoom))}"` : ''}><figure role="group" aria-label="media"><div class="still"><img src="${w.web}" alt="${esc(w.title)} by ${esc(w.artist)}" loading="lazy" decoding="async" width="${w.w}" height="${w.h}" style="object-position:${[50, 30, 70, 40][i % 4]}% ${[35, 60, 45, 25][i % 4]}%"></div><figcaption class="cap"><i>${esc(w.title)}</i>, ${esc(w.artist)}<br>${esc(w.museum)}</figcaption></figure></a>${cap4(w.title, w.artist)}</li>`).join('')}</ol>${dots}<dialog class="lookbox" aria-label="Look closer"><div class="zoom"></div><p></p><button type="button" class="lb-close">Close</button><span class="lb-how" aria-hidden="true">Scroll or pinch to zoom, drag to look around</span></dialog></section>` : '';
const pages = {};
const mat = () => 'class="frame"';
const sendable = playlists.filter((p) => sendLists[p.id]?.length);
const typeLine = (e) => `<text x="${e.x}" y="${e.y}" font-family="${e.font}" font-weight="${e.wt}" font-size="${e.size}" ${e.extra || ''}>${e.text}</text>`;
const projectCard = (p) => {
  const t = type[p.slug], a = p.art && art[p.art];
  const face = p.slug === 'listening-trends'
    ? `<div class="still trends-card" style="view-transition-name:trends">${cropEl('feminine', 'Detail of The Eternal Feminine by Paul Cézanne', [0.6225, 0.5492, 0.335, 0.4092])}</div>`
    : `<div class="still trends-card art-card" style="view-transition-name:trends">${a ? cropEl(p.art, `Detail of ${a.title} by ${a.artist}`) : ''}<span class="drawn"><svg viewBox="${t.vb}" fill="${t.fill}" role="img" aria-label="${esc(p.title)}">${t.t.map(typeLine).join('')}</svg></span></div>`;
  return `<li class="frame" data-item="listening:${p.slug}">${tg('Project')}<a class="hang" href="${p.slug === 'listening-trends' ? '/listening/trends' : `/projects/${p.slug}`}"><figure role="group" aria-label="media">${face}<figcaption class="cap"><i>${esc(p.title)}</i>, ${esc(p.short)}</figcaption></figure></a>${cap4(p.title, p.short)}</li>`;
};
const trendsCard = projects.filter((p) => p.slug === 'listening-trends' && trends.windows.length).map(projectCard).join('');
// Playlists turn over to a receipt of their songs, which opens the playlist in the app.
const receipt = (p) => {
  const t = sendLists[p.id] || [], rows = t.slice(0, 5);
  return `<p class="r-head">${esc(p.title)}</p>${t.length ? `<p class="r-sub">${t.length} songs</p><div class="r-rule"></div><ol class="r-rows">${rows.map((x, i) => `<li><span>${String(i + 1).padStart(2, '0')}</span><span>${esc(x.t)}<br><small>${esc(x.a)}</small></span></li>`).join('')}</ol>${t.length > rows.length ? `<p class="r-more">+ ${t.length - rows.length} more</p>` : ''}` : ''}<div class="r-rule"></div><a class="r-open" href="https://open.spotify.com/playlist/${esc(p.id)}">Open the playlist</a>`;
};
const card = (p) => `<li class="cc-li" data-item="listening:${p.id}">${tg('Playlist', sendLists[p.id]?.length ? `${sendLists[p.id].length} songs` : '')}${flipCard(`${p.title}, turn over for the songs`, `<span class="still sleeve" style="view-transition-name:pl-${p.id}"${previews[p.id] ? ` data-preview="${previews[p.id].url}" data-song="${esc(previews[p.id].title)}, ${esc(previews[p.id].artist)}"` : ''}><img src="${p.cover || p.image}" alt="" loading="lazy" decoding="async" width="300" height="300"></span><span class="cap"><i>${esc(p.title)}</i>${sendLists[p.id]?.length ? `, ${sendLists[p.id].length} songs` : ''}</span>`, receipt(p))}${cap4(p.title, '')}</li>`;
const playing = previews && Object.keys(previews).length ? '<span class="chip now-playing" hidden><span class="eq" aria-hidden="true"><i></i><i></i><i></i></span><span class="now-song"></span></span>' : '';
const listeningShelf = playlists.length || trendsCard ? `<section class="side" id="listening" aria-labelledby="listening-title"><div class="sidehead"><h2 id="listening-title" class="rise"><span class="ink-u">Listening</span></h2>${mnote('H5')}<button class="sound" type="button" aria-pressed="false">Sound off</button>${playing}<p class="hint" hidden>Swipe for more</p></div><ol class="shelf cards">${playlists.map(card).join('')}${trendsCard}</ol>${dots}${playlists.length ? howFlip : ''}</section>` : '';

const readingShelf = reading.length ? `<section class="side" id="reading" aria-labelledby="reading-title">${head('reading', 'Reading')}<ol class="shelf">${reading.filter((b) => shown(`reading:${b.url}`)).map((b) => `<li class="cc-li" data-item="reading:${b.url}">${tg('Book')}${flipCard(`${b.title}, turn over for the back cover`, `<span class="still jacket"><img src="${b.cover}" alt="" loading="lazy" decoding="async"></span><span class="cap"><i>${esc(b.title)}</i>${b.author ? `, ${esc(b.author)}` : ''}</span>`, `<p class="r-head">${esc(b.title)}</p>${b.author ? `<p class="r-sub">${esc(b.author)}</p>` : ''}${b.blurb ? `<div class="r-rule"></div><p class="r-blurb">${esc(b.blurb)}</p>` : ''}`)}${cap4(b.title, b.author)}</li>`).join('')}</ol>${dots}${howFlip}</section>` : '';

pages['index.html'] = shell({ path: '/', description: 'Designing and building at the intersection of the arts and tech.', ld: [{ '@type': 'WebSite', name: 'Olivia Steinmetz', url: SITE, author: { '@id': `${SITE}/#person` } }], body: `<article id="story"><p class="bigname" aria-hidden="true"><span>Olivia Steinmetz</span></p><header class="hero"><h1 class="statement">${HEADLINE.split('. ').map((l, i, all) => `<span class="line${/double bassist/.test(l) ? ' bass' : ''}" style="--i:${i}">${esc(l).replace('the arts and tech', '<span class="ink-o">the arts and tech</span>')}${i < all.length - 1 ? '.' : ''}${i === 0 ? '<span class="caret-note"><svg viewBox="0 0 22 16" aria-hidden="true"><path d="M2 14 L11 3 L20 14"/></svg><span>also a double bassist</span></span>' : ''}</span>`).join(' ')}</h1></header>${shelf(side.b.filter((c) => !isMusic(c)), 'Writing', 'writing')}${shelf(side.a, 'Working', 'working')}${wallShelf}${listeningShelf}${readingShelf}${shelf(side.b.filter((c) => c.slug === 'double-bass'), 'Playing', 'playing')}</article>` });

// The list beside a cover holds its own kind only: projects with projects, posts with posts.
// Double Bass and Listening stand alone, each under its own tab.
const NOT_NOTES = ['double-bass', 'playlists', 'reading'];
function record(current, sideKey) {
  const note = sideKey === 'b' && !NOT_NOTES.includes(current.slug);
  const pool = sideKey === 'a' ? side.a : note ? side.b.filter((c) => !NOT_NOTES.includes(c.slug)) : [current];
  const list = pool.filter((c) => c.slug === current.slug || shown(`${sideKey === 'a' ? 'working' : 'writing'}:${c.slug}`));
  const tracks = list.map((c) => `<a class="track" data-track="${c.slug}" href="${c.href}"${c.slug === current.slug ? ' aria-current="page"' : ''}><span>${esc(c.title)}</span><small>${esc(c.date)}</small></a>`).join('');
  const firstNote = side.b.find((c) => !NOT_NOTES.includes(c.slug));
  const own = sideKey === 'b' && !note ? `<a href="${current.href}" aria-current="true">${current.slug === 'double-bass' ? 'Playing' : current.title}</a>` : '';
  const flip = `<div class="flip"><a href="${note ? current.href : firstNote.href}"${note ? ' aria-current="true"' : ''}>Writing</a><a href="${sideKey === 'a' ? current.href : side.a[0].href}"${sideKey === 'a' ? ' aria-current="true"' : ''}>Working</a>${own}</div>`;
  const stage = list.map((c) => cover(c, 'div').replace('class="cover', `${c.slug === current.slug ? '' : 'hidden '}class="cover`)).join('');
  return `<section class="record"><div class="tracks" data-tracks>${flip}${tracks}</div><div class="stage ${sideKey === 'b' ? 'notes-stage' : ''}" data-stage data-current="${current.slug}">${stage}</div></section>`;
}
// A page name set across the full width. Only the paper look shows it.
const big = (t) => `<p class="bigword" aria-hidden="true"><span>${esc(t)}</span></p>`;
const viewer = (key) => { const a = art[key]; return a?.barnes || a?.tiles ? `<section class="closer"><p>Look closer: <i>${esc(a.title)}</i>, ${esc(a.artist)}. Drag and pinch to zoom. <a href="/iiif/${key}.json">IIIF manifest</a></p><div class="viewer" data-viewer="${a.barnes || a.tiles}" role="application" aria-label="Deep zoom viewer for ${esc(a.title)}"></div></section>` : ''; };

const WORK_NOTE = { 'visual-experience-platform': 'P1', focus: 'P2', commerce: 'P3', 'calder-gardens': 'P4', kiosks: 'P5', membership: 'P6', 'deep-zoom': 'P7', 'online-collection': 'P8', tours: 'P9', 'one-visitor-one-record': 'P10' };
work.forEach((w) => {
  const item = (m) => `<figure class="${m.tall ? 'tall' : ''}" role="group" aria-label="media">${m.video ? `<video data-auto muted loop playsinline preload="none" aria-label="${esc(m.alt)}"><source src="/media/${m.video}.mp4" type="video/mp4"></video>` : `<img src="/media/${m.image}.webp" alt="${esc(m.alt)}" loading="lazy">`}<figcaption>${esc(m.cap)}</figcaption></figure>`;
  const gallery = w.gallery ? `<div class="gallery">${w.gallery.map(item).join('')}</div>` : '';
  const shot = w.media ? `<div class="shot">${w.media.video ? `<video controls muted loop playsinline preload="none" poster="/media/${w.media.poster}.webp" aria-label="${esc(w.media.alt)}"><source src="/media/${w.media.video}.mp4" type="video/mp4"></video>` : `<img src="/media/${w.media.image}.webp" alt="${esc(w.media.alt)}" loading="lazy">`}</div>` : '';
  pages[`work/${w.slug}.html`] = shell({ path: `/work/${w.slug}`, title: w.title, description: `${w.short}. ${w.role} for ${w.org}.`, ld: [{ '@type': 'CreativeWork', name: w.title, abstract: w.short, creator: { '@id': `${SITE}/#person` }, url: `${SITE}/work/${w.slug}` }],
    body: `${record({ ...w, href: `/work/${w.slug}` }, 'a')}<article class="detail" id="story"><div class="lead4" aria-hidden="true">${tg('Project', w.date)}<p class="title4">${esc(w.title)}</p></div><header><h1>${esc(w.short)}</h1>${mnote(WORK_NOTE[w.slug])}</header><section name="articleBody" class="prose">${w.body.map((p) => `<p>${esc(p)}</p>`).join('')}${w.reads ? `<p>Read more: ${w.reads.map((r) => `<a href="/notes/${r.slug}">${esc(r.title)}</a>`).join(', ')}</p>` : ''}${w.link ? `<p><a href="${w.link}">${esc(w.linkText)}</a></p>` : ''}</section><dl class="meta"><dt>For</dt><dd>${esc(w.org)}</dd><dt>When</dt><dd>${esc(w.date)}</dd><dt>My part</dt><dd>${esc(w.role)}</dd>${w.stack ? `<dt>Built with</dt><dd>${esc(w.stack)}</dd>` : ''}</dl>${shot}${gallery}</article>${viewer(w.art)}` });
});


const sideB = side.b;
feed.forEach((n) => {
  const cur = sideB.find((c) => c.slug === n.slug) || sideB[0];
  pages[`notes/${n.slug}.html`] = shell({ path: `/notes/${n.slug}`, title: n.title, description: n.excerpt, canonical: n.url, type: 'article', meta: `<meta property="article:published_time" content="${n.date}"><meta property="article:author" content="Olivia Steinmetz">`, ld: [{ '@type': 'Article', headline: n.title, datePublished: n.date, author: { '@id': `${SITE}/#person` }, url: n.url }],
    body: `${record(cur, 'b')}<article class="detail" id="story" style="grid-template-columns:1fr"><header><h1>${esc(n.title)}</h1></header><section name="articleBody" class="prose"><p><a href="${n.url}">First published on the Barnes Foundation's Medium</a>, ${fmt(n.date)}.</p>${n.html}</section></article>` });
});

const list = (a) => `<ul>${a.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
pages['bass.html'] = shell({ path: '/bass', title: 'Double bass', description: "I've played classical music for over two decades and performed professionally since 2015 in ensembles around the country.",
  cls: 'fun', body: `<h1 class="vh">Double Bass</h1>${big('Double Bass')}${record(sideB.find((c) => c.slug === 'double-bass'), 'b')}<div class="page" style="padding-top:0"><p style="max-width:34em">I've played classical music for over two decades and performed professionally since 2015 in ensembles around the country.</p>${mail('Email me about a gig', 'Bass gig').replace('<a ', '<a class="btn" ')}<div class="cols"><section><h2>Ensembles</h2>${list(music.ensembles)}</section><section><h2>Teaching and coaching</h2>${list(music.teaching)}</section></div></div>` });
pages['listening.html'] = shell({ path: '/listening', title: 'Listening', description: "Currently on repeat",
  cls: 'fun', body: `<h1 class="vh">Listening</h1>${record(sideB.find((c) => c.slug === 'playlists'), 'b')}<div class="page" style="padding-top:0"><div class="lead4" aria-hidden="true"><p class="title4">Listening</p><p class="sub4">Playlists I’m keeping up with right now. Tap one to see the songs.</p></div>${mnote('L1')}${playlists.length ? `<ul class="wall">${playlists.map((p) => `<li><a href="${sendLists[p.id]?.length ? `/listening/${esc(p.id)}` : `https://open.spotify.com/playlist/${esc(p.id)}`}"><img style="view-transition-name:pl-${p.id}" src="${p.cover || p.image}" alt="" loading="lazy" decoding="async" width="300" height="300"><span>${esc(p.title)}</span>${sendLists[p.id]?.length ? `<small>${sendLists[p.id].length} songs</small>` : ''}</a></li>`).join('')}</ul>` : ''}${trends.windows.length ? '<p class="trends-row"><a href="/listening/trends"><span>See my listening trends</span><small>Data</small></a></p>' : ''}</div>` });

const slope = () => {
  const W = trends.windows, x = (i) => 170 + i * 330, y = (r) => 44 + r * 34;
  const names = [...new Set(W.flatMap((w) => w.artists))];
  const lines = names.map((n) => {
    const pts = W.map((w, i) => [i, w.artists.indexOf(n)]).filter(([, r]) => r >= 0);
    return pts.length > 1 ? `<polyline class="draw" pathLength="1" style="--t:0" fill="none" stroke="#f4f1ea" stroke-width="${pts.length === W.length ? 2.5 : 1}" points="${pts.map(([i, r]) => `${x(i)},${y(r)}`).join(' ')}"/>` : '';
  }).join('');
  const labels = W.map((w, i) => `<text x="${x(i)}" y="18" text-anchor="middle" font-weight="500">${esc(w.label)}</text>${w.artists.map((n, r) => `<text x="${x(i) + (i === 2 ? 8 : i === 0 ? -8 : 0)}" y="${y(r) + 5}" text-anchor="${i === 0 ? 'end' : i === 2 ? 'start' : 'middle'}" font-size="14" fill="#f4f1ea" stroke="#1c1c1c" stroke-width="6" paint-order="stroke">${esc(n)}</text>`).join('')}`).join('');
  return `<figure role="group" aria-label="media"><div class="scroll"><svg viewBox="0 0 1000 400" role="img" aria-label="My top artists across three time ranges">${lines}${labels}</svg></div></figure>`;
};
pages['listening/trends.html'] = shell({ path: '/listening/trends', title: 'Listening trends', cls: 'fun', description: "A data visualization of my Spotify listening since 2019.",
  body: `<div id="progress"></div><article id="story" class="wrapped"><header class="wrapped-head" style="view-transition-name:trends"><h1>Listening trends</h1><p class="lede">This is a data visualization of my Spotify listening since 2019. Scroll to see.</p></header><form id="gate" class="gate" hidden><p>This page is eight years of my listening.</p><label>Email <input id="gate-email" type="email" autocomplete="email" required></label><label>Passcode <input id="gate-code" type="password" autocomplete="off" required></label><button type="submit">Open</button><p id="gate-status" role="status"></p><p class="gate-me"><button type="button" id="gate-sample" class="outlinebtn">No passcode? See it with a sample listener</button></p><p class="gate-me" id="gate-me-row" hidden><button type="button" id="gate-me" class="textbtn">Sign in with Google</button></p></form><p id="scroll-cue" class="scroll-cue" aria-hidden="true">Keep scrolling</p><div id="deck" hidden><section class="scene long" id="scene-river" aria-labelledby="river-line"><div class="scene-copy"><h2 id="river-line" aria-live="polite"></h2><p id="river-sub"></p></div><div class="plate" id="river-plate"></div></section><section class="scene long" id="scene-places" aria-labelledby="places-line"><div class="scene-copy"><h2 id="places-line" aria-live="polite"></h2><p id="places-sub"></p><p id="globe-song"></p></div><div class="plate" id="globe-plate"><button type="button" id="globe-sound" class="globe-sound" aria-pressed="false">Sound off</button><canvas id="globe" role="img" aria-label="A globe turning to each place I have listened to music"></canvas></div></section><section class="scene lib poem" id="scene-today" aria-labelledby="today-kicker"><div class="scene-copy big"><p class="kicker" id="today-kicker">Today in Philadelphia</p><blockquote id="today-sky"></blockquote><p id="today-words" class="today-words" aria-live="polite"></p><p class="today-other"><button type="button" id="today-change" class="linkish" hidden>Somewhere else? See your weather</button></p><form id="today-where" class="today-where" hidden><label for="today-city">Your city</label><input id="today-city" autocomplete="address-level2" placeholder="Lisbon"><button type="submit">Show it</button><button type="button" id="today-here" class="linkish">Use my location</button><p id="today-where-status" role="status"></p></form></div></section><section class="scene long" id="scene-season" aria-labelledby="season-line"><div class="scene-copy"><h2 id="season-line" aria-live="polite"></h2><p id="season-sub"></p></div><div class="plate" id="rings"></div></section><section class="scene long" id="scene-weather" aria-labelledby="weather-line"><div class="scene-copy"><h2 id="weather-line" aria-live="polite"></h2><p id="weather-sub"></p></div><div class="plate" id="weather-plate"></div></section><section class="scene long" id="scene-clock" aria-labelledby="clock-line"><div class="scene-copy"><h2 id="clock-line" aria-live="polite"></h2><p id="clock-sub"></p></div><div class="plate" id="clock"></div></section><section class="scene long" id="scene-days" aria-labelledby="days-line"><div class="scene-copy"><h2 id="days-line" aria-live="polite"></h2><p id="days-sub"></p></div><div class="plate" id="days-plate"></div></section><section class="scene lib" id="scene-decades" aria-labelledby="decades-line"><div class="scene-copy"><h2 id="decades-line"></h2><p id="decades-sub"></p></div><div class="plate" id="decades-plate"></div></section><section class="scene lib" id="scene-wall" aria-labelledby="wall-line"><div class="scene-copy"><h2 id="wall-line"></h2><p id="wall-sub"></p></div><div class="plate" id="wall-plate"></div></section></div><section class="scene static try" id="try" aria-labelledby="try-title"><div class="scene-copy"><h2 id="try-title">Yours would look different</h2><p><a href="https://www.spotify.com/account/privacy/">Request your listening history from Spotify</a>.</p><p class="drop"><label>Choose files <input id="file" type="file" accept=".json,application/json" multiple></label><button id="demo" type="button">See it with sample data</button><button id="reset" type="button">Back to the top</button></p><p id="drop-status" role="status"></p></div></section><section class="scene static how"><details class="how-inner"><summary>How I made this</summary><p>I requested my extended streaming history from Spotify and boiled it down to counts on my own computer. What you see here is totals and artists.</p><ul><li><strong>Spotify Web API</strong> for my playlists and top artists, refreshed every day.</li><li><strong>Open-Meteo</strong> for the weather on every day since 2019, wherever I was, plus sunrise and sunset. It also checks the sky where you are, if you let it.</li><li><strong>MusicBrainz</strong> for genres, and the <strong>iTunes Search API</strong> for the short song clips.</li><li><strong>Natural Earth</strong> coastlines, through world-atlas, for the globe.</li><li>Hand-drawn <strong>SVG and canvas</strong>, no charting library. Your scroll position drives every frame.</li><li>Plain <strong>Node</strong>, hosted on <strong>Firebase</strong>, deployed by <strong>GitHub Actions</strong>, and checked with <strong>Playwright</strong> before anything goes live.</li></ul></details></section></article><script id="picks" type="application/json">${JSON.stringify(picks).replace(/</g, '\\u003c')}</script><script id="world" type="application/json">null</script><script id="world-public" type="application/json">${JSON.stringify(world?.dots ? { dots: world.dots, clips: {} } : null)}</script><script id="weather" type="application/json">null</script><script id="history" type="application/json">null</script><script id="library" type="application/json">${JSON.stringify(library).replace(/</g, '\\u003c')}</script><script type="module" src="/trends.js?v=${V}"></script>` });

pages['about.html'] = shell({ path: '/about', title: 'About', description: 'I lead digital product, design, experience, and strategy for the Barnes Foundation and Calder Gardens in Philadelphia.', type: 'profile', ld: [{ '@type': 'ProfilePage', url: `${SITE}/about`, mainEntity: { '@id': `${SITE}/#person` } }], body: `${big('About')}<div class="page about"><div class="prose"><h1><span class="ink-u">About</span></h1>
<p class="lede4">I lead digital product, design, experience, and strategy for the Barnes Foundation and Calder Gardens in Philadelphia.</p>
<dl class="facts4"><div><dt>Based in</dt><dd>Philadelphia</dd></div><div><dt>At the Barnes since</dt><dd>2021</dd></div><div><dt>Work</dt><dd>Engineering, UI/UX design, product strategy</dd></div><div><dt>Also</dt><dd>Freelance double bassist</dd></div></dl>
<p>I joined the Barnes in 2021 as a front-end engineer on a small team, where everyone did <span class="ink-s">a little of everything</span><span class="paren"> (still true!)</span>.${margin.A2 ? `<span class="mnote-inline" aria-hidden="true">${margin.A2}</span><br class="wall-br">` : ''} Today I work across engineering, UI/UX design, and product strategy, and I start from the people who use what we build: students, members, visitors, and staff. That's how our educational mission becomes products people come back to, and how digital became a source of revenue that funds our mission and access.</p>
<p>I freelance as a <span class="ink-o">double bassist</span> in the Philadelphia area, and being a musician is what connects me to the work of cultural organizations.</p>
</div></div><section class="hello"><div class="prose">${mnote('A4')}<h2><span data-ink-to=".hello [data-mail]">Say hello</span></h2><p>I'm happy to talk with anyone working on museum technology, or anyone who needs a bassist. ${mail('Email me')}.</p></div></section>` });
// Only paintings that appear somewhere on the site.
const onSite = new Set([...work.map((w) => w.art), ...side.a.concat(side.b).map((c) => c.art), ...projects.map((p) => p.art), 'feminine'].filter(Boolean));
pages['colophon.html'] = shell({ path: '/colophon', title: 'About this site', description: 'How this site is made, how it handles accessibility and privacy, and where the paintings come from.', body: `<div class="page colophon"><div class="prose"><h1>About this site</h1>
<h2>How it's built</h2><p>I designed and built this site myself, in plain HTML, CSS, and JavaScript with no framework, and it's hosted on Firebase. The die in the top corner switches between three looks, each with a light and a dark mode. Type is Instrument Serif and Instrument Sans, with Space Mono on the receipts.</p>
<h2>Accessibility</h2><p>I aim for WCAG 2.2 AAA. Every page works with a keyboard, text meets 7:1 contrast in every look, and motion follows your device's reduced motion setting. The Motion and High contrast switches are in the top bar on every page. If something doesn't work for you, ${mail('let me know')}.</p>
<h2>Privacy</h2><p>I use Google Analytics to see how many people visit, which pages they read, and which buttons get pressed (like the die). It doesn't know who you are. If you open Listening trends with a passcode, I keep the email you enter so I know who's looked. Files you add to see your own listening stay in your browser and are never uploaded. I don't share or sell anything.</p>
<h2>The paintings</h2><p>Every painting here is public domain. The covers are assembled in your browser from IIIF image tiles, the same standard behind the Barnes online collection and the Visual Experience Platform. Most come from the Barnes Foundation, and three are tiled and hosted on this site. Each work has a IIIF manifest, so you can open it in any IIIF viewer.</p><p>The Looking shelf changes every day, with public domain paintings from open access collections like the Art Institute of Chicago, the Met, and SMK in Copenhagen. The shuffle button next to Looking brings in two more sets. Where a museum offers IIIF, you can zoom all the way in.</p><h3>On the covers</h3><ul>${[...new Map(Object.entries(art).filter(([k]) => onSite.has(k)).map(([k, a]) => [a.barnes || `${a.title}|${a.artist}`, [k, a]])).values()].map(([k, a]) => `<li><span class="thumb">${cropEl(k, `Detail of ${a.title} by ${a.artist}`)}</span><span class="work"><a href="/iiif/${k}.json">${esc(a.title)}</a>, ${esc(a.artist)} (${esc(/public domain/i.test(a.rights || '') ? a.rights : [a.rights, 'public domain'].filter(Boolean).join(', '))})</span></li>`).join('')}</ul><h2>Copyright</h2><p>Words and design © ${new Date().getFullYear()} Olivia Steinmetz. Paintings are public domain, courtesy of the Barnes Foundation, the J. Paul Getty Museum, the National Gallery in London, and Nationalmuseum in Stockholm. Writing published elsewhere links back to the original post.</p></div></div>` });
pages['404.html'] = shell({ path: '/404', title: 'Page not found', description: "This page doesn't exist.", body: `<div class="page"><h1>Oops, looks like we got lost.</h1><p><a href="/">Go to the home page</a></p></div>` });

rmSync('build', { recursive: true, force: true }); mkdirSync('build/iiif', { recursive: true });
cpSync('site', 'build', { recursive: true });
// The shipped JS and CSS go out without comments; the notes stay in the source.
for (const f of readdirSync('build')) {
  if (f.endsWith('.js')) writeFileSync(`build/${f}`, readFileSync(`build/${f}`, 'utf8').split('\n').filter((l) => !/^\s*\/\//.test(l)).map((l) => l.replace(/([;,){}])\s+\/\/ [^'"`]*$/, '$1').replace(/\{ \/\* [^*\n]* \*\/ \}/g, '{}')).join('\n'));
  if (f.endsWith('.css')) writeFileSync(`build/${f}`, readFileSync(`build/${f}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''));
}
if (!process.env.PREVIEW) rmSync('build/study.js', { force: true });
// One page per shared playlist, for friends on other apps.
for (const p of playlists) {
  const tracks = sendLists[p.id];
  if (!tracks?.length) continue;
  // The playlist itself, as a cloud of song titles, with the next one a tap away.
  const withSongs = playlists.filter((q) => sendLists[q.id]?.length);
  const next = withSongs.length > 1 ? withSongs.at((withSongs.indexOf(p) + 1) % withSongs.length) : null;
  const songs = tracks.map((t) => ({ t: t.t, a: t.a, clip: songLinks[t.id]?.clip || '', apple: songLinks[t.id]?.apple || '', sp: `https://open.spotify.com/track/${t.id}` }));
  const start = [...p.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 90, 0);
  console.log(`Playlist page: /listening/${p.id} (${p.title})`);
  pages[`listening/${p.id}.html`] = shell({ path: `/listening/${p.id}`, title: p.title, description: `${tracks.length} songs. Tap a title to hear it.`,
    body: `<div class="room" id="room" data-id="${esc(p.id)}" style="view-transition-name:pl-${p.id};--start:-${start}s;--len:${[...p.title].length}"><h1 class="room-title${[...p.title].length > 16 ? ' long' : ''}" id="room-title">${esc(p.title)}</h1><div class="cloud" id="cloud" role="group" aria-label="Songs in ${esc(p.title)}"></div><div class="player" id="player" hidden><button type="button" id="toggle" class="pp" data-state="pause" aria-label="Pause"></button><p class="now"><span id="now"></span> <a id="out" href="#"></a></p><span id="time" class="time"></span><button type="button" id="close" class="x" aria-label="Close the player">×</button><span class="seek"><span id="fill"></span></span></div><p class="hint" id="hint"><svg class="nudge" viewBox="0 0 48 24" aria-hidden="true"><path d="M5 12h38M13 4l-8 8 8 8M35 4l8 8-8 8"/></svg><span>Drag to spin, tap a song to hear it</span></p><div class="room-bar"><button type="button" class="menu-btn" id="menu-btn" aria-expanded="false" aria-controls="menu" aria-label="Menu"><span></span></button><button type="button" class="chip" id="show-list" aria-pressed="false">Show as a list</button><button type="button" class="chip" id="still" aria-pressed="false">Pause motion</button></div><nav class="menu" id="menu" aria-label="Playlist" hidden><p>${esc(p.title)}, ${tracks.length} songs</p><p class="menu-head">Listen on your app</p><ul class="apps"><li><a href="https://open.spotify.com/playlist/${esc(p.id)}">Spotify</a></li>${['Apple Music', 'YouTube Music', 'Tidal', 'Deezer'].map((a) => `<li><a href="/listening/send/${esc(p.id)}">${a}</a></li>`).join('')}</ul>${next ? `<a href="/listening/${esc(next.id)}">Next playlist: ${esc(next.title)}</a>` : ''}<a href="/listening">All playlists</a></nav><script id="songs" type="application/json">${JSON.stringify(songs).replace(/</g, '\\u003c')}</script><script src="/playlist.js?v=${V}" defer></script></div>` });
  const q = (t) => encodeURIComponent(`${t.t} ${t.a.split(',')[0]}`);
  const rows = tracks.map((t) => { const l = songLinks[t.id] || {}; return `<li><span class="song">${esc(t.t)}</span> <span class="by">${esc(t.a)}</span><span class="go"><a href="${esc(l.apple || `https://music.apple.com/us/search?term=${q(t)}`)}">Apple Music</a><a href="${esc(l.deezer || `https://www.deezer.com/search/${q(t)}`)}">Deezer</a><a href="https://listen.tidal.com/search?q=${q(t)}">Tidal</a><a href="https://music.youtube.com/search?q=${q(t)}">YouTube Music</a></span></li>`; }).join('');
  pages[`listening/send/${p.id}.html`] = shell({ path: `/listening/send/${p.id}`, title: p.title, description: `Send ${p.title} to Apple Music, Tidal, Deezer or YouTube Music.`, body: `<div class="page send"><p class="back"><a href="/listening">Listening</a></p><h1>${esc(p.title)}</h1><p>${tracks.length} songs. Here's how to bring this playlist to another app.</p><h2>All at once</h2><p>Copy the playlist link, then paste it into TuneMyMusic or Soundiiz. Both move playlists into Apple Music, Tidal, Deezer, YouTube Music and more.</p><p class="send-actions"><button type="button" class="btn" data-copy="https://open.spotify.com/playlist/${esc(p.id)}">Copy the playlist link</button><a class="btn" href="https://www.tunemymusic.com/">Open TuneMyMusic</a><a class="btn" href="https://soundiiz.com/">Open Soundiiz</a></p><h2>Song by song</h2><p><button type="button" class="btn" data-copy-list>Copy the song list</button></p><ol class="tracks">${rows}</ol></div>` });
}

for (const [f, html] of Object.entries(pages)) { mkdirSync(dirname(`build/${f}`), { recursive: true }); writeFileSync(`build/${f}`, html); }

// IIIF Presentation 3 manifests, one per painting.
for (const [k, a] of Object.entries(art)) {
  const id = `${SITE}/iiif/${k}.json`;
  const base = a.barnes ? `https://d2r83x5xt28klo.cloudfront.net/tiles/${a.barnes}` : a.tiles ? `${SITE}${a.tiles}` : null;
  const service = base ? [{ '@id': base, '@type': 'ImageService2', profile: a.barnes ? 'level1' : 'level0' }] : undefined;
  const body = { id: base ? `${base}/0,0,1024,1024/256,/0/color.jpg` : a.image, type: 'Image', format: 'image/jpeg', width: a.w, height: a.h, ...(service && { service }) };
  writeFileSync(`build/iiif/${k}.json`, JSON.stringify({ '@context': 'http://iiif.io/api/presentation/3/context.json', id, type: 'Manifest', label: { en: [a.title] }, summary: { en: [a.artist] }, requiredStatement: { label: { en: ['Credit'] }, value: { en: [a.barnes ? 'Courtesy of the Barnes Foundation, Merion and Philadelphia, Pennsylvania' : a.credit || a.rights] } }, rights: 'https://creativecommons.org/publicdomain/mark/1.0/', items: [{ id: `${id}/canvas`, type: 'Canvas', width: a.w, height: a.h, items: [{ id: `${id}/page`, type: 'AnnotationPage', items: [{ id: `${id}/anno`, type: 'Annotation', motivation: 'painting', target: `${id}/canvas`, body }] }] }] }, null, 1));
}
wall.forEach((a) => { const id = `${SITE}/iiif/wall-${a.id}.json`; writeFileSync(`build/iiif/wall-${a.id}.json`, JSON.stringify({ '@context': 'http://iiif.io/api/presentation/3/context.json', id, type: 'Manifest', label: { en: [a.title] }, summary: { en: [a.artist] }, requiredStatement: { label: { en: ['Credit'] }, value: { en: [`${a.museum}, public domain`] } }, rights: 'https://creativecommons.org/publicdomain/mark/1.0/', items: [{ id: `${id}/canvas`, type: 'Canvas', width: a.w, height: a.h, items: [{ id: `${id}/page`, type: 'AnnotationPage', items: [{ id: `${id}/anno`, type: 'Annotation', motivation: 'painting', target: `${id}/canvas`, body: { id: a.web.startsWith('/') ? `${SITE}${a.web}` : a.web, type: 'Image', format: 'image/jpeg' } }] }] }] }, null, 1)); });
const urls = Object.keys(pages).filter((f) => f !== '404.html' && !f.startsWith('listening/send/')).map((f) => `${SITE}/${f.replace(/(index)?\.html$/, '')}`);
// The last commit date, so the sitemap only changes when the site does.
let TODAY = new Date().toISOString().slice(0, 10);
try { TODAY = (await import('node:child_process')).execSync('git log -1 --format=%cs').toString().trim() || TODAY; } catch (e) { /* outside git, today will do */ }
writeFileSync('build/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${u}</loc><lastmod>${TODAY}</lastmod></url>`).join('')}</urlset>`);
// IndexNow lets Bing and others pick up new pages right after a deploy.
const INDEXNOW = 'eafeefb65a95ca4d68c00bd6ded45f5c';
writeFileSync(`build/${INDEXNOW}.txt`, INDEXNOW);
writeFileSync('build/indexnow.json', JSON.stringify({ host: 'livsteinmetz.com', key: INDEXNOW, keyLocation: `${SITE}/${INDEXNOW}.txt`, urlList: urls }));

// Admin lives outside the sitemap and asks search engines to skip it.
const adminItems = [
  { name: 'Working', items: side.a.map((c) => ({ key: `working:${c.slug}`, label: c.title })) },
  { name: 'Writing', items: side.b.filter((c) => !isMusic(c)).map((c) => ({ key: `writing:${c.slug}`, label: c.title })) },
  { name: 'Reading', items: reading.map((b) => ({ key: `reading:${b.url}`, label: `${b.title}, ${b.author}` })) },
  { name: 'Looking', items: wall.map((w) => ({ key: `looking:${w.id}`, label: `${w.title}, ${w.artist}` })) },
  { name: 'Playing', items: side.b.filter(isMusic).map((c) => ({ key: `playing:${c.slug}`, label: c.title })) },
];
writeFileSync('build/admin.html', `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow"><title>Admin</title><link rel="stylesheet" href="/styles.css?v=${V}"><style>.admin{max-width:720px;margin:0 auto;padding:32px var(--gutter)}.admin fieldset{border:0;border-top:1px solid #000;margin:24px 0;padding:12px 0}.admin legend{font-weight:500;padding-right:12px}.admin label{display:block;padding:4px 0}.admin .row{display:flex;gap:8px;margin:8px 0}.admin .pl{display:flex;align-items:center;gap:10px;padding:4px 0}.admin .pl img{width:36px;height:36px}.admin .pl span{flex:1;min-width:0}.admin input:not([type=checkbox]):not([type=radio]){flex:1;min-width:0;width:100%;font:inherit;padding:8px;border:1px solid #000}.admin button{font:inherit;padding:8px 14px;border:1px solid #000;background:#fff;cursor:pointer}</style></head><body class="light"><main class="admin"><h1>Admin</h1><div id="signed-out"><button id="in" type="button">Sign in with Google</button></div><div id="panel" hidden><div id="sections"></div><fieldset><legend>Your playlists</legend><p>Check the ones to show on your Playlists page. Pick one for the Listening shelf. Private playlists can't show on the site.</p><input id="filter" aria-label="Filter playlists" placeholder="Filter"><div id="playlists"></div></fieldset><fieldset><legend>Listening trends passcode</legend><p>Saved here so you can open the page by signing in. Use the same passcode as the LISTENING_PASSCODE secret in GitHub.</p><input id="passcode" type="password" autocomplete="off" aria-label="Listening trends passcode"> <button id="save-code" type="button">Save passcode</button></fieldset><fieldset><legend>Who opened Listening trends</legend><ol id="views"></ol></fieldset><p><button id="save" type="button">Save</button> <button id="out" type="button">Sign out</button></p></div><p id="status" role="status"></p></main><script id="items" type="application/json">${JSON.stringify(adminItems).replace(/</g, '\\u003c')}</script><script id="mine" type="application/json">${JSON.stringify(myPlaylists.filter((p) => p.isPublic !== false)).replace(/</g, '\\u003c')}</script><script type="module" src="/admin.js?v=${V}"></script></body></html>`);
mkdirSync('build/data', { recursive: true });
// The daily Spotify snapshot and diary are kept for the next build to pick up, at a folder
// named from a secret, so they aren't sitting at a public address.
{
  const token = process.env.SPOTIFY_REFRESH_TOKEN || '';
  if (token) {
    const dir = `build/data/${createHash('sha256').update(`snapshot:${token}`).digest('hex').slice(0, 32)}`;
    mkdirSync(dir, { recursive: true });
    writeFileSync(`${dir}/diary.json`, JSON.stringify(diary));
    if (myPlaylists.length) writeFileSync('build/.spotify-backup.json', JSON.stringify({ at: trends.at || '', 'my-playlists': myPlaylists.filter((p) => p.isPublic !== false), trends, library, previews, 'playlist-tracks': sendLists, diary }));
    writeFileSync(`${dir}/spotify.json`, JSON.stringify({ at: trends.at || '', 'my-playlists': myPlaylists.filter((p) => p.isPublic !== false), trends, library, previews, 'playlist-tracks': sendLists }));
  }
}
// Listening data lives at an address only the passcode can produce. Without the passcode
// set as the LISTENING_PASSCODE secret, nothing is published and the page stays locked.
{
  const code = (process.env.LISTENING_PASSCODE || '').trim();
  if (code && history?.days) {
    const key = createHash('sha256').update(`livsteinmetz:${code}`).digest('hex').slice(0, 40);
    mkdirSync('build/l', { recursive: true });
    writeFileSync(`build/l/${key}.json`, JSON.stringify({ history: { ...history, days: { ...history.days, tops: undefined, names: undefined } }, weather: weatherHistory, world }));
    console.log('Listening data published behind the passcode');
  } else console.log('No LISTENING_PASSCODE, so the listening page stays locked');
}
mkdirSync('build/data', { recursive: true });
writeFileSync('build/data/links.json', JSON.stringify(songLinks));
writeFileSync('build/robots.txt', `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /data/\nDisallow: /l/\nSitemap: ${SITE}/sitemap.xml\n`);
writeFileSync('build/site.webmanifest', JSON.stringify({ name: 'Olivia Steinmetz', short_name: 'Olivia', start_url: '/', display: 'browser', background_color: '#ffffff', theme_color: '#8dff72', icons: [{ src: '/icon-180.png', sizes: '180x180', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }] }));
// A plain summary for AI search tools, built from the same content as the pages.
writeFileSync('build/llms.txt', `# Olivia Steinmetz\n\n> ${STATEMENT}\n\n## Work\n${work.map((w) => `- [${w.title}](${SITE}/work/${w.slug}): ${w.short}`).join('\n')}\n\n## Field notes\n${notes.map((n) => `- [${n.title}](${n.url})`).join('\n')}\n\n## More\n- [About](${SITE}/about)\n- [Double bass](${SITE}/bass)\n`);
mkdirSync('build/.well-known', { recursive: true });
writeFileSync('build/.well-known/security.txt', `Contact: https://www.linkedin.com/in/livsteinmetz/\nExpires: ${new Date(Date.now() + 300 * 864e5).toISOString()}\nPreferred-Languages: en\n`);
// A study page for the cover type and paintings, only on the preview channel.
if (process.env.PREVIEW) {
  // F is Libre Franklin, C is Archivo Condensed, S is Pinyon Script. Each line belongs to a color group.
  const FONT = { P: ['Pirata One', 400, '100%', '0', 1], F: ['Libre Franklin', 800, '100%', '-0.02em', 1], C: ['Archivo', 800, '62%', '0', 1], S: ['Pinyon Script', 400, '100%', '0', 1.45] };
  const v = (k, label, art, modes, lines, o = {}) => ({ k, label, art, modes, lines, max: 92, lh: 0.98, ...o });
  const F = (t, g = 0) => ['F', t, g], C = (t, g = 0) => ['C', t, g], Sc = (t, g = 0) => ['S', t, g];
  const FUN = [['pink', '#e64aa6'], ['green', '#8dff72'], ['lilac', '#efb4f7'], ['orange', '#ef8f35'], ['sky', '#66c4ff'], ['red', '#c9321a']];
  const fun = (art2, lines, name, skip, o) => FUN.filter(([n]) => !skip.includes(n)).map(([n, hex], i) => v(String.fromCharCode(66 + i), `${n[0].toUpperCase() + n.slice(1)} on ${name}`, art2, [`fix:${hex}`], lines, o));
  const VXP = [F('Visual'), F('Experience'), F('Platform')], SC = [C('SCALING THE'), C('VISUAL'), C('EXPERIENCE'), C('PLATFORM')], CO = { max: 120, lh: 0.92 };
  // Candidate works, including public domain works by women in the Barnes collection, cropped to a portrait detail.
  const NEW = {
    goldfish: [5780, 5173, 6044, [0, 0, 1, 1], 'Studio with Goldfish', 'Henri Matisse'],
    peaches: [6945, 6486, 4256, [0.006, 0.024, 0.955, 0.915], 'Four Peaches on a Plate', 'Paul Cézanne'],
    casket: [5119, 5844, 4756, [0, 0.136, 1, 0.772], 'Chinese Casket', 'Henri Matisse'],
    preserves: [5229, 6126, 3372, [0, 0, 1, 1], 'Plate with Fruit and Pot of Preserves', 'Paul Cézanne'],
    bluestill: [5526, 12215, 9271, [0.127, 0.181, 0.768, 0.635], 'Blue Still Life', 'Henri Matisse'],
    figs: [4721, 6086, 3472, [0, 0, 1, 1], 'Pomegranate and Figs', 'Pierre-Auguste Renoir'],
    tulips: [5147, 5945, 7294, [0.084, 0, 0.862, 0.44], 'Tulips in a Green Vase', 'Alfred Maurer'],
    vase: [5075, 4284, 5250, [0.067, 0.511, 0.861, 0.441], 'The Flowered Vase', 'Paul Cézanne'],
    asters: [5530, 4318, 5226, [0.172, 0.166, 0.59, 0.306], 'Bouquet of Flowers with China Asters', 'Henri Rousseau'],
    dejeuner: [6813, 2380, 2848, [0, 0, 1, 1], 'Déjeuner', 'May Preston'],
    fieldflowers: [7047, 4558, 5802, [0, 0, 1, 1], 'Field Flowers', 'Melanie Marc'],
    yellowrose: [6455, 4450, 5734, [0, 0, 1, 1], 'Flowers with Yellow Rose', 'Melanie Marc'],
    cassatt: [6385, 5832, 8422, [0, 0, 1, 1], 'Woman with Nude Boy at Her Left', 'Mary Cassatt'],
    acoma: [4510, 4180, 3648, [0, 0, 1, 1], 'Storage Jar', 'Acoma Mary'],
    olla: [4598, 5334, 4968, [0, 0, 1, 1], 'Olla (Water Jar)', 'Rosalia Toribio'],
    liel: [5812, 5426, 3175, [0, 0, 1, 1], 'Sampler', 'Mary Liel'],
    sundaywalk: [6274, 6850, 5917, [0, 0, 1, 1], 'The Sunday Walk', 'Edith Dimock'],
    confidantes: [7024, 8134, 5304, [0, 0, 1, 1], 'The Confidantes', 'May Preston'],
    burkholder: [4980, 4136, 3419, [0, 0, 1, 1], 'Lonesome Ridge Sampler', 'Nancy Burkholder'],
    cutout: [5168, 6586, 4806, [0, 0, 1, 1], 'New Jersey Cut-Out', 'Susan Cray'],
    eggs: [6941, 7999, 5845, [0, 0, 1, 1], 'Women with Eggs', 'Edith Dimock'],
    necklace: [5508, 6468, 3683, [0, 0, 1, 1], 'A Necklace of Boats', 'Violette de Mazia'],
  };
  for (const [k, [id, W, H, [bx, by, bw, bh], title, artist]] of Object.entries(NEW)) {
    // A 3:4 portrait slice from the middle of the chosen detail.
    let ph = bh * H, pw = ph * 0.75;
    if (pw > bw * W) { pw = bw * W; ph = pw / 0.75; }
    const cx = (bx + bw / 2) * W, cy = (by + bh / 2) * H;
    const x = Math.min(Math.max(0, cx - pw / 2), W - pw) / W, y = Math.min(Math.max(0, cy - ph / 2), H - ph) / H;
    art[`s-${k}`] = { barnes: id, w: W, h: H, title, artist, crop: [+x.toFixed(3), +y.toFixed(3), +(pw / W).toFixed(3), +(ph / H).toFixed(3)], edge: 'bottom', ink: '#ffffff', tagInk: '#ffffff' };
  }
  const WOMEN = new Set(['May Preston', 'Melanie Marc', 'Mary Cassatt', 'Acoma Mary', 'Rosalia Toribio', 'Mary Liel', 'Edith Dimock', 'Nancy Burkholder', 'Susan Cray', 'Violette de Mazia']);
  const opt = (k, key, lines, o) => { const a = art[`s-${key}`]; return v(k, `${WOMEN.has(a.artist) ? 'By a woman: ' : 'From your desktop: '}${a.title}, ${a.artist}`, `s-${key}`, ['pref'], lines, o); };
  const L = {
    vxp: VXP, focus: [F('Barnes'), F('Focus')], calder: [F('Calder'), F('Gardens')], mem: [F('Membership')], com: [F('Commerce')], dz: [F('Deep'), F('Zoom')], oc: [F('Online'), F('Collection')], tours: [F('Tours and'), F('Eye Spy')],
    ovor: [C('ONE VISITOR,'), C('ONE RECORD')], sc: SC, ocb: [F('One Codebase,'), F('Two Brands')], cl: [F('Designing and'), F('Building a'), F('Platform for'), F('Close Looking')], dp: [F('Digital Product'), F('as Institutional'), F('Practice at the'), F('Barnes Foundation')],
  };
  // Extra crops: a center point and a height, as fractions of the whole painting.
  const crop2 = (name, base, cx, cy, hf) => { const a = art[`s-${base}`], W = a.w, H = a.h; let ph = hf * H, pw = ph * 0.75; if (pw > W) { pw = W; ph = pw / 0.75; } const x = Math.min(Math.max(0, cx * W - pw / 2), W - pw) / W, y = Math.min(Math.max(0, cy * H - ph / 2), H - ph) / H; art[`s-${name}`] = { ...a, crop: [+x.toFixed(3), +y.toFixed(3), +(pw / W).toFixed(3), +(ph / H).toFixed(3)] }; };
  crop2('tulips2', 'tulips', 0.5, 0.75, 0.55); crop2('walk2', 'sundaywalk', 0.25, 0.5, 1); crop2('walk3', 'sundaywalk', 0.75, 0.5, 1);
  crop2('dej2', 'dejeuner', 0.5, 0.35, 0.6); crop2('dej3', 'dejeuner', 0.5, 0.7, 0.6); crop2('goldfish2', 'goldfish', 0.3, 0.6, 0.6);
  crop2('figs2', 'figs', 0.75, 0.5, 1); crop2('cassatt2', 'cassatt', 0.5, 0.35, 0.6); crop2('conf2', 'confidantes', 0.3, 0.5, 1); crop2('conf3', 'confidantes', 0.7, 0.5, 1);
  crop2('peaches2', 'peaches', 0.7, 0.5, 1); crop2('eggs2', 'eggs', 0.3, 0.5, 1);
  const pref = (k, key, lines, o, note = '') => { const a = art[`s-${key}`]; return v(k, `${WOMEN.has(a.artist) ? 'By a woman: ' : 'From your desktop: '}${a.title}, ${a.artist}${note}`, `s-${key}`, ['pref'], lines, o); };
  const ks = 'ABCDEFGHIJKLMN';
  const tours = [['goldfish'], ['goldfish2', ', another crop'], ['peaches2'], ['figs2'], ['tulips2', ', another crop'], ['walk2', ', left side'], ['walk3', ', right side'], ['cassatt'], ['eggs2']];
  const ovor = [['cassatt2', ', close crop'], ['conf2', ', left side'], ['conf3', ', right side'], ['dej2', ', top'], ['dej3', ', bottom'], ['figs'], ['eggs'], ['peaches'], ['fieldflowers']];
  const fin = (slug, title, label, key, hex, lines, o) => [slug, title, [v('A', label, key, [`fix:${hex}`], lines, o)]];
  const pick = (slug, title, key, lines) => [slug, title, [v('A', 'Franklin in the color that reads best', key, ['pref'], lines), v('B', 'Franklin in white or black', key, ['mono'], lines)]];
  const SCF = [F('Scaling the'), F('Visual'), F('Experience'), F('Platform')];
  const P = (t, g = 0) => ['P', t, g];
  // Each working card: its current painting, then the same in blackletter, then two unused paintings. Type and frame share one color.
  const W = [
    ['visual-experience-platform', 'Visual Experience Platform', 'postman', ['Visual', 'Experience', 'Platform'], ['joy', 's-cassatt']],
    ['focus', 'Barnes Focus', 'models', ['Barnes', 'Focus'], ['s-peaches', 's-fieldflowers']],
    ['calder-gardens', 'Calder Gardens', null, ['Calder', 'Gardens'], ['s-asters', 's-yellowrose']],
    ['membership', 'Membership', 's-casket', ['Membership'], ['bouquet', 's-conf2']],
    ['commerce', 'Commerce', 'cards', ['Commerce'], ['s-preserves', 's-acoma']],
    ['kiosks', 'Kiosks', 's-tulips2', ['Kiosks'], ['s-eggs', 's-dej2']],
    ['deep-zoom', 'Deep Zoom', 'jungle', ['Deep', 'Zoom'], ['s-bluestill', 's-olla']],
    ['online-collection', 'Online Collection', 'bathers', ['Online', 'Collection'], ['s-liel', 'gourds']],
    ['tours', 'Tours and Eye Spy', 's-goldfish2', ['Tours and', 'Eye Spy'], ['polkadot', 's-burkholder']],
    ['one-visitor-one-record', 'One Visitor, One Record', 's-figs', ['One Visitor,', 'One Record'], ['riffian', 's-cutout']],
  ];
  // Works Olivia flagged in the collection. Rights and size come from the Barnes API at build; anything not public domain is left out.
  const FAV = [5809, 5108, 4845, 5221, 5233, 5793, 5451];
  const favKeys = [];
  for (const id of FAV) {
    try {
      const body = { from: 0, size: 1, _source: ['id', 'title', 'people', 'objRightsTypeId'], query: { bool: { filter: [{ term: { id } }] } } };
      const hit = (await (await fetch('https://collection.barnesfoundation.org/api/search', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ body }) })).json()).hits.hits[0]._source;
      if (!['4', '7', '8', '10'].includes(String(hit.objRightsTypeId))) { console.log('study skip, not public domain', id, hit.title); continue; }
      const info = await (await fetch(`https://d2r83x5xt28klo.cloudfront.net/tiles/${id}/info.json`)).json();
      const W2 = info.width, H2 = info.height; let ph = H2, pw = ph * 0.75; if (pw > W2) { pw = W2; ph = pw / 0.75; }
      art[`f-${id}`] = { barnes: id, w: W2, h: H2, title: hit.title, artist: hit.people, crop: [+(((W2 - pw) / 2) / W2).toFixed(3), +(((H2 - ph) / 2) / H2).toFixed(3), +(pw / W2).toFixed(3), +(ph / H2).toFixed(3)], edge: 'bottom', ink: '#ffffff', tagInk: '#ffffff' };
      favKeys.push(`f-${id}`);
      console.log('study fav', id, hit.title, '|', hit.people, W2, H2);
    } catch (e) {
      const K = { 5809: [4644, 6348, 'Temptation of Saint Anthony', 'Hieronymus Bosch'], 5108: [5960, 9381, 'Portrait of the Red-Headed Woman (Portrait de la femme rousse)', 'Amedeo Modigliani'], 4845: [4894, 6158, 'Three Dancers with Hair in Braids (Trois danseuses les cheveux en tresses)', 'Edgar Degas'], 5221: [3388, 2720, 'Woman with White Stockings (La Femme aux bas blancs)', 'Gustave Courbet'], 5233: [4221, 5468, "Head of Baby (Tête d'enfant)", 'Gustave Courbet'], 5793: [5741, 4799, 'Domino Players (Les Joueuses de dominos)', 'Henri Matisse'], 5451: [5650, 4751, 'Young Woman before an Aquarium (Jeune fille devant un aquarium)', 'Henri Matisse'] }[id];
      if (!K) { console.log('study fav lookup failed', id, e.message); continue; }
      const [W2, H2, title, artist] = K; let ph = H2, pw = ph * 0.75; if (pw > W2) { pw = W2; ph = pw / 0.75; }
      art[`f-${id}`] = { barnes: id, w: W2, h: H2, title, artist, crop: [+(((W2 - pw) / 2) / W2).toFixed(3), +(((H2 - ph) / 2) / H2).toFixed(3), +(pw / W2).toFixed(3), +(ph / H2).toFixed(3)], edge: 'bottom', ink: '#ffffff', tagInk: '#ffffff' };
      favKeys.push(`f-${id}`);
    }
  }
  const HUES = [['Sky', '#66c4ff'], ['Lilac', '#efb4f7'], ['Pink', '#e64aa6'], ['Orange', '#ef8f35'], ['Red', '#c9321a'], ['Green', '#8dff72'], ['Yellow', '#fff27a']];
  const TYPES = [['Franklin', (ls) => ls.map((t) => F(t)), undefined], ['Blackletter', (ls) => ls.map((t) => P(t)), { max: 110, lh: 0.8 }], ['Condensed', (ls) => ls.map((t) => C(t.toUpperCase())), { max: 120, lh: 0.92 }]];
  const CO_FLAT = { flat: '#000000', max: 120, lh: 0.92 };
  const FAVFOR = { 'visual-experience-platform': ['f-5793'], focus: ['f-5451'], 'online-collection': ['f-4845'], 'one-visitor-one-record': ['f-5108'], 'deep-zoom': ['f-5809'], membership: ['f-5233'], tours: ['f-5221'] };
  const nm = (key) => (key ? `${art[key].title}, ${art[key].artist}` : 'a flat color');
  // Round for the first two covers on the shelf: saturated type on unused paintings, no pastels.
  const POOL = ['joy', 'riffian', 'gourds', 's-bluestill', 'bouquet', 'f-5793', 'f-5451', 'polkadot'].filter((k) => art[k]);
  const NTH = ['boldest color', 'next color', 'third color'];
  const bold = (lines) => POOL.flatMap((k) => TYPES.flatMap(([tn, mk, o]) => NTH.map((n, i) => ({ ...v('A', `${tn} on ${nm(k)}, ${n}`, k, [`bold:${i + 1}`], mk(lines), o), places: ['tl', 'tr', 'ml', 'cc', 'bl', 'br'] }))));
  const letter = (x, i) => ({ ...x, k: i < 26 ? 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[i] : `${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.floor(i / 26) - 1]}${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[i % 26]}` });
  // Every other cover on the working and writing shelves, as it is now, in each spot the type could sit.
  const PLACES = [['tl', 'Top left'], ['tr', 'Top right'], ['ml', 'Middle left'], ['cc', 'Centered'], ['bl', 'Bottom left'], ['br', 'Bottom right']];
  const FAMK = { 'Libre Franklin': [F, {}], 'Pirata One': [P, { max: 110, lh: 0.8 }], Archivo: [C, { max: 120, lh: 0.92 }] };
  const asNow = (slug, title, key, flat) => { const t = type[slug]; const [mk, o] = FAMK[t.t[0].font]; return [slug, title, PLACES.map(([pk, pn], i) => ({ ...v('A', `${pn}${flat ? '' : `, on ${nm(key)}`}`, key, [`fix:${t.fill}`], t.t.map((x) => mk(x.text)), { ...o, ...(flat ? { flat } : {}) }), places: [pk] })).map(letter)]; };
  // Close crops of the Cézanne detail, cut ahead of time like the book covers.
  const PAINT = { c: ['The Eternal Feminine', 'Paul Cézanne'], m: ['The Magdalen Reading', 'Rogier van der Weyden'], t: ['Landscape with the Flight into Egypt', 'David Teniers the Elder'] };
  const ZSQ = ['c-nude', 'c-tent', 'c-red', 'c-robe', 'c-crowd', 'c-horns', 'c-painter', 'c-mitre', 'm-book', 'm-face', 'm-robe', 'm-window', 'm-brocade', 'm-cabinet', 't-bass', 't-band', 't-putti', 't-river', 't-cliffs', 't-sky'];
  const ZW = ['c-nude', 'c-tent', 'c-top', 'c-roof', 'c-painter', 'c-musicians', 'c-crowd', 'm-face', 'm-book', 'm-upper', 'm-window', 'm-robe', 't-band', 't-bass', 't-putti', 't-vista', 't-sky'];
  for (const k of ZSQ) art[`zq-${k}`] = { image: `/media/z/sq-${k}.jpg`, title: PAINT[k[0]][0], artist: PAINT[k[0]][1], crop: [0, 0, 1, 1], w: 1, h: 1 };
  for (const k of ZW) art[`zw-${k}`] = { image: `/media/z/w-${k}.jpg`, title: PAINT[k[0]][0], artist: PAINT[k[0]][1], crop: [0, 0, 1, 1], w: 1, h: 1 };
  const PN = { c: 'Cézanne', m: 'Magdalen', t: 'Teniers' };
  const ZPART = { nude: 'the feminine', tent: 'tent and the feminine', red: 'figure in red', robe: 'red robe', crowd: 'crowd', horns: 'horn players', painter: 'painter at the easel', mitre: 'mitre and crook', top: 'whole scene', roof: 'tent roof and beam', musicians: 'musicians', book: 'book and hands', face: 'face and veil', window: 'window', brocade: 'gold brocade', cabinet: 'carved cabinet', upper: 'upper half', bass: 'bass and Madonna', band: 'angel band', putti: 'putti', river: 'river valley', cliffs: 'cliffs', sky: 'sky', vista: 'valley vista' };
  const ZNAME = new Proxy({}, { get: (_, k) => `${PN[k[0]]}, ${ZPART[k.slice(2)]}` });
  const NTH2 = ['boldest color', 'next color'];
  const SMALL = [['Franklin', (ls) => ls.map((t) => F(t)), { max: 160 }], ['Blackletter', (ls) => ls.map((t) => P(t)), { max: 170, lh: 0.8 }], ['Condensed', (ls) => ls.map((t) => C(t.toUpperCase())), { max: 190, lh: 0.92 }]];
  const OGT = [['Franklin', (ls) => ls.map((t) => F(t)), { max: 50 }], ['Blackletter', (ls) => ls.map((t) => P(t)), { max: 58, lh: 0.8 }], ['Condensed', (ls) => ls.map((t) => C(t.toUpperCase())), { max: 60, lh: 0.92 }]];
  const ALL6 = ['tl', 'tr', 'ml', 'cc', 'bl', 'br'];
  const ROWS = [
    ['favicon', 'Favicon', ZSQ.flatMap((z) => SMALL.filter(([tn]) => tn !== 'Blackletter').flatMap(([tn, mk, o]) => NTH2.slice(0, 1).map((n, i) => ({ ...v('A', `${tn}, ${ZNAME[z]}, ${n}`, `zq-${z}`, [`bold:${i + 1}`], mk(['OS']), o), sq: true, places: ['cc', 'bl', 'tl'] })))).map(letter), true],
    ['social', 'Social preview', ZW.flatMap((z) => OGT.flatMap(([tn, mk, o]) => NTH2.slice(0, 1).map((n, i) => ({ ...v('A', `${tn}, ${ZNAME[z]}, ${n}`, `zw-${z}`, [`bold:${i + 1}`], mk(['Olivia', 'Steinmetz']), o), wide: true, places: ALL6 })))).map(letter), true],
  ];
  const workMat = Object.fromEntries(work.map((w) => [w.slug, w.mat]));
  // Square crops for the Listening cards: the middle of each 3 by 4 crop.
  const sqKey = (k) => { const a = art[k], [x, y, w, h] = a.crop.map(Number), side = (w * a.w) / a.h; art[`q-${k}`] = { ...a, crop: [x, +(y + (h - side) / 2).toFixed(3), w, +side.toFixed(3)] }; return `q-${k}`; };
  // Wide crops for the social preview: a 1200 by 630 band centered on each painting's cover crop.
  const wideKey = (k) => { const a = art[k], [x, y, w, h] = a.crop.map(Number), R = 1200 / 630; const pw = Math.min(a.w, a.h * R), ph = pw / R; const cx = (x + w / 2) * a.w, cy = (y + h / 2) * a.h; const x0 = Math.max(0, Math.min(a.w - pw, cx - pw / 2)), y0 = Math.max(0, Math.min(a.h - ph, cy - ph / 2)); art[`w-${k}`] = { ...a, crop: [+(x0 / a.w).toFixed(3), +(y0 / a.h).toFixed(3), +(pw / a.w).toFixed(3), +(ph / a.h).toFixed(3)] }; return `w-${k}`; };
  const cv = (slug, x) => {
    if (x.fav) return `<button class="pick" type="button" data-card="${slug}" data-opt="${x.k}" aria-pressed="false"><span class="mat fav" style="--mat:#ffffff"><span class="favs">${[96, 32, 16].map((n) => `<svg width="${n}" height="${n}" viewBox="0 0 64 64" aria-hidden="true">${x.fav}</svg>`).join('')}</span></span><span class="plabel">${x.k}. ${esc(x.label)}</span></button>`;
    if (x.sq) x = { ...x, art: sqKey(x.art) };
    if (x.wide) x = { ...x, art: wideKey(x.art) };
    const vh = x.wide ? 157.5 : x.sq ? 300 : 400;
    const a = x.art && art[x.art];
    const texts = x.lines.map(([f, t, g]) => { const [fam, wt, st, ls, sc] = FONT[f]; return `<text class="h" data-g="${g}" data-s="${sc}" font-family="${fam}" font-weight="${wt}" font-stretch="${st}" letter-spacing="${ls}">${esc(t)}</text>`; }).join('');
    return `<button class="pick" type="button" data-card="${slug}" data-opt="${x.k}" aria-pressed="false"><span class="mat" style="--mat:${workMat[slug] || '#c8d6ec'}"><span class="cover ${a ? 'has-art' : 'flat'}" style="--flat:${x.flat || '#f6d44f'}${x.sq ? ';aspect-ratio:1' : x.wide ? ';aspect-ratio:1200/630' : ''}" data-id="${slug}:${x.k}" data-modes="${x.modes.join(',')}" data-places="${(x.places || ['tl', 'bl']).join(',')}" data-mat="${workMat[slug] || '#c8d6ec'}">${a ? cropEl(x.art, '') : ''}<span class="drawn"><svg viewBox="0 0 300 ${vh}" data-h="${vh}" fill="#ffffff" data-max="${x.max}" data-lh="${x.lh}" aria-hidden="true">${texts}</svg></span></span></span><span class="plabel">${x.k}. ${esc(x.label)}</span><span class="score"></span></button>`;
  };
  const F2 = 'https://fonts.googleapis.com/css2?family=Libre+Franklin:wght@800&family=Archivo:wdth,wght@62..100,800&family=Pinyon+Script&family=Pirata+One&display=swap';
  const body = `<div class="page study"><h1>Favicon and social preview, three paintings</h1><p>Crops from the paintings already on my Listening, Reading, and Double Bass cards, all at full resolution: Cézanne’s Eternal Feminine, Rogier van der Weyden’s Magdalen Reading, and Teniers’s Flight into Egypt with its angel band and bass. The favicon is OS in Franklin or condensed, and the social preview is my name in Franklin, blackletter, or condensed, each in its boldest saturated color. Anything under 3 to 1 or turning pastel is hidden.</p>${ROWS.map(([slug, title, vs, solo]) => `<section class="srow${solo ? ' noshelf' : ''}${slug === 'social' ? ' wide' : ''}"><h2>${esc(title)}</h2><div class="opts">${vs.map((x) => cv(slug, x)).join('')}</div></section>`).join('')}<div class="pickbar"><div class="shelfprev" aria-label="Your shelf, in site order"></div><div class="pickrow"><p id="picks">No picks yet.</p><button id="copy" type="button">Copy my picks</button></div></div></div>
<link rel="stylesheet" href="${F2.replace(/&/g, '&amp;')}">
<style>.study h1{margin-bottom:.3em}.study>p{max-width:62ch}.srow{margin:2.5rem 0}.srow h2{font-size:1.1rem;margin:0 0 .8rem}.opts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:20px}
@media (max-width:700px){.opts{grid-auto-flow:column;grid-template-columns:none;grid-auto-columns:78%;overflow-x:auto;scroll-snap-type:x mandatory}.pick{scroll-snap-align:start}}
.pick{display:block;text-align:left;border:0;background:none;padding:6px;font:inherit;cursor:pointer;border-radius:2px;outline-offset:2px}.pick[aria-pressed=true]{outline:4px solid #16246e}.pick[hidden]{display:none}.pick .mat{display:block}.pick .cover{display:block}.plabel{display:block;margin-top:.5rem;font-size:.9rem}.score{display:block;font-size:.8rem;color:#555}
.shelfprev{display:flex;gap:10px;overflow-x:auto;padding:4px 0 8px}.shelfprev .mat{flex:0 0 84px;padding:6px}.shelfprev .gap{flex:0 0 84px;aspect-ratio:3/4.4;border:2px dashed #c8d6ec;display:flex;align-items:center;justify-content:center;font-size:.6rem;line-height:1.2;color:#555;text-align:center;padding:4px}.pickrow{display:flex;gap:1rem;align-items:center;justify-content:space-between}@media (max-width:700px){.shelfprev .mat,.shelfprev .gap{flex-basis:60px}}.srow.wide .opts{grid-template-columns:repeat(2,minmax(0,1fr))}@media (max-width:700px){.srow.wide .opts{grid-auto-columns:92%}}.fav{padding:18px}.favs{display:flex;align-items:flex-end;gap:14px}.favs svg{display:block;border-radius:2px;box-shadow:0 0 0 1px #0002}.pickbar{position:sticky;bottom:0;background:#fff;border-top:2px solid #16246e;padding:.5rem 0 .7rem;z-index:10}.pickbar p{margin:0;font-size:.9rem}#copy{font:inherit;border:2px solid #16246e;background:#fff;color:#16246e;padding:.4rem .8rem;cursor:pointer}</style>
<script src="/study.js?v=${V}" defer></script>`;
  writeFileSync('build/study.html', shell({ path: '/study', title: 'Cover study', description: 'Cover study', body }).replace('<head>', '<head><meta name="robots" content="noindex">'));
}
console.log(`Built ${Object.keys(pages).length} pages`);
