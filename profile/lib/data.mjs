import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { rng } from './builder.mjs';

export async function loadData(root) {
  const file = root + '/profile/data/github.json';
  if (!existsSync(file)) return null;
  try { return JSON.parse(await readFile(file, 'utf8')); } catch { return null; }
}

const iso = (d) => d.toISOString().slice(0, 10);

// Clearly-labelled placeholder data, used only when nothing was fetched.
export function sampleData(config) {
  const r = rng('sample-' + config.username);
  const end = new Date(); end.setUTCHours(0, 0, 0, 0);
  const start = new Date(end); start.setUTCDate(start.getUTCDate() - 7 * 52 - end.getUTCDay());
  const days = [];
  for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const x = r();
    days.push({ date: iso(d), weekday: d.getUTCDay(), count: x < 0.45 ? 0 : x < 0.7 ? 1 + Math.floor(r() * 2) : x < 0.9 ? 3 + Math.floor(r() * 4) : 8 + Math.floor(r() * 8) });
  }
  return {
    sample: true,
    stats: { commits: 128, pullRequests: 12, issues: 7, stars: 5, repos: 4 },
    calendar: { total: days.reduce((s, d) => s + d.count, 0), days },
    languages: [{ name: 'Python', size: 70 }, { name: 'C', size: 14 }, { name: 'HTML', size: 10 }, { name: 'CSS', size: 6 }],
    projects: [],
  };
}

// Longest and current streak from calendar days (ascending by date).
export function streaks(days) {
  let best = null, cur = null, run = [];
  const flush = () => { if (run.length && (!best || run.length >= best.length)) best = run.slice(); };
  for (const d of days) {
    if (d.count > 0) run.push(d); else { flush(); run = []; }
  }
  flush();
  // current streak: a zero for "today" does not break a streak that ran through yesterday
  const last = days.length - 1;
  let i = last;
  if (i >= 0 && days[i].count === 0) i--;
  const c = [];
  while (i >= 0 && days[i].count > 0) { c.unshift(days[i]); i--; }
  cur = c;
  return { longest: best ?? [], current: cur };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const fmtDay = (s) => { const [, m, d] = s.split('-').map(Number); return `${MONTHS[m - 1]} ${d}`; };
export const monthName = (s) => MONTHS[Number(s.split('-')[1]) - 1];

// Quartile-style level 0..4 for a contribution count (GitHub style, relative to the busiest day).
export function levelOf(count, max) {
  if (count <= 0) return 0;
  const q = count / Math.max(1, max);
  return q > 0.75 ? 4 : q > 0.5 ? 3 : q > 0.25 ? 2 : 1;
}
