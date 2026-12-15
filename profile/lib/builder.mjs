import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import subsetFont from 'subset-font';
import { shades7 } from './theme.mjs';

const require = createRequire(import.meta.url);
const fontDir = require.resolve('@fontsource/jetbrains-mono/package.json').replace('package.json', 'files/');
const FONT_FILES = {
  400: readFileSync(fontDir + 'jetbrains-mono-latin-400-normal.woff'),
  700: readFileSync(fontDir + 'jetbrains-mono-latin-700-normal.woff'),
};
const subsetCache = new Map();

async function subset(weight, chars) {
  const text = [...chars].sort().join('');
  const key = weight + text;
  if (!subsetCache.has(key)) {
    const buf = await subsetFont(FONT_FILES[weight], text, { targetFormat: 'woff2' });
    subsetCache.set(key, Buffer.from(buf).toString('base64'));
  }
  return subsetCache.get(key);
}

const num = (v) => String(Math.round(v * 100) / 100);
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const CHAR_W = 0.6; // JetBrains Mono advance width in em

// Greedy word wrap using the monospaced advance width.
export function wrap(str, size, maxWidth) {
  const maxChars = Math.max(8, Math.floor(maxWidth / (size * CHAR_W)));
  const lines = [];
  let line = '';
  for (const word of String(str).split(/\s+/)) {
    if (!line) line = word;
    else if ((line + ' ' + word).length <= maxChars) line += ' ' + word;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  return lines;
}

// An animated, GitHub-safe SVG card. Animation is CSS keyframes only. Every animated element shares
// the same loop duration, so per-element animation-delay produces a ripple that repeats in step.
export class Card {
  constructor({ w, h, theme, dur = 12, title }) {
    this.w = w; this.h = h; this.theme = theme; this.dur = dur; this.title = title;
    this.parts = [];
    this.delays = new Set();
    this.chars = { 400: new Set([' ']), 700: new Set([' ']) };
    this.extraCss = [];
    this.opts = { grow: 1.6, sweep: null };
  }

  d(sec) { // register a delay class and return its name
    const n = Math.round(sec * 100);
    this.delays.add(n);
    return `d${n}`;
  }

  add(s) { this.parts.push(s); return this; }

  cls(base, anim, delay) {
    return anim ? `${base} ${anim} ${this.d(delay ?? 0)}` : base;
  }

  rect(x, y, w, h, { rx = 0, fill = 's0', anim, delay, stroke, sw = 1, dash, extra = '' } = {}) {
    const raw = fill.startsWith('#');
    const c = this.cls(raw ? '' : fill, anim, delay).trim();
    const st = stroke ? ` stroke-width="${sw}"${dash ? ` stroke-dasharray="${dash}"` : ''}` : '';
    const sc = stroke ? ` ${stroke}` : '';
    this.parts.push(`<rect x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}"${rx ? ` rx="${rx}"` : ''} class="${c}${sc}"${raw ? ` fill="${fill}"` : ''}${st}${extra}/>`);
    return this;
  }

  text(x, y, str, { size = 16, weight = 400, fill = 'tx', anchor, anim, delay } = {}) {
    for (const ch of String(str)) this.chars[weight].add(ch);
    const c = this.cls(`t ${fill}`, anim, delay);
    this.parts.push(`<text x="${num(x)}" y="${num(y)}" font-size="${size}"${weight === 700 ? ' font-weight="700"' : ''}${anchor ? ` text-anchor="${anchor}"` : ''} class="${c}">${esc(str)}</text>`);
    return this;
  }

  open(attrs) { this.parts.push(`<g ${attrs}>`); return this; }
  close() { this.parts.push('</g>'); return this; }

  sampleLabel(x, y) {
    this.rect(x - 112, y - 15, 112, 22, { rx: 4, fill: 'c', stroke: 'sd' });
    this.text(x - 56, y, 'Sample data', { size: 12, fill: 'sb', anchor: 'middle', weight: 700 });
  }

  css() {
    const { theme: t, dur: D } = this;
    const pct = (s) => Math.round((s / D) * 10000) / 100;
    const tIn = pct(0.32), tIn2 = pct(0.5), hold = 90, out = 94;
    const sc = shades7(t);
    const pe = pct(this.opts.grow);
    let css = `.t{font-family:JB,'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}`
      + `.c{fill:${t.card}}.tx{fill:${t.text}}.sb{fill:${t.sub}}.a{fill:${t.scale[3]}}.a4{fill:${t.scale[4]}}`
      + `.bd{stroke:${t.border}}.sl{stroke:${t.border}}.sd{stroke:${t.border};stroke-dasharray:4 3}`
      + `.sa{stroke:${t.scale[3]}}.st{stroke:${t.text}}`
      + `.ic{fill:none;stroke:${t.scale[3]};stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}`
      + t.scale.map((c, i) => `.s${i}{fill:${c}}`).join('')
      + sc.map((c, i) => `.v${i}{fill:${c}}`).join('')
      + `.p,.f,.x,.dr,.gr{animation-duration:${D}s;animation-iteration-count:infinite;animation-fill-mode:both;animation-timing-function:ease-out}`
      + `.p,.x,.dr,.gr{transform-box:fill-box;transform-origin:center}`
      + `.p{animation-name:pop}.f{animation-name:fade}.x{animation-name:flip}.dr{animation-name:drop}`
      + `.gr{animation-name:grow;transform-origin:center top}`
      + `@keyframes pop{0%{opacity:0;transform:scale(.2)}${tIn}%{opacity:1;transform:scale(1.15)}${tIn2}%{opacity:1;transform:scale(1)}${hold}%{opacity:1;transform:scale(1)}${out}%,100%{opacity:0;transform:scale(.2)}}`
      + `@keyframes fade{0%{opacity:0}${tIn2}%{opacity:1}${hold}%{opacity:1}${out}%,100%{opacity:0}}`
      + `@keyframes flip{0%{opacity:0;transform:scaleX(0)}${tIn2}%{opacity:1;transform:scaleX(1)}${hold}%{opacity:1;transform:scaleX(1)}${out}%,100%{opacity:0;transform:scaleX(0)}}`
      + `@keyframes drop{0%{opacity:0;transform:translateY(-28px)}${tIn}%{opacity:1;transform:translateY(3px)}${tIn2}%{opacity:1;transform:translateY(0)}${hold}%{opacity:1;transform:translateY(0)}${out}%,100%{opacity:0;transform:translateY(0)}}`
      + `@keyframes grow{0%{opacity:1;transform:scaleY(0)}${pe}%{opacity:1;transform:scaleY(1)}${hold}%{opacity:1;transform:scaleY(1)}${out}%,100%{opacity:0;transform:scaleY(1)}}`;
    if (this.opts.sweep) {
      const { from, to, start, end } = this.opts.sweep;
      css += `.sw{animation:sweep ${D}s linear infinite both}`
        + `@keyframes sweep{0%,${pct(start)}%{opacity:0;transform:translateX(${from}px)}${pct(start + 0.05)}%{opacity:1;transform:translateX(${from}px)}${pct(end)}%{opacity:1;transform:translateX(${to}px)}${pct(end + 0.05)}%,100%{opacity:0;transform:translateX(${to}px)}}`;
    }
    css += [...this.delays].sort((a, b) => a - b).map((n) => `.d${n}{animation-delay:${n / 100}s}`).join('');
    css += this.extraCss.join('');
    css += `@media (prefers-reduced-motion:reduce){.p,.f,.x,.dr,.gr,.sw{animation:none!important}.sw{opacity:0}}`;
    return css;
  }

  async finish(alt) {
    const [b4, b7] = await Promise.all([subset(400, this.chars[400]), subset(700, this.chars[700])]);
    const face = (w, b) => `@font-face{font-family:JB;font-weight:${w};font-style:normal;src:url(data:font/woff2;base64,${b}) format("woff2")}`;
    const { w, h, theme: t } = this;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(alt ?? this.title ?? 'card')}">`
      + `<title>${esc(this.title ?? alt ?? 'card')}</title>`
      + `<style>${face(400, b4)}${face(700, b7)}${this.css()}</style>`
      + `<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="14" class="c bd"/>`
      + this.parts.join('')
      + `</svg>\n`;
  }
}

// Seeded PRNG so generated art is stable between runs (no needless commits).
export function rng(seedStr) {
  let h = 1779033703 ^ seedStr.length;
  for (let i = 0; i < seedStr.length; i++) { h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
