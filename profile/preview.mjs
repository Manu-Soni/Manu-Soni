// Local preview: every card in light and dark at GitHub's README width. Usage: node profile/preview.mjs [port]
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildBody } from './lib/layout.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.argv[2] ?? 4173);
const TYPES = { '.svg': 'image/svg+xml', '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.jpg': 'image/jpeg' };

async function page(url) {
  const config = JSON.parse(await readFile(join(ROOT, 'profile/config.json'), 'utf8'));
  const w = Math.min(1200, Math.max(280, Number(url.searchParams.get('w') ?? 830)));
  const panel = (mode, bg, fg) => `<section style="background:${bg};color:${fg}"><h2>${mode} mode</h2><div class="readme" style="width:${w}px;max-width:100%">`
    + buildBody(config, (c) => `<img alt="${c.alt.replace(/"/g, '&quot;')}" src="/profile/cards/${c.name}-${mode}.svg" width="${c.width}">`)
    + `</div></section>`;
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Profile preview</title>
<style>body{margin:0;font:14px system-ui;display:flex;flex-wrap:wrap}section{flex:1 1 ${w + 40}px;padding:20px;box-sizing:border-box}
h2{margin:0 0 12px;font-size:13px;opacity:.6;text-transform:uppercase;letter-spacing:.08em}.readme p{margin:0 0 8px}.readme img{vertical-align:top}a{display:contents}</style>
${panel('light', '#ffffff', '#1f2328')}${panel('dark', '#0d1117', '#e6edf3')}`;
}

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/') { res.writeHead(200, { 'content-type': TYPES['.html'] }); return res.end(await page(url)); }
    const file = join(ROOT, decodeURIComponent(url.pathname));
    if (!file.startsWith(join(ROOT, 'profile/cards'))) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end('not found'); }
}).listen(port, '127.0.0.1', () => console.log(`Preview: http://localhost:${port}/   (add ?w=390 to test a narrow width)`));
