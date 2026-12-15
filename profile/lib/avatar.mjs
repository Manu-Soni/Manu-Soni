import { existsSync } from 'node:fs';
import sharp from 'sharp';

// Turns the photo into a 40x40 grid of shade indices 0..6 for the requested mode.
// Background = pixels close to the median colour of the photo's border (plain backdrop) -> shade 0.
// Light mode: darker pixels get the stronger shades. Dark mode flips it: brighter pixels get the stronger shades.
// No face detection is used: the crop is a centred square biased towards the top, adjustable in config.avatarCrop.
export async function loadAvatar(file, crop = {}) {
  if (!existsSync(file)) return null;
  const img = sharp(file).rotate();
  const { width, height } = await img.metadata();
  const side = Math.round(Math.min(width, height) * (crop.size ?? 0.9));
  const left = Math.round(Math.max(0, Math.min(width - side, (width - side) * (crop.x ?? 0.5))));
  const top = Math.round(Math.max(0, Math.min(height - side, (height - side) * (crop.y ?? 0.2))));
  const { data } = await img.extract({ left, top, width: side, height: side })
    .resize(40, 40, { fit: 'cover' }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const px = [];
  for (let i = 0; i < 1600; i++) px.push([data[i * 3], data[i * 3 + 1], data[i * 3 + 2]]);
  const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  // Background = region reachable from the top/left/right edges through cells whose colour changes only
  // gradually (handles lit/gradient backdrops). Bottom edge is not seeded so clothing is not mistaken for it.
  const bgSet = new Set();
  const queue = [];
  const seed = (i) => { if (!bgSet.has(i)) { bgSet.add(i); queue.push(i); } };
  for (let i = 0; i < 40; i++) { seed(i); seed(i * 40); seed(i * 40 + 39); }
  while (queue.length) {
    const i = queue.pop(), r = Math.floor(i / 40), c = i % 40;
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const rr = r + dr, cc = c + dc;
      if (rr < 0 || rr > 39 || cc < 0 || cc > 39) continue;
      const j = rr * 40 + cc;
      if (!bgSet.has(j) && dist(px[i], px[j]) < 11) { bgSet.add(j); queue.push(j); }
    }
  }
  const lum = (p) => (0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]) / 255;
  const fg = px.map((p, i) => ({ i, l: lum(p) })).filter((o) => !bgSet.has(o.i));
  if (fg.length < 40) return { empty: true };
  const ls = fg.map((o) => o.l).sort((a, b) => a - b);
  const lo = ls[Math.floor(ls.length * 0.04)], hi = ls[Math.floor(ls.length * 0.96)];
  const norm = (l) => Math.min(1, Math.max(0, (l - lo) / Math.max(0.05, hi - lo)));
  const isFg = new Set(fg.map((o) => o.i));
  const grid = (mode) => px.map((p, i) => {
    if (!isFg.has(i)) return 0;
    const t = Math.pow(mode === 'light' ? 1 - norm(lum(p)) : norm(lum(p)), 0.85);
    return 1 + Math.min(5, Math.floor(t * 6));
  });
  return { light: grid('light'), dark: grid('dark') };
}
