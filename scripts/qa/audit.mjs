// Every page in every look, on desktop and phone: errors, broken images, sideways scroll, text off the edge,
// the phone menu, and the die. Writes shots/audit/*.jpg and shots/audit/report.txt.
import { chromium } from 'playwright';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const T = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp4': 'video/mp4' };
http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index'; let f = 'build' + p; if (!path.extname(f)) f += '.html'; if (!fs.existsSync(f) && fs.existsSync(f.replace(/\.html$/, '/index.html'))) f = f.replace(/\.html$/, '/index.html'); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(4178);
const B = 'http://localhost:4178';
const pages = [];
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (f.endsWith('.html')) pages.push('/' + path.relative('build', f).replace(/\.html$/, '').replace(/^index$/, '')); });
walk('build');
// One playlist room and one send page are enough; they share a template.
const room = pages.find((p) => /^\/listening\/[^/]+$/.test(p) && p !== '/listening/trends'), send = pages.find((p) => p.startsWith('/listening/send/'));
const list = pages.filter((p) => !/^\/listening\/(send\/)?[^/]+$/.test(p) || p === '/listening/trends' || p === room || p === send).filter((p) => !['/admin', '/study'].includes(p)).sort();
fs.mkdirSync('shots/audit', { recursive: true });
const out = []; const log = (s) => { out.push(s); console.log(s); };
log(`pages: ${list.join(' ')}`);
const b = await chromium.launch();
for (const theme of ['', 'paper', 'wall']) for (const mode of ['light', 'dark']) for (const hc of [false, true]) for (const [vn, vp] of [['d', { width: 1440, height: 900 }], ['m', { width: 390, height: 844 }]]) {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1 });
  await ctx.addInitScript(([t, m, h]) => { try { if (t) localStorage.setItem('theme', t); else localStorage.removeItem('theme'); localStorage.setItem('mode', m); localStorage.setItem('display', JSON.stringify({ motion: true, contrast: h })); sessionStorage.setItem('named', '1'); } catch (e) {} }, [theme, mode, hc]);
  for (const u of list) {
    const g = await ctx.newPage(); const errs = [];
    g.on('pageerror', (e) => errs.push('js: ' + e.message.slice(0, 160)));
    g.on('console', (m) => { if (m.type() === 'error' && !/net::ERR|Failed to load resource|googletagmanager|gtag/i.test(m.text())) errs.push('console: ' + m.text().slice(0, 160)); });
    g.on('response', (r) => { if (r.url().startsWith(B) && r.status() >= 400) errs.push(`${r.status()} ${r.url().replace(B, '')}`); });
    await g.goto(B + u, { waitUntil: 'networkidle', timeout: 30000 }).catch((e) => errs.push('nav: ' + e.message.slice(0, 80)));
    await g.waitForTimeout(700);
    // Scroll through so lazy art and rise-ins settle.
    const h = await g.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < Math.min(h, 14000); y += 700) { await g.evaluate((y) => scrollTo(0, y), y); await g.waitForTimeout(120); }
    await g.evaluate(() => scrollTo(0, 0)); await g.waitForTimeout(500);
    const issues = await g.evaluate(() => {
      const r = [], W = innerWidth, root = document.documentElement;
      if (root.scrollWidth > W + 1) r.push(`sideways scroll ${root.scrollWidth}px`);
      const broke = [...document.querySelectorAll('img')].filter((i) => i.complete && i.naturalWidth === 0 && getComputedStyle(i).display !== 'none' && i.getAttribute('src'));
      if (broke.length) r.push(`${broke.length} broken images, e.g. ${broke[0].getAttribute('src').slice(0, 70)}`);
      // Visible text that runs past the right edge of the page (not inside a shelf that scrolls).
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT); let n, off = 0, ex = '';
      while ((n = walker.nextNode())) {
        if (n.closest('.shelf, .scroll, .cloud, svg, canvas, .lookbox, .bigname, .bigword, [hidden], dialog, .site-menu, .segments, #field, .die-toast')) continue;
        if (!n.childNodes.length || ![...n.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())) continue;
        const b = n.getBoundingClientRect(), s = getComputedStyle(n);
        if (b.width && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0 && b.right > W + 2) { off++; ex = ex || `${n.tagName.toLowerCase()}.${[...n.classList].join('.')} "${n.textContent.trim().slice(0, 30)}"`; }
      }
      if (off) r.push(`${off} text past the edge, e.g. ${ex}`);
      // The masthead name and buttons should not overlap each other.
      const m = [...document.querySelectorAll('.masthead .mark, .masthead nav a, .masthead .tog, .site-menu-btn')].filter((e) => e.offsetParent && getComputedStyle(e).opacity !== '0').map((e) => [e, e.getBoundingClientRect()]);
      for (let i = 0; i < m.length; i++) for (let j = i + 1; j < m.length; j++) { const a = m[i][1], c = m[j][1]; if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) r.push(`masthead overlap: ${m[i][0].textContent.trim() || m[i][0].className} / ${m[j][0].textContent.trim() || m[j][0].className}`); }
      // Text color too close to its background.
      const lum = (c) => { const v = c.match(/[\d.]+/g)?.slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return v ? 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2] : null; };
      const bgOf = (e) => { while (e) { const c = getComputedStyle(e).backgroundColor; if (c && !/rgba\(.*,\s*0\)$/.test(c) && c !== 'transparent') return c; e = e.parentElement; } return 'rgb(255,255,255)'; };
      let low = 0, lowEx = '';
      document.querySelectorAll('main p, main h1, main h2, main a, main li, main dd, .masthead a, .credit a, .credit p').forEach((e) => {
        if (!e.offsetParent || e.closest('.cover, .still, .crop, .jt, .hang, .cc, [hidden]')) return;
        const s = getComputedStyle(e); if (+s.opacity < 0.5) return;
        const a = lum(s.color), c = lum(bgOf(e)); if (a == null || c == null) return;
        const ratio = (Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05);
        if (ratio < 3) { low++; lowEx = lowEx || `${e.tagName.toLowerCase()} "${e.textContent.trim().slice(0, 24)}" ${ratio.toFixed(1)}:1`; }
      });
      if (low) r.push(`${low} low-contrast text, e.g. ${lowEx}`);
      return r;
    });
    const look = `${theme || 'glow'}-${mode}${hc ? '-hc' : ''}`;
    const name = `${look}-${vn}-${(u.replace(/\//g, '_') || '_home').replace(/^_/, '') || 'home'}`;
    await g.screenshot({ path: `shots/audit/${name}.jpg`, type: 'jpeg', quality: 60 });
    if (!hc) await g.screenshot({ path: `shots/audit/${name}-full.jpg`, type: 'jpeg', quality: 45, fullPage: true }).catch(() => {});
    // On phones, open the menu once per page and make sure it covers the page.
    if (vn === 'm' && (await g.$('#site-menu-btn')) && (await g.isVisible('#site-menu-btn'))) {
      await g.click('#site-menu-btn').catch((e) => issues.push('menu: ' + e.message.slice(0, 60)));
      await g.waitForTimeout(600);
      const ok = await g.evaluate(() => { const m = document.getElementById('site-menu'); const r = m.getBoundingClientRect(); return !m.hidden && getComputedStyle(m).position === 'fixed' && r.height >= innerHeight - 2; });
      if (!ok) issues.push('menu does not cover the page');
      if (u === '/') await g.screenshot({ path: `shots/audit/${name}-menu.jpg`, type: 'jpeg', quality: 60 });
    }
    log(`${issues.length || errs.length ? 'CHECK' : 'ok   '} ${look} ${vn} ${u || '/'} ${[...issues, ...[...new Set(errs)]].join(' | ')}`);
    await g.close();
  }
  await ctx.close();
}
// The die, from each look, should land on another one and leave no die or overlay behind.
{
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } }); const g = await ctx.newPage(); const errs = [];
  g.on('pageerror', (e) => errs.push(e.message));
  await g.goto(B + '/', { waitUntil: 'networkidle' });
  for (let i = 0; i < 4; i++) {
    const before = await g.evaluate(() => document.documentElement.className);
    await g.click('#roll'); await g.waitForTimeout(1800); await g.waitForFunction(() => !document.documentElement.classList.contains('vt-die') && !document.querySelector('.die-throw'), null, { timeout: 6000 }).catch(() => {});
    const after = await g.evaluate(() => ({ cls: document.documentElement.className, die: !!document.querySelector('.die-throw'), vt: document.documentElement.classList.contains('vt-die') }));
    log(`die ${before.match(/\bt-(paper|wall)\b/)?.[0] || 'dark'} -> ${after.cls.match(/\bt-(paper|wall)\b/)?.[0] || 'dark'} ${after.die || after.vt ? 'LEFT SOMETHING BEHIND' : 'clean'}`);
  }
  if (errs.length) log('die errors: ' + errs.join(' | '));
  await g.screenshot({ path: 'shots/audit/die-after.jpg', type: 'jpeg', quality: 60 });
  await ctx.close();
}
fs.writeFileSync('shots/audit/report.txt', out.join('\n'));
await b.close(); process.exit(0);
