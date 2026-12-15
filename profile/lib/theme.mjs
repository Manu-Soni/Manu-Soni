// Colour palettes (light / dark). Red is the accent.
export const THEMES = {
  light: {
    name: 'light',
    card: '#FBF3EC',
    border: '#EAD3CC',
    text: '#1E0B0C',
    sub: '#7A5E5A',
    scale: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'],
    sweep: '#FFFFFF',
  },
  dark: {
    name: 'dark',
    card: '#140A0B',
    border: '#2E1A1C',
    text: '#FBF3EC',
    sub: '#A98F8B',
    scale: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'],
    sweep: '#FFFFFF',
  },
};

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (rgb) => '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
const mix = (a, b, t) => toHex(hex(a).map((v, i) => v + (hex(b)[i] - v) * t));

// Seven shades for the portrait: shade 0 is the empty square, 1..6 ramp through the accent.
export function shades7(theme) {
  const s = theme.scale;
  return [s[0], s[1], mix(s[1], s[2], 0.5), s[2], mix(s[2], s[3], 0.5), s[3], s[4]];
}
