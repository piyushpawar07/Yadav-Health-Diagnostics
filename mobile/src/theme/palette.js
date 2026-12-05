// The website's colours. It uses Tailwind CSS v4, which defines colours in OKLCH; these are the same
// colours converted to hex (from node_modules/tailwindcss/theme.css). Do not pick new shades by eye.
export const palette = {
  slate: {
    100: '#f1f5f9', 200: '#e2e8f0', 300: '#cad5e2', 400: '#90a1b9', 500: '#62748e',
    600: '#45556c', 700: '#314158', 800: '#1d293d', 900: '#0f172b', 950: '#020618',
  },
  emerald: { 100: '#d0fae5', 300: '#5ee9b5', 400: '#00d492', 500: '#00bc7d', 600: '#009966' },
  indigo: { 300: '#a3b3ff', 400: '#7c86ff', 500: '#615fff', 600: '#4f39f6' },
  teal: { 400: '#00d5be' },
  amber: { 300: '#ffd230', 400: '#ffb900', 500: '#fe9a00' },
  rose: { 300: '#ffa1ad', 400: '#ff637e', 500: '#ff2056' },
  red: { 400: '#ff6467', 500: '#fb2c36' },
  sky: { 400: '#00bcff' },
  white: '#ffffff',
};

// Adds transparency to a hex colour, like Tailwind's "/10" suffix (bg-emerald-500/10)
export const withAlpha = (hex, alpha) => `${hex}${Math.round(alpha * 255).toString(16).padStart(2, '0')}`;
