// Builds a crop of a painting out of static IIIF tiles, the way the VXP does.
// The Barnes tile set is pre-rendered at scale factors 1, 2, and 4 in 256px tiles.
export const TILE = 256;
export const BASE = 'https://d2r83x5xt28klo.cloudfront.net/tiles/';

// Barnes works come from the Barnes tile server; a few others are tiled into /tiles on this site.
export const tileBase = (id) => (String(id).startsWith('/') ? `${id}/` : `${BASE}${id}/`);

export function tiles({ id, w, h, crop }, sf) {
  const [cx, cy, cw, ch] = crop;
  const left = cx * w, top = cy * h, rw = cw * w, rh = ch * h;
  const step = TILE * sf;
  const out = [];
  for (let y = Math.floor(top / step) * step; y < top + rh && y < h; y += step) {
    for (let x = Math.floor(left / step) * step; x < left + rw && x < w; x += step) {
      const tw = Math.min(step, w - x), th = Math.min(step, h - y);
      out.push({
        url: `${tileBase(id)}${x},${y},${tw},${th}/${Math.ceil(tw / sf)},/0/color.jpg`,
        left: ((x - left) / rw) * 100, top: ((y - top) / rh) * 100,
        width: (tw / rw) * 100, height: (th / rh) * 100,
      });
    }
  }
  return out;
}

export const scaleFor = (regionW, boxW) => {
  const want = regionW / boxW;
  return want >= 4 ? 4 : want >= 2 ? 2 : 1;
};

function paint(el) {
  const crop = el.dataset.crop.split(',').map(Number);
  const a = { id: el.dataset.barnes, w: +el.dataset.w, h: +el.dataset.h, crop };
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const sf = scaleFor(crop[2] * a.w, el.clientWidth * dpr);
  for (const t of tiles(a, sf)) {
    const i = new Image();
    i.alt = ''; i.decoding = 'async'; i.src = t.url;
    i.style.cssText = `left:${t.left}%;top:${t.top}%;width:${t.width + 0.08}%;height:${t.height + 0.08}%`;
    el.append(i);
  }
}

