import { createHash } from 'node:crypto';
import { Card, rng, wrap, CHAR_W } from './builder.mjs';
import { layoutWord } from './pixelfont.mjs';
import { icon } from './icons.mjs';
import { streaks, fmtDay, monthName, levelOf } from './data.mjs';

const FULL = 1280;
const HALF = 630;
const fmt = (n) => Number(n).toLocaleString('en-US');

// "$ command" heading used by most cards
function prompt(c, cmd, y = 40, x = 36) {
  c.text(x, y, '$', { size: 16, weight: 700, fill: 'a' });
  c.text(x + 20, y, cmd, { size: 16, fill: 'sb' });
}

// ───────────────────────────── 1. Header ─────────────────────────────
export async function header({ config, avatar, theme }) {
  const c = new Card({ w: FULL, h: 420, theme, dur: 12, title: `${config.name} – GitHub profile header` });
  const grid = avatar && !avatar.empty ? avatar[theme.name] : null;

  // Portrait: 40x40 rounded squares, ripples in along the diagonals.
  const ax = 40, ay = 30, pitch = 9, cell = 7;
  const diag = new Map();
  for (let r = 0; r < 40; r++) for (let col = 0; col < 40; col++) {
    const k = r + col;
    if (!diag.has(k)) diag.set(k, []);
    diag.get(k).push({ r, col, v: grid ? grid[r * 40 + col] : 0 });
  }
  for (const [k, cells] of [...diag.entries()].sort((a, b) => a[0] - b[0])) {
    c.open(`class="f ${c.d((k / 78) * 1.9)}"`);
    for (const q of cells) c.rect(ax + q.col * pitch, ay + q.r * pitch, cell, cell, { rx: 1.6, fill: `v${q.v}` });
    c.close();
  }
  if (!grid) {
    c.rect(ax + 50, ay + 140, 260, 80, { rx: 8, fill: 'c', stroke: 'sd' });
    c.text(ax + 180, ay + 175, avatar?.empty ? 'Photo has no clear subject' : 'Add your photo at', { size: 14, fill: 'sb', anchor: 'middle' });
    c.text(ax + 180, ay + 200, 'profile/assets/avatar.jpg', { size: 14, weight: 700, fill: 'a', anchor: 'middle' });
  }

  // Right: contribution-graph canvas that the name lights up in.
  const gx = 450, pitchG = 18, cellG = 14, cols = 43, rows = 9;
  const word = layoutWord(config.name);
  const off = Math.max(0, Math.floor((cols - word.cols) / 2)), rowOff = 1;
  const roleLines = wrap(config.role, 19, FULL - gx - 40);
  const blockH = rows * pitchG - 4 + 40 + roleLines.length * 28 + 30;
  const gy = Math.round((420 - blockH) / 2);

  const rand = rng(config.name + 'graph');
  for (let col = 0; col < cols; col++) {
    c.open(`class="f ${c.d((col / cols) * 1.4)}"`);
    for (let r = 0; r < rows; r++) {
      const x = rand();
      const lv = x < 0.6 ? 0 : x < 0.93 ? 1 : 2;
      c.rect(gx + col * pitchG, gy + r * pitchG, cellG, cellG, { rx: 2.5, fill: `s${lv}` });
    }
    c.close();
  }
  const nameCells = word.cells.map((q) => ({ x: gx + (q.col + off) * pitchG, y: gy + (q.row + rowOff) * pitchG, col: q.col }));
  for (const q of nameCells) {
    c.rect(q.x, q.y, cellG, cellG, { rx: 2.5, fill: 's3', anim: 'p', delay: 1.5 + (q.col / Math.max(1, word.cols)) * 1.2 });
  }
  // soft light that sweeps across the lit squares
  const nameX0 = gx + off * pitchG, nameW = word.cols * pitchG;
  c.opts.sweep = { from: 0, to: nameW + 140, start: 3.4, end: 5.6 };
  c.add(`<defs><linearGradient id="sg" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="${theme.sweep}" stop-opacity="0"/><stop offset=".5" stop-color="${theme.sweep}" stop-opacity=".7"/><stop offset="1" stop-color="${theme.sweep}" stop-opacity="0"/></linearGradient>`
    + `<clipPath id="nm">${nameCells.map((q) => `<rect x="${q.x}" y="${q.y}" width="${cellG}" height="${cellG}" rx="2.5"/>`).join('')}</clipPath></defs>`);
  c.add(`<g clip-path="url(#nm)"><rect class="sw" x="${nameX0 - 140}" y="${gy}" width="140" height="${rows * pitchG}" fill="url(#sg)"/></g>`);

  // Role and location
  let y = gy + rows * pitchG - 4 + 46;
  roleLines.forEach((line, i) => c.text(gx, y + i * 28, line, { size: 19, weight: 700, anim: 'f', delay: 1.9 }));
  y += roleLines.length * 28 + 6;
  c.rect(gx, y - 12, 12, 12, { rx: 2.5, fill: 's3', anim: 'p', delay: 2.2 });
  c.text(gx + 24, y, config.location, { size: 17, fill: 'sb', anim: 'f', delay: 2.2 });
  return c.finish(`${config.name} – ${config.role} ${config.location}`);
}

