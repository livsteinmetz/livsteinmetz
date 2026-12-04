// Draws the listening story in the browser. A visitor's Spotify export is read
// here and goes nowhere: there is no upload, and closing the tab clears it.
import { summarize } from './summarize.js';
const library = JSON.parse(document.getElementById('library').textContent);
// Weather picks, by kind of day, plus one set for after dark.
const PUBLIC_WORLD = JSON.parse(document.getElementById('world-public').textContent);
const CONFIG = {
  apiKey: 'AIzaSyAuAgrSYSQl90t335zyZAWSAHY7FyqYPZs',
  authDomain: 'livsteinmetz-bb868.firebaseapp.com',
  projectId: 'livsteinmetz-bb868',
  appId: '1:823349684883:web:7057865e07bc2fb0cebb66',
}; // Firebase web config, public by design
const PICKS = JSON.parse(document.getElementById('picks').textContent) || {};

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Charts take their ink from the page: chalk on a dark page, charcoal on a light one.
const pageIsLight = (() => { const m = getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g); return m ? (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]) / 255 > 0.55 : false; })();
const INK = pageIsLight ? '#1c1c1c' : '#f4f1ea', RED = pageIsLight ? '#c23b2a' : '#ff7a6b', LINE = pageIsLight ? '#000' : '#fff';
// The page color under the charts, which changes with the look someone rolled.
const BG = () => getComputedStyle(document.body).backgroundColor || '#1c1c1c';
// A thermal ramp, like a heat camera: deep green, red, coral, pink, violet, blue, cyan, pale mint.
const THERMAL = ['#2f7a2a', '#8fd14f', '#d94a3a', '#f0806a', '#ff9ec7', '#8a3fd1', '#5147cd', '#4a97f5', '#70d7e3', '#c4f5ef'];
const RIVER = THERMAL;
// Cool to hot for a single value: charcoal, violet, blue, cyan, then pale mint at the top.
const HEAT = ['#2a2a2e', '#392d80', '#5147cd', '#4a97f5', '#70d7e3', '#a6ecea', '#e6fbf6'];
const heat = (v) => HEAT[Math.max(0, Math.min(HEAT.length - 1, Math.round(v * (HEAT.length - 1))))];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const hourName = (h) => (h === 0 ? 'midnight' : h === 12 ? 'noon' : h < 12 ? `${h}am` : `${h - 12}pm`);
const ap = (h) => (h === 0 ? 'midnight' : h === 12 ? 'noon' : h < 12 ? `${h} a.m.` : `${h - 12} p.m.`);
const n = (v) => Math.round(v).toLocaleString();
const dateOf = (start, i) => { const d = new Date(`${start}T12:00:00`); d.setDate(d.getDate() + i); return d; };
const nice = (d) => `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;

// Sample numbers for visitors who don't have an export yet. Never real listening.
// A made-up listener, so visitors without the passcode still get the whole story:
// eight years, eras that rise and fade, fall listening, trips, and weather to match.
function sample() {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  // Picks: real artists and the most-played song by each.
  const ERAS = [
    ['Talking Heads', 2019.4, 0.9, 'This Must Be the Place (Naive Melody)'], ['ABBA', 2019.8, 0.9, 'As Good As New'], ['Vampire Weekend', 2020.1, 0.6, 'Harmony Hall'], ['Bach', 2020.6, 2.4, 'Brandenburg Concerto No. 5: I. Allegro'],
    ['Kate Bush', 2020.9, 0.7, 'Wuthering Heights'], ['Noname', 2021.2, 0.9, 'Self'], ['Thundercat', 2021.8, 0.7, 'Them Changes'], ['Mitski', 2022.4, 0.9, 'Working for the Knife'],
    ['Frou Frou', 2022.9, 0.6, 'Let Go'], ['Japanese Breakfast', 2023.2, 0.7, 'Be Sweet'], ['Caroline Polachek', 2023.8, 0.9, 'Pretty In Possible'], ['Björk', 2024.3, 0.7, "There's More to Life Than This"],
    ['Cocteau Twins', 2024.8, 0.8, 'Cherry-coloured Funk'], ['Madonna', 2025.3, 0.6, 'Dress You Up'], ['Mahler', 2025.0, 0.7, 'Das Lied von der Erde: I. Das Trinklied vom Jammer der Erde'], ['Handel', 2025.7, 1.6, 'Messiah: He was despised'], ['Richard Strauss', 2026.0, 0.7, 'Also sprach Zarathustra: Von der großen Sehnsucht'], ['Noname', 2026.4, 0.6, 'Self'],
  ];
  const TRIPS = [['MX', '2020-02-10', '2020-02-17'], ['JP', '2021-04-02', '2021-04-12'], ['IS', '2022-01-20', '2022-01-27'], ['PT', '2023-06-05', '2023-06-15'], ['MA', '2024-03-08', '2024-03-15'], ['GR', '2025-08-18', '2025-08-25'], ['NO', '2026-02-01', '2026-02-06']];
  const LAT = { US: 41.9, MX: 19.4, JP: 35.7, IS: 64.1, PT: 38.7, MA: 31.6, GR: 37.98, NO: 59.9 };
  const WARM = { US: [0, 28], MX: [24, 28], JP: [9, 30], IS: [1, 14], PT: [14, 28], MA: [18, 37], GR: [13, 32], NO: [-1, 22] };
  // Real listening is lumpy: artists come back for a week or a month, some months are
  // obsessive and some are quiet. Each artist gets a main era, a few returns, and monthly noise.
  const BUMPS = ERAS.map(([, at, width]) => [[at, width * 0.7, 1], ...Array.from({ length: 2 + Math.floor(rnd() * 3) }, () => [Math.min(2026.8, at + 0.3 + rnd() * 3), 0.05 + rnd() * 0.2, 0.2 + rnd() * 0.6])]);
  const noiseCache = {};
  const noise = (j, mk) => (noiseCache[`${j}:${mk}`] ??= Math.exp((rnd() + rnd() + rnd() - 1.5) * 1.2));
  const moods = {};
  const monthMood = (mk) => (moods[mk] ??= 0.45 + rnd() * 1.1);
  const where = (iso) => (TRIPS.find(([, a, b]) => iso >= a && iso <= b) || ['US'])[0];
  const rows = [], weather = {}, start = '2019-03-01', end = Date.UTC(2026, 9, 31);
  for (const cc of Object.keys(LAT)) weather[cc] = { start, code: [], high: [], rain: [], sunrise: [], sunset: [] };
  for (let t = Date.UTC(2019, 2, 1), i = 0; t <= end; t += 864e5, i++) {
    const d = new Date(t), iso = d.toISOString().slice(0, 10), doy = (t - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5, yr = d.getUTCFullYear() + doy / 365;
    const today = {};
    for (const cc of Object.keys(LAT)) {
      const [lo, hi] = WARM[cc], high = lo + (hi - lo) * (0.5 - 0.5 * Math.cos(((doy - 15) / 365) * 2 * Math.PI)) + (rnd() - 0.5) * 8;
      const wet = rnd() < (cc === 'IS' || cc === 'NO' ? 0.4 : cc === 'MA' ? 0.08 : 0.28);
      const decl = 23.44 * Math.sin(((doy - 81) / 365) * 2 * Math.PI) * Math.PI / 180, lat = LAT[cc] * Math.PI / 180;
      const half = Math.acos(Math.max(-1, Math.min(1, -Math.tan(lat) * Math.tan(decl)))) * 12 / Math.PI;
      const w = weather[cc];
      today[cc] = wet ? (high < 1 ? 'snow' : 'rain') : high > 28 ? 'hot' : high < 7 ? 'cold' : 'mild';
      w.code.push(wet ? (high < 1 ? 73 : 63) : rnd() < 0.5 ? 1 : 3); w.high.push(+high.toFixed(1)); w.rain.push(wet ? 4 : 0);
      w.sunrise.push(+(12.5 - half).toFixed(2)); w.sunset.push(+(12.5 + half).toFixed(2));
    }
    const cc = where(iso), fall = 1 + 0.45 * Math.cos(((doy - 300) / 365) * 2 * Math.PI);
    if (rnd() < 0.18) continue;
    // About an hour a day, give or take. Rain and snow keep this listener inside with music on; heat sends them out.
    const wx = { rain: 1.45, snow: 1.75, hot: 0.85, cold: 1.2, mild: 1 }[today[cc]];
    const plays = Math.round((8 + rnd() * 16) * fall * wx * monthMood(Math.floor((d.getUTCFullYear() * 12) + d.getUTCMonth())));
    for (let k = 0; k < plays; k++) {
      const hour = Math.min(23, Math.max(6, Math.round(13 + (rnd() + rnd() + rnd() - 1.5) * 7)));
      const mk = Math.floor(yr * 12);
      const weights = ERAS.map((e, j) => BUMPS[j].reduce((w, [at, width, amp]) => w + amp * Math.exp(-((yr - at) ** 2) / (2 * width * width)), 0) * noise(j, mk));
      let pick = rnd() * weights.reduce((a, b) => a + b, 0), n = 0;
      while ((pick -= weights[n]) > 0 && n < ERAS.length - 1) n++;
      rows.push({ ts: new Date(t + hour * 36e5).toISOString(), ms_played: 150000 + Math.floor(rnd() * 90000), master_metadata_album_artist_name: ERAS[n][0], master_metadata_track_name: ERAS[n][3], conn_country: cc });
    }
  }
  weather.lift = { rain: ['Kate Bush', 'Cocteau Twins'], snow: ['Handel', 'Björk', 'Mahler'], hot: ['ABBA', 'Madonna'], cold: ['Frou Frou', 'Mitski'] };
  return { ...summarize(rows), sampleWeather: weather };
}

function rings(s) {
  const ys = Object.keys(s.years).sort().slice(-6), peak = Math.max(...ys.flatMap((y) => s.years[y]), 0.001), cx = 300, cy = 300;
  let out = '';
  ys.forEach((y, i) => {
    const r = 56 + i * 38;
    s.years[y].forEach((v, w) => {
      const a = (w / 52) * 2 * Math.PI - Math.PI / 2, L = 2 + 30 * (v / peak);
      out += `<line x1="${(cx + r * Math.cos(a)).toFixed(1)}" y1="${(cy + r * Math.sin(a)).toFixed(1)}" x2="${(cx + (r + L) * Math.cos(a)).toFixed(1)}" y2="${(cy + (r + L) * Math.sin(a)).toFixed(1)}" stroke="${i % 2 ? '#d9534a' : INK}" stroke-width="3" class="draw" pathLength="1" style="--t:${(w / 52).toFixed(3)}"/>`;
    });
    out += `<text x="${cx + 4}" y="${cy - r + 4}" font-size="11">${y}</text>`;
  });
  const marks = [['Jan', 0], ['Apr', 3], ['Jul', 6], ['Oct', 9]].map(([l, m]) => { const a = (m / 12) * 2 * Math.PI - Math.PI / 2, R = 56 + ys.length * 38 + 12; return `<text x="${(cx + R * Math.cos(a)).toFixed(0)}" y="${(cy + R * Math.sin(a) + 5).toFixed(0)}" text-anchor="middle" font-size="14">${l}</text>`; }).join('');
  return `<svg viewBox="0 0 600 600" role="img" aria-label="Listening by week, one ring per year">${out}${marks}</svg>`;
}

function clock(s) {
  const peak = Math.max(...s.clock.flat(), 0.001);
  const cells = s.clock.map((row, m) => row.map((v, h) => `<rect x="${60 + h * 22}" y="${40 + m * 40}" width="21" height="39" fill="${heat(Math.sqrt(v / peak))}" rx="3" class="grow" style="--t:${(h / 24).toFixed(3)}"><title>${MONTHS[m]}, ${hourName(h)}: ${Math.round(v)} hours</title></rect>`).join('') + `<text x="50" y="${65 + m * 40}" text-anchor="end" font-size="14">${'JFMAMJJASOND'[m]}</text>`).join('');
  const hours = [['midnight', 0], ['6am', 6], ['noon', 12], ['6pm', 18]].map(([l, h]) => `<text x="${60 + h * 22}" y="30" font-size="14">${l}</text>`).join('');
  return `<svg viewBox="0 0 600 560" role="img" aria-label="Listening by month and hour, in local time">${hours}${cells}</svg>`;
}

const seasonOf = (s) => {
  const groups = { Winter: [11, 0, 1], Spring: [2, 3, 4], Summer: [5, 6, 7], Fall: [8, 9, 10] };
  const sum = (ms) => ms.reduce((n, m) => n + s.clock[m].reduce((a, b) => a + b, 0), 0);
  return Object.keys(groups).sort((a, b) => sum(groups[b]) - sum(groups[a]))[0];
};
const peakHour = (s) => { const t = Array(24).fill(0); s.clock.forEach((r) => r.forEach((v, h) => { t[h] += v; })); return t.indexOf(Math.max(...t)); };
const peakMonth = (a) => { const [k] = Object.entries(a.by).sort((x, y) => y[1] - x[1])[0]; const [y, m] = k.split('-'); return `${MONTHS[m - 1]} ${y}`; };


function scene(id, line, sub) { if ($(`${id}-line`)) $(`${id}-line`).textContent = line; if ($(`${id}-sub`)) $(`${id}-sub`).textContent = sub; }
let scrub = {};

// Smooth curve through points, so the river reads as water rather than steps.
const curve = (pts) => pts.map(([x, y], i) => {
  if (!i) return `M${x.toFixed(1)},${y.toFixed(1)}`;
  const [x0, y0] = pts[Math.max(0, i - 2)], [x1, y1] = pts[i - 1], [x3, y3] = pts[Math.min(pts.length - 1, i + 1)];
  return `C${(x1 + (x - x0) / 6).toFixed(1)},${(y1 + (y - y0) / 6).toFixed(1)} ${(x - (x3 - x1) / 6).toFixed(1)},${(y - (y3 - y1) / 6).toFixed(1)} ${x.toFixed(1)},${y.toFixed(1)}`;
}).join('');
const smooth = (a) => a.map((_, i) => (a[Math.max(0, i - 1)] + a[i] * 2 + a[Math.min(a.length - 1, i + 1)]) / 4);

// Eight years as a river. The graphic holds still while the years scroll past it.
function drawRiver(s, me) {
  const W = 1000, H = 440, N = s.months.length, x = (i) => (i / (N - 1)) * W;
  const series = s.river.map((a) => smooth(smooth(a.by)));
  const tot = s.months.map((_, i) => series.reduce((t, a) => t + a[i], 0)), peak = Math.max(...tot, 0.01);
  const y = (v) => H / 2 + (v / peak) * (H - 30);
  let base = tot.map((t) => -t / 2), bands = '', grads = '';
  const mids = [];
  series.forEach((a, k) => {
    const top = base.map((b, i) => b + a[i]);
    mids.push(top.map((t, i) => y((t + base[i]) / 2)));
    // Each band fades along the ramp to the next color, so the whole river reads as one heat map.
    grads += `<linearGradient id="rg${k}" x1="0" x2="1"><stop offset="0" stop-color="${RIVER[k % RIVER.length]}"/><stop offset="1" stop-color="${RIVER[(k + 1) % RIVER.length]}"/></linearGradient>`;
    bands += `<g class="band" data-n="${esc(s.river[k].name)}"><path fill="url(#rg${k})" d="${curve(top.map((v, i) => [x(i), y(v)]))}L${curve(base.map((v, i) => [x(i), y(v)]).reverse()).slice(1)}Z"/></g>`;
    base = top;
  });
  const ticks = s.yearsInfo.map(({ y: yr }) => { const i = s.months.indexOf(`${yr}-01`); const at = x(Math.max(0, i)); return `<line x1="${at}" x2="${at}" y1="0" y2="${H}" stroke="${LINE}" stroke-opacity=".12"/><text x="${at + 6}" y="${H + 26}" font-size="16">${yr}</text>`; }).join('');
  $('river-plate').innerHTML = `<svg viewBox="0 -56 ${W} ${H + 92}" role="img" aria-label="Top artists by month, ${s.months[0].slice(0, 4)} to ${s.months.at(-1).slice(0, 4)}"><defs>${grads}<filter id="river-glow" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="16"/></filter><clipPath id="river-clip"><rect id="river-reveal" x="0" y="-10" width="0" height="${H + 20}"/></clipPath></defs>${ticks}<g clip-path="url(#river-clip)"><g filter="url(#river-glow)" opacity=".6" aria-hidden="true">${bands.replace(/class="band"/g, 'class="halo"')}</g>${bands}</g><line id="river-edge" y1="-10" y2="${H + 8}" stroke="${RED}" stroke-width="2"/><text id="river-label" font-size="18" font-weight="600" fill="#f4f1ea" paint-order="stroke" stroke="${BG()}" stroke-width="5"></text></svg>`;
  const reveal = $('river-reveal'), edge = $('river-edge'), label = $('river-label'), groups = [...$('river-plate').querySelectorAll('.band')];
  const endOf = (yr) => { const i = s.months.lastIndexOf(s.months.filter((m) => m.startsWith(`${yr}-`)).at(-1)); return i / (N - 1); };
  const most = s.yearsInfo.reduce((a, b) => (b.hours > a.hours ? b : a));
  const steps = s.yearsInfo.map((Y, k) => {
    const partial = k === 0 ? ` (starting in ${MONTHS[+s.months[0].slice(5) - 1]})` : k === s.yearsInfo.length - 1 ? ' so far' : '';
    return {
      line: `${Y.y}${partial}: ${n(Y.hours)} hours${Y === most ? `, ${me.my} most ever` : ''}.`,
      sub: `${Y.top} led the year, with ${n(Y.topHours)} hours.`, top: Y.top, from: k ? endOf(s.yearsInfo[k - 1].y) : 0, to: endOf(Y.y), yr: Y.y,
    };
  });
  // How to read it, before the years start.
  steps.unshift({ line: 'Each color is an artist.', sub: `The wider a band, the more ${me.i === 'I' ? 'I' : me.i} played them that month. The height of the whole river is how much ${me.i === 'I' ? 'I' : me.i} listened.`, top: null, from: 0, to: 0.004 });
  steps.push({ line: `${s.yearsInfo.length} years, ${n(s.hours)} hours.`, sub: `The biggest bands overall: ${s.allTop.slice(0, 3).map((a) => a.name).join(', ')}.`, from: 1, to: 1 });
  // Mark the fullest and the thinnest month, skipping the partial first and last ones.
  const inner = tot.map((t, i) => [t, i]).slice(1, -1), hi = inner.reduce((a, b) => (b[0] > a[0] ? b : a)), lo = inner.reduce((a, b) => (b[0] < a[0] ? b : a));
  const monthName = (i) => { const [yy, mm] = s.months[i].split('-'); return `${MONTHS[mm - 1]} ${yy}`; };
  const hours = (i) => Math.round(s.river.reduce((t, a) => t + a.by[i], 0));
  const mark = (i, label, up) => { const edge = y(-tot[i] / 2) - 4, end = -30; return `<g><line x1="${x(i)}" x2="${x(i)}" y1="${edge}" y2="${end}" stroke="${INK}" stroke-dasharray="3 3"/><text x="${Math.min(W - 200, Math.max(4, x(i) - 90))}" y="-38" font-size="15" font-weight="600">${label}</text></g>`; };
  $('river-plate').querySelector('svg').insertAdjacentHTML('beforeend', `<g id="river-marks" style="opacity:0;transition:opacity .4s">${mark(hi[1], `Fullest: ${monthName(hi[1])}`, true)}${mark(lo[1], `Thinnest: ${monthName(lo[1])}`, false)}</g>`);
  steps[steps.length - 1].sub = `${monthName(hi[1])} was the fullest month, with about ${hours(hi[1])} hours from these artists. ${monthName(lo[1])} was the thinnest. Bulges are obsessions, and pinches are quieter stretches.`;
  let shown = -1;
  scrub['scene-river'] = (p) => {
    const k = Math.min(steps.length - 1, Math.floor(p * steps.length * 0.999)), st = steps[k];
    const local = Math.min(1, (p * steps.length - k) / 0.45), at = (st.from + (st.to - st.from) * (k === steps.length - 1 ? 1 : local)) * W;
    reveal.setAttribute('width', at);
    edge.setAttribute('x1', at); edge.setAttribute('x2', at); edge.style.opacity = k === steps.length - 1 ? 0 : 1;
    if (k === shown) return;
    shown = k;
    scene('river', st.line, st.sub);
    $('river-marks').style.opacity = k === steps.length - 1 ? 1 : 0;
    groups.forEach((g) => { g.style.opacity = !st.top || g.dataset.n === st.top ? 1 : 0.3; });
    const idx = s.river.findIndex((a) => a.name === st.top);
    if (idx < 0) { label.textContent = ''; return; }
    const range = s.months.map((m, i) => [m, i]).filter(([m]) => m.startsWith(`${st.yr}-`)).map(([, i]) => i);
    const i = range.reduce((a, b) => (s.river[idx].by[b] > s.river[idx].by[a] ? b : a), range[0]);
    label.textContent = st.top;
    label.setAttribute('x', Math.min(W - 200, x(i) + 8)); label.setAttribute('y', mids[idx][i] + 6);
  };
}

// The past year, day by day: one row per month, one square per day.
function drawDays(s, me) {
  const all = s.days.minutes, from = Math.max(0, all.length - 365), minutes = all.slice(from), start = dateOf(s.days.start, from);
  const W = 1000, L = 80, cell = (W - L) / 31, rowsOf = {}, scale = [...minutes].sort((a, b) => a - b)[Math.floor(minutes.length * 0.97)] || 1;
  let cells = '', rows = '';
  minutes.forEach((m, i) => {
    const d = dateOf(s.days.start, from + i), key = `${d.getFullYear()}-${d.getMonth()}`;
    if (!(key in rowsOf)) { rowsOf[key] = Object.keys(rowsOf).length; rows += `<text x="0" y="${rowsOf[key] * cell + cell * 0.68}" font-size="15">${SHORT[d.getMonth()]} ${String(d.getFullYear()).slice(2)}</text>`; }
    const x = L + (d.getDate() - 1) * cell, y = rowsOf[key] * cell;
    cells += `<rect class="day" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(cell - 3).toFixed(1)}" height="${(cell - 3).toFixed(1)}" fill="${m ? heat(Math.min(1, 0.18 + m / scale)) : '#242428'}" rx="4" style="--t:${(i / minutes.length).toFixed(4)}" data-i="${i}"/>`;
  });
  let run = 0, best = { start: 0, len: 0 };
  minutes.forEach((m, i) => { run = m >= 1 ? run + 1 : 0; if (run > best.len) best = { start: i - run + 1, len: run }; });
  const peak = minutes.indexOf(Math.max(...minutes)), played = minutes.filter((m) => m >= 1).length;
  const H = Object.keys(rowsOf).length * cell;
  $('days-plate').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Minutes of music each day for the past year">${rows}${cells}</svg>`;
  const rects = [...$('days-plate').querySelectorAll('.day')];
  const mark = (test) => rects.forEach((r) => { const i = +r.dataset.i; r.style.outline = ''; r.setAttribute('stroke', test(i) ? RED : 'none'); r.setAttribute('stroke-width', test(i) ? 3 : 0); });
  const steps = [
    ['The past year, day by day.', 'One square per day. The darker the square, the more music.', () => false],
    [`Music on ${played} of the past ${minutes.length} days.`, `${me.My} biggest day was ${nice(dateOf(s.days.start, from + peak))}: ${n(minutes[peak] / 60)} hours.`, (i) => i === peak],
  ];
  if (best.len >= 14) steps.push([`The longest run: ${best.len} days in a row.`, `From ${nice(dateOf(s.days.start, from + best.start))} to ${nice(dateOf(s.days.start, from + best.start + best.len - 1))}.`, (i) => i >= best.start && i < best.start + best.len]);
  let shown = -1;
  scrub['scene-days'] = (p) => {
    const k = Math.min(steps.length - 1, p < 0.55 ? 0 : Math.floor(1 + ((p - 0.55) / 0.45) * (steps.length - 1)));
    if (k === shown) return;
    shown = k;
    scene('days', steps[k][0], steps[k][1]);
    mark(steps[k][2]);
  };
}