if (typeof document !== 'undefined') {
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { io.unobserve(e.target); paint(e.target); }
  }), { rootMargin: '300px' });
  document.querySelectorAll('.crop[data-barnes]').forEach((c) => io.observe(c));

  // Jacket titles shrink until they fit their cover, the way a cover designer would set them.
  const fit = (root = document) => root.querySelectorAll('.jt').forEach((t) => {
    const box = t.parentElement.closest('.cover, .still');
    if (!box || !box.clientWidth) return;
    t.style.fontSize = '';
    let f = parseFloat(getComputedStyle(t).fontSize);
    while ((t.scrollWidth > t.clientWidth + 1 || t.offsetHeight > box.clientHeight * 0.46) && f > 11) { f -= 1; t.style.fontSize = `${f}px`; }
  });
  // Each title gets one flat color, measured from the pixels under it. A copy of the image is drawn small,
  // and the boldest candidate that keeps 3 to 1 against the darkest tenth of those pixels wins. If the
  // image can't be read, the color checked at build time stays, and a playlist title moves below its art.
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const lum = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  const hsl = ([r, g, b]) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; if (mx === mn) return [0, 0, l]; const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h / 6, s, l]; };
  const rgb = ([h, s, l]) => { const f = (n) => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return [f(0), f(8), f(4)]; };
  const BOLD = [[255, 95, 179], [242, 234, 60], [80, 240, 110], [255, 140, 60], [150, 225, 255], [201, 242, 75], [255, 255, 255], [22, 22, 26]];
  const load = (src) => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = no; i.src = src; });
  const W = 48, H = 64;
  async function draw(box) {
    const c = document.createElement('canvas'), r = box.getBoundingClientRect();
    c.width = W; c.height = Math.max(8, Math.round(W * r.height / r.width));
    const x = c.getContext('2d', { willReadFrequently: true });
    const crop = box.querySelector('.crop[data-barnes]');
    if (crop) {
      const cr = crop.dataset.crop.split(',').map(Number);
      const ts = tiles({ id: crop.dataset.barnes, w: +crop.dataset.w, h: +crop.dataset.h, crop: cr }, 4);
      const imgs = await Promise.all(ts.map((t) => load(t.url)));
      imgs.forEach((im, i) => { const t = ts[i]; x.drawImage(im, (t.left / 100) * c.width, (t.top / 100) * c.height, (t.width / 100) * c.width + 0.5, (t.height / 100) * c.height + 0.5); });
    } else {
      const src = box.querySelector('img')?.currentSrc || box.querySelector('img')?.src;
      if (!src) throw new Error('no image');
      const im = await load(src), s = Math.max(c.width / im.naturalWidth, c.height / im.naturalHeight);
      x.drawImage(im, (c.width - im.naturalWidth * s) / 2, (c.height - im.naturalHeight * s) / 2, im.naturalWidth * s, im.naturalHeight * s);
    }
    const d = x.getImageData(0, 0, c.width, c.height).data;
    return { c, d, r };
  }
  const region = ({ c, d, r }, el) => {
    const e = el.getBoundingClientRect(), out = [];
    const x0 = Math.max(0, Math.floor((e.left - r.left) / r.width * c.width)), x1 = Math.min(c.width, Math.ceil((e.right - r.left) / r.width * c.width));
    const y0 = Math.max(0, Math.floor((e.top - r.top) / r.height * c.height)), y1 = Math.min(c.height, Math.ceil((e.bottom - r.top) / r.height * c.height));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const k = (y * c.width + x) * 4; out.push([d[k], d[k + 1], d[k + 2]]); }
    return out;
  };
  const measured = new WeakSet();
  async function inkOne(t) {
    const box = t.parentElement.closest('.cover, .still');
    if (!box || measured.has(t) || !box.clientWidth) return;
    measured.add(t);
    try {
      const pic = await draw(box), all = region(pic, box), under = region(pic, t).map(lum).sort((a, b) => a - b);
      if (!under.length) throw new Error('empty');
      const own = all.map((c) => [c, hsl(c)]).sort((a, b) => b[1][1] * (1 - Math.abs(b[1][2] - 0.5)) - a[1][1] * (1 - Math.abs(a[1][2] - 0.5)))[0][0];
      const cands = [...BOLD, rgb([hsl(own)[0], 0.95, 0.8])];
      const score = (col) => { const L = lum(col), rs = under.map((u) => ratio(L, u)).sort((a, b) => a - b); return rs[Math.floor(rs.length * 0.1)]; };
      const ok = cands.map((col) => [col, score(col), hsl(col)[1]]).filter(([, r]) => r >= 3).sort((a, b) => b[2] - a[2] || b[1] - a[1]);
      if (ok.length) t.style.setProperty('--tc', `rgb(${ok[0][0].join(',')})`);
      else if (!t.dataset.ink) t.classList.add('off');
      t.classList.remove('wait');
      document.dispatchEvent(new CustomEvent('jacket', { detail: { section: box.closest('section'), px: all } }));
    } catch (e) {
      if (!t.dataset.ink) t.classList.add('off');
      t.classList.remove('wait');
    }
  }
  const ink = (root = document) => root.querySelectorAll('.jt').forEach(inkOne);
  const seen = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { seen.unobserve(e.target); document.fonts.ready.then(() => { fit(e.target.parentElement); inkOne(e.target); }); } }), { rootMargin: '600px' });
  document.querySelectorAll('.jt').forEach((t) => { if (!t.dataset.ink) t.classList.add('wait'); seen.observe(t); });

  // Items hidden at /admin leave right away; the next build drops them from the page.
  fetch('https://firestore.googleapis.com/v1/projects/livsteinmetz-bb868/databases/(default)/documents/site/settings')
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => {
      if (!d) return;
      const hidden = new Set(JSON.parse(d.fields.json.stringValue).hidden);
      document.querySelectorAll('[data-item]').forEach((el) => { if (hidden.has(el.dataset.item)) el.remove(); });
      document.querySelectorAll('.side').forEach((sec) => { if (!sec.querySelector('li')) sec.remove(); });
    })
    .catch(() => {});

  // Sound stays off until someone asks for it, so a page never starts playing by surprise.
  const audio = new Audio();
  audio.volume = 0.5;
  let sound = false;
  const soundBtn = document.querySelector('.sound');
  if (soundBtn) {
    if (!document.querySelector('[data-preview]')) soundBtn.hidden = true;
    soundBtn.addEventListener('click', () => {
      sound = !sound;
      soundBtn.setAttribute('aria-pressed', sound);
      soundBtn.textContent = sound ? 'Sound on' : 'Sound off';
      if (!sound) audio.pause();
    });
  }
  // Hovering a playlist plays a short clip when sound is on, and the now playing chip names the song.
  const chip = document.querySelector('.now-playing'), chipSong = chip?.querySelector('.now-song');
  document.querySelectorAll('[data-preview]').forEach((el) => {
    const link = el.closest('.hang, .cc-a');
    link.addEventListener('mouseenter', () => {
      if (!sound) return;
      audio.src = el.dataset.preview;
      audio.play().then(() => { el.classList.add('playing'); if (chip) { chipSong.textContent = `Now playing: ${el.dataset.song}`; chip.hidden = false; } }).catch(() => {});
    });
    link.addEventListener('mouseleave', () => {
      audio.pause();
      el.classList.remove('playing');
      if (chip) chip.hidden = true;
    });
  });
  // Collection cards turn over to their receipt and back.
  document.querySelectorAll('.cc').forEach((c) => {
    const front = c.querySelector('.cc-a'), back = c.querySelector('.cc-b');
    const turn = (on) => {
      c.classList.toggle('turned', on);
      front.setAttribute('aria-expanded', String(on));
      back.inert = !on; front.inert = on;
      (on ? back.querySelector('.r-open') : front).focus({ preventScroll: true });
    };
    front.addEventListener('click', () => turn(true));
    back.querySelector('.r-back').addEventListener('click', () => turn(false));
  });
  document.querySelectorAll('.look .still').forEach((el) => {
    const img = el.querySelector('img');
    el.addEventListener('mousemove', (e) => {
      const r = el.getBoundingClientRect();
      img.style.transformOrigin = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`;
    });
  });

  const box = document.querySelector('.lookbox');
  if (box) {
    document.querySelectorAll('.look').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      box.querySelector('img').src = a.href;
      box.querySelector('p').textContent = a.dataset.caption;
      box.showModal();
    }));
    box.addEventListener('click', () => box.close());
  }

  document.fonts.ready.then(() => fit());
  document.fonts.addEventListener('loadingdone', () => fit());
  addEventListener('load', () => fit());

  // Clips play while they're on screen, unless motion is reduced.
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const vio = new IntersectionObserver((es) => es.forEach((e) => { e.isIntersecting ? e.target.play().catch(() => {}) : e.target.pause(); }), { threshold: 0.3 });
    document.querySelectorAll('video[data-auto]').forEach((v) => vio.observe(v));
  } else document.querySelectorAll('video[data-auto]').forEach((v) => { v.controls = true; });

  // A loupe that follows the cursor, using the same IIIF tiles at a closer scale.
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (matchMedia('(hover: hover)').matches && !still) {
    const R = 96, ZOOM = 5;
    document.querySelectorAll('.cover.has-art').forEach((c) => {
      const src = c.querySelector('.crop[data-barnes]');
      if (!src) return;
      c.classList.add('magnify');
      c.style.setProperty('--r', `${R}px`); c.style.setProperty('--z', ZOOM);
      let lens, z, all, done;
      const reveal = (x, y) => {
        const W = c.clientWidth, H = c.clientHeight, rx = ((R / ZOOM + 12) / W) * 100, ry = ((R / ZOOM + 12) / H) * 100, px = (x / W) * 100, py = (y / H) * 100;
        all.forEach((t, n) => {
          if (done.has(n) || t.left > px + rx || t.left + t.width < px - rx || t.top > py + ry || t.top + t.height < py - ry) return;
          done.add(n);
          const i = new Image(); i.alt = '';
          i.style.cssText = `left:${t.left}%;top:${t.top}%;width:${t.width + 0.08}%;height:${t.height + 0.08}%`;
          // Sharp tiles go in only once they've loaded, over the softer copy already showing.
          i.onload = () => z.append(i);
          i.src = t.url;
        });
      };
      c.addEventListener('pointerenter', (e) => {
        if (lens) return;
        lens = document.createElement('span'); lens.className = 'loupe';
        // Start the lens with the tiles already on the cover, so it never opens on an empty patch.
        z = src.cloneNode(true); lens.append(z); src.after(lens);
        const crop = z.dataset.crop.split(',').map(Number);
        all = tiles({ id: z.dataset.barnes, w: +z.dataset.w, h: +z.dataset.h, crop }, 1); done = new Set();
        const r = c.getBoundingClientRect();
        reveal(e.clientX - r.left, e.clientY - r.top);
      });
      c.addEventListener('pointermove', (e) => {
        const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        c.style.setProperty('--x', `${x}px`); c.style.setProperty('--y', `${y}px`);
        reveal(x, y);
      });
    });
  }

  document.querySelectorAll('[data-mail]').forEach((a) => { const [u, d] = a.dataset.mail.split('|'); a.href = `mailto:${u}@${d}${a.dataset.subject ? `?subject=${encodeURIComponent(a.dataset.subject)}` : ''}`; });

  // Copy buttons on the send-a-playlist pages.
  const copied = (b, text) => navigator.clipboard?.writeText(text).then(() => { const was = b.textContent; b.textContent = 'Copied'; setTimeout(() => { b.textContent = was; }, 1600); }).catch(() => {});
  document.querySelectorAll('[data-copy]').forEach((b) => { b.onclick = () => copied(b, b.dataset.copy); });
  document.querySelectorAll('[data-copy-list]').forEach((b) => { b.onclick = () => copied(b, [...document.querySelectorAll('.tracks li')].map((li) => `${li.querySelector('.song').textContent} - ${li.querySelector('.by').textContent}`).join('\n')); });

  // Scrolling drifts the shelves, alternating direction, and eases toward where the page is so it glides.
  if (!still) {
    const calm = () => document.documentElement.classList.contains('calm');
    const shelves = [...document.querySelectorAll('.shelf')];
    const at = shelves.map(() => null);
    const reach = () => Math.min(140, innerWidth * 0.22);
    let running = false;
    const target = (s, i) => { const r = s.getBoundingClientRect(); const p = Math.max(-1, Math.min(1, (r.top + r.height / 2 - innerHeight / 2) / innerHeight)); return p * reach() * (i % 2 ? 1 : -1); };
    const step = () => {
      let moving = false;
      shelves.forEach((s, i) => {
        const t = calm() ? 0 : target(s, i);
        const x = at[i] === null ? t : at[i] + (t - at[i]) * 0.12;
        if (Math.abs(t - x) > 0.3) moving = true;
        at[i] = x;
        s.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
      });
      running = moving;
      if (moving) requestAnimationFrame(step);
    };
    addEventListener('scroll', () => { if (!running) { running = true; requestAnimationFrame(step); } }, { passive: true });
    addEventListener('resize', () => { if (!running) { running = true; requestAnimationFrame(step); } });
    step();
  }

  // Flip the record: hovering a track shows its cover.
  const stage = document.querySelector('[data-stage]');
  if (stage) {
    const covers = [...stage.children];
    const show = (slug) => covers.forEach((c) => {
      const on = c.dataset.slug === slug;
      c.hidden = !on;
      if (on) { fit(c); ink(c); }
      if (on) c.querySelectorAll('.crop[data-barnes]:not(:has(img))').forEach(paint);
    });
    document.querySelectorAll('[data-track]').forEach((a) => {
      // Only a real mouse previews covers; a finger scrolling past a track shouldn't swap the image.
      a.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') show(a.dataset.track); });
      a.addEventListener('focus', () => show(a.dataset.track));
    });
    document.querySelector('[data-tracks]')?.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') show(stage.dataset.current); });
    addEventListener('pageshow', () => show(stage.dataset.current));
  }

  // Look closer: the same tiles, in a real deep-zoom viewer.
  const v = document.querySelector('[data-viewer]');
  if (v) new IntersectionObserver(async (es, o) => {
    if (!es[0].isIntersecting) return;
    o.disconnect();
    await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/openseadragon@4.1.1/build/openseadragon/openseadragon.min.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
    const OSD = window.OpenSeadragon, id = v.dataset.viewer;
    const get = OSD.IIIFTileSource.prototype.getTileUrl;
    OSD.IIIFTileSource.prototype.getTileUrl = function (...a) { return get.call(this, ...a).replace('default', 'color'); };
    const own = id.startsWith('/');
    const info = await (await fetch(`${tileBase(id)}info.json`)).json();
    info['@id'] = own ? location.origin + id : BASE + id; info.profile[1].qualities = ['color'];
    if (!own) info.sizes = [{ width: info.width, height: info.height }];
    info.tiles = [{ width: TILE, height: TILE, scaleFactors: [1, 2, 4] }];
    OSD({ element: v, tileSources: [info], showNavigationControl: false, gestureSettingsMouse: { scrollToZoom: false }, minZoomImageRatio: 0.9 });
  }).observe(v);
}

// Press and hold a cover to pull back from its crop to the whole painting. Let go to return.
if (typeof document !== 'undefined') {
  const HOLD = 350;
  let timer = null, open = null, start = null, held = false;
  const fitTiles = (crop, box) => {
    const a = { id: crop.dataset.barnes, w: +crop.dataset.w, h: +crop.dataset.h };
    const s = Math.min(box.width / a.w, box.height / a.h), fw = a.w * s, fh = a.h * s;
    const pane = document.createElement('div');
    pane.className = 'pane';
    pane.style.cssText = `left:${(box.width - fw) / 2}px;top:${(box.height - fh) / 2}px;width:${fw}px;height:${fh}px`;
    const sf = scaleFor(a.w, fw * Math.min(devicePixelRatio || 1, 2));
    for (const t of tiles({ ...a, crop: [0, 0, 1, 1] }, sf)) {
      const i = new Image();
      i.alt = ''; i.decoding = 'async'; i.src = t.url;
      i.style.cssText = `left:${t.left}%;top:${t.top}%;width:${t.width + 0.08}%;height:${t.height + 0.08}%`;
      pane.append(i);
    }
    // Start exactly on the crop, so the pull back begins from what was on screen.
    const [cx, cy, cw] = crop.dataset.crop.split(',').map(Number);
    const k = box.width / (cw * fw);
    pane.style.transform = `translate(${-(box.width - fw) / 2 - cx * fw * k}px,${-(box.height - fh) / 2 - cy * fh * k}px) scale(${k})`;
    return pane;
  };
  const show = (frame) => {
    const crop = frame.querySelector('.crop[data-barnes]');
    const box = frame.getBoundingClientRect();
    const layer = document.createElement('div');
    layer.className = 'whole';
    layer.setAttribute('aria-hidden', 'true');
    const pane = fitTiles(crop, box);
    layer.append(pane);
    frame.append(layer);
    frame.classList.add('peek');
    requestAnimationFrame(() => requestAnimationFrame(() => { layer.classList.add('on'); pane.style.transform = 'none'; }));
    open = { frame, layer };
  };
  const hide = () => {
    if (!open) return;
    const { frame, layer } = open;
    open = null;
    frame.classList.remove('peek');
    layer.classList.remove('on');
    setTimeout(() => layer.remove(), 350);
  };
  const frameOf = (el) => el.closest('.cover, .still');
  document.addEventListener('pointerdown', (e) => {
    const frame = e.target.closest && frameOf(e.target);
    if (!frame || !frame.querySelector('.crop[data-barnes]') || e.button > 0) return;
    start = { x: e.clientX, y: e.clientY };
    held = false;
    timer = setTimeout(() => { held = true; show(frame); }, HOLD);
  });
  document.addEventListener('pointermove', (e) => {
    if (!start || open) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) { clearTimeout(timer); start = null; }
  });
  const release = () => { clearTimeout(timer); start = null; hide(); };
  ['pointerup', 'pointercancel', 'blur'].forEach((t) => addEventListener(t, release));
  // A hold is for looking, so letting go doesn't also open the link.
  document.addEventListener('click', (e) => { if (held) { e.preventDefault(); e.stopPropagation(); held = false; } }, true);
  document.addEventListener('contextmenu', (e) => { if (open || timer && start) e.preventDefault(); });
}