// ───────────────────────────── 2. About ─────────────────────────────
export async function about({ config, theme }) {
  const items = config.about.map((a, i, arr) => {
    const isLast = i === arr.length - 1;
    const date = a.date ?? (isLast && config.startYear ? String(config.startYear) : null);
    const message = isLast && config.startYear ? `${a.message} in ${config.startYear}` : a.message;
    return { message, date, hash: createHash('sha1').update(`${a.message}|${date ?? ''}`).digest('hex').slice(0, 7) };
  });
  const msgX = 346, maxW = 1244 - 110 - msgX, lineH = 26;
  const rows = items.map((it) => ({ ...it, lines: wrap(it.message, 16, maxW) }));
  let y = 92;
  for (const r of rows) { r.top = y; r.h = r.lines.length * lineH + 18; y += r.h; }
  const H = y + 14;
  const c = new Card({ w: FULL, h: H, theme, dur: 12, title: 'About – git log' });
  c.rect(36, 24, 11, 11, { rx: 2.5, fill: 's3' });
  c.rect(54, 24, 11, 11, { rx: 2.5, fill: 's2' });
  c.rect(72, 24, 11, 11, { rx: 2.5, fill: 's1' });
  c.text(100, 35, 'git log --graph --pretty=format:"%h %s"', { size: 14, fill: 'sb' });
  c.rect(0, 52, FULL, 1, { fill: 's0' });

  const first = rows[0].top + 13, last = rows[rows.length - 1].top + 13;
  c.opts.grow = rows.length * 0.5 + 0.3;
  c.rect(59, first, 2, last - first, { fill: 's2', anim: 'gr', delay: 0.2 });
  rows.forEach((r, i) => {
    const d = 0.3 + i * 0.5, ny = r.top + 13;
    const head = i === 0;
    c.rect(head ? 53 : 54, ny - (head ? 7 : 6), head ? 14 : 12, head ? 14 : 12, { rx: 2.5, fill: head ? 's4' : 's3', anim: 'p', delay: d });
    c.text(96, r.top + 19, r.hash, { size: 16, weight: 700, fill: 'a', anim: 'f', delay: d + 0.1 });
    if (head) {
      c.rect(176, r.top + 1, 154, 24, { rx: 4, fill: 's1', anim: 'f', delay: d + 0.1 });
      c.text(253, r.top + 18, '(HEAD -> main)', { size: 14, weight: 700, fill: 'tx', anchor: 'middle', anim: 'f', delay: d + 0.1 });
    }
    r.lines.forEach((ln, k) => c.text(msgX, r.top + 19 + k * lineH, ln, { size: 16, anim: 'f', delay: d + 0.15 }));
    c.text(1244, r.top + 19, r.date ?? 'date TBC', { size: 14, fill: 'sb', anchor: 'end', anim: 'f', delay: d + 0.15 });
  });
  return c.finish('About me, shown as a git log: ' + items.map((i) => i.message).join(' | '));
}