// --- Listening and its surroundings ---------------------------------------
let weather = null;
const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const kindF = (code, highC) => (code >= 71 && code <= 86 && ![80, 81, 82].includes(code) ? 'snow' : code >= 51 ? 'rain' : highC < 4 ? 'cold' : highC > 29 ? 'hot' : 'mild');
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const list3 = (w) => (w.length > 2 ? `${w.slice(0, -1).join(', ')} and ${w.at(-1)}` : w.join(' and '));

// One record per day: minutes, where, and that day's weather if known.
function daysWithWeather(s) {
  const { start, minutes, place = [], tops = [], names = [] } = s.days;
  return minutes.map((m, i) => {
    const d = dateOf(start, i), out = { i, d, m, tops: (tops[i] || []).map((k) => names[k]) };
    const w = weather?.[place[i]];
    if (w) {
      const j = Math.round((d - new Date(`${w.start}T12:00:00`)) / 864e5);
      if (j >= 0 && w.code[j] != null && w.high[j] != null) Object.assign(out, { kind: kindF(w.code[j], w.high[j]), f: w.high[j] * 9 / 5 + 32, rain: w.rain[j], rise: w.sunrise[j], set: w.sunset[j] });
    }
    return out;
  });
}

// Seasons, year over year: one ridge per year, months left to right.
function drawSeasons(s, me) {
  const per = {};
  s.days.minutes.forEach((m, i) => { const d = dateOf(s.days.start, i); ((per[d.getFullYear()] ||= Array(12).fill(0))[d.getMonth()] += m / 60); });
  const ys = Object.keys(per).sort(), W = 1000, row = 58, H = row * ys.length + 100, L = 70, lastM = dateOf(s.days.start, s.days.minutes.length - 1).getMonth(), firstM = dateOf(s.days.start, 0).getMonth();
  const peak = Math.max(...ys.flatMap((y) => per[y]), 1), x = (m) => L + (m / 11) * (W - L - 20);
  const ridges = ys.map((y, k) => {
    const base = 70 + k * row, from = k === 0 ? firstM : 0, to = k === ys.length - 1 ? lastM : 11, pts = per[y].map((v, m) => [x(m), base - (v / peak) * row * 0.92]).slice(from, to + 1);
    return `<g class="ridge" data-k="${k}"><line x1="${L}" x2="${W - 20}" y1="${base}" y2="${base}" stroke="${LINE}" stroke-opacity=".15"/><defs><linearGradient id="sg${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${THERMAL[(k * 3 + 2) % THERMAL.length]}" stop-opacity=".95"/><stop offset="1" stop-color="${THERMAL[(k * 3 + 5) % THERMAL.length]}" stop-opacity=".15"/></linearGradient></defs><path d="${curve(pts)}L${x(to)},${base}L${x(from)},${base}Z" fill="url(#sg${k})"/><path d="${curve(pts)}" fill="none" stroke="${THERMAL[(k * 3 + 2) % THERMAL.length]}" stroke-width="2.4" filter="url(#sglow)"/><text x="0" y="${base - 6}" font-size="15">${y}</text></g>`;
  }).join('');
  const marks = SHORT.map((m, i) => `<text x="${x(i)}" y="${H - 6}" font-size="13" fill="#bdbac9" text-anchor="middle">${m}</text>`).join('');
  $('rings').innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Hours of music by month, one line per year"><defs><filter id="sglow" x="-5%" y="-50%" width="110%" height="200%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>${ridges}${marks}<rect id="season-band" y="0" height="${H - 24}" fill="${RED}" fill-opacity=".08"/></svg>`;
  const full = ys.filter((y) => per[y].every((v) => v > 0));
  const fallWins = full.filter((y) => per[y].slice(9).reduce((a, b) => a + b, 0) > per[y].slice(5, 8).reduce((a, b) => a + b, 0));
  const fallShare = avg(full.map((y) => per[y].slice(9).reduce((a, b) => a + b, 0) / per[y].slice(5, 8).reduce((a, b) => a + b, 0))) - 1;
  $('scene-season').hidden = full.length < 3 || fallWins.length < full.length * 0.8;
  const steps = ys.map(() => ['Each line is a year of listening, January to December.', 'Watch the right-hand side.', -1]);
  steps.push([fallWins.length === full.length ? `Every year, ${me.i} tend to listen more in the fall.` : `Most years, ${me.i} listen more in the fall.`, `In ${fallWins.length === full.length ? `all ${full.length}` : `${fallWins.length} of ${full.length}`} full years, October through December beat June through August, by ${Math.round(fallShare * 100)}% on average.`, 10]);
  const ridgesEls = [...$('rings').querySelectorAll('.ridge')], band = $('season-band');
  let shown = -1;
  scrub['scene-season'] = (p) => {
    const k = Math.min(steps.length - 1, Math.floor(p * steps.length * 0.999));
    if (k === shown) return;
    shown = k;
    scene('season', steps[k][0], steps[k][1]);
    ridgesEls.forEach((g, j) => { g.style.opacity = j <= k ? (j === k || k === steps.length - 1 ? 1 : 0.35) : 0; });
    const m = steps[k][2]; band.style.opacity = m < 0 ? 0 : 1; band.setAttribute('x', x(9) - 20); band.setAttribute('width', x(11) - x(9) + 40);
  };
}

// Weather: every day with listening, placed by that day's high temperature.
function drawWeather(s, me) {
  const days = daysWithWeather(s).filter((d) => d.kind && d.m > 0);
  $('scene-weather').hidden = days.length < 60;
  if (days.length < 60) return;
  const W = 1000, H = 460, L = 50, cap = [...days].sort((a, b) => a.m - b.m)[Math.floor(days.length * 0.98)].m;
  const lo = Math.floor(Math.min(...days.map((d) => d.f)) / 10) * 10, hi = Math.ceil(Math.max(...days.map((d) => d.f)) / 10) * 10;
  const x = (f) => L + ((f - lo) / (hi - lo)) * (W - L - 10), y = (m) => H - 10 - (Math.min(m, cap) / cap) * (H - 30);
  const COL = { rain: '#2f7fd1', snow: '#9ab3e6', hot: RED, cold: INK, mild: '#999' };
  const dots = days.map((d) => `<circle class="w-${d.kind}" cx="${(x(d.f) + ((d.i * 7919) % 9) - 4).toFixed(1)}" cy="${y(d.m).toFixed(1)}" r="3.6" fill="${COL[d.kind]}" fill-opacity=".7"/>`).join('');
  const axis = Array.from({ length: (hi - lo) / 10 + 1 }, (_, k) => lo + k * 10).map((f) => `<text x="${x(f)}" y="${H + 22}" font-size="14" text-anchor="middle">${f}°F</text>`).join('');
  const hours = [1, 2, 4, 6].filter((h) => h * 60 < cap).map((h) => `<line x1="${L}" x2="${W}" y1="${y(h * 60)}" y2="${y(h * 60)}" stroke="${LINE}" stroke-opacity=".08"/><text x="0" y="${y(h * 60) + 5}" font-size="13" fill="#bdbac9">${h}h</text>`).join('');
  $('weather-plate').innerHTML = `<svg viewBox="0 0 ${W} ${H + 30}" role="img" aria-label="Each day of listening, by that day's high temperature" data-focus="all">${hours}${axis}${dots}</svg>`;
  const by = (k) => days.filter((d) => d.kind === k), mean = (a) => avg(a.map((d) => d.m));
  const all = mean(days), dry = mean(days.filter((d) => d.kind !== 'rain' && d.kind !== 'snow'));
  const lift = (k) => (me.i === 'I' ? PICKS[k] : null) || weather?.lift?.[k] || [];
  const bands = {}; days.forEach((d) => { const b = Math.floor(d.f / 10) * 10; (bands[b] ||= []).push(d.m); });
  const sweet = Object.entries(bands).filter(([, v]) => v.length >= 20).sort((p, q) => avg(q[1]) - avg(p[1]))[0];
  // A difference counts only if it is large and unlikely to be chance (Welch's t above 2).
  const real = (a, b) => { const ma = avg(a), mb = avg(b), va = avg(a.map((v) => (v - ma) ** 2)), vb = avg(b.map((v) => (v - mb) ** 2)); return a.length >= 15 && Math.abs(ma / mb - 1) >= 0.1 && Math.abs(ma - mb) / Math.sqrt(va / a.length + vb / b.length) > 2; };
  // Compare like with like: a hot day against other days in the same months, so summer's
  // usual lull doesn't pass for a heat effect (and winter's for a snow one).
  const sameMonths = (k) => { const ms = new Set(by(k).map((d) => d.d.getMonth())); return days.filter((d) => d.kind !== k && ms.has(d.d.getMonth())); };
  const vs = (k) => real(by(k).map((d) => d.m), sameMonths(k).map((d) => d.m));
  const pct = (a, b) => { const r = Math.round((a / b - 1) * 100); return r >= 0 ? `${r}% more` : `${-r}% less`; };
  const others = (k) => mean(sameMonths(k));
  const sweetReal = sweet && real(sweet[1], days.filter((d) => Math.floor(d.f / 10) * 10 !== +sweet[0]).map((d) => d.m));
  const say = { rain: 'rainy days', snow: 'snow days', hot: 'days above 85°F', cold: 'days below 40°F' }, brings = { rain: 'Rain', snow: 'Snow', hot: 'Heat', cold: 'Cold' };
  const steps = [['all', `Every dot is a day ${me.i} listened, placed by how warm it got that day.`, `${n(days.length)} days, matched to that day's weather. Higher means more music.`]];
  for (const k of ['rain', 'snow', 'hot', 'cold']) {
    const who = lift(k), diff = vs(k);
    if (!diff && !who.length) continue;
    // Heat cuts listening, so say it the other way round: cooler days bring more music.
    if (k === 'hot' && diff && mean(by(k)) < others(k)) { steps.push([k, `When it's cooler, ${me.i} tend to listen more.`, `${pct(others(k), mean(by(k))).replace('more', 'more music')} on days under 85°F than on hotter days in the same months.${who.length ? ` On a hot day, ${me.i === 'I' ? "I'd" : `${me.i}'d`} put on ${list3(who)}.` : ''}`]); continue; }
    steps.push([k, diff ? `On ${say[k]}, ${me.i} listen ${pct(mean(by(k)), others(k))} than on other days that month.` : `On ${say[k]}, ${me.i === 'I' ? "I'd" : `${me.i}'d`} put on ${list3(who)}.`, diff && who.length ? `${me.My} go-tos: ${list3(who)}.` : '']);
  }
  // If no kind of weather clearly changes how much listening happens, say that plainly.
  const shifts = ['rain', 'snow', 'hot', 'cold'].filter((k) => by(k).length >= 15);
  if (!shifts.some(vs) && shifts.length) {
    const spread = Math.max(...shifts.map((k) => Math.abs(mean(by(k)) / others(k) - 1)));
    steps.splice(1, 0, ['all', `The weather barely changes how much ${me.i} listen.`, `Compared with other days in the same months, rainy, snowy, hot and cold days all land within ${Math.ceil(spread * 10) * 10}% of an ordinary day.`]);
  }
  if (sweetReal) steps.push(['all', `${me.My} sweet spot is the ${sweet[0]}s.`, `Days with a high in the ${sweet[0]}s average ${n(avg(sweet[1]))} minutes of music, more than any other range.`]);
  const svg = $('weather-plate').firstChild;
  let shown = -1;
  scrub['scene-weather'] = (p) => {
    const k = Math.min(steps.length - 1, Math.floor(p * steps.length * 0.999));
    if (k === shown) return;
    shown = k;
    svg.dataset.focus = steps[k][0];
    scene('weather', steps[k][1], steps[k][2]);
  };
}

// Daylight: the hour-by-hour grid, with real sunrise and sunset laid over it.
function drawLight(s, me) {
  const days = weather ? daysWithWeather(s).filter((d) => d.rise != null && d.m > 0) : [];
  const rise = Array(12).fill(0).map((_, m) => avg(days.filter((d) => d.d.getMonth() === m).map((d) => d.rise)));
  const set = Array(12).fill(0).map((_, m) => avg(days.filter((d) => d.d.getMonth() === m).map((d) => d.set)));
  const have = rise.every(Boolean);
  const X = (h) => 60 + h * 22, Y = (m) => 60 + m * 40;
  const line = (a, c) => `<polyline points="${a.map((h, m) => `${X(h).toFixed(1)},${Y(m)}`).join(' ')}" fill="none" stroke="${c}" stroke-width="3.5" stroke-linejoin="round"/>`;
  $('clock').innerHTML = clock(s).replace('</svg>', `<g id="sun" style="opacity:0">${have ? line(rise, '#ef8f35') + line(set, RED) + `<text x="${X(rise[11]) - 8}" y="${Y(11) + 34}" font-size="14" text-anchor="end" fill="#ef8f35">sunrise</text><text x="${X(set[11]) + 8}" y="${Y(11) + 34}" font-size="14" fill="${RED}">sunset</text>` : ''}</g></svg>`);
  const steps = [[`The peak comes around ${ap(peakHour(s)).replace(/\.$/, '')}.`, 'Every month, hour by hour. The darker the square, the more music.', 0]];
  if (have) {
    steps.push(['The orange line is sunrise. The red line is sunset.', `Averaged across the days ${me.i} ${me.i === 'I' ? 'was' : 'were'} listening, wherever ${me.i} ${me.i === 'I' ? 'was' : 'were'}.`, 1]);
    // Winter has more dark hours, so a bigger dark share proves nothing. The fair test: the same
    // evening hour, in months when it's already dark versus months when it's still light,
    // each month's listening scaled to its own total so busy fall months don't tip it.
    const share = s.clock.map((r) => { const t = r.reduce((a, b) => a + b, 0) || 1; return r.map((v) => v / t); });
    const ratios = [16, 17, 18, 19].map((h) => {
      const d = [], l = [];
      share.forEach((r, m) => (h + 0.5 > set[m] ? d : l).push(r[h]));
      return d.length >= 2 && l.length >= 2 ? avg(d) / avg(l) : 1;
    });
    const lift = avg(ratios);
    if (ratios.filter((r) => r > 1.15).length >= 3) steps.push([`When the sun sets early, ${me.my} evenings get more music.`, `Between 4 and 8 p.m., ${me.i} listen about ${Math.round((lift - 1) * 100)}% more once it's dark than at the same hour in lighter months.`, 1]);
    else if (ratios.filter((r) => r < 0.87).length >= 3) steps.push([`Darkness doesn't tend to pull ${me.i === 'I' ? 'me' : me.i === 'they' ? 'them' : 'you'} toward music.`, `Between 4 and 8 p.m., ${me.i} listen about ${Math.round((1 - lift) * 100)}% less once it's dark than at the same hour in lighter months.`, 1]);
  }
  let shown = -1;
  scrub['scene-clock'] = (p) => {
    const k = Math.min(steps.length - 1, Math.floor(p * steps.length * 0.999));
    if (k === shown) return;
    shown = k;
    scene('clock', steps[k][0], steps[k][1]);
    $('sun').style.opacity = steps[k][2];
  };
}


// A globe that turns to each place the music was played, as you scroll.
let world = null;
const PLACES = { US: [-75.17, 39.95, 'Home, in Philadelphia'], SE: [11.97, 57.71, 'Sweden'], IE: [-6.26, 53.35, 'Ireland'], MX: [-99.13, 19.43, 'Mexico'], FI: [24.94, 60.17, 'Finland'], IT: [12.5, 41.9, 'Italy'], AT: [16.37, 48.21, 'Austria'], DK: [12.57, 55.68, 'Denmark'], GB: [-0.13, 51.5, 'England'], FR: [2.35, 48.86, 'France'], DE: [13.4, 52.52, 'Germany'], ES: [-3.7, 40.42, 'Spain'], NL: [4.9, 52.37, 'the Netherlands'], NO: [10.75, 59.91, 'Norway'], CA: [-123.12, 49.28, 'Vancouver'], PT: [-9.14, 38.72, 'Portugal'], GR: [23.73, 37.98, 'Greece'], JP: [139.69, 35.69, 'Japan'], IS: [-21.9, 64.15, 'Iceland'], CH: [8.54, 47.37, 'Switzerland'], BE: [4.35, 50.85, 'Belgium'], CZ: [14.42, 50.08, 'Czechia'], RO: [26.1, 44.43, 'Romania'], EE: [24.75, 59.44, 'Estonia'], MA: [-7.99, 31.63, 'Morocco'] };
const rad = Math.PI / 180;
const span = (a, b) => {
  const A = new Date(`${a}T12:00:00`), B = new Date(`${b}T12:00:00`);
  if (a.slice(0, 7) === b.slice(0, 7)) return `${MONTHS[A.getMonth()]} ${A.getFullYear()}`;
  if (A.getFullYear() === B.getFullYear()) return `${MONTHS[A.getMonth()]} to ${MONTHS[B.getMonth()]} ${A.getFullYear()}`;
  return `${A.getFullYear()} to ${B.getFullYear()}`;
};
function drawGlobe(s, me) {
  const places = (s.places || []).filter((p) => PLACES[p.cc]);
  const sceneEl = $('scene-places');
  sceneEl.hidden = !world || places.length < 2;
  if (sceneEl.hidden) return;
  const canvas = $('globe'), ctx = canvas.getContext('2d'), audio = new Audio(), btn = $('globe-sound');
  audio.volume = 0.5;
  let sound = false, playing = '';
  btn.onclick = () => { sound = !sound; btn.setAttribute('aria-pressed', sound); btn.textContent = sound ? 'Sound on' : 'Sound off'; if (!sound) { audio.pause(); playing = ''; } else shown = -1; };
  const name = (cc) => (cc === 'US' && me.i !== 'I' ? 'Home' : PLACES[cc][2]);
  const home = places.find((p) => p.cc === 'US') || places[0];
  const order = [home, ...places.filter((p) => p !== home)];
  const steps = order.map((p) => ({ p, at: PLACES[p.cc], line: `${name(p.cc)}.`, sub: p.transit ? '' : !p.artists.length ? 'Spotify stayed quiet on this trip.' : p.guess ? `Spotify stayed quiet here, so this is my best guess from that ${MONTHS[+p.first.slice(5, 7) - 1]}: ${list3(p.artists)}.` : `On repeat: ${list3(p.artists)}.` }));
  // Give each stop about a screen and a quarter of scroll, so the turns read as smooth.
  sceneEl.style.height = `${steps.length * 125 + 60}svh`;
  const project = (lon, lat, l0, p0, R, cx, cy) => {
    const L = (lon - l0) * rad, P = lat * rad, P0 = p0 * rad, cosc = Math.sin(P0) * Math.sin(P) + Math.cos(P0) * Math.cos(P) * Math.cos(L);
    let x = Math.cos(P) * Math.sin(L), y = Math.cos(P0) * Math.sin(P) - Math.sin(P0) * Math.cos(P) * Math.cos(L);
    if (cosc < 0) { const m = Math.hypot(x, y) || 1; x /= m; y /= m; }
    return [cx + x * R, cy - y * R, cosc >= 0];
  };
  const arc = (a, b, t) => {
    const v = ([lo, la]) => [Math.cos(la * rad) * Math.cos(lo * rad), Math.cos(la * rad) * Math.sin(lo * rad), Math.sin(la * rad)];
    const A = v(a), B = v(b), d = Math.acos(Math.min(1, A[0] * B[0] + A[1] * B[1] + A[2] * B[2])) || 1e-6;
    const f = (u) => { const k1 = Math.sin((1 - u) * d) / Math.sin(d), k2 = Math.sin(u * d) / Math.sin(d), p = A.map((c, i) => c * k1 + B[i] * k2); return [Math.atan2(p[1], p[0]) / rad, Math.asin(p[2]) / rad]; };
    return Array.from({ length: Math.ceil(40 * t) + 1 }, (_, i) => f((i / 40)));
  };
  let shown = -1;
  const render = (l0, p0, k, local) => {
    const box = canvas.parentElement.getBoundingClientRect(), dpr = devicePixelRatio || 1, size = Math.min(box.width, box.height);
    if (canvas.width !== Math.round(size * dpr)) { canvas.width = canvas.height = Math.round(size * dpr); canvas.style.width = canvas.style.height = `${size}px`; }
    const R = size * dpr * 0.38, c = size * dpr / 2;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // A soft green halo around the globe, and land colored like a heat map.
    const halo = ctx.createRadialGradient(c, c, R * 0.92, c, c, R * 1.28);
    halo.addColorStop(0, 'rgba(47,122,42,.85)'); halo.addColorStop(0.45, 'rgba(47,122,42,.35)'); halo.addColorStop(1, 'rgba(47,122,42,0)');
    ctx.beginPath(); ctx.arc(c, c, R * 1.28, 0, 2 * Math.PI); ctx.fillStyle = halo; ctx.fill();
    ctx.beginPath(); ctx.arc(c, c, R, 0, 2 * Math.PI); ctx.fillStyle = BG(); ctx.fill();
    ctx.strokeStyle = pageIsLight ? 'rgba(28,28,28,.16)' : 'rgba(244,241,234,.14)'; ctx.lineWidth = dpr;
    for (let lo = -180; lo < 180; lo += 30) { ctx.beginPath(); for (let la = -90; la <= 90; la += 5) { const [x, y, v] = project(lo, la, l0, p0, R, c, c); if (v) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.stroke(); }
    for (let la = -60; la <= 60; la += 30) { ctx.beginPath(); for (let lo = -180; lo <= 180; lo += 5) { const [x, y, v] = project(lo, la, l0, p0, R, c, c); if (v) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.stroke(); }
    const dot = 2.6 * dpr * (size / 600 + 0.5);
    for (const [lo, la] of world.dots) {
      const [x, y, v] = project(lo, la, l0, p0, R, c, c);
      if (!v) continue;
      const heat = 0.5 + 0.25 * (Math.sin(lo * 0.07 + la * 0.05) + Math.sin(la * 0.11 - lo * 0.035 + 1.3));
      ctx.fillStyle = THERMAL[Math.min(THERMAL.length - 1, Math.max(0, Math.floor(heat * THERMAL.length)))];
      ctx.fillRect(x - dot / 2, y - dot / 2, dot, dot);
    }
    const st = steps[k];
    if (st.p && st.p !== home) {
      ctx.beginPath(); ctx.strokeStyle = RED; ctx.lineWidth = 2.5 * dpr; ctx.setLineDash([6 * dpr, 6 * dpr]);
      arc(PLACES[home.cc], st.at, Math.min(1, local * 1.6)).forEach(([lo, la], i) => { const [x, y, v] = project(lo, la, l0, p0, R, c, c); if (v && i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
      ctx.stroke(); ctx.setLineDash([]);
    }
    const labels = [];
    order.forEach((p, i) => {
      const [x, y, v] = project(...PLACES[p.cc].slice(0, 2), l0, p0, R, c, c);
      if (!v) return;
      const on = st.p === p || !st.p;
      ctx.beginPath(); ctx.arc(x, y, (on ? 7 : 4.5) * dpr, 0, 2 * Math.PI); ctx.fillStyle = on ? RED : INK; ctx.fill();
      if (on && st.p) { ctx.beginPath(); ctx.arc(x, y, (10 + 8 * ((Date.now() / 900) % 1)) * dpr, 0, 2 * Math.PI); ctx.strokeStyle = RED; ctx.lineWidth = 1.5 * dpr; ctx.stroke(); }
      if (on && labels.every(([a, b]) => Math.hypot(a - x, b - y) > 34 * dpr)) { labels.push([x, y]); ctx.font = `600 ${15 * dpr}px ${getComputedStyle(document.body).fontFamily}`; ctx.fillStyle = INK; ctx.fillText(name(p.cc).replace('Home, in ', ''), x + 12 * dpr, y - 10 * dpr); }
    });
  };
  let last = [PLACES[home.cc][0], PLACES[home.cc][1] * 0.7, 0, 0];
  scrub['scene-places'] = (p) => {
    const k = Math.min(steps.length - 1, Math.floor(p * steps.length * 0.999)), local = Math.min(1, (p * steps.length - k) / 0.6);
    const from = steps[Math.max(0, k - 1)].at, to = steps[k].at, e = k ? (1 - Math.cos(Math.PI * Math.min(1, local / 1.2))) / 2 : 1;
    let dl = to[0] - from[0]; if (dl > 180) dl -= 360; if (dl < -180) dl += 360;
    last = [from[0] + dl * e, (from[1] + (to[1] - from[1]) * e) * 0.7, k, local];
    render(...last);
    if (k !== shown) {
      shown = k;
      scene('places', steps[k].line, steps[k].sub);
      const song = steps[k].p?.song;
      $('globe-song').textContent = song ? `Most played there: “${song[0].length > 60 ? `${song[0].slice(0, 58)}…` : song[0]}” by ${song[1]}` : '';
    }
    const cc = p > 0 && p < 1 ? steps[k].p?.cc : '', clip = cc && world.clips?.[cc];
    if (sound && clip && playing !== cc) { playing = cc; audio.src = clip; audio.play().catch(() => {}); }
    if ((!clip || !cc) && playing) { playing = ''; audio.pause(); }
  };
  // Keep the active ring pulsing while the scene is on screen.
  const pulse = () => { if (!sceneEl.hidden && sceneEl.getBoundingClientRect().top < innerHeight && sceneEl.getBoundingClientRect().bottom > 0) render(...last); requestAnimationFrame(pulse); };
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) requestAnimationFrame(pulse);
  $('globe-sound').hidden = !Object.keys(world.clips || {}).length;
}

function draw(s, who) {
  const me = who === 'mine' ? { I: 'I', i: 'I', my: 'my', My: 'My' } : who === 'sample' ? { I: 'They', i: 'they', my: 'their', My: 'Their' } : { I: 'You', i: 'you', my: 'your', My: 'Your' };
  if (who === 'sample') weather = s.sampleWeather;
  if (!world && PUBLIC_WORLD) world = PUBLIC_WORLD;
  $('deck').hidden = false;
  scrub = {};
  drawRiver(s, me);
  drawDays(s, me);
  drawSeasons(s, me);
  if (who === 'mine' || who === 'sample') drawWeather(s, me); else $('scene-weather').hidden = true;
  drawLight(s, me);
  drawGlobe(s, me);
  if (who === 'mine' && library) drawLibrary(library);
  document.querySelectorAll('.lib').forEach((el) => { el.hidden = who !== 'mine' || !library; });
  if (who === 'mine' && library) $('scene-today').hidden = !library.moods?.seasons;
  tick();
}



const decadesChart = (l) => {
  const rows = Object.entries(l.decades).sort((a, b) => a[0] - b[0]), peak = Math.max(...rows.map(([, d]) => d.count), 1);
  return `<div class="deck-bars">${rows.map(([k, d]) => `<button type="button" data-d="${k}" style="--h:${Math.max(3, (d.count / peak) * 100)}%;--t:${(rows.findIndex(([x]) => x === k) / rows.length).toFixed(3)}"><i></i><span>${k.slice(2)}s</span></button>`).join('')}</div><p id="decade-note" class="note" role="status"></p>`;
};
function hueOf(img) {
  const c = document.createElement('canvas');
  c.width = c.height = 1;
  const x = c.getContext('2d');
  x.drawImage(img, 0, 0, 1, 1);
  const [r, g, b] = x.getImageData(0, 0, 1, 1).data, max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (d < 18) return 400 + max / 10;
  return ((max === r ? (g - b) / d : max === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 360) % 360;
}

const list = (w) => (w.length > 2 ? `${w.slice(0, -1).join(', ')} and ${w.at(-1)}` : w.join(' and '));
const SKY = { snow: 'snowing', rain: 'raining', cold: 'cold', hot: 'hot', mild: 'mild' };
const kindOf = (code, high) => (code >= 71 && code <= 86 && ![80, 81, 82].includes(code) ? 'snow' : code >= 51 ? 'rain' : high < 7 ? 'cold' : high > 28 ? 'hot' : 'mild');

// Today: the weather somewhere, and what to put on for it. Philadelphia by default;
// a visitor can name their own city, or let the browser share where they are.
async function drawToday(l) {
  const show = async (lat, lon, place) => {
    $('today-kicker').textContent = `Today in ${place}`;
    try {
      const q = new URLSearchParams({ latitude: (+lat).toFixed(2), longitude: (+lon).toFixed(2), daily: 'weather_code,temperature_2m_max,sunset', forecast_days: '1', timezone: 'auto' });
      const f = await (await fetch(`https://api.open-meteo.com/v1/forecast?${q}`)).json();
      const high = f.daily.temperature_2m_max[0], k = kindOf(f.daily.weather_code[0], high);
      const dark = Date.now() > Date.parse(`${f.daily.sunset[0]}:00Z`) - f.utc_offset_seconds * 1000;
      const chosen = (dark && PICKS.night) || PICKS[k] || PICKS.mild || [];
      $('today-sky').textContent = `${Math.round(high * 9 / 5 + 32)} degrees and ${SKY[k]}.`;
      $('today-words').textContent = chosen.length ? `${dark ? 'After dark' : 'Today'}, I'd put on ${list3(chosen)}.` : '';
    } catch { $('today-sky').textContent = "I can't reach the weather right now."; $('today-words').textContent = ''; }
  };
  show(39.95, -75.17, 'Philadelphia');
  $('today-change').hidden = false;
  $('today-change').onclick = () => { $('today-where').hidden = !$('today-where').hidden; if (!$('today-where').hidden) $('today-city').focus(); };
  $('today-where').onsubmit = async (e) => {
    e.preventDefault();
    const name = $('today-city').value.trim();
    if (!name) return;
    try {
      const r = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?${new URLSearchParams({ name, count: '1', language: 'en' })}`)).json();
      const hit = r.results?.[0];
      if (!hit) { $('today-where-status').textContent = `I couldn't find ${name}. Try a nearby city.`; return; }
      $('today-where-status').textContent = ''; $('today-where').hidden = true;
      show(hit.latitude, hit.longitude, hit.name);
    } catch { $('today-where-status').textContent = "I can't look that up right now."; }
  };
  $('today-here').onclick = () => {
    if (!navigator.geolocation) { $('today-where-status').textContent = "Your browser can't share a location."; return; }
    navigator.geolocation.getCurrentPosition(({ coords }) => { $('today-where').hidden = true; show(coords.latitude, coords.longitude, 'your corner of the world'); }, () => { $('today-where-status').textContent = 'No problem. Type a city instead.'; }, { maximumAge: 6e5, timeout: 10000 });
  };
}


function drawLibrary(l) {
  if (l.moods?.seasons) drawToday(l);
  const era = Object.entries(l.decades).sort((a, b) => b[1].count - a[1].count)[0];
  scene('decades', `More of my library comes from the ${era[0]}s than any other decade.`, '');
  $('decades-plate').innerHTML = decadesChart(l);
  const pick = (k) => {
    document.querySelectorAll('[data-d]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.d === k));
    $('decade-note').textContent = `${k}s: ${l.decades[k].count.toLocaleString()} songs. ${l.decades[k].artists.join(', ')}.`;
  };
  document.querySelectorAll('[data-d]').forEach((b) => { b.onclick = () => pick(b.dataset.d); b.onmouseenter = () => pick(b.dataset.d); });
  pick(era[0]);
  const eras = Object.keys(l.decades).sort((a, b) => a - b);
  scrub['scene-decades'] = (p) => pick(p >= 1 ? era[0] : eras[Math.min(eras.length - 1, Math.floor(p * eras.length))]);

  scene('wall', `${l.wall.length} playlists, sorted by color.`, '');
  $('wall-plate').innerHTML = `<div class="wall">${l.wall.map((p, i) => `<img class="in" style="--t:${((i * 37 % 100) / 100).toFixed(2)}" crossorigin="anonymous" src="${p.image}" alt="${esc(p.title)}" title="${esc(p.title)}">`).join('')}</div>`;
  const imgs = [...$('wall-plate').querySelectorAll('img')];
  Promise.all(imgs.map((im) => (im.complete ? 0 : new Promise((r) => { im.onload = r; im.onerror = r; })))).then(() => {
    try {
      const wall = $('wall-plate').firstChild;
      imgs.map((im) => [hueOf(im), im]).sort((a, b) => a[0] - b[0]).forEach(([, im]) => wall.append(im));
    } catch { /* keep the original order if the browser won't read the pixels */ }
  });

}

// Scroll drives everything: each scene pins, and its charts draw as you move
// through it. With reduced motion the scenes stay finished and nothing pins.
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const scenes = [...document.querySelectorAll('.scene:not(.static)')];
scenes.forEach((el) => {
  const pin = document.createElement('div');
  pin.className = 'pin';
  pin.append(...el.childNodes);
  el.append(pin);
});
let queued = false;
function tick() {
  queued = false;
  const vh = innerHeight;
  for (const el of scenes) {
    if (el.hidden || $('deck').hidden && el.closest('#deck')) continue;
    const r = el.getBoundingClientRect();
    const p = still ? 1 : Math.min(1, Math.max(0, (vh * 0.5 - r.top) / Math.max(1, r.height - vh * 0.75)));
    el.style.setProperty('--p', p.toFixed(3));
    if (el.id === 'scene-open' && !$('hours').hidden) $('hours').textContent = Math.round(Number($('hours').dataset.to) * p).toLocaleString();
    scrub[el.id]?.(p);
  }
  const page = document.documentElement;
  $('progress').style.transform = `scaleX(${(scrollY / Math.max(1, page.scrollHeight - vh)).toFixed(4)})`;
}
const queue = () => { if (!queued) { queued = true; requestAnimationFrame(tick); } };
addEventListener('scroll', queue, { passive: true });
// A nudge to keep scrolling: it shows after a pause inside the charts and leaves on the next scroll.
let rest;
const nudge = () => {
  $('scroll-cue').classList.remove('on');
  clearTimeout(rest);
  rest = setTimeout(() => {
    const d = $('deck').getBoundingClientRect();
    if (!$('deck').hidden && d.top < innerHeight * 0.5 && d.bottom > innerHeight * 1.5) $('scroll-cue').classList.add('on');
  }, 1600);
};
addEventListener('scroll', nudge, { passive: true });
addEventListener('resize', queue);

// The passcode turns into the address of the data file. A wrong one finds nothing.
const keyFor = async (code) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`livsteinmetz:${code.trim()}`)))].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 40);
const load = async (code) => { const r = await fetch(`/l/${await keyFor(code)}.json`); if (!r.ok) return null; return r.json().catch(() => null); };
const logView = (email) => fetch('https://firestore.googleapis.com/v1/projects/livsteinmetz-bb868/databases/(default)/documents/views', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fields: { email: { stringValue: email.slice(0, 200) }, at: { timestampValue: new Date().toISOString() } } }) }).catch(() => {});
const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* fine */ } } };
let mine = null;
const go = () => (nudge(), $('deck')).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
const open = (data) => { weather = data.weather; world = data.world; mine = data.history; $('gate').hidden = true; draw(mine, 'mine'); $('reset').hidden = false; };
// Always open at the top, even if the browser remembers an old scroll spot.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
if (!location.hash) scrollTo(0, 0);
const saved = store.get('listening-code');
const first = saved ? await load(saved) : null;
if (first) {
  open(first);
  // Back to the same spot after a new look or mode redraws the page.
  let y = null; try { y = sessionStorage.getItem('trends-y'); sessionStorage.removeItem('trends-y'); } catch { /* top */ }
  if (y) setTimeout(() => scrollTo(0, +y), 300);
}
else {
  $('gate').hidden = false; $('reset').hidden = true;
  $('gate').onsubmit = async (e) => {
    e.preventDefault();
    const email = $('gate-email').value.trim(), code = $('gate-code').value;
    $('gate-status').textContent = 'Opening…';
    const data = await load(code);
    if (!data) { $('gate-status').textContent = "That passcode doesn't match. Check with me for the right one."; return; }
    store.set('listening-code', code);
    logView(email);
    $('gate-status').textContent = '';
    open(data);
  };
  // The owner sign-in only appears at /listening/trends#olivia.
  const showMe = () => { $('gate-me-row').hidden = location.hash !== '#olivia'; };
  showMe(); addEventListener('hashchange', showMe);
  // Google sign-in fetches the passcode from Firestore.
  $('gate-me').onclick = async () => {
    $('gate-status').textContent = 'Signing in…';
    try {
      const v = 'https://www.gstatic.com/firebasejs/10.12.2/';
      const [{ initializeApp }, { getAuth, GoogleAuthProvider, signInWithPopup }, { doc, getDoc, getFirestore }] = await Promise.all([import(`${v}firebase-app.js`), import(`${v}firebase-auth.js`), import(`${v}firebase-firestore.js`)]);
      const app = initializeApp(CONFIG, 'listening');
      await signInWithPopup(getAuth(app), new GoogleAuthProvider());
      const snap = await getDoc(doc(getFirestore(app), 'secret', 'listening'));
      const data = snap.exists() ? await load(snap.data().code) : null;
      if (!data) { $('gate-status').textContent = 'Signed in, but no matching passcode is saved. Add it in /admin.'; return; }
      store.set('listening-code', snap.data().code);
      $('gate-status').textContent = '';
      open(data);
    } catch (e) { $('gate-status').textContent = e.code === 'permission-denied' ? 'This page only opens this way for Olivia.' : `Couldn't sign in (${e.code || e.message}).`; }
  };
}
tick();

$('file').onchange = async (e) => {
  try {
    const parts = await Promise.all([...e.target.files].map(async (f) => JSON.parse(await f.text())));
    const s = summarize(parts.flat());
    if (!s.hours) throw new Error('empty');
    draw(s, 'yours');
    $('drop-status').textContent = '';
    go();
  } catch {
    $('drop-status').textContent = "That doesn't look like a Spotify history file. Unzip your export and choose the JSON files inside it.";
  }
};
$('demo').onclick = () => { $('gate').hidden = true; draw(sample(), 'sample'); go(); };
if ($('gate-sample')) $('gate-sample').onclick = () => { $('gate').hidden = true; draw(sample(), 'sample'); go(); };
$('reset').onclick = () => { if (mine) { draw(mine, 'mine'); go(); } };
