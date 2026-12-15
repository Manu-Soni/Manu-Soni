// Static checks: SVG validity, GitHub-safety, animation timing, README paths/links/alt text.
import { readFile, readdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { cardList } from './lib/layout.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(await readFile(join(ROOT, 'profile/config.json'), 'utf8'));
let fail = 0;
const bad = (m) => { fail++; console.log('FAIL ' + m); };
const ok = (m) => console.log('ok   ' + m);

const files = (await readdir(join(ROOT, 'profile/cards'))).filter((f) => f.endsWith('.svg'));
const expected = cardList(config).flatMap((c) => ['light', 'dark'].map((t) => `${c.name}-${t}.svg`));
for (const e of expected) if (!files.includes(e)) bad(`missing card ${e}`);
for (const f of files) if (!expected.includes(f)) bad(`unexpected file ${f}`);
ok(`${files.length} SVG files present, ${expected.length} expected`);

const widths = { 100: 1280, 49: 630, 23: 300 };
for (const f of files) {
  const s = await readFile(join(ROOT, 'profile/cards', f), 'utf8');
  const name = `${f}`;
  try { await sharp(Buffer.from(s)).png().toBuffer(); } catch (e) { bad(`${name}: does not render (${e.message})`); continue; }
  if (!s.startsWith('<svg') || !s.trimEnd().endsWith('</svg>')) bad(`${name}: not a single <svg> document`);
  if (/<script|<foreignObject|\son[a-z]+=|javascript:/i.test(s)) bad(`${name}: contains script/handlers`);
  if (/(href|src)=["'](?!data:|#)/i.test(s.replace(/<title>.*?<\/title>/s, '')) || /url\(\s*["']?https?:/i.test(s) || /@import/i.test(s)) bad(`${name}: references an outside file`);
  if (!/@font-face\{font-family:JB;font-weight:400/.test(s) || !/data:font\/woff2;base64,/.test(s)) bad(`${name}: embedded font missing`);
  if (!/prefers-reduced-motion:reduce/.test(s)) bad(`${name}: no reduced-motion rule`);
  if (!/role="img" aria-label="[^"]+"/.test(s)) bad(`${name}: no accessible label`);
  const dur = [...s.matchAll(/animation-duration:([\d.]+)s/g)].map((m) => Number(m[1]));
  if (!dur.length || dur.some((d) => d < 10 || d > 14)) bad(`${name}: loop duration ${dur} outside 10-14s`);
  const maxDelay = Math.max(0, ...[...s.matchAll(/\.d\d+\{animation-delay:([\d.]+)s\}/g)].map((m) => Number(m[1])));
  if (maxDelay > dur[0] * 0.4) bad(`${name}: build ripple ${maxDelay}s too long for a ${dur[0]}s loop`);
  if (s.length > 400_000) bad(`${name}: ${s.length} bytes is heavy`);
}
ok('every SVG renders, has no script/outside files, embeds its font subset, respects reduced motion, loops in 10-14s');

const readme = await readFile(join(ROOT, 'README.md'), 'utf8');
const imgs = [...readme.matchAll(/<img\s+alt="([^"]*)"\s+src="([^"]+)"\s+width="([^"]+)"/g)];
const srcs = [...readme.matchAll(/srcset="([^"]+)"/g)].map((m) => m[1]);
if (imgs.length !== cardList(config).length) bad(`README has ${imgs.length} images, expected ${cardList(config).length}`);
for (const [, alt, src] of imgs) { if (!alt.trim()) bad(`empty alt for ${src}`); if (!files.includes(src.split('/').pop())) bad(`README image path not found: ${src}`); }
for (const s of srcs) if (!files.includes(s.split('/').pop())) bad(`README dark path not found: ${s}`);
ok(`README: ${imgs.length} images with alt text, paths resolve (${srcs.length} dark sources)`);

const hrefs = [...readme.matchAll(/<a href="([^"]+)">/g)].map((m) => m[1].replace(/&amp;/g, '&'));
const want = [...config.projects.map((p) => p.url), ...config.links.map((l) => l.url)];
for (const w of want) if (!hrefs.includes(w)) bad(`README missing link ${w}`);
if (hrefs.length !== want.length) bad(`README has ${hrefs.length} links, expected ${want.length}`);
ok(`README: ${hrefs.length} links match config (4 projects, 4 social)`);
for (const c of cardList(config)) {
  const m = imgs.find((i) => i[2].includes(`/${c.name}-light.svg`));
  if (m && m[3] !== c.width) bad(`${c.name}: width ${m[3]} != ${c.width}`);
}
ok('README image widths: 100% / 49% / 23%');
for (const k of ['GITHUB_TOKEN=', 'ghp_', 'github_pat_']) {
  for (const f of ['README.md', ...files.map((x) => 'profile/cards/' + x)]) if ((await readFile(join(ROOT, f), 'utf8')).includes(k)) bad(`${f}: contains ${k}`);
}
ok('no token material in generated files');
console.log(fail ? `\n${fail} problem(s).` : '\nAll checks passed.');
process.exit(fail ? 1 : 0);
