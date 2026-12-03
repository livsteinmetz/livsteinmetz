// Puts an earlier version of the site at /v2/, beside this one, so the die in the masthead can roll between them.
// Pages and their scripts are copied and their links pointed at /v2/; paintings, media and manifests stay shared.
import { readFileSync, writeFileSync, cpSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
const from = process.argv[2], to = 'build/v2';
const SHARED = ['tiles', 'media', 'iiif', 'wall', 'data'];
mkdirSync(to, { recursive: true });
const walk = (dir) => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const CHIP = `<div class="v2-chip" style="position:fixed;right:16px;bottom:16px;z-index:99;display:flex;align-items:center;gap:10px;background:#1c1c1c;color:#f4f1ea;font:600 14px/1.2 system-ui,sans-serif;padding:8px 14px 8px 8px;border-radius:999px;box-shadow:0 4px 18px rgba(0,0,0,.25)"><button type="button" id="roll-back" aria-label="Roll again for this version of the site" style="all:unset;cursor:pointer;width:36px;height:36px;border-radius:8px;background:#f4f1ea;display:grid;place-items:center"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="4" fill="none" stroke="#1c1c1c" stroke-width="1.8"/><circle cx="8" cy="8" r="1.6" fill="#1c1c1c"/><circle cx="16" cy="16" r="1.6" fill="#1c1c1c"/><circle cx="12" cy="12" r="1.6" fill="#1c1c1c"/></svg></button><span>You rolled v2, the light version. Roll again.</span></div><script>document.getElementById('roll-back').addEventListener('click',()=>{const n=Math.random()<.5?'v3':'v4';try{localStorage.setItem('version',n)}catch(e){}const b=document.getElementById('roll-back');b.animate([{transform:'rotate(0)'},{transform:'rotate(720deg)'}],{duration:matchMedia('(prefers-reduced-motion: reduce)').matches?0:700,easing:'cubic-bezier(.2,.8,.2,1)'}).finished.then(()=>{location.href=n==='v4'?'/v4/':(location.pathname.replace(/^\\/v2/,'')||'/')})})</script>`;
for (const f of walk(from)) {
  const rel = f.slice(from.length + 1), top = rel.split('/')[0];
  if (SHARED.includes(top)) continue;
  const out = join(to, rel);
  mkdirSync(join(out, '..'), { recursive: true });
  if (f.endsWith('.html')) {
    let h = readFileSync(f, 'utf8').replace(/((?:href|src|action)=")\/(?!\/)(?!(?:tiles|media|iiif|wall|data)\/)/g, '$1/v2/');
    h = h.replace('<head>', '<head><meta name="robots" content="noindex">').replace('</body>', `${CHIP}</body>`);
    writeFileSync(out, h);
  } else cpSync(f, out);
}
console.log('v2 copied to /v2/');