// ───────────────────────────── 3. Stack ─────────────────────────────
export async function stack({ config, theme }) {
  const perRow = 8, gap = 14, pad = 40;
  const tile = Math.floor((FULL - pad * 2 - gap * (perRow - 1)) / perRow);
  const items = config.stack;
  const rowsN = Math.ceil((items.length + (items.length % perRow === 0 ? 0 : 1)) / perRow);
  const H = 70 + rowsN * (tile + gap) + 10;
  const c = new Card({ w: FULL, h: H, theme, dur: 12, title: 'Stack' });
  prompt(c, 'ls ./stack', 40, pad);
  c.text(FULL - pad, 40, `${items.length} ${items.length === 1 ? 'technology' : 'technologies'}`, { size: 14, fill: 'sb', anchor: 'end' });
  const total = rowsN * perRow;
  for (let i = 0; i < total; i++) {
    const row = Math.floor(i / perRow), col = i % perRow;
    const x = pad + col * (tile + gap), y = 62 + row * (tile + gap);
    const it = items[i];
    if (!it) { // free slot for later additions
      if (i === items.length) c.rect(x, y, tile, tile, { rx: 10, fill: 'c', stroke: 'sd' });
      continue;
    }
    c.open(`class="x ${c.d(0.15 + i * 0.28)}"`);
    c.rect(x, y, tile, tile, { rx: 10, fill: 's0', stroke: 'sl' });
    c.add(icon(it.icon, x + tile / 2 - 24, y + 28, 48));
    c.text(x + tile / 2, y + tile - 22, it.name, { size: 16, weight: 700, anchor: 'middle' });
    c.close();
  }
  return c.finish('Technology stack: ' + items.map((i) => i.name).join(', '));
}

// ───────────────────────────── 4. Stats ─────────────────────────────
export async function stats({ data, theme }) {
  const c = new Card({ w: HALF, h: 330, theme, dur: 11, title: 'GitHub stats' });
  prompt(c, 'git shortlog --summary');
  if (data.sample) c.sampleLabel(HALF - 28, 40);
  const metrics = [
    ['Commits', data.stats?.commits], ['PRs', data.stats?.pullRequests], ['Issues', data.stats?.issues],
    ['Stars', data.stats?.stars], ['Repos', data.stats?.repos],
  ];
  const known = metrics.map((m) => m[1]).filter((v) => Number.isFinite(v));
  const maxV = Math.max(1, ...known);
  const N = 8, bh = 16, bg = 4, base = 262, tw = 66, pitch = (HALF - 72) / metrics.length;
  metrics.forEach(([label, v], i) => {
    const x = 36 + i * pitch + (pitch - tw) / 2;
    const ok = Number.isFinite(v);
    const n = !ok || v <= 0 ? 0 : Math.max(1, Math.round((Math.log10(1 + v) / Math.log10(1 + maxV)) * N));
    for (let j = 0; j < n; j++) {
      const lvl = 1 + Math.min(3, Math.floor((j / N) * 4));
      c.rect(x, base - (j + 1) * (bh + bg) + bg, tw, bh, { rx: 3, fill: `s${lvl}`, anim: 'dr', delay: 0.2 + i * 0.22 + j * 0.07 });
    }
    if (n === 0) c.rect(x, base - bh, tw, bh, { rx: 3, fill: 'c', stroke: 'sd' });
    const top = base - Math.max(n, 1) * (bh + bg) + bg;
    c.text(x + tw / 2, top - 12, ok ? fmt(v) : 'n/a', { size: 20, weight: 700, anchor: 'middle', anim: 'f', delay: 0.5 + i * 0.22 + n * 0.07 });
    c.text(x + tw / 2, base + 26, label, { size: 14, fill: 'sb', anchor: 'middle' });
  });
  c.text(HALF / 2, 316, 'block height: log scale', { size: 12, fill: 'sb', anchor: 'middle' });
  return c.finish('GitHub stats: ' + metrics.map(([l, v]) => `${l} ${Number.isFinite(v) ? v : 'unavailable'}`).join(', ') + (data.sample ? ' (sample data)' : ''));
}

