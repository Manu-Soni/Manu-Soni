import * as si from 'simple-icons';

// Simple line icons (24x24 viewBox) for logos simple-icons does not ship.
const LINE = {
  vscode: '<path d="M17 3 7 12l10 9z"/><path d="M3.5 9 7 12l-3.5 3"/>',
  linkedin: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10.5V16"/><path d="M8 7.6v.1"/><path d="M12 16v-5.5"/><path d="M12 13c0-1.7 1-2.7 2.5-2.7S17 11.3 17 13v3"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/>',
};

// Returns an SVG fragment drawing the icon at (x,y) in a size x size box.
export function icon(name, x, y, size, fillClass = 'a') {
  const s = size / 24;
  if (name.startsWith('line:')) {
    const body = LINE[name.slice(5)];
    if (!body) throw new Error(`Unknown line icon ${name}`);
    return `<g transform="translate(${x} ${y}) scale(${s})" class="ic">${body}</g>`;
  }
  const i = si[name];
  if (!i) throw new Error(`simple-icons has no export "${name}". Use "line:<name>" for a drawn icon.`);
  return `<path transform="translate(${x} ${y}) scale(${s})" class="${fillClass}" d="${i.path}"/>`;
}