// ───────────────────────────── 5. Languages ─────────────────────────────
export async function languages({ data, theme }) {
  const c = new Card({ w: HALF, h: 330, theme, dur: 13, title: 'Languages' });
  prompt(c, 'languages --by-size');
  if (data.sample) c.sampleLabel(HALF - 28, 40);
  const langs = (data.languages ?? []).filter((l) => l.size > 0);
  const total = langs.reduce((s, l) => s + l.size, 0);
  if (!total) {
    c.text(HALF / 2, 180, 'Language data unavailable', { size: 16, fill: 'sb', anchor: 'middle' });
    return c.finish('Languages: data unavailable');
  }
  const top = langs.slice(0, 4);
  const rest = langs.slice(4).reduce((s, l) => s + l.size, 0);
  const groups = top.map((l) => ({ name: l.name, size: l.size }));
  if (rest > 0) groups.push({ name: 'Other', size: rest });
  // largest remainder: exactly 100 squares
  groups.forEach((g) => { g.pct = (g.size / total) * 100; g.n = Math.floor(g.pct); g.rem = g.pct - g.n; });
  let left = 100 - groups.reduce((s, g) => s + g.n, 0);
  [...groups].sort((a, b) => b.rem - a.rem).slice(0, left).forEach((g) => g.n++);
  const classes = ['s4', 's3', 's2', 's1', 's0'];
  const gx = 36, gy = 72, pitch = 24, cell = 20;
  let idx = 0;
  groups.forEach((g, gi) => {
    for (let k = 0; k < g.n; k++, idx++) {
      const r = Math.floor(idx / 10), col = idx % 10;
      c.rect(gx + col * pitch, gy + r * pitch, cell, cell, { rx: 3, fill: classes[gi], stroke: gi === 4 ? 'sl' : undefined, anim: 'p', delay: idx * 0.022 });
    }
  });
  const lx = 320;
  groups.forEach((g, gi) => {
    const y = 104 + gi * 40;
    c.rect(lx, y - 14, 18, 18, { rx: 3, fill: classes[gi], stroke: gi === 4 ? 'sl' : undefined, anim: 'f', delay: 1 + gi * 0.2 });
    c.text(lx + 32, y, g.name, { size: 17, weight: 700, anim: 'f', delay: 1 + gi * 0.2 });
    c.text(HALF - 36, y, `${g.pct.toFixed(1)}%`, { size: 17, fill: 'sb', anchor: 'end', anim: 'f', delay: 1 + gi * 0.2 });
  });
  c.text(lx, 310, '1 square = 1% of code', { size: 12, fill: 'sb' });
  return c.finish('Languages by code size: ' + groups.map((g) => `${g.name} ${g.pct.toFixed(1)}%`).join(', ') + (data.sample ? ' (sample data)' : ''));
}

// ───────────────────────────── 6. Streak ─────────────────────────────
export async function streak({ data, theme }) {
  const days = data.calendar?.days ?? [];
  const c = new Card({ w: FULL, h: 304, theme, dur: 14, title: 'Contribution streak' });
  prompt(c, 'git log --since="1 year ago" --stat');
  if (data.sample) c.sampleLabel(FULL - 36, 40);
  if (!days.length) {
    c.text(FULL / 2, 150, 'Contribution data unavailable', { size: 18, fill: 'sb', anchor: 'middle' });
    return c.finish('Contribution streak: data unavailable');
  }
  const first = days[0].weekday ?? 0;
  const pos = (i) => ({ col: Math.floor((i + first) / 7), row: (i + first) % 7 });
  const ncols = pos(days.length - 1).col + 1;
  const pitch = 18, cell = 14, gx = 36, gy = 94;
  const max = Math.max(1, ...days.map((d) => d.count));
  const byDate = new Map();
  let lastMonth = '';
  for (let col = 0; col < ncols; col++) {
    c.open(`class="f ${c.d(col * 0.025)}"`);
    for (let i = 0; i < days.length; i++) {
      const p = pos(i);
      if (p.col !== col) continue;
      byDate.set(days[i].date, p);
      c.rect(gx + col * pitch, gy + p.row * pitch, cell, cell, { rx: 2.5, fill: `s${levelOf(days[i].count, max)}` });
    }
    c.close();
  }
  for (let i = 0; i < days.length; i++) {
    const p = pos(i);
    const m = monthName(days[i].date);
    if (p.row === 0 && m !== lastMonth && p.col < ncols - 2) { c.text(gx + p.col * pitch, 84, m, { size: 11, fill: 'sb' }); lastMonth = m; }
  }
  const gw = ncols * pitch;
  // legend
  const ly = gy + 7 * pitch + 18;
  c.text(gx, ly + 11, 'Less', { size: 11, fill: 'sb' });
  for (let k = 0; k < 5; k++) c.rect(gx + 40 + k * 18, ly, 14, 14, { rx: 2.5, fill: `s${k}` });
  c.text(gx + 40 + 5 * 18 + 6, ly + 11, 'More', { size: 11, fill: 'sb' });

  // longest streak lights up one day at a time
  const { longest, current } = streaks(days);
  const step = Math.min(0.09, 2.2 / Math.max(1, longest.length));
  longest.forEach((d, k) => {
    const p = byDate.get(d.date);
    c.rect(gx + p.col * pitch - 1, gy + p.row * pitch - 1, cell + 2, cell + 2, { rx: 3, fill: 's4', stroke: 'st', sw: 1.5, anim: 'p', delay: 1.8 + k * step });
  });

  // numbers
  const px = gx + gw + 34;
  c.rect(px - 18, 64, 1, 214, { fill: 's1' });
  const range = (arr) => (arr.length ? `${fmtDay(arr[0].date)} - ${fmtDay(arr[arr.length - 1].date)}` : 'no streak yet');
  const total = data.calendar.total ?? days.reduce((s, d) => s + d.count, 0);
  const blocks = [
    [fmt(total), 'total contributions', `${fmtDay(days[0].date)} - ${fmtDay(days[days.length - 1].date)}`],
    [`${current.length} ${current.length === 1 ? 'day' : 'days'}`, 'current streak', range(current)],
    [`${longest.length} ${longest.length === 1 ? 'day' : 'days'}`, 'longest streak', range(longest)],
  ];
  blocks.forEach(([v, l, dts], i) => {
    const y = 92 + i * 72;
    c.text(px, y, v, { size: 26, weight: 700, fill: i === 0 ? 'tx' : 'a', anim: 'f', delay: 0.6 + i * 0.3 });
    c.text(px, y + 20, l, { size: 13, anim: 'f', delay: 0.7 + i * 0.3 });
    c.text(px, y + 38, dts, { size: 12, fill: 'sb', anim: 'f', delay: 0.8 + i * 0.3 });
  });
  return c.finish(`Contribution graph for the last year. Total ${fmt(total)}, current streak ${current.length} days, longest streak ${longest.length} days.` + (data.sample ? ' (sample data)' : ''));
}

// ───────────────────────────── 7. Projects ─────────────────────────────
export async function projectsHeading({ config, theme }) {
  const c = new Card({ w: FULL, h: 90, theme, dur: 12, title: 'Projects' });
  c.text(40, 56, '$', { size: 26, weight: 700, fill: 'a' });
  c.text(68, 56, 'ls projects/', { size: 26, weight: 700 });
  c.text(FULL - 40 - 8 * 24 - 16, 53, `${config.projects.length} repositories`, { size: 14, fill: 'sb', anchor: 'end' });
  const r = rng('projects-heading');
  for (let i = 0; i < 8; i++) c.rect(FULL - 40 - (8 - i) * 24 + 4, 38, 18, 18, { rx: 3, fill: `s${Math.min(4, 1 + Math.floor(r() * 4))}`, anim: 'p', delay: 0.2 + i * 0.2 });
  return c.finish('Projects');
}

export async function project({ project: p, fetched, theme, index }) {
  const c = new Card({ w: HALF, h: 292, theme, dur: 12 + (index % 3) * 0.5, title: p.name });
  const desc = fetched?.description?.trim() || p.description;
  const lines = wrap(desc, 15, HALF - 72);
  const shown = lines.slice(0, 4);
  if (lines.length > 4) shown[3] = shown[3].replace(/.{0,2}$/, '') + '…';
  c.text(36, 46, p.repo, { size: 13, fill: 'sb', anim: 'f', delay: 0.1 });
  const r = rng(p.repo);
  for (let i = 0; i < 6; i++) c.rect(HALF - 36 - (6 - i) * 16 + 2, 34, 12, 12, { rx: 2.5, fill: `s${Math.min(4, 1 + Math.floor(r() * 4))}`, anim: 'p', delay: 0.15 + i * 0.12 });
  c.text(36, 84, p.name, { size: 24, weight: 700, anim: 'f', delay: 0.3 });
  shown.forEach((ln, i) => c.text(36, 120 + i * 24, ln, { size: 15, fill: 'sb', anim: 'f', delay: 0.5 + i * 0.12 }));
  // language dot
  const lang = fetched?.language;
  const col = fetched?.languageColor;
  c.rect(36, 214, 14, 14, { rx: 3, fill: lang && col ? col : 's0', stroke: lang && col ? undefined : 'sd', anim: 'p', delay: 1.1 });
  c.text(58, 226, lang ?? 'language n/a', { size: 14, weight: lang ? 700 : 400, fill: lang ? 'tx' : 'sb', anim: 'f', delay: 1.15 });
  // tags
  let x = 36;
  p.tags.forEach((t, i) => {
    const w = Math.ceil(t.length * 12 * CHAR_W + 22);
    c.rect(x, 244, w, 26, { rx: 5, fill: 's0', stroke: 'sl', anim: 'p', delay: 1.3 + i * 0.15 });
    c.text(x + w / 2, 262, t, { size: 12, anchor: 'middle', anim: 'f', delay: 1.4 + i * 0.15 });
    x += w + 8;
  });
  return c.finish(`${p.name}: ${desc} Language: ${lang ?? 'unavailable'}. Tags: ${p.tags.join(', ')}.`);
}

// ───────────────────────────── 8. Links ─────────────────────────────
export async function link({ item, theme, index }) {
  const c = new Card({ w: 300, h: 100, theme, dur: 11 + index * 0.5, title: item.name });
  c.rect(20, 24, 52, 52, { rx: 8, fill: 's0', stroke: 'sl', anim: 'p', delay: 0.1 });
  c.add(icon(item.icon, 31, 35, 30));
  c.text(88, 54, item.label, { size: 22, weight: 700, anim: 'f', delay: 0.3 });
  for (let i = 0; i < 5; i++) c.rect(88 + i * 14, 66, 10, 10, { rx: 2, fill: `s${Math.min(4, i)}`, anim: 'p', delay: 0.5 + i * 0.15 });
  return c.finish(`${item.name} link`);
}

// ───────────────────────────── 9. Footer ─────────────────────────────
export async function footer({ theme }) {
  const c = new Card({ w: FULL, h: 190, theme, dur: 12, title: 'git push origin main' });
  c.text(40, 54, '$', { size: 22, weight: 700, fill: 'a' });
  c.text(66, 54, 'git push origin main', { size: 22, weight: 700, anim: 'f', delay: 0.1 });
  const n = 64, pitch = 18, cell = 14, x0 = (FULL - n * pitch + (pitch - cell)) / 2;
  for (let i = 0; i < n; i++) c.rect(x0 + i * pitch, 82, cell, cell, { rx: 2.5, fill: 's0', stroke: 'sl' });
  for (let i = 0; i < n; i++) c.rect(x0 + i * pitch, 82, cell, cell, { rx: 2.5, fill: i > n * 0.8 ? 's4' : i > n * 0.4 ? 's3' : 's2', anim: 'p', delay: 0.3 + i * 0.035 });
  c.text(FULL / 2, 148, 'Everything up-to-date', { size: 22, weight: 700, fill: 'a', anchor: 'middle', anim: 'f', delay: 2.9 });
  return c.finish('git push origin main: Everything up-to-date');
}
